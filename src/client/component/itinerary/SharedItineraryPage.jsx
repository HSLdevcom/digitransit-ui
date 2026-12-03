import { useRouter } from 'found';
import { FormattedDate, FormattedMessage } from 'react-intl';
import { useCallback, useRef } from 'react';
import { DateTime } from 'luxon';
import { useBreakpoint } from '../../hooks/BreakpointContext';
import { useConfigContext } from '../../hooks/ConfigContext';
import SharedItineraryPresentation from './SharedItineraryPresentation';
import { SharedItineraryProvider, useSharedItineraryState } from './SharedItineraryContext';
import { getItineraryPagePath, SHARED_ITINERARY_PATH } from '../../../shared/utils/path';
import { locationToUri } from '../../../shared/utils/otpStrings';
import useItineraryMapFocus from './useItineraryMapFocus';

function getRetrievalErrorMessage(result) {
  if (result.code === 'invalid_id' || result.error?.status === 404) {
    return {
      id: 'shared-itinerary-unavailable',
      defaultMessage: 'This shared itinerary is unavailable.',
    };
  }
  if (result.error?.status === 429) {
    return {
      id: 'shared-itinerary-rate-limited',
      defaultMessage: 'Too many requests. Please wait a moment and try again.',
    };
  }
  if (result.error?.status === 503) {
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

function SharedItineraryContent() {
  const { router } = useRouter();
  const result = useSharedItineraryState();
  const { timeZone, showDisclaimer } = useConfigContext();
  const breakpoint = useBreakpoint();
  const mobileViewRef = useRef(null);
  const { mapState, focusToPoint, focusToLeg, setMWTRef } = useItineraryMapFocus(mobileViewRef);
  const planThisJourney = useCallback(() => {
    const { snapshot } = result;
    const toPlannerLocation = ({ lat, lon }) => locationToUri({ lat: lat || '0', lon });
    const path = getItineraryPagePath(
      toPlannerLocation(snapshot.from),
      toPlannerLocation(snapshot.to),
    );
    const query = new URLSearchParams();
    const time = DateTime.fromISO(snapshot.dateTime, { setZone: true }).toSeconds();
    query.set('time', String(Math.floor(time)));
    if (snapshot.arriveBy) {
      query.set('arriveBy', 'true');
    }
    snapshot.via.forEach(point => {
      query.append('intermediatePlaces', toPlannerLocation(point));
    });
    router.push(`${path}?${query.toString()}`);
  }, [result, router]);

  if (result.status === 'ready') {
    const shareUrl = new URL(
      router.createHref({ pathname: SHARED_ITINERARY_PATH }),
      window.location.origin,
    );
    shareUrl.searchParams.set('journey', result.id);

    return (
      <SharedItineraryPresentation
        snapshot={result.snapshot}
        shareUrl={shareUrl.href}
        breakpoint={breakpoint}
        shouldShowDisclaimer={!!showDisclaimer}
        focusToPoint={focusToPoint}
        focusToLeg={focusToLeg}
        header={
          <>
            <h1>
              <FormattedMessage id="shared-itinerary-title" defaultMessage="Shared itinerary" />
            </h1>
            <p className="sr-only" role="status">
              <FormattedMessage
                id="shared-itinerary-loaded"
                defaultMessage="Shared itinerary loaded"
              />
            </p>
            <p>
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
            </p>
            <button type="button" onClick={planThisJourney}>
              <FormattedMessage
                id="shared-itinerary-plan-this-journey"
                defaultMessage="Plan this journey"
              />
            </button>
          </>
        }
        renderError={
          <div role="alert">
            <p>
              <FormattedMessage
                id="shared-itinerary-render-error"
                defaultMessage="This saved itinerary could not be displayed."
              />
            </p>
            <button type="button" onClick={result.retry}>
              <FormattedMessage id="shared-itinerary-retry" defaultMessage="Try again" />
            </button>
          </div>
        }
        mapState={mapState}
        setMWTRef={setMWTRef}
        onMobileViewReady={element => {
          mobileViewRef.current = element;
        }}
      />
    );
  }

  return (
    <div>
      <h1>
        <FormattedMessage id="shared-itinerary-title" defaultMessage="Shared itinerary" />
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
        </>
      )}
    </div>
  );
}
