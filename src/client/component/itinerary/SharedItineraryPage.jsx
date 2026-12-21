import { useRouter } from 'found';
import Link from 'found/Link';
import { FormattedDate, FormattedMessage, useIntl } from 'react-intl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRelayEnvironment } from 'react-relay';
import PropTypes from 'prop-types';
import { Note } from '@hsl-fi/notifications';
import { useBreakpoint } from '../../hooks/BreakpointContext';
import { useConfigContext } from '../../hooks/ConfigContext';
import ErrorBoundary from '../ErrorBoundary';
import SharedItineraryPresentation from './SharedItineraryPresentation';
import SharedItineraryTicketInformation from './SharedItineraryTicketInformation';
import useSharedItineraryFares from './useSharedItineraryFares';
import { SharedItineraryProvider, useSharedItineraryState } from './SharedItineraryContext';
import { isDotPathSegment, SHARED_ITINERARY_PATH } from '../../../shared/utils/path';
import { hslfiLocale } from '../../utils/hslfiLocale';
import useItineraryMapFocus from './useItineraryMapFocus';
import {
  areNavigationModesSupported,
  getCurrentRoutesPath,
  getTopics,
  isItineraryInNavigationWindow,
  isItineraryStarted,
  stopClient,
  updateClient,
} from './ItineraryPageUtils';
import { ItineraryContextProvider } from './context/ItineraryContext';
import useNavigatorSession from './navigator/useNavigatorSession';
import { useRealTimeActions } from '../../hooks/RealTimeInformationContext';
import { getSettings } from '../../utils/planParamUtil';
import { compressLegs, isTaxiLeg } from '../../utils/legUtils';
import { shouldShowFareInfo } from '../../utils/fareUtils';
import { getLegGeometryPoints } from '../../utils/itineraryGeometry';
import { locationToUri } from '../../../shared/utils/otpStrings';
import styles from './SharedItineraryPage.module.scss';

function JourneyTimingNote({ onSearch, desktop, legacyNavigable = false }) {
  const intl = useIntl();
  const [visible, setVisible] = useState(true);
  if (!visible) {
    return null;
  }
  return (
    <div className={desktop ? styles.timingNoteDesktop : styles.timingNote}>
      <Note
        level="info"
        variant="note"
        title={intl.formatMessage({
          id: legacyNavigable
            ? 'shared-itinerary-legacy-navigation-title'
            : 'shared-itinerary-past-title',
        })}
        description={intl.formatMessage({
          id: legacyNavigable
            ? 'shared-itinerary-legacy-navigation-description'
            : 'shared-itinerary-past-description',
        })}
        button={{
          label: intl.formatMessage({ id: 'shared-itinerary-search-current' }),
          onClick: onSearch,
        }}
        lang={hslfiLocale}
        onClose={() => setVisible(false)}
      />
    </div>
  );
}

JourneyTimingNote.propTypes = {
  onSearch: PropTypes.func.isRequired,
  desktop: PropTypes.bool.isRequired,
  legacyNavigable: PropTypes.bool,
};

function getRetrievalErrorMessage(result) {
  if (result.code === 'invalid_id') {
    return {
      id: 'shared-itinerary-invalid-link',
      defaultMessage: 'This shared itinerary link is invalid.',
    };
  }
  if (
    result.error?.code === 'invalid_response' ||
    result.error?.serverCode === 'invalid_snapshot'
  ) {
    return {
      id: 'shared-itinerary-invalid-response',
      defaultMessage: 'The server returned an invalid or incomplete shared itinerary.',
    };
  }
  if (result.error?.serverCode === 'invalid_id' || result.error?.status === 400) {
    return {
      id: 'shared-itinerary-invalid-link',
      defaultMessage: 'This shared itinerary link is invalid.',
    };
  }
  if (result.error?.status === 404) {
    return {
      id: 'shared-itinerary-unavailable',
      defaultMessage: 'This shared itinerary is unavailable or has expired.',
    };
  }
  if (result.error?.status === 429 || result.error?.serverCode === 'rate_limited') {
    return {
      id: 'shared-itinerary-rate-limited',
      defaultMessage: 'Too many requests. Please wait a moment and try again.',
    };
  }
  if (
    [500, 502, 503, 504].includes(result.error?.status) ||
    result.error?.serverCode === 'share_store_unavailable'
  ) {
    return {
      id: 'shared-itinerary-store-unavailable',
      defaultMessage: 'The shared itinerary service is temporarily unavailable.',
    };
  }
  if (result.error?.code === 'network') {
    return {
      id: 'shared-itinerary-network-error',
      defaultMessage: 'A network error prevented loading this itinerary.',
    };
  }
  return {
    id: 'shared-itinerary-error',
    defaultMessage: 'Could not load the shared itinerary. Please try again later.',
  };
}

