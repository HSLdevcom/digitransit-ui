import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'found';
import { DateTime } from 'luxon';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { useRelayEnvironment } from 'react-relay';
import { Check, Icon, Upload } from '@hsl-fi/icons';
import { Button, FlexRow, Text } from '@hsl-fi/layout-primitives';
import { getIntermediatePlaces, otpToLocation } from '../../../shared/utils/otpStrings';
import { SHARED_ITINERARY_PATH } from '../../../shared/utils/path';
import { createSharedItinerary } from '../../data/sharedItineraryApi';
import { useConfigContext } from '../../hooks/ConfigContext';
import { useBreakpoint } from '../../hooks/BreakpointContext';
import { hslfiLocale } from '../../utils/hslfiLocale';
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
  if (error?.code === 'invalid_snapshot' || error?.code === 'payload_too_large') {
    return error.code;
  }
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
      return 'shared-itinerary-invalid-snapshot';
    case 'rate_limited':
      return 'shared-itinerary-rate-limited';
    case 'payload_too_large':
      return 'shared-itinerary-payload-too-large';
    case 'store_unavailable':
      return 'shared-itinerary-store-unavailable';
    default:
      return 'shared-itinerary-create-failed';
  }
}

class ShareCreationError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

function toBlob(url) {
  return new Blob([url], { type: 'text/plain' });
}

