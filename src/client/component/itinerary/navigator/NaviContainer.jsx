import PropTypes from 'prop-types';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useRouter } from 'found';
import { relayShape } from '../../../utils/shapes';
import { useMessages } from '../../../hooks/MessageContext';
import { useRealTimeInformation } from '../../../hooks/RealTimeInformationContext';
import { usePosition, usePositionActions } from '../../../hooks/PositionContext';
import { addAnalyticsEvent } from '../../../../shared/utils/analyticsUtils';
import { legTime, legTimeStr } from '../../../utils/legUtils';
import { useItineraryContext } from '../context/ItineraryContext';
import { useRealtimeLegs } from './hooks/useRealtimeLegs';
import NaviBottom from './NaviBottom';
import NaviCardContainer from './NaviCardContainer';
import NavigatorOutroModal from './navigatoroutro/NavigatorOutroModal';
import NaviStarter from './NaviStarter';
import { DESTINATION_RADIUS, summaryString } from './NaviUtils';

const ADDITIONAL_ARRIVAL_TIME = 30000; // 30 s
const LEGLOG = false;
const TOPBAR_PADDING = 8; // pixels
const START_BUFFER = 120000; // 2 min in ms

export default function NaviContainer({
  focusToLeg,
  focusToPoint,
  relayEnvironment,
  setNavigation,
  onEnd,
  isNavigatorIntroDismissed = false,
  mapRef,
  mapLayerRef,
  settings,
  sharedFareResult,
}) {
  const { router } = useRouter();
  const locationState = usePosition();
  const { startLocationWatch, stopLocationWatch } = usePositionActions();
  const hasPosition = useRef(false);
  const prevPos = useRef(undefined);
  const posFrozen = useRef(0);
  const restartTimeout = useRef(undefined);
  const [starterReady, setStarterReady] = useState(false);
  const [containerTopPosition, setContainerTopPosition] = useState(0);

  let position = locationState;
  if (!position.hasLocation) {
    position = null;
  } else {
    hasPosition.current = true;
  }
  const { vehicles } = useRealTimeInformation();

  const { itinerary, params } = useItineraryContext();

  // Subscribing here forces NaviContainer to re-render whenever the message
  // bar's content changes, so that layout-dependent values such as
  // containerTopPosition (derived from mapLayerRef's bounding rect) get
  // recomputed. The actual measurement happens in a layout effect below,
  // since the DOM only reflects the message bar's new height after this
  // render has committed.
  useMessages();

  // Reading mapLayerRef's bounding rect during render would return a stale
  // value: React runs all render functions of components re-rendering in
  // the same batch (e.g. NaviContainer and MessageBar, both subscribed to
  // the same message context) before committing any of their DOM changes.
  // useLayoutEffect runs after the DOM has been committed but before the
  // browser paints, so it always measures the up-to-date layout and avoids
  // any visible flicker or overlap.
  useLayoutEffect(() => {
    const top = mapLayerRef?.current?.getBoundingClientRect().top;
    if (top !== undefined) {
      setContainerTopPosition(top + TOPBAR_PADDING);
    }
  });

  // TODO disable after testing
  const simulateTransferProblem = LEGLOG && settings.bikeSpeed > 8;

  const {
    tailLength,
    firstLeg,
    lastLeg,
    previousLeg,
    currentLeg,
    nextLeg,
    startItinerary,
    loading,
  } = useRealtimeLegs(relayEnvironment, position, vehicles, simulateTransferProblem);

  useEffect(() => {
    setTimeout(() => mapRef?.enableMapTracking(), 10); // try always, shows annoying notifier
  }, [mapRef, hasPosition.current]);

  useEffect(() => () => clearTimeout(restartTimeout.current), []);

  useEffect(() => {
    if (position && prevPos.current) {
      if (prevPos.current.lat === position.lat && prevPos.current.lon === position.lon) {
        posFrozen.current += 1;
        if (posFrozen.current === 3) {
          stopLocationWatch();
          restartTimeout.current = setTimeout(() => startLocationWatch(), 10);
        }
      } else {
        posFrozen.current = 0;
      }
    }
    prevPos.current = position;
  }, [params.updatedAt]);

  useEffect(() => {
    if (firstLeg && !starterReady) {
      if (params.updatedAt > legTime(firstLeg.start) - START_BUFFER) {
        startItinerary(Date.now() - 1);
      }
      setStarterReady(true);
    }
  }, [firstLeg]);

  if (loading || !starterReady) {
    return null;
  }

  const arrivalTime = legTime(lastLeg.end);
  const isDestinationReached =
    (currentLeg === lastLeg || params.updatedAt > arrivalTime) &&
    position &&
    tailLength <= DESTINATION_RADIUS;
  const arrivalMargin = position ? 10 * ADDITIONAL_ARRIVAL_TIME : ADDITIONAL_ARRIVAL_TIME;
  const isPastExpectedArrival = params.updatedAt > arrivalTime + arrivalMargin;
  const isJourneyCompleted = isDestinationReached || isPastExpectedArrival;

  if (LEGLOG) {
    // eslint-disable-next-line no-console
    console.log(
      ...summaryString(itinerary.legs, params.updatedAt, previousLeg, currentLeg, nextLeg),
    );
  }

  const isPastStart = params.updatedAt >= legTime(firstLeg.start) || !!firstLeg.forceStart;
  const withCurrentFares = leg =>
    sharedFareResult
      ? {
          ...leg,
          fareProducts:
            sharedFareResult.status === 'ready'
              ? sharedFareResult.faresByLegId.get(leg.legId) || []
              : [],
        }
      : leg;

  const handleNavigatorEndClick = () => {
    addAnalyticsEvent({
      category: 'Itinerary',
      event: 'navigator',
      action: 'navigation_end_manual',
    });
    if (onEnd) {
      onEnd();
    } else {
      router.push('/');
    }
  };

  return (
    <>
      <NaviStarter
        containerTopPosition={containerTopPosition}
        time={legTimeStr(firstLeg.start)}
        startItinerary={startItinerary}
        isPastStart={isPastStart}
      />
      {isPastStart && (
        <NaviCardContainer
          legs={itinerary.legs}
          focusToLeg={position ? null : focusToLeg}
          focusToPoint={focusToPoint}
          time={params.updatedAt}
          position={position}
          tailLength={tailLength}
          currentLeg={params.updatedAt > arrivalTime ? previousLeg : currentLeg}
          nextLeg={nextLeg && withCurrentFares(nextLeg)}
          firstLeg={firstLeg}
          lastLeg={lastLeg}
          isJourneyCompleted={isJourneyCompleted}
          previousLeg={previousLeg}
          containerTopPosition={containerTopPosition}
          settings={settings}
          destination={params.to}
        />
      )}
      {isJourneyCompleted && isNavigatorIntroDismissed && (
        <NavigatorOutroModal destination={lastLeg.to.name} onClose={handleNavigatorEndClick} />
      )}
      {!isJourneyCompleted && (
        <NaviBottom
          setNavigation={setNavigation}
          arrival={arrivalTime}
          time={params.updatedAt}
          legs={itinerary.legs.map(withCurrentFares)}
          sharedFareStatus={sharedFareResult?.status}
        />
      )}
    </>
  );
}

NaviContainer.propTypes = {
  focusToLeg: PropTypes.func.isRequired,
  focusToPoint: PropTypes.func.isRequired,
  relayEnvironment: relayShape.isRequired,
  setNavigation: PropTypes.func.isRequired,
  onEnd: PropTypes.func,
  isNavigatorIntroDismissed: PropTypes.bool,
  mapRef: PropTypes.shape({ enableMapTracking: PropTypes.func }),
  mapLayerRef: PropTypes.shape({
    current: PropTypes.shape({ getBoundingClientRect: PropTypes.func }),
  }).isRequired,
  settings: PropTypes.shape({ bikeSpeed: PropTypes.number, minTransferTime: PropTypes.number })
    .isRequired,
  sharedFareResult: PropTypes.shape({
    status: PropTypes.oneOf(['loading', 'ready', 'unavailable']).isRequired,
    faresByLegId: PropTypes.instanceOf(Map),
  }),
};
