import { useRouter } from 'found';
import { FormattedDate, FormattedMessage, useIntl } from 'react-intl';
import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Note } from '@hsl-fi/notifications';
import { useBreakpoint } from '../../hooks/BreakpointContext';
import { useConfigContext } from '../../hooks/ConfigContext';
import SharedItineraryPresentation from './SharedItineraryPresentation';
import { SharedItineraryProvider, useSharedItineraryState } from './SharedItineraryContext';
import { SHARED_ITINERARY_PATH } from '../../../shared/utils/path';
import { hslfiLocale } from '../../utils/hslfiLocale';
import useItineraryMapFocus from './useItineraryMapFocus';
import { getCurrentRoutesPath, isItineraryStarted } from './ItineraryPageUtils';
import styles from './SharedItineraryPage.module.scss';

function JourneyTimingNote({ onSearch, desktop }) {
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
        title={intl.formatMessage({ id: 'shared-itinerary-past-title' })}
        description={intl.formatMessage({ id: 'shared-itinerary-past-description' })}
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
};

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
        afterSummary={
          isItineraryStarted(result.snapshot.itinerary, Date.now()) ? (
            <JourneyTimingNote
              key={result.id}
              desktop={breakpoint === 'large'}
              onSearch={() => router.push(getCurrentRoutesPath(result.snapshot))}
            />
          ) : null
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
        </>
      )}
    </div>
  );
}