export default function SharedItineraryPage() {
  const { match } = useRouter();
  const { CONFIG, timeZone } = useConfigContext();
  return (
    <SharedItineraryProvider search={match.location.search} deployment={CONFIG} timeZone={timeZone}>
      <SharedItineraryContent />
    </SharedItineraryProvider>
  );
}

function SharedItineraryHomeLink() {
  const config = useConfigContext();
  const label = <FormattedMessage id="back-to-front-page" defaultMessage="Back to front page" />;
  return (
    <p>
      {config.URL.ROOTLINK ? (
        <a href={config.URL.ROOTLINK}>{label}</a>
      ) : (
        <Link to={`/${config.indexPath}`}>{label}</Link>
      )}
    </p>
  );
}

function SharedItineraryRenderError() {
  const { retry } = useSharedItineraryState();
  return (
    <div role="alert">
      <p>
        <FormattedMessage
          id="shared-itinerary-render-error"
          defaultMessage="This saved itinerary could not be displayed."
        />
      </p>
      <button type="button" onClick={retry}>
        <FormattedMessage id="shared-itinerary-retry" defaultMessage="Try again" />
      </button>
      <SharedItineraryHomeLink />
    </div>
  );
}

function SharedItineraryContent() {
  const result = useSharedItineraryState();
  if (result.status === 'ready') {
    return (
      <ErrorBoundary
        key={`${result.id}:${result.reloadKey}`}
        fallback={<SharedItineraryRenderError />}
      >
        <ItineraryContextProvider>
          <SharedItineraryJourney />
        </ItineraryContextProvider>
      </ErrorBoundary>
    );
  }

  return (
    <div>
      <h1>
        <FormattedMessage id="itinerary-page.title" defaultMessage="Itinerary" />
      </h1>
      {result.status === 'loading' && (
        <p role="status">
          <FormattedMessage id="loading" defaultMessage="Loading..." />
        </p>
      )}
      {result.status === 'error' && (
        <>
          <p role="alert">
            <FormattedMessage {...getRetrievalErrorMessage(result)} />
          </p>
          {result.code !== 'invalid_id' && (
            <button type="button" onClick={result.retry}>
              <FormattedMessage id="shared-itinerary-retry" defaultMessage="Try again" />
            </button>
          )}
          <SharedItineraryHomeLink />
        </>
      )}
    </div>
  );
}