function ShareItineraryButtonContent({ itineraryRef, plan, relayEnvironment, shareUrl }) {
  const intl = useIntl();
  const { match, router } = useRouter();
  const { timeZone } = useConfigContext();
  const breakpoint = useBreakpoint();
  const [result, setResult] = useState({ status: 'idle' });
  const requestRef = useRef(null);
  const selectionRef = useRef(0);
  const urlRef = useRef(shareUrl || null);
  const createPromiseRef = useRef(null);
  const actionRef = useRef(false);
  const linkInputRef = useRef(null);

  useEffect(() => {
    const selection = selectionRef.current + 1;
    selectionRef.current = selection;
    requestRef.current?.abort();
    requestRef.current = null;
    urlRef.current = shareUrl || null;
    createPromiseRef.current = null;
    actionRef.current = false;
    setResult({ status: 'idle' });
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
    shareUrl,
    timeZone,
  ]);

  useEffect(() => {
    if (result.status === 'delivery-error') {
      linkInputRef.current?.focus();
    }
  }, [result]);

  function getShareUrl() {
    if (urlRef.current) {
      return Promise.resolve(urlRef.current);
    }
    if (createPromiseRef.current) {
      return createPromiseRef.current;
    }

    const selection = selectionRef.current;
    const controller = new AbortController();
    requestRef.current = controller;
    setResult({ status: 'creating' });
    const createPromise = (async () => {
      try {
        const snapshot = readSharedItinerary(
          relayEnvironment,
          itineraryRef,
          getSnapshotInputs(match, plan, timeZone),
        );
        if (!snapshot.ok) {
          throw new ShareCreationError(
            snapshot.error === 'payload_too_large' ? snapshot.error : 'invalid_snapshot',
          );
        }

        const { id } = await createSharedItinerary(snapshot.value, {
          timeZone,
          signal: controller.signal,
        });
        if (controller.signal.aborted || selectionRef.current !== selection) {
          throw new ShareCreationError('create_failed');
        }

        const url = new URL(
          router.createHref({ pathname: SHARED_ITINERARY_PATH }),
          window.location.origin,
        );
        url.searchParams.set('journey', id);
        urlRef.current = url.href;
        return url.href;
      } catch (error) {
        const createError =
          error instanceof ShareCreationError
            ? error
            : new ShareCreationError(getCreateErrorCode(error));
        if (!controller.signal.aborted && selectionRef.current === selection) {
          setResult({ status: 'error', code: createError.code });
        }
        throw createError;
      }
    })();
    createPromiseRef.current = createPromise;
    createPromise.then(
      () => {
        if (requestRef.current === controller) {
          requestRef.current = null;
        }
        if (createPromiseRef.current === createPromise) {
          createPromiseRef.current = null;
        }
      },
      () => {
        if (requestRef.current === controller) {
          requestRef.current = null;
        }
        if (createPromiseRef.current === createPromise) {
          createPromiseRef.current = null;
        }
      },
    );
    return createPromise;
  }

  async function completeClipboardDelivery(urlPromise, writePromise, contentPromise, selection) {
    try {
      const [creation, delivery, content] = await Promise.allSettled([
        urlPromise,
        writePromise,
        contentPromise,
      ]);
      if (creation.status === 'rejected') {
        throw creation.reason;
      }
      if (delivery.status === 'rejected') {
        throw delivery.reason;
      }
      if (content.status === 'rejected') {
        throw content.reason;
      }
      if (selectionRef.current === selection) {
        setResult({ status: 'delivered', url: creation.value });
      }
    } catch (error) {
      if (!(error instanceof ShareCreationError) && selectionRef.current === selection) {
        setResult({ status: 'delivery-error', url: urlRef.current });
      }
    } finally {
      if (selectionRef.current === selection) {
        actionRef.current = false;
      }
    }
  }

  function startClipboardDelivery(urlPromise, selection) {
    let writePromise;
    let contentPromise = urlPromise;
    try {
      if (typeof ClipboardItem === 'function' && navigator.clipboard?.write) {
        contentPromise = urlPromise.then(toBlob);
        writePromise = navigator.clipboard.write([
          new ClipboardItem({ 'text/plain': contentPromise }),
        ]);
      } else {
        writePromise = (async () => {
          const url = await urlPromise;
          if (!navigator.clipboard?.writeText) {
            throw new Error('Clipboard API unavailable');
          }
          await navigator.clipboard.writeText(url);
        })();
      }
    } catch (error) {
      writePromise = Promise.reject(error);
    }
    completeClipboardDelivery(urlPromise, writePromise, contentPromise, selection);
  }

  function canShareUrl(url) {
    if (breakpoint === 'large' || typeof navigator.share !== 'function') {
      return false;
    }
    try {
      return navigator.canShare?.({ url }) !== false;
    } catch {
      return false;
    }
  }

  async function startShare(url, selection) {
    let sharePromise;
    try {
      sharePromise = Promise.resolve(navigator.share({ url }));
    } catch (error) {
      sharePromise = Promise.reject(error);
    }
    try {
      await sharePromise;
      if (selectionRef.current === selection) {
        setResult({ status: 'delivered', url });
      }
    } catch (error) {
      if (selectionRef.current === selection) {
        if (error?.name === 'AbortError') {
          setResult({ status: 'idle' });
        } else if (error?.name === 'NotAllowedError') {
          setResult({ status: 'needs-tap', url });
        } else {
          setResult({ status: 'delivery-error', url });
        }
      }
    } finally {
      if (selectionRef.current === selection) {
        actionRef.current = false;
      }
    }
  }

  async function shareAfterCreation(urlPromise, selection) {
    try {
      const url = await urlPromise;
      if (selectionRef.current !== selection) {
        return;
      }
      if (canShareUrl(url)) {
        startShare(url, selection);
      } else {
        startClipboardDelivery(Promise.resolve(url), selection);
      }
    } catch (error) {
      if (!(error instanceof ShareCreationError) && selectionRef.current === selection) {
        setResult({ status: 'delivery-error', url: urlRef.current });
      }
      if (selectionRef.current === selection) {
        actionRef.current = false;
      }
    }
  }

  const handleClick = () => {
    if (actionRef.current || result.status === 'creating') {
      return;
    }

    const selection = selectionRef.current;
    actionRef.current = true;
    const cachedUrl = urlRef.current;
    if (cachedUrl && canShareUrl(cachedUrl)) {
      startShare(cachedUrl, selection);
      return;
    }

    const urlPromise = cachedUrl ? Promise.resolve(cachedUrl) : getShareUrl();
    if (breakpoint === 'large' || typeof navigator.share !== 'function') {
      startClipboardDelivery(urlPromise, selection);
    } else {
      shareAfterCreation(urlPromise, selection);
    }
  };

  const isCreating = result.status === 'creating';
  const isDelivered = result.status === 'delivered';
  const isShowingLink = result.status === 'delivery-error';
  const buttonLabel = intl.formatMessage({
    id: isDelivered ? 'share-journey-link-copied' : 'share-journey',
  });
  let statusMessage = '';
  if (isDelivered) {
    statusMessage = buttonLabel;
  } else if (result.status === 'needs-tap') {
    statusMessage = intl.formatMessage({ id: 'share-journey-link-ready' });
  } else if (isShowingLink) {
    statusMessage = intl.formatMessage({ id: 'share-journey-copy-manually' });
  } else if (result.status === 'error') {
    statusMessage = intl.formatMessage({ id: getCreateErrorMessage(result.code) });
  }

  return (
    <div>
      <Button
        type="button"
        size="s"
        variant="secondary"
        expand
        lang={hslfiLocale}
        isLoading={isCreating}
        onClick={handleClick}
      >
        {isDelivered ? (
          <FlexRow alignItems="center" gap="xs">
            <Icon icon={Check} color="success" size="s" />
            <Text as="span" color="success">
              {buttonLabel}
            </Text>
          </FlexRow>
        ) : (
          <FlexRow alignItems="center" gap="xs">
            <Icon icon={Upload} size="s" color="accent" />
            {buttonLabel}
          </FlexRow>
        )}
      </Button>
      {/* TODO the shown link should be moved to parent so that it may occupy available space better and not be constrained by the limits set by ShareItineraryButton */}
      {isShowingLink && (
        <label>
          {intl.formatMessage({ id: 'shared-itinerary-link-label' })}
          <input
            ref={linkInputRef}
            type="url"
            readOnly
            value={result.url || ''}
            onFocus={event => event.currentTarget.select()}
          />
        </label>
      )}
      <div role="status" className={isDelivered ? 'sr-only' : undefined}>
        {statusMessage}
      </div>
    </div>
  );
}

ShareItineraryButtonContent.propTypes = {
  itineraryRef: fragmentRefShape,
  plan: PropTypes.shape({ searchDateTime: PropTypes.string }),
  relayEnvironment: PropTypes.shape({ lookup: PropTypes.func.isRequired }),
  shareUrl: PropTypes.string,
};

function PlannerShareItineraryButton({ itineraryRef, plan }) {
  const relayEnvironment = useRelayEnvironment();

  return (
    <ShareItineraryButtonContent
      itineraryRef={itineraryRef}
      plan={plan}
      relayEnvironment={relayEnvironment}
    />
  );
}

PlannerShareItineraryButton.propTypes = {
  itineraryRef: fragmentRefShape.isRequired,
  plan: PropTypes.shape({ searchDateTime: PropTypes.string }),
};

export default function ShareItineraryButton({ itineraryRef, plan, shareUrl }) {
  return shareUrl ? (
    <ShareItineraryButtonContent shareUrl={shareUrl} />
  ) : (
    <PlannerShareItineraryButton itineraryRef={itineraryRef} plan={plan} />
  );
}

ShareItineraryButton.propTypes = {
  itineraryRef: fragmentRefShape,
  plan: PropTypes.shape({ searchDateTime: PropTypes.string }),
  shareUrl: PropTypes.string,
};
