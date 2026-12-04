import { useEffect, useRef, useState } from 'react';
import { GeodeticToEcef } from '../../../../shared/utils/geo-utils';
import { addAnalyticsEvent } from '../../../../shared/utils/analyticsUtils';
import {
  clearLatestNavigatorItinerary,
  getDialogState,
  getGeolocationState,
  getLatestNavigatorItinerary,
  setDialogState,
} from '../../../utils/localStorage';
import { usePositionActions } from '../../../hooks/PositionContext';
import { useItineraryContext } from '../context/ItineraryContext';
import { REDUCER_ACTION_TYPES } from '../context/useItineraryReducer';
import NaviContainer from './NaviContainer';
import NaviGeolocationInfoModal from './navigatorgeolocation/NaviGeolocationInfoModal';
import NavigatorIntroModal from './navigatorintro/NavigatorIntroModal';

const LOADSTATE = { UNSET: 'unset', LOADING: 'loading', DONE: 'done' };
const NO_FOCUS = { center: undefined, zoom: undefined, bounds: undefined };

/** Owns the user-started navigator session for planner and shared itineraries. */
export default function useNavigatorSession({
  mobileRef,
  mapFocus,
  getNavigatorParams,
  isRelevant,
  clearIrrelevant = true,
  returnToItineraryOnEnd = false,
  relayEnvironment,
  settings,
  mapLayerRef,
}) {
  const itineraryContext = useItineraryContext();
  const { startLocationWatch } = usePositionActions();
  const [naviMode, setNaviMode] = useState(false);
  const [introDismissed, setIntroDismissed] = useState(() => getDialogState('navi-intro'));
  const [permissionState, setPermissionState] = useState(LOADSTATE.UNSET);
  const [geolocationInfoOpen, setGeolocationInfoOpen] = useState(false);
  const sheetTimeout = useRef();
  const { setMapState, navigateMap, focusToLeg, focusToPoint, mwtRef } = mapFocus;

  const setNavigation = enabled => {
    clearTimeout(sheetTimeout.current);
    if (mobileRef.current) {
      sheetTimeout.current = setTimeout(
        () => mobileRef.current?.setBottomSheet(enabled ? 'bottom' : 'middle'),
        10,
      );
    }
    if (!enabled) {
      setMapState(NO_FOCUS);
      navigateMap();
      clearLatestNavigatorItinerary();
      setPermissionState(state => (state === LOADSTATE.LOADING ? LOADSTATE.UNSET : state));
      setGeolocationInfoOpen(false);
    }
    setNaviMode(enabled);
  };

  useEffect(() => {
    if (isRelevant(itineraryContext)) {
      setNavigation(true);
    } else if (clearIrrelevant) {
      clearLatestNavigatorItinerary();
    }
    return () => clearTimeout(sheetTimeout.current);
  }, []);

  useEffect(() => {
    if (permissionState !== LOADSTATE.LOADING) {
      return undefined;
    }
    const startTime = Date.now();
    const interval = setInterval(() => {
      if (getGeolocationState() !== 'prompt' || Date.now() - startTime > 30000) {
        clearInterval(interval);
        setPermissionState(LOADSTATE.DONE);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [permissionState]);

  useEffect(() => {
    if (
      permissionState === LOADSTATE.DONE &&
      introDismissed &&
      getLatestNavigatorItinerary().itinerary
    ) {
      setNavigation(true);
    }
  }, [permissionState, introDismissed]);

  const startNavigation = itinerary => {
    addAnalyticsEvent({ category: 'Itinerary', event: 'navigator', action: 'cta_click' });
    itineraryContext.dispatch({
      type: REDUCER_ACTION_TYPES.SET_ITINERARY_LEGS_AND_PARAMS,
      payload: {
        itinerary,
        params: {
          ...getNavigatorParams(),
          updatedAt: Date.now(),
          origin: GeodeticToEcef(itinerary.legs[0].from.lat, itinerary.legs[0].from.lon),
        },
      },
    });
    if (permissionState === LOADSTATE.DONE || !introDismissed) {
      setNavigation(true);
    } else {
      startLocationWatch();
      setPermissionState(LOADSTATE.LOADING);
    }
  };

  const dismissIntro = () => {
    setDialogState('navi-intro');
    setIntroDismissed(true);
    startLocationWatch();
    setPermissionState(LOADSTATE.LOADING);
  };
  const toggleGeolocationInfo = () => setGeolocationInfoOpen(open => !open);
  const naviContent = naviMode ? (
    <div>
      {!introDismissed || permissionState === LOADSTATE.LOADING ? (
        <>
          <NavigatorIntroModal
            isOpen
            onPrimaryClick={dismissIntro}
            onClose={() => setNavigation(false)}
            onOpenGeolocationInfo={toggleGeolocationInfo}
          />
          {geolocationInfoOpen && (
            <NaviGeolocationInfoModal isOpen onClose={toggleGeolocationInfo} />
          )}
        </>
      ) : (
        <NaviContainer
          focusToLeg={focusToLeg}
          focusToPoint={focusToPoint}
          relayEnvironment={relayEnvironment}
          setNavigation={setNavigation}
          onEnd={returnToItineraryOnEnd ? () => setNavigation(false) : undefined}
          mapRef={mwtRef.current}
          mapLayerRef={mapLayerRef}
          isNavigatorIntroDismissed={introDismissed}
          settings={settings}
        />
      )}
    </div>
  ) : null;

  return {
    naviMode,
    startNavigation,
    setNavigation,
    naviContent,
    explicitItinerary: naviMode ? itineraryContext.itinerary : undefined,
  };
}
