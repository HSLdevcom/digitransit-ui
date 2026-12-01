import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'found';
import { DateTime } from 'luxon';
import PropTypes from 'prop-types';
import { FormattedMessage, useIntl } from 'react-intl';
import { useRelayEnvironment } from 'react-relay';
import { getIntermediatePlaces, otpToLocation } from '../../../shared/utils/otpStrings';
import { SHARED_ITINERARY_PATH } from '../../../shared/utils/path';
import { createSharedItinerary } from '../../data/sharedItineraryApi';
import { useConfigContext } from '../../hooks/ConfigContext';
import { fragmentRefShape } from '../../utils/shapes';
import readSharedItinerary from './readSharedItinerary';

function snapshotLocation(location, includeStopId = false) {
  const { lat, lon, address, gtfsId } = location;
  return {
    lat,
    lon,
    ...(address ? { name: address } : {}),
    ...(includeStopId && gtfsId ? { gtfsId } : {}),
  };
}

function getSnapshotInputs(match, plan, timeZone) {
  const { params, location } = match;
  const query = location.query || {};
  const searchTime = query.time
    ? DateTime.fromSeconds(Number(query.time), { zone: timeZone })
    : DateTime.fromISO(plan?.searchDateTime || '', { setZone: true }).setZone(timeZone);

  return {
    from: snapshotLocation(otpToLocation(params.from)),
    to: snapshotLocation(otpToLocation(params.to)),
    via: getIntermediatePlaces(query).map(place => snapshotLocation(place, true)),
    dateTime: searchTime.isValid ? searchTime.toFormat("yyyy-MM-dd'T'HH:mm:ss.SSSZZ") : null,
    arriveBy: query.arriveBy === 'true',
    timeZone,
  };
}

function getCreateErrorCode(error) {
  if (error?.status === 429) {
    return 'rate_limited';
  }
  if (error?.status === 413) {
    return 'payload_too_large';
  }
  if (error?.status === 503) {
    return 'store_unavailable';
  }
  return 'create_failed';
}

function getCreateErrorMessage(code) {
  switch (code) {
    case 'invalid_snapshot':
      return {
        id: 'shared-itinerary-invalid-snapshot',
        defaultMessage: 'This itinerary cannot be shared.',
      };
    case 'rate_limited':
      return {
        id: 'shared-itinerary-rate-limited',
        defaultMessage: 'Too many requests. Please wait a moment and try again.',
      };
    case 'payload_too_large':
      return {
        id: 'shared-itinerary-payload-too-large',
        defaultMessage: 'This itinerary is too large to share.',
      };
    case 'store_unavailable':
      return {
        id: 'shared-itinerary-store-unavailable',
        defaultMessage: 'The shared itinerary service is temporarily unavailable.',
      };
    default:
      return {
        id: 'shared-itinerary-create-failed',
        defaultMessage: 'Could not create a share link. Please try again.',
      };
  }
}

export default function ShareItineraryButton({ itineraryRef, plan }) {
  const { match, router } = useRouter();
  const { timeZone } = useConfigContext();
  const { locale } = useIntl();
  const relayEnvironment = useRelayEnvironment();
  const [result, setResult] = useState(null);
  const requestRef = useRef(null);
  const selectionRef = useRef(0);

  useEffect(() => {
    const selection = selectionRef.current + 1;
    selectionRef.current = selection;
    requestRef.current?.abort();
    requestRef.current = null;
    setResult(null);
    return () => {
      if (selectionRef.current === selection) {
        selectionRef.current += 1;
      }
      requestRef.current?.abort();
    };
  }, [
    itineraryRef,
    match.location.search,
    match.params.from,
    match.params.to,
    plan?.searchDateTime,
    timeZone,
  ]);

  async function createShare() {
    const selection = selectionRef.current;
    const controller = new AbortController();
    requestRef.current = controller;
    setResult({ status: 'creating' });
    try {
      const snapshot = readSharedItinerary(
        relayEnvironment,
        itineraryRef,
        getSnapshotInputs(match, plan, timeZone),
      );
      if (!snapshot.ok) {
        if (selectionRef.current === selection) {
          setResult({
            status: 'error',
            code: snapshot.error === 'payload_too_large' ? snapshot.error : 'invalid_snapshot',
          });
        }
        return;
      }

      const { id } = await createSharedItinerary(snapshot.value, {
        timeZone,
        signal: controller.signal,
      });
      if (!controller.signal.aborted && selectionRef.current === selection) {
        const url = new URL(
          router.createHref({ pathname: SHARED_ITINERARY_PATH }),
          window.location.origin,
        );
        url.searchParams.set('journey', id);
        url.searchParams.set('locale', locale);
        setResult({ status: 'ready', url: url.href, copied: false });
      }
    } catch (error) {
      if (!controller.signal.aborted && selectionRef.current === selection) {
        setResult({ status: 'error', code: getCreateErrorCode(error) });
      }
    }
  }

  async function copyShareUrl() {
    const selection = selectionRef.current;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard API unavailable');
      }
      await navigator.clipboard.writeText(result.url);
      if (selectionRef.current === selection) {
        setResult(current => ({ ...current, copied: true, copyFailed: false }));
      }
    } catch {
      if (selectionRef.current === selection) {
        setResult(current => ({ ...current, copied: false, copyFailed: true }));
      }
    }
  }

  let shareControls;
  if (!result || result.status === 'error') {
    shareControls = (
      <button type="button" onClick={createShare}>
        <FormattedMessage id="shared-itinerary-create-link" defaultMessage="Create share link" />
      </button>
    );
  } else if (result.status === 'creating') {
    shareControls = (
      <p role="status" aria-busy="true">
        <FormattedMessage id="shared-itinerary-creating" defaultMessage="Creating share link..." />
      </p>
    );
  } else {
    shareControls = (
      <>
        <label>
          <span>
            <FormattedMessage
              id="shared-itinerary-link-label"
              defaultMessage="Shared itinerary link"
            />
          </span>
          <input
            type="url"
            readOnly
            value={result.url}
            onFocus={event => event.currentTarget.select()}
          />
        </label>
        <button type="button" onClick={copyShareUrl}>
          <FormattedMessage id="shared-itinerary-copy-link" defaultMessage="Copy link" />
        </button>
        {result.copied && (
          <p role="status">
            <FormattedMessage id="shared-itinerary-link-copied" defaultMessage="Link copied." />
          </p>
        )}
        {result.copyFailed && (
          <p role="alert">
            <FormattedMessage
              id="shared-itinerary-copy-failed"
              defaultMessage="Could not copy the link. Select and copy the link above."
            />
          </p>
        )}
      </>
    );
  }

  return (
    <div>
      {shareControls}
      {result?.status === 'error' && (
        <p role="alert">
          <FormattedMessage {...getCreateErrorMessage(result.code)} />
        </p>
      )}
    </div>
  );
}

ShareItineraryButton.propTypes = {
  itineraryRef: fragmentRefShape.isRequired,
  plan: PropTypes.shape({ searchDateTime: PropTypes.string }),
};