function SharedItineraryJourney() {
  const { router } = useRouter();
  const result = useSharedItineraryState();
  const config = useConfigContext();
  const { timeZone, showDisclaimer } = config;
  const breakpoint = useBreakpoint();
  const relayEnvironment = useRelayEnvironment();
  const realTime = useRealTimeActions();
  const mobileViewRef = useRef(null);
  const mapLayerRef = useRef();
  const mapFocus = useItineraryMapFocus(mobileViewRef);
  const { mapState, focusToPoint, focusToLeg, setMWTRef } = mapFocus;
  const { snapshot, id } = result;
  const { itinerary } = snapshot;
  const faresEnabled =
    itinerary.legs.some(leg => leg.transitLeg && leg.route && !isTaxiLeg(leg)) &&
    shouldShowFareInfo(config, itinerary.legs);
  const fareResult = useSharedItineraryFares(snapshot, faresEnabled);
  const ended = Date.parse(itinerary.end) <= Date.now();
  const navigationEnabled =
    breakpoint !== 'large' &&
    config.navigation &&
    isItineraryInNavigationWindow(itinerary, Date.now()) &&
    areNavigationModesSupported(compressLegs(itinerary.legs));
  const hasUnsafeNavigatorIds = useMemo(
    () =>
      itinerary.legs.some(
        leg =>
          leg.transitLeg &&
          [leg.route?.gtfsId, leg.trip?.gtfsId, leg.from.stop?.gtfsId, leg.to.stop?.gtfsId].some(
            isDotPathSegment,
          ),
      ),
    [itinerary.legs],
  );
  const hasNavigatorData = useMemo(
    () =>
      itinerary.legs.every(
        leg =>
          getLegGeometryPoints(leg).length >= 2 &&
          [leg.from.lat, leg.from.lon, leg.to.lat, leg.to.lon].every(Number.isFinite) &&
          (!leg.transitLeg || (leg.legId && leg.route && leg.from.stop && leg.to.stop)),
      ) && !hasUnsafeNavigatorIds,
    [itinerary.legs, hasUnsafeNavigatorIds],
  );
  const legacyNavigable = navigationEnabled && !hasNavigatorData;
  const replanningPath = useMemo(() => getCurrentRoutesPath(snapshot), [snapshot]);
  const { naviMode, startNavigation, setNavigation, naviContent, explicitItinerary } =
    useNavigatorSession({
      mapFocus,
      getNavigatorParams: () => ({
        from: locationToUri({ ...snapshot.from, lat: snapshot.from.lat || '0' }),
        to: locationToUri({ ...snapshot.to, lat: snapshot.to.lat || '0' }),
        arriveBy: snapshot.arriveBy ? 'true' : undefined,
        queryTime: String(Date.parse(snapshot.dateTime) / 1000),
        sharedItineraryId: id,
      }),
      isRelevant: stored =>
        breakpoint !== 'large' &&
        config.navigation &&
        !hasUnsafeNavigatorIds &&
        Date.parse(stored.itinerary?.end) > Date.now() &&
        stored.params?.sharedItineraryId === id,
      clearIrrelevant: false,
      returnToItineraryOnEnd: true,
      sharedFareResult: fareResult,
      relayEnvironment,
      settings: getSettings(config),
      mapLayerRef,
    });
  const topics = useMemo(
    () => (hasUnsafeNavigatorIds ? [] : getTopics(itinerary.legs, config)),
    [itinerary, hasUnsafeNavigatorIds],
  );

  useEffect(() => {
    if (!naviMode) {
      return undefined;
    }
    updateClient(topics, realTime, config);
    return () => stopClient(realTime);
  }, [naviMode]);

  useEffect(() => {
    if (breakpoint === 'large' && naviMode) {
      setNavigation(false);
    }
  }, [breakpoint]);

  const shareUrl = new URL(
    router.createHref({ pathname: SHARED_ITINERARY_PATH }),
    window.location.origin,
  );
  shareUrl.searchParams.set('journey', id);

  return (
    <SharedItineraryPresentation
      snapshot={snapshot}
      shareUrl={shareUrl.href}
      breakpoint={breakpoint}
      shouldShowDisclaimer={!!showDisclaimer}
      focusToPoint={focusToPoint}
      focusToLeg={focusToLeg}
      afterSummary={
        <>
          {faresEnabled && !ended && (
            <SharedItineraryTicketInformation
              itinerary={itinerary}
              isMobile={breakpoint !== 'large'}
              result={fareResult}
            />
          )}
          {replanningPath && (isItineraryStarted(itinerary, Date.now()) || legacyNavigable) ? (
            <JourneyTimingNote
              key={id}
              desktop={breakpoint === 'large'}
              legacyNavigable={legacyNavigable}
              onSearch={() => router.push(replanningPath)}
            />
          ) : null}
        </>
      }
      header={
        <>
          {breakpoint === 'large' && (
            <h1>
              <FormattedMessage id="itinerary-page.title" defaultMessage="Itinerary" />
            </h1>
          )}
          <p className="sr-only" role="status">
            <span>
              <FormattedMessage
                id="shared-itinerary-loaded"
                defaultMessage="Shared itinerary loaded"
              />
            </span>
            <span>
              <FormattedMessage
                id="shared-itinerary-created-snapshot"
                values={{
                  time: (
                    <FormattedDate
                      value={new Date(result.createdAt)}
                      dateStyle="medium"
                      timeStyle="short"
                      timeZone={timeZone}
                    />
                  ),
                }}
              />
            </span>
          </p>
        </>
      }
      renderError={<SharedItineraryRenderError />}
      mapState={mapState}
      setMWTRef={setMWTRef}
      mapLayerRef={mapLayerRef}
      startNavigation={
        navigationEnabled && hasNavigatorData ? () => startNavigation(itinerary) : undefined
      }
      naviMode={naviMode}
      naviContent={naviContent}
      navigationItinerary={explicitItinerary}
      topics={topics}
      onMobileViewReady={element => {
        mobileViewRef.current = element;
      }}
    />
  );
}
