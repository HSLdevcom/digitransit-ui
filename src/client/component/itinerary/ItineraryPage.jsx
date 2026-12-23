/* eslint-disable no-nested-ternary */
import isEmpty from 'lodash/isEmpty';
import isEqual from 'lodash/isEqual';
import polyline from 'polyline-encoded';
import PropTypes from 'prop-types';
import { cloneElement, useEffect, useContext, useMemo, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { fetchQuery, ReactRelayContext } from 'react-relay';
import { useRouter } from 'found';
import { useBreakpoint } from '../../hooks/BreakpointContext';
import { useRealTimeActions } from '../../hooks/RealTimeInformationContext';
import { saveFutureRoute } from '../../utils/storeUtils';
import { saveSearch } from '../../data/SearchHistory';
import { TransportMode } from '../../../shared/utils/constants';
import {
  clearLatestNavigatorItinerary,
  getDialogState,
  getGeolocationState,
  getLatestNavigatorItinerary,
  setDialogState,
} from '../../utils/localStorage';
import { addAnalyticsEvent } from '../../../shared/utils/analyticsUtils';
import { getWeatherData } from '../../utils/apiUtils';
import { isIOS } from '../../../shared/utils/browser';
import { boundWithMinimumArea, GeodeticToEcef } from '../../../shared/utils/geo-utils';
import {
  getIntermediatePlaces,
  otpToLocation,
  parseLatLon,
} from '../../../shared/utils/otpStrings';
import { getItineraryPagePath, streetHash } from '../../../shared/utils/path';
import { getPlanParams, getSettings, planQueryNeeded, PLANTYPE } from '../../utils/planParamUtil';
import { epochToTime } from '../../utils/timeUtils';
import { getMapLayerOptions } from '../../utils/mapLayerUtils';
import { getAllNetworksOfType } from '../../../shared/utils/vehicleRentalUtils';
import { isPersonalizationEnabled } from '../../utils/modeUtils';
import {
  useFavouriteActions,
  useFavouriteStatus,
  useFavourites,
  usePersonalizationPreferences,
} from '../../hooks/FavouriteContext';
import { STATUS_FETCHING_OR_UPDATING, getFavouriteRouteGtfsIds } from '../../data/FavouriteData';
import DesktopView from '../DesktopView';
import Loading from '../Loading';
import MobileView from '../MobileView';
import ItineraryPageMap from '../map/ItineraryPageMap';
import AlternativeItineraryBar from './AlternativeItineraryBar';
import CustomizeSearch from './customizesearch/CustomizeSearch';
import { spinnerPosition } from './ItineraryList';
import ItineraryListContainer from './ItineraryListContainer';
import ItineraryPageControls from './ItineraryPageControls';
import {
  addBikeStationMapForRentalVehicleItineraries,
  checkDayNight,
  filterItinerariesByFeedId,
  filterItinerariesByRouteType,
  filterWalk,
  getBounds,
  getRentalStationsToHideOnMap,
  getSelectedItineraryIndex,
  getSortedEdges,
  getTopics,
  isEqualItineraries,
  isStoredItineraryRelevant,
  mergeBikeTransitPlans,
  mergeExternalFlexPlan,
  mergeScooterTransitPlan,
  mergeInternalFlexPlan,
  mergeTaxiZonePlan,
  parseCarTransitPlan,
  quitIteration,
  removeDuplicateEdges,
  reportError,
  filterScooterEdges,
  setCurrentTimeToURL,
  settingsLimitRouting,
  sortAndMergeExternalPlans,
  stopClient,
  updateClient,
  rateItineraries,
  applyFeedback,
  hasModeWeights,
  getPersonalizedEdges,
} from './ItineraryPageUtils';
import ItineraryTabs from './ItineraryTabs';
import { ItineraryContextProvider, useItineraryContext } from './context/ItineraryContext';
import { REDUCER_ACTION_TYPES } from './context/useItineraryReducer';
import NaviContainer from './navigator/NaviContainer';
import NaviGeolocationInfoModal from './navigator/navigatorgeolocation/NaviGeolocationInfoModal';
import NavigatorIntroModal from './navigator/navigatorintro/NavigatorIntroModal';
import { planConnection } from './queries/PlanConnection';
import { hasTaxiLegs, isCallAgencyLeg } from '../../utils/legUtils';
import { useConfigContext } from '../../hooks/ConfigContext';
import { useMapLayers } from '../../hooks/MapLayerContext';
import { usePositionActions } from '../../hooks/PositionContext';
import SrMessage from '../SrMessage';

const MAX_QUERY_COUNT = 4; // number of attempts to collect enough itineraries

const streetHashes = [
  streetHash.walk,
  streetHash.bike,
  streetHash.bikeAndVehicle,
  streetHash.car,
  streetHash.carAndVehicle,
  streetHash.parkAndRide,
];
const altTransitHash = [
  streetHash.bikeAndVehicle,
  streetHash.carAndVehicle,
  streetHash.parkAndRide,
];
const noTransitHash = [streetHash.walk, streetHash.bike, streetHash.car];

const LOADSTATE = { UNSET: 'unset', LOADING: 'loading', DONE: 'done' };

const showVehiclesThresholdMinutes = 720;

const emptyState = {
  earlierEdges: [],
  laterEdges: [],
  plan: {},
  separator2: undefined,
  separator1: undefined,
  error: undefined,
  topNote: undefined,
  bottomNote: undefined,
  loading: LOADSTATE.DONE,
  startCursor: undefined,
  endCursor: undefined,
};

// Factory function (not a constant) so every call produces a new object reference,
// preventing React from bailing out on setState when the previous state was also emptyPlan.
const emptyPlan = () => ({ plan: {}, loading: LOADSTATE.DONE });
const unset = { plan: {}, loading: LOADSTATE.UNSET };

const noFocus = { center: undefined, zoom: undefined, bounds: undefined };

const DEFAULT_LAYER_OPTIONS = getMapLayerOptions({
  lockedMapLayers: ['vehicles', 'citybike', 'stop'],
  selectedMapLayers: ['vehicles'],
});

function ItineraryPageContent(props) {
  const realTime = useRealTimeActions();
  const { match: routerMatch, router } = useRouter();
  const { environment: relayEnvironment } = useContext(ReactRelayContext);
  const breakpoint = useBreakpoint();
  // found's useRouter() exposes the globally current match. While navigating
  // away to an unrelated, paramless route (e.g. the embedded search generator
  // from MainMenu), the router context can update to the new route's match
  // before this component actually unmounts, so match.params/match.location
  // can momentarily describe a completely different, non-itinerary route.
  // Keep rendering the last known-good itinerary match in that case instead
  // of crashing on missing from/to - this component is being torn down
  // anyway and will unmount on the next render.
  const lastValidMatchRef = useRef(routerMatch);
  if (routerMatch.params.from && routerMatch.params.to) {
    lastValidMatchRef.current = routerMatch;
  }
  const match = lastValidMatchRef.current;
  const config = useConfigContext();
  const { mapLayers } = useMapLayers({ notThese: ['stop', 'citybike', 'vehicles', 'scooter'] });
  const favouriteRoutes = getFavouriteRouteGtfsIds(useFavourites());
  const defaultMapLayerOptions = DEFAULT_LAYER_OPTIONS;
  const intl = useIntl();
  const headerRef = useRef(null);
  const mwtRef = useRef();
  const mobileRef = useRef();
  const ariaRef = useRef('summary-page.title');
  const ariaValuesRef = useRef(undefined);
  const mapLayerRef = useRef();
  const { savePersonalizationPreferences } = useFavouriteActions();
  const { startLocationWatch } = usePositionActions();
  const personalizationPreferences = usePersonalizationPreferences();
  const weights = useRef(personalizationPreferences.weights || {});
  // personalization weights may still be loading (e.g. fetched from the
  // favourites backend) when this component mounts; hydrate the ref once
  // real data arrives, but only until then, so in-session feedback isn't
  // overwritten by a late-arriving fetch.
  const weightsHydratedRef = useRef(!!Object.keys(personalizationPreferences.weights || {}).length);
  useEffect(() => {
    const preferenceWeights = personalizationPreferences.weights || {};
    if (!weightsHydratedRef.current && Object.keys(preferenceWeights).length) {
      weights.current = preferenceWeights;
      weightsHydratedRef.current = true;
    }
  }, [personalizationPreferences]);
  const recommendedItinerary = useRef(-1);
  const searchGeneration = useRef(0);
  const activePlanRequests = useRef(new Set());

  const [mainState, setMainState] = useState({ ...emptyState, loading: LOADSTATE.UNSET });
  // latest committed state for use after awaits, where closure values are stale
  const mainStateRef = useRef(mainState);
  mainStateRef.current = mainState;
  const [combinedMainState, setCombinedMainState] = useState(emptyPlan);
  const [relaxMainState, setRelaxMainState] = useState(emptyPlan);
  const [relaxScooterState, setRelaxScooterState] = useState(emptyPlan);
  const [relaxExternalFlexState, setRelaxExternalFlexState] = useState(emptyPlan);
  const [combinedExternalRelaxState, setCombinedExternalRelaxState] = useState(emptyPlan);
  const [scooterState, setScooterState] = useState(unset);
  const [externalFlexState, setExternalFlexState] = useState(unset);
  const [internalFlexState, setInternalFlexState] = useState(unset);
  const [taxiZoneState, setTaxiZoneState] = useState(unset);
  const [personalizedState, setPersonalizedState] = useState(unset);
  const [isNavigatorIntroDismissed, setNavigatorIntroDismissed] = useState(
    getDialogState('navi-intro'),
  );
  const [locationPermissionsLoadState, setLocationPermissionsLoadState] = useState(LOADSTATE.UNSET);
  const [isGeolocationInfoOpen, setGeolocationInfoOpen] = useState(false);

  const altStates = {
    [PLANTYPE.WALK]: useState(unset),
    [PLANTYPE.BIKE]: useState(unset),
    [PLANTYPE.CAR]: useState(unset),
    [PLANTYPE.BIKEPARK]: useState(unset),
    [PLANTYPE.BIKETRANSIT]: useState(unset),
    [PLANTYPE.PARKANDRIDE]: useState(unset),
    [PLANTYPE.CARTRANSIT]: useState(unset),
  };
  // combination of bikePark and bikeTransit
  const [bikePublicState, setBikePublicState] = useState({ plan: {} });
  // combination of direct car routing and cars with transit
  const [carPublicState, setCarPublicState] = useState({ plan: {} });

  const [settingsState, setSettingsState] = useState({ settingsOpen: false, settingsChanged: 0 });
  const [weatherState, setWeatherState] = useState({ loading: false });
  const [topicsState, setTopicsState] = useState(null);
  const [mapState, setMapState] = useState({});
  const [naviMode, setNaviMode] = useState(false);
  const [feedback, setFeedback] = useState({}); // boolean map, key = itinerary index

  const itineraryContext = useItineraryContext();

  const { params, location } = match;
  const { hash, secondHash } = params;
  const { query } = location;
  const detailView = altTransitHash.includes(hash) ? secondHash : hash;
  const settings = getSettings(config);
  const personalization = isPersonalizationEnabled(config, settings);

  // Itineraries are rated with the personalization weights, so the first
  // rating waits until the initial favourites load has finished. Later
  // favourite updates (e.g. saving feedback) must not re-trigger rating.
  const favouriteStatus = useFavouriteStatus();
  const [favouritesReady, setFavouritesReady] = useState(
    favouriteStatus !== STATUS_FETCHING_OR_UPDATING,
  );
  useEffect(() => {
    if (favouriteStatus !== STATUS_FETCHING_OR_UPDATING) {
      setFavouritesReady(true);
    }
  }, [favouriteStatus]);
  const ratingReady = !personalization || favouritesReady;

  function altLoading() {
    return Object.values(altStates).some(st => st[0].loading === LOADSTATE.LOADING);
  }

  function altLoadingDone() {
    return Object.values(altStates).every(st => st[0].loading === LOADSTATE.DONE);
  }

  function stopClientAndUpdateTopics() {
    stopClient(realTime);
    setTopicsState(null);
  }

  function shiftFeedback(shift) {
    /* shift existing personalization feedback */
    const shiftedFeedback = {};
    Object.keys(feedback).forEach(k => {
      shiftedFeedback[parseInt(k, 10) + shift] = feedback[k];
    });
    setFeedback(shiftedFeedback);
    recommendedItinerary.current += shift;
  }

  const focusToHeader = () => {
    setTimeout(() => {
      if (headerRef.current) {
        headerRef.current.focus();
      }
    }, 500);
  };

  const selectStreetMode = newStreetMode => {
    addAnalyticsEvent({
      category: 'Itinerary',
      action: 'OpenItineraryDetailsWithMode',
      name: newStreetMode,
    });
    const newLocationState = {
      ...location,
      state: { ...location.state, selectedItineraryIndex: 0 },
    };
    const basePath = getItineraryPagePath(params.from, params.to);
    let pagePath = basePath;
    if (newStreetMode) {
      pagePath = `${pagePath}/${newStreetMode}`;
    }
    newLocationState.pathname = basePath;
    router.replace(newLocationState);
    newLocationState.pathname = pagePath;
    router.push(newLocationState);
  };

  const resetItineraryPageSelection = () => {
    if (location.state?.selectedItineraryIndex) {
      router.replace({ ...location, state: { ...location.state, selectedItineraryIndex: 0 } });
    }
  };

  function findDefaultPlan() {
    if (!filterWalk(combinedMainState.plan?.edges).length && !settingsState.settingsChanged) {
      // Note: plan and scooter plan are merged, but relaxed ones are not
      // because a relaxed scooter search is performed separately
      // and shown only if basic relaxed search finds no journeys.
      if (relaxMainState.plan?.edges?.length > 0) {
        return relaxMainState.plan;
      }
      if (combinedExternalRelaxState.plan?.edges?.length > 0) {
        return combinedExternalRelaxState.plan;
      }
    }
    return combinedMainState.plan;
  }

  function mapHashToPlan() {
    switch (hash) {
      case streetHash.walk:
        return altStates[PLANTYPE.WALK][0].plan;
      case streetHash.bike:
        return altStates[PLANTYPE.BIKE][0].plan;
      case streetHash.car:
        return altStates[PLANTYPE.CAR][0].plan;
      case streetHash.bikeAndVehicle:
        return bikePublicState.plan;
      case streetHash.carAndVehicle:
        return carPublicState.plan;
      case streetHash.parkAndRide:
        return altStates[PLANTYPE.PARKANDRIDE][0].plan;
      default:
        return findDefaultPlan();
    }
  }

  function makeWeatherQuery() {
    const from = otpToLocation(params.from);
    const time = query.time ? query.time * 1000 : Date.now();
    setWeatherState({ ...weatherState, loading: true });
    const newState = { loading: false, weatherData: undefined };
    getWeatherData(config.URL.WEATHER_DATA, time, from.lat, from.lon)
      .then(res => {
        if (Array.isArray(res) && res.length === 3) {
          const temperature = Number(res[0].ParameterValue);
          const windSpeed = Number(res[1].ParameterValue);
          const iconIndex = parseInt(res[2].ParameterValue, 10);
          if (!Number.isNaN(temperature) && !Number.isNaN(windSpeed) && !Number.isNaN(iconIndex)) {
            newState.weatherData = {
              temperature,
              windSpeed,
              // Icon spec: www.ilmatieteenlaitos.fi/latauspalvelun-pikaohje -> Sääsymbolien selitykset ennusteissa
              iconId: checkDayNight(iconIndex, time, from.lat, from.lon),
              time: epochToTime(time, config),
            };
          }
        }
        setWeatherState(newState);
      })
      .catch(() => {
        setWeatherState(newState);
      });
  }

  // Resolves with the query result, or null if cancelled via cancelPlanRequests
  function fetchPlan(planParams) {
    return new Promise((resolve, reject) => {
      const request = {};
      const finish = () => activePlanRequests.current.delete(request);
      request.cancel = () => {
        finish();
        // unsubscribing aborts the underlying fetch
        request.subscription?.unsubscribe();
        resolve(null);
      };
      activePlanRequests.current.add(request);
      fetchQuery(relayEnvironment, planConnection, planParams, { force: true }).subscribe({
        start: subscription => {
          request.subscription = subscription;
        },
        next: data => resolve(data),
        error: error => {
          finish();
          reject(error);
        },
        complete: () => {
          finish();
          resolve(null);
        },
      });
    });
  }

  function cancelPlanRequests() {
    [...activePlanRequests.current].forEach(request => request.cancel());
  }

  async function iterateQuery(planParams, reps) {
    const generation = searchGeneration.current;
    let plan;
    const trials = reps || (planParams.modes.directOnly ? 1 : MAX_QUERY_COUNT);
    const arriveBy = !!planParams.datetime.latestArrival;
    const startTime = Date.now();
    for (let i = 0; i < trials; i++) {
      // Cancelling covers only requests in flight, so don't start a new one
      // when the search was superseded between iterations.
      if (generation !== searchGeneration.current) {
        return null;
      }
      let result;
      try {
        // eslint-disable-next-line no-await-in-loop
        result = await fetchPlan(planParams);
      } catch (error) {
        if (generation !== searchGeneration.current) {
          return null;
        }
        throw error;
      }
      // A null plan tells callers to ignore superseded searches, including pagination.
      if (generation !== searchGeneration.current) {
        return null;
      }
      if (!plan) {
        plan = result.plan;
      } else if (arriveBy) {
        plan = {
          ...plan,
          pageInfo: { ...plan.pageInfo, startCursor: result.plan.pageInfo.startCursor },
          edges: plan.edges.concat(result.plan.edges),
        };
      } else {
        plan = {
          ...plan,
          pageInfo: { ...plan.pageInfo, endCursor: result.plan.pageInfo.endCursor },
          edges: plan.edges.concat(result.plan.edges),
        };
      }
      if (quitIteration(plan, result.plan, planParams, startTime)) {
        break;
      }
      if (arriveBy) {
        if (!plan.pageInfo.startCursor) {
          break;
        }
        planParams.before = plan.pageInfo.startCursor; // eslint-disable-line no-param-reassign
        planParams.last = planParams.numItineraries - plan.edges.length; // eslint-disable-line no-param-reassign
      } else {
        if (!plan.pageInfo.endCursor) {
          break;
        }
        planParams.after = plan.pageInfo.endCursor; // eslint-disable-line no-param-reassign
        planParams.first = planParams.numItineraries - plan.edges.length; // eslint-disable-line no-param-reassign
      }
    }
    return plan;
  }

  async function makeAltQuery(planType) {
    const altState = altStates[planType];
    if (!planQueryNeeded(config, match, planType)) {
      altState[1](emptyPlan);
      return;
    }
    altState[1]({ loading: LOADSTATE.LOADING });
    const planParams = getPlanParams(config, match, planType);
    try {
      const plan = await iterateQuery(planParams, planParams.maxQueryIterations);
      if (plan === null) {
        return;
      }
      altState[1]({ plan, loading: LOADSTATE.DONE });
    } catch (error) {
      altState[1](emptyPlan);
    }
  }

  async function makeRelaxedQuery() {
    if (!planQueryNeeded(config, match, PLANTYPE.TRANSIT, true)) {
      setRelaxMainState(emptyPlan);
      return;
    }
    setRelaxMainState({ loading: LOADSTATE.LOADING });
    const planParams = getPlanParams(config, match, PLANTYPE.TRANSIT, true);
    try {
      const plan = await iterateQuery(planParams, planParams.maxQueryIterations);
      if (plan === null) {
        return;
      }
      setRelaxMainState({ plan, loading: LOADSTATE.DONE });
    } catch (error) {
      setRelaxMainState(emptyPlan);
    }
  }

  // After a search the focused search button may vanish and focus falls to the page body.
  // Move it to the page heading then, but never take it from a control the user is using.
  function focusHeadingIfLost(label, force = false) {
    setTimeout(
      () => {
        const { activeElement } = document;
        if (!force && activeElement && activeElement !== document.body) {
          return;
        }
        const heading = headerRef.current || document.querySelector('.back-button h1');
        if (heading) {
          // the label makes the focus announcement carry the result summary
          const attrs = { tabindex: -1, role: 'heading', 'aria-level': 1, 'aria-label': label };
          Object.entries(attrs).forEach(([k, v]) => v && heading.setAttribute(k, v));
          heading.addEventListener(
            'blur',
            () => ['role', 'aria-level', 'aria-label'].forEach(k => heading.removeAttribute(k)),
            { once: true },
          );
          heading.focus();
        }
      },
      force ? 0 : 500,
    );
  }

  async function makeMainQuery() {
    recommendedItinerary.current = -1;
    setFeedback({});

    if (!planQueryNeeded(config, match, PLANTYPE.TRANSIT)) {
      setMainState(emptyPlan);
      return;
    }
    ariaRef.current = 'itinerary-page.loading-itineraries';
    setMainState({ ...emptyState, loading: LOADSTATE.LOADING });
    const planParams = getPlanParams(config, match, PLANTYPE.TRANSIT);
    try {
      const plan = await iterateQuery(planParams, planParams.maxQueryIterations);
      if (plan === null) {
        return;
      }
      setMainState({ ...emptyState, plan, loading: LOADSTATE.DONE });
      ariaRef.current = 'itinerary-page.itineraries-loaded';
      ariaValuesRef.current = {
        count: plan.edges?.length || 0,
        from: otpToLocation(match.params.from).address,
        to: otpToLocation(match.params.to).address,
      };
      focusHeadingIfLost(intl.formatMessage({ id: ariaRef.current }, ariaValuesRef.current));
    } catch (error) {
      reportError(error);
      setMainState(emptyPlan);
    }
  }

  async function makeScooterQuery() {
    if (!planQueryNeeded(config, match, PLANTYPE.SCOOTERTRANSIT)) {
      setScooterState(emptyPlan);
      return;
    }
    setScooterState({ loading: LOADSTATE.LOADING });

    const planParams = getPlanParams(
      config,
      match,
      PLANTYPE.SCOOTERTRANSIT,
      false, // no relaxed settings
    );

    try {
      const plan = await iterateQuery(planParams, planParams.maxQueryIterations);
      if (plan === null) {
        return;
      }
      setScooterState({ plan, loading: LOADSTATE.DONE });
    } catch (error) {
      reportError(error);
      setScooterState(emptyPlan);
    }
  }

  // Searches itineraries with transit mode preferences from personalization weights.
  async function makePersonalizedQuery() {
    if (
      !personalization ||
      !hasModeWeights(weights.current) ||
      !planQueryNeeded(config, match, PLANTYPE.PERSONALIZED)
    ) {
      setPersonalizedState(emptyPlan);
      return;
    }
    setPersonalizedState({ loading: LOADSTATE.LOADING });

    const planParams = getPlanParams(
      config,
      match,
      PLANTYPE.PERSONALIZED,
      false, // no relaxed settings
      weights.current,
    );
    try {
      const plan = await iterateQuery(planParams, planParams.maxQueryIterations);
      if (plan === null) {
        return;
      }
      setPersonalizedState({ plan, loading: LOADSTATE.DONE });
    } catch (error) {
      reportError(error);
      setPersonalizedState(emptyPlan);
    }
  }

  async function makeRelaxedScooterQuery() {
    if (!planQueryNeeded(config, match, PLANTYPE.SCOOTERTRANSIT, true)) {
      setRelaxScooterState(emptyPlan);
      return;
    }

    setRelaxScooterState({ loading: LOADSTATE.LOADING });
    const allScooterNetworks = getAllNetworksOfType(config, TransportMode.Scooter);

    const planParams = getPlanParams(
      config,
      match,
      PLANTYPE.SCOOTERTRANSIT,
      true, // force relaxed settings
    );

    const tunedParams = { ...planParams, allowedRentalNetworks: allScooterNetworks };
    try {
      const plan = await iterateQuery(tunedParams, tunedParams.maxQueryIterations);
      if (plan === null) {
        return;
      }
      const scooterPlan = { edges: filterScooterEdges(plan.edges) };
      setRelaxScooterState({ plan: scooterPlan, loading: LOADSTATE.DONE });
    } catch (error) {
      setRelaxScooterState(emptyPlan);
    }
  }

  async function makeInternalFlexQuery() {
    if (!planQueryNeeded(config, match, PLANTYPE.FLEXTRANSIT_INTERNAL)) {
      setInternalFlexState(emptyPlan);
      return;
    }
    setInternalFlexState({ loading: LOADSTATE.LOADING });
    const planParams = getPlanParams(
      config,
      match,
      PLANTYPE.FLEXTRANSIT_INTERNAL,
      false, // no relaxed settings
    );
    try {
      const plan = await iterateQuery(planParams);
      if (plan === null) {
        return;
      }
      setInternalFlexState({ plan, loading: LOADSTATE.DONE });
    } catch (error) {
      reportError(error);
      setInternalFlexState(emptyPlan);
    }
  }

  async function makeExternalFlexQuery() {
    if (!planQueryNeeded(config, match, PLANTYPE.FLEXTRANSIT_EXTERNAL)) {
      setExternalFlexState(emptyPlan);
      return;
    }
    setExternalFlexState({ loading: LOADSTATE.LOADING });
    const planParams = getPlanParams(
      config,
      match,
      PLANTYPE.FLEXTRANSIT_EXTERNAL,
      false, // no relaxed settings
    );

    try {
      const plan = await iterateQuery(planParams);
      if (plan === null) {
        return;
      }
      setExternalFlexState({ plan, loading: LOADSTATE.DONE });
    } catch (error) {
      reportError(error);
      setExternalFlexState(emptyPlan);
    }
  }

  async function makeRelaxedFlexQuery() {
    if (!planQueryNeeded(config, match, PLANTYPE.FLEXTRANSIT_EXTERNAL, true)) {
      setRelaxExternalFlexState(emptyPlan);
      return;
    }
    setRelaxExternalFlexState({ loading: LOADSTATE.LOADING });

    const planParams = getPlanParams(
      config,
      match,
      PLANTYPE.FLEXTRANSIT_EXTERNAL,
      true, // force relaxed settings
    );

    const tunedParams = { ...planParams };
    try {
      const plan = await iterateQuery(tunedParams, tunedParams.maxQueryIterations);
      if (plan === null) {
        return;
      }
      const flexPlan = {
        edges: filterItinerariesByRouteType(plan.edges, config.flex.external.allowedRouteTypes),
      };
      setRelaxExternalFlexState({ plan: flexPlan, loading: LOADSTATE.DONE });
    } catch (error) {
      setRelaxExternalFlexState(emptyPlan);
    }
  }

  async function makeTaxiZoneQuery() {
    if (!planQueryNeeded(config, match, PLANTYPE.TAXIZONE)) {
      setTaxiZoneState(emptyPlan);
      return;
    }
    setTaxiZoneState({ loading: LOADSTATE.LOADING });
    const planParams = getPlanParams(
      config,
      match,
      PLANTYPE.TAXIZONE,
      false, // no relaxed settings
    );
    try {
      const plan = await iterateQuery(planParams);
      if (plan === null) {
        return;
      }
      setTaxiZoneState({ plan, loading: LOADSTATE.DONE });
    } catch (error) {
      reportError(error);
      setTaxiZoneState(emptyPlan);
    }
  }

  // Returns sorted edges of a fetched plan that are not already shown.
  // If the page had only duplicates, advances the cursor and returns null.
  const getNewEdges = (plan, origPlan, arriveBy, cursorName) => {
    const edges = getSortedEdges(
      removeDuplicateEdges(plan.edges, [
        ...origPlan.edges,
        ...mainStateRef.current.earlierEdges,
        ...mainStateRef.current.laterEdges,
      ]),
      arriveBy,
    );
    if (edges.length === 0 && plan.edges.length > 0) {
      setMainState({
        ...mainStateRef.current,
        loadingMore: undefined,
        [cursorName]: plan.pageInfo[cursorName],
      });
      return null;
    }
    return edges;
  };

  const onLater = async () => {
    addAnalyticsEvent({
      event: 'sendMatomoEvent',
      category: 'Itinerary',
      action: 'ShowLaterItineraries',
      name: null,
    });

    const relaxed =
      filterWalk(mainState.plan?.edges).length === 0 && relaxMainState.plan?.edges?.length > 0;
    const origPlan = relaxed ? relaxMainState.plan : mainState.plan;

    const planParams = getPlanParams(config, match, PLANTYPE.TRANSIT, relaxed);
    const arriveBy = !!planParams.datetime.latestArrival;

    planParams.after = mainState.endCursor || origPlan.pageInfo.endCursor;
    if (!planParams.after) {
      const newState = arriveBy
        ? { topNote: 'no-more-route-msg' }
        : { bottomNote: 'no-more-route-msg' };
      setMainState({ ...mainState, ...newState, loadingMore: undefined });
      return;
    }
    planParams.transitOnly = true;

    setMainState({
      ...mainState,
      loadingMore: arriveBy ? spinnerPosition.top : spinnerPosition.bottom,
    });
    ariaRef.current = 'itinerary-page.loading-itineraries';

    let plan;
    try {
      plan = await iterateQuery(planParams, 1);
    } catch (error) {
      setMainState({ ...mainStateRef.current, loadingMore: undefined });
      return;
    }
    if (plan === null) {
      return;
    }
    const edges = getNewEdges(plan, origPlan, arriveBy, 'endCursor');
    if (!edges) {
      return;
    }
    if (edges.length === 0) {
      const newState = arriveBy
        ? { topNote: 'no-more-route-msg' }
        : { bottomNote: 'no-more-route-msg' };
      setMainState({ ...mainStateRef.current, ...newState, loadingMore: undefined });
      return;
    }
    ariaRef.current = `itinerary-page.itineraries-added-${arriveBy ? 'top' : 'bottom'}`;
    ariaValuesRef.current = { count: edges.length };

    const newState = {
      ...mainStateRef.current,
      loadingMore: undefined,
      endCursor: plan.pageInfo.endCursor,
    };
    // place separators. First click sets feedback button to place
    // where user clicked before/after button. Further clicks above the itinerary list
    // set a separator line there and clicks below the list move feedback button down
    if (arriveBy) {
      // user clicked button above itinerary list
      const separators = mainStateRef.current.separator1
        ? { separator2: edges.length, separator1: mainStateRef.current.separator1 + edges.length }
        : { separator1: edges.length };
      shiftFeedback(edges.length);
      setMainState({
        ...newState,
        ...separators,
        earlierEdges: [...edges, ...mainStateRef.current.earlierEdges],
      });
    } else {
      // user clicked button below itinerary list
      setMainState({
        ...newState,
        separator1:
          origPlan.edges.length +
          mainStateRef.current.earlierEdges.length +
          mainStateRef.current.laterEdges.length,
        laterEdges: [...mainStateRef.current.laterEdges, ...edges],
      });
    }
    if (arriveBy) {
      resetItineraryPageSelection();
    }
  };

  const onEarlier = async () => {
    addAnalyticsEvent({
      event: 'sendMatomoEvent',
      category: 'Itinerary',
      action: 'ShowLaterItineraries',
      name: null,
    });

    const relaxed =
      filterWalk(mainState.plan?.edges).length === 0 && relaxMainState.plan?.edges?.length > 0;
    const origPlan = relaxed ? relaxMainState.plan : mainState.plan;

    const planParams = getPlanParams(config, match, PLANTYPE.TRANSIT, relaxed);
    const arriveBy = !!planParams.datetime.latestArrival;

    planParams.before = mainState.startCursor || origPlan.pageInfo.startCursor;
    if (!planParams.before) {
      const newState = arriveBy
        ? { bottomNote: 'no-more-route-msg' }
        : { topNote: 'no-more-route-msg' };
      setMainState({ ...mainState, ...newState, loadingMore: undefined });
      return;
    }
    planParams.last = planParams.numItineraries;
    planParams.transitOnly = true;

    setMainState({
      ...mainState,
      loadingMore: arriveBy ? spinnerPosition.bottom : spinnerPosition.top,
    });
    ariaRef.current = 'itinerary-page.loading-itineraries';

    let plan;
    try {
      plan = await iterateQuery(planParams, 1);
    } catch (error) {
      setMainState({ ...mainStateRef.current, loadingMore: undefined });
      return;
    }
    if (plan === null) {
      return;
    }
    const edges = getNewEdges(plan, origPlan, arriveBy, 'startCursor');
    if (!edges) {
      return;
    }
    if (edges.length === 0) {
      const newState = arriveBy
        ? { bottomNote: 'no-more-route-msg' }
        : { topNote: 'no-more-route-msg' };
      setMainState({ ...mainStateRef.current, ...newState, loadingMore: undefined });
      return;
    }
    ariaRef.current = `itinerary-page.itineraries-added-${arriveBy ? 'bottom' : 'top'}`;
    ariaValuesRef.current = { count: edges.length };
    const newState = {
      ...mainStateRef.current,
      loadingMore: undefined,
      startCursor: plan.pageInfo.startCursor,
    };
    if (arriveBy) {
      // user clicked button below itinerary list
      setMainState({
        ...newState,
        separator1:
          origPlan.edges.length +
          mainStateRef.current.earlierEdges.length +
          mainStateRef.current.laterEdges.length,
        laterEdges: [...mainStateRef.current.laterEdges, ...edges],
      });
    } else {
      // user clicked button above itinerary list
      const separators = mainStateRef.current.separator1
        ? { separator2: edges.length, separator1: mainStateRef.current.separator1 + edges.length }
        : { separator1: edges.length };

      shiftFeedback(edges.length);
      setMainState({
        ...newState,
        ...separators,
        earlierEdges: [...edges, ...mainStateRef.current.earlierEdges],
      });
    }
    if (!arriveBy) {
      resetItineraryPageSelection();
    }
  };

  // make the map to obey external navigation
  function navigateMap() {
    // map sticks to user location if tracking is on, so set it off
    if (mwtRef.current?.disableMapTracking) {
      mwtRef.current.disableMapTracking();
    }
    // map will not react to location props unless they change or update is forced
    if (mwtRef.current?.forceRefresh) {
      mwtRef.current.forceRefresh();
    }
  }

  const getCombinedPlanEdges = () => {
    return [
      ...(mainState.earlierEdges || []),
      ...(mapHashToPlan()?.edges || []),
      ...(mainState.laterEdges || []),
    ];
  };

  const getItinerarySelection = () => {
    const hasNoTransitItineraries = filterWalk(mainState.plan?.edges).length === 0;
    const plan = mapHashToPlan();
    let combinedEdges;
    // Remove old itineraries if new query cannot find a route
    if (mainState.error) {
      combinedEdges = [];
    } else if (streetHashes.includes(hash)) {
      combinedEdges = plan?.edges || [];
    } else {
      combinedEdges = getCombinedPlanEdges();
      if (!hasNoTransitItineraries) {
        // don't show plain walking in transit itinerary list
        combinedEdges = filterWalk(combinedEdges);
      }
    }
    const selectedIndex = getSelectedItineraryIndex(location, combinedEdges);

    return { plan, combinedEdges, selectedIndex, hasNoTransitItineraries };
  };

  const setNavigation = isEnabled => {
    if (mobileRef.current) {
      setTimeout(() => mobileRef.current.setBottomSheet(isEnabled ? 'bottom' : 'middle'), 10);
    }
    if (!isEnabled) {
      setMapState(noFocus);
      navigateMap();
      clearLatestNavigatorItinerary();
    }
    setNaviMode(isEnabled);
  };

  /**
   * Watch the location permission state and trigger the navigator view
   * once the permission check has finished or timed out.
   */
  useEffect(() => {
    let interval;
    if (locationPermissionsLoadState === LOADSTATE.LOADING) {
      const startTime = Date.now();
      interval = setInterval(() => {
        const geolocationState = getGeolocationState();
        if (geolocationState !== 'prompt' || Date.now() - startTime > 30000) {
          clearInterval(interval);
          setLocationPermissionsLoadState(LOADSTATE.DONE);
        }
      }, 1000);
    }

    return () => clearInterval(interval);
  }, [locationPermissionsLoadState]);

  /**
   * Show the navigator view when permissions are resolved and the navigator intro is dismissed,
   */
  useEffect(() => {
    if (
      locationPermissionsLoadState === LOADSTATE.DONE &&
      isNavigatorIntroDismissed &&
      getLatestNavigatorItinerary()
    ) {
      setNavigation(true);
    }
  }, [locationPermissionsLoadState, isNavigatorIntroDismissed]);

  const startNavigation = itinerary => {
    const itineraryWithParams = {
      itinerary,
      params: {
        from: params.from,
        to: params.to,
        arriveBy: query.arriveBy,
        queryTime: query.time,
        hash,
        secondHash,
        updatedAt: Date.now(),
        origin: GeodeticToEcef(itinerary.legs[0].from.lat, itinerary.legs[0].from.lon),
      },
    };

    itineraryContext.dispatch({
      payload: itineraryWithParams,
      type: REDUCER_ACTION_TYPES.SET_ITINERARY_LEGS_AND_PARAMS,
    });

    if (locationPermissionsLoadState === LOADSTATE.DONE || !isNavigatorIntroDismissed) {
      // location permission check has already finished or intro view must be shown
      setNavigation(true);
    } else if (isNavigatorIntroDismissed) {
      // trigger location permission check before navigator.
      startLocationWatch();
      setLocationPermissionsLoadState(LOADSTATE.LOADING);
    }
  };

  const startNavigationWithAnalytics = itinerary => {
    addAnalyticsEvent({ category: 'Itinerary', event: 'navigator', action: 'cta_click' });
    startNavigation(itinerary);
  };

  // save url-defined location to old searches
  function saveUrlSearch(endpoint) {
    const parts = endpoint.split('::'); // label::lat,lon
    if (parts.length !== 2) {
      return;
    }
    const label = parts[0];
    const ll = parseLatLon(parts[1]);
    const names = label.split(','); // addr or name, city
    if (names.length < 2 || Number.isNaN(ll.lat) || Number.isNaN(ll.lon)) {
      return;
    }
    const layer = /\d/.test(names[0]) && names[0].indexOf(' ') >= 0 ? 'address' : 'venue';

    saveSearch({
      item: {
        geometry: { coordinates: [ll.lon, ll.lat] },
        properties: {
          name: names[0],
          id: label,
          gid: label,
          layer,
          label,
          localadmin: names[names.length - 1],
        },
        type: 'Feature',
      },
      type: 'endpoint',
    });
  }

  function updateLocalStorage(saveEndpoints) {
    const pathArray = decodeURIComponent(location.pathname).substring(1).split('/');
    // endpoints to oldSearches store
    if (saveEndpoints && isIOS && query.save) {
      if (query.save === '1' || query.save === '2') {
        saveUrlSearch(pathArray[1]); // origin
      }
      if (query.save === '1' || query.save === '3') {
        saveUrlSearch(pathArray[2]); // destination
      }
      const newLocation = { ...location };
      delete newLocation.query.save;
      router.replace(newLocation);
    }
    // update future routes, too
    const originArray = pathArray[1].split('::');
    const destinationArray = pathArray[2].split('::');
    // make sure endpoints are valid locations and time is defined
    if (!query.time || originArray.length < 2 || destinationArray.length < 2) {
      return;
    }
    const itinerarySearch = {
      origin: { address: originArray[0], coordinates: { ...parseLatLon(originArray[1]) } },
      destination: {
        address: destinationArray[0],
        coordinates: { ...parseLatLon(destinationArray[1]) },
      },
      ...query,
    };
    saveFutureRoute(itinerarySearch);
  }

  function showVehicles() {
    const now = Date.now() / 1000;
    const startTime = query.time;
    const diff = Math.abs((now - startTime) / 60);

    // Vehicles are typically not shown if they are not in transit. But for some quirk in mqtt, if you
    // search for a route for example tomorrow, real time vehicle would be shown.
    const inRange = diff <= showVehiclesThresholdMinutes;

    return !!(
      inRange &&
      config.showVehiclesOnItineraryPage &&
      !noTransitHash.includes(hash) &&
      (breakpoint === 'large' || hash)
    );
  }

  useEffect(() => {
    setCurrentTimeToURL(config, match);
    updateLocalStorage(true);

    if (isStoredItineraryRelevant(itineraryContext, match)) {
      setNavigation(true);
    } else {
      clearLatestNavigatorItinerary();
    }

    return () => {
      stopClient(realTime);
    };
  }, []);

  // A stable reference for intermediatePlaces based on content
  const intermediatePlacesKey = useMemo(() => {
    const { intermediatePlaces } = query;
    if (!intermediatePlaces) {
      return '';
    }
    if (Array.isArray(intermediatePlaces)) {
      return intermediatePlaces.join('|');
    }
    return intermediatePlaces;
  }, [query.intermediatePlaces]);

  useEffect(() => {
    setCombinedMainState({ ...emptyState, loading: LOADSTATE.LOADING });
    makeScooterQuery();
    makeExternalFlexQuery();
    makeInternalFlexQuery();
    makeTaxiZoneQuery();
    setPersonalizedState(personalization ? { loading: LOADSTATE.LOADING } : emptyPlan);
    makeMainQuery();
    Object.keys(altStates).forEach(key => makeAltQuery(key));

    // note: relaxed scooter query is not made unless some modes are disabled
    // so, if no itineraries are found with standard settings, scooter is not suggested
    // maybe it should be?
    if (settingsLimitRouting(config) && !settingsState.settingsChanged) {
      setCombinedExternalRelaxState({ ...emptyState, loading: LOADSTATE.LOADING });
      makeRelaxedQuery();
      makeRelaxedScooterQuery();
      makeRelaxedFlexQuery();
    }
    return () => {
      searchGeneration.current += 1;
      cancelPlanRequests();
    };
  }, [
    settingsState.settingsChanged,
    params.from,
    params.to,
    query.time,
    query.arriveBy,
    intermediatePlacesKey,
  ]);

  // The personalized search needs the personalization weights, which are
  // available after the favourites have loaded. It is started after the effect
  // above, which cancels the requests of the previous search.
  useEffect(() => {
    if (ratingReady) {
      makePersonalizedQuery();
    }
  }, [
    ratingReady,
    settingsState.settingsChanged,
    params.from,
    params.to,
    query.time,
    query.arriveBy,
    intermediatePlacesKey,
  ]);

  useEffect(() => {
    navigateMap();
    setMapState(noFocus);

    if (detailView) {
      // If itinerary is not found in detail view, go back to summary view
      if (altLoadingDone() && !mapHashToPlan()?.edges?.length) {
        selectStreetMode(); // back to root view
      }
    } else if (naviMode) {
      // turn off tracking when user navigates away from tracking view
      setNavigation(false);
    }
    setTimeout(() => mwtRef.current?.map?.updateZoom(), 1);
  }, [hash, secondHash]);

  useEffect(() => {
    // update stored future searches
    updateLocalStorage(false);
  }, [location.pathname, query]);

  useEffect(() => {
    // vehicles on map
    if (showVehicles()) {
      const { combinedEdges, selectedIndex } = getItinerarySelection();
      const selected = combinedEdges.length ? combinedEdges[selectedIndex] : null;

      const itineraryTopics = getTopics(selected?.node.legs, config);
      const { client } = realTime;
      // Client may not be initialized yet if there was an client before ComponentDidMount
      if (!naviMode && (!isEqual(itineraryTopics, topicsState) || !client)) {
        updateClient(itineraryTopics, realTime, config);
      }
      if (!isEqual(itineraryTopics, topicsState) && !naviMode) {
        setTopicsState(itineraryTopics);
      }
    } else if (!isEmpty(topicsState)) {
      stopClientAndUpdateTopics();
    }
  }, [
    hash,
    combinedMainState.plan,
    relaxMainState.plan,
    bikePublicState.plan,
    carPublicState.plan,
    altStates[PLANTYPE.PARKANDRIDE][0].plan,
    location.state?.selectedItineraryIndex,
    combinedExternalRelaxState.plan,
    naviMode,
  ]);

  useEffect(() => {
    if (config.showWeatherInformation) {
      makeWeatherQuery();
    }
  }, [params.from, query.time]);

  // merge two separate bike + transit plans into one
  useEffect(() => {
    if (
      altStates[PLANTYPE.BIKEPARK][0].loading === LOADSTATE.DONE &&
      altStates[PLANTYPE.BIKETRANSIT][0].loading === LOADSTATE.DONE
    ) {
      const plan = mergeBikeTransitPlans(
        altStates[PLANTYPE.BIKEPARK][0].plan,
        altStates[PLANTYPE.BIKETRANSIT][0].plan,
      );
      setBikePublicState({ plan });
    }
  }, [altStates[PLANTYPE.BIKEPARK][0].plan, altStates[PLANTYPE.BIKETRANSIT][0].plan]);

  // merge direct car and car transit plans into one
  useEffect(() => {
    if (
      altStates[PLANTYPE.CARTRANSIT][0].loading === LOADSTATE.DONE &&
      settings.includeCarSuggestions &&
      config.carBoardingModes !== undefined
    ) {
      const plan = parseCarTransitPlan(altStates[PLANTYPE.CARTRANSIT][0].plan);
      setCarPublicState({ plan });
    }
  }, [altStates[PLANTYPE.CARTRANSIT][0].plan]);

  // merge the main plan, the scooter plan and the flex plan into one
  useEffect(() => {
    if (
      mainState.loading === LOADSTATE.DONE &&
      scooterState.loading === LOADSTATE.DONE &&
      externalFlexState.loading === LOADSTATE.DONE &&
      internalFlexState.loading === LOADSTATE.DONE &&
      taxiZoneState.loading === LOADSTATE.DONE &&
      personalizedState.loading === LOADSTATE.DONE &&
      ratingReady
    ) {
      let plan = mergeScooterTransitPlan(
        scooterState.plan,
        mainState.plan,
        match.location.query.arriveBy === 'true',
        config.vehicleRental.allowDirectScooterJourneys,
      );

      if (externalFlexState.plan?.edges) {
        plan = mergeExternalFlexPlan(
          externalFlexState.plan,
          plan,
          match.location.query.arriveBy === 'true',
          config.flex.external.showBothDirectAndTransitResults,
          config.flex.external.allowedRouteTypes,
        );
      }

      if (internalFlexState.plan?.edges) {
        plan = mergeInternalFlexPlan(
          internalFlexState.plan,
          plan,
          match.location.query.arriveBy === 'true',
          config.flex.internal.showBothDirectAndTransitResults,
        );
      }

      if (taxiZoneState.plan?.edges) {
        plan = mergeTaxiZonePlan(
          taxiZoneState.plan,
          plan,
          match.location.query.arriveBy === 'true',
          config.taxiZone.showBothDirectAndTransitResults,
          config.taxiZone.allowedRouteTypes,
        );
      }

      if (personalization) {
        // the rating reorders the edges, so do not touch an array shared with other state
        plan = { ...plan, edges: [...plan.edges] };
        recommendedItinerary.current = rateItineraries(
          plan.edges,
          weights.current,
          favouriteRoutes,
          getPersonalizedEdges(personalizedState.plan),
        );
      }
      setCombinedMainState({ plan, loading: LOADSTATE.DONE });
      resetItineraryPageSelection();
    }
  }, [
    scooterState.plan,
    mainState.plan,
    externalFlexState.plan,
    internalFlexState.plan,
    taxiZoneState.plan,
    personalizedState.plan,
    ratingReady,
  ]);

  // merge the relaxed scooter plan and the relaxed flex plan into one
  useEffect(() => {
    if (
      relaxScooterState.loading === LOADSTATE.DONE &&
      relaxExternalFlexState.loading === LOADSTATE.DONE
    ) {
      const plan = sortAndMergeExternalPlans(
        relaxScooterState.plan,
        relaxExternalFlexState.plan,
        match.location.query.arriveBy === 'true',
      );
      setCombinedExternalRelaxState({ plan, loading: LOADSTATE.DONE });
      resetItineraryPageSelection();
    }
  }, [relaxScooterState.plan, relaxExternalFlexState.plan]);

  useEffect(() => {
    if (
      combinedMainState.loading === LOADSTATE.DONE &&
      relaxMainState.loading === LOADSTATE.DONE &&
      combinedExternalRelaxState.loading === LOADSTATE.DONE
    ) {
      const plan = findDefaultPlan();
      if (plan?.edges?.some(edge => hasTaxiLegs(edge.node))) {
        addAnalyticsEvent({
          event: 'sendMatomoEvent',
          category: 'Itinerary',
          action: 'ItineraryImpression',
          name: 'taxi',
        });
      }
    }
  }, [combinedMainState, relaxMainState, combinedExternalRelaxState]);

  const setMWTRef = ref => {
    mwtRef.current = ref;
  };

  const focusToPoint = (lat, lon) => {
    if (mobileRef.current) {
      mobileRef.current.setBottomSheet('bottom');
    }
    navigateMap();
    setMapState({ center: { lat, lon }, zoom: 18, bounds: null });
  };

  const focusToLeg = leg => {
    if (mobileRef.current) {
      mobileRef.current.setBottomSheet('bottom');
    }
    navigateMap();
    const bounds = boundWithMinimumArea(
      []
        .concat(
          [
            [leg.from.lat, leg.from.lon],
            [leg.to.lat, leg.to.lon],
          ],
          polyline.decode(leg.legGeometry.points),
        )
        .filter(a => a[0] && a[1]),
    );
    setMapState({ bounds, center: undefined, zoom: undefined });
    setTimeout(() => mwtRef.current?.map?.updateZoom(), 1);
  };

  const changeHash = index => {
    const subPath = altTransitHash.includes(hash) ? `/${hash}` : '';

    addAnalyticsEvent({
      event: 'sendMatomoEvent',
      category: 'Itinerary',
      action: 'OpenItineraryDetails',
      name: index,
    });

    const newLocationState = {
      ...location,
      state: { ...location.state, selectedItineraryIndex: index },
    };
    const pagePath = `${getItineraryPagePath(params.from, params.to)}${subPath}/${index}`;

    newLocationState.pathname = pagePath;
    router.replace(newLocationState);
  };

  const showSettingsPanel = (open, changeScooterSettings) => {
    addAnalyticsEvent({
      event: 'sendMatomoEvent',
      category: 'ItinerarySettings',
      action: 'ExtraSettingsPanelClick',
      name: open ? 'ExtraSettingsPanelOpen' : 'ExtraSettingsPanelClose',
    });

    if (open) {
      setSettingsState({
        ...settingsState,
        settingsOpen: true,
        settingsOnOpen: getSettings(config),
        changeScooterSettings,
      });
      if (breakpoint !== 'large') {
        router.push({ ...location, state: { ...location.state, itinerarySettingsOpen: true } });
      }
      return;
    }
    if (
      settingsState.changeScooterSettings &&
      settingsState.settingsOnOpen.scooterNetworks.length <
        getSettings(config).scooterNetworks.length
    ) {
      addAnalyticsEvent({
        category: 'ItinerarySettings',
        action: 'SettingsEnableScooterNetwork',
        name: 'AfterOnlyScooterRoutesFound',
      });
    }

    const settingsChanged = !isEqual(settingsState.settingsOnOpen, getSettings(config))
      ? settingsState.settingsChanged + 1
      : settingsState.settingsChanged;
    setSettingsState({
      ...settingsState,
      settingsOpen: false,
      settingsChanged,
      changeScooterSettings: false,
    });

    if (settingsChanged && detailView) {
      // Ensures returning to the list view after changing the settings in detail view.
      selectStreetMode();
    }

    if (breakpoint !== 'large') {
      router.go(-1);
    }
  };

  const toggleSettings = () => {
    showSettingsPanel(!settingsState.settingsOpen);
  };

  // Keeps the settings panel in sync with browser back/forward navigation.
  useEffect(() => {
    if (settingsState.settingsOpen && !location.state?.itinerarySettingsOpen) {
      setSettingsState(prevState => ({ ...prevState, settingsOpen: false }));
    }
  }, [location.state?.itinerarySettingsOpen]);

  // Return focus to the settings button once the settings panel has closed.
  const settingsWereOpen = useRef(false);
  useEffect(() => {
    if (settingsWereOpen.current && !settingsState.settingsOpen) {
      document.querySelector('.open-advanced-settings-window-button')?.focus();
    }
    settingsWereOpen.current = settingsState.settingsOpen;
  }, [settingsState.settingsOpen]);

  // Return focus to the start navigation button when the navigator is left.
  const naviWasOn = useRef(false);
  useEffect(() => {
    if (naviWasOn.current && !naviMode) {
      // Every itinerary tab has its own button, so pick the one in view.
      const inView = button => {
        const { left, right } = button.getBoundingClientRect();
        return right > 0 && left < window.innerWidth;
      };
      Array.from(document.querySelectorAll('.navi-start-container button')).find(inView)?.focus();
    }
    naviWasOn.current = naviMode;
  }, [naviMode]);

  // Returning from the detail view re-creates the list header, so focus the list heading
  // explicitly instead of leaving screen readers to pick a place, e.g. the destination field.
  const wasDetailView = useRef(detailView);
  useEffect(() => {
    if (wasDetailView.current && !detailView) {
      focusHeadingIfLost(undefined, true);
    } else if (!wasDetailView.current && detailView) {
      // the title has switched to the detail view text by now
      headerRef.current?.focus();
    }
    wasDetailView.current = detailView;
  }, [detailView]);

  const giveFeedback = (i, itinerary, liked) => {
    addAnalyticsEvent({
      event: 'personalization_feedback',
      feedback_successful: liked ? 'yes' : 'no',
      feedback_location: 'reittiohje',
    });
    weights.current = applyFeedback(weights.current, itinerary, liked);
    savePersonalizationPreferences({ weights: weights.current });
    const updated = { ...feedback };
    updated[i] = liked;
    setFeedback(updated);
  };

  function renderMap(from, to, viaPoints, planEdges, activeIndex) {
    const mwtProps = {};
    if (mapState.bounds) {
      mwtProps.bounds = mapState.bounds;
    } else if (mapState.center) {
      mwtProps.lat = mapState.center.lat;
      mwtProps.lon = mapState.center.lon;
      mwtProps.zoom = mapState.zoom;
    } else {
      mwtProps.bounds = getBounds(planEdges, from, to, viaPoints);
    }

    const itineraryContainsDepartureFromVehicleRentalStation = planEdges?.[
      activeIndex
    ]?.node.legs.some(leg => leg.from.vehicleRentalStation);

    const mapLayerOptions = itineraryContainsDepartureFromVehicleRentalStation
      ? addBikeStationMapForRentalVehicleItineraries(planEdges)
      : defaultMapLayerOptions;

    const flexLeg = planEdges?.[activeIndex]?.node.legs.find(leg => isCallAgencyLeg(leg));
    const flexRouteGtfsId = flexLeg?.route?.gtfsId.split(':')[0];
    const isFlexBus = config.flex.internal.agencies.find(
      agency => agency.split(':')[0] === flexRouteGtfsId,
    );
    const updatedMapLayers = { ...mapLayers };
    if (isFlexBus && flexRouteGtfsId) {
      updatedMapLayers.areaStop = { routeGtfsId: flexRouteGtfsId };
    }

    const objectsToHide = getRentalStationsToHideOnMap(
      itineraryContainsDepartureFromVehicleRentalStation,
      planEdges?.[activeIndex]?.node,
    );

    const explicitItinerary =
      !!detailView && naviMode && !!itineraryContext.itinerary
        ? itineraryContext.itinerary
        : undefined;

    return (
      <ItineraryPageMap
        {...mwtProps}
        from={from}
        to={to}
        viaPoints={viaPoints}
        mapLayers={updatedMapLayers}
        mapLayerOptions={mapLayerOptions}
        setMWTRef={setMWTRef}
        mapLayerRef={mapLayerRef}
        breakpoint={breakpoint}
        planEdges={planEdges}
        topics={topicsState}
        active={activeIndex}
        showActiveOnly={!!detailView}
        showVehicles={showVehicles()}
        showDurationBubble={
          planEdges?.[0]?.node.legs?.length === 1 && !hasTaxiLegs(planEdges[0].node)
        }
        objectsToHide={objectsToHide}
        itinerary={explicitItinerary}
        showBackButton={!naviMode}
        isLocationPopupEnabled={!naviMode}
        realtimeTransfers={!!explicitItinerary}
      />
    );
  }

  const itinerarySelection = getItinerarySelection();
  const { combinedEdges, selectedIndex, hasNoTransitItineraries } = itinerarySelection;
  let { plan } = itinerarySelection;

  const toggleNavigatorIntro = () => {
    setDialogState('navi-intro');
    setNavigatorIntroDismissed(true);
    startLocationWatch();
    setLocationPermissionsLoadState(LOADSTATE.LOADING);
  };

  const toggleGeolocationInfo = () => {
    setGeolocationInfoOpen(!isGeolocationInfoOpen);
  };

  const cancelNavigatorUsage = () => {
    setNavigation(false);
  };

  const walkPlan = altStates[PLANTYPE.WALK][0].plan;
  const bikePlan = altStates[PLANTYPE.BIKE][0].plan;
  const carPlan = altStates[PLANTYPE.CAR][0].plan;
  const parkRidePlan = altStates[PLANTYPE.PARKANDRIDE][0].plan;
  const bikePublicPlan = bikePublicState.plan;
  const carPublicPlan = carPublicState.plan;

  const showRelaxedPlanNotifier = plan === relaxMainState.plan;
  const showCombinedPlanNotifier = plan === combinedExternalRelaxState.plan;
  let rentalVehicleNotifierId = null;
  if (showCombinedPlanNotifier) {
    if (relaxExternalFlexState.plan?.edges && relaxScooterState.plan?.edges) {
      rentalVehicleNotifierId = 'e-scooter-or-taxi';
    } else if (relaxExternalFlexState.plan?.edges) {
      rentalVehicleNotifierId = 'taxi';
    } else if (relaxScooterState.plan?.edges) {
      rentalVehicleNotifierId = 'e-scooter';
    }
  }

  /* NOTE: as a temporary solution, do filtering by feedId in UI */
  if (config.feedIdFiltering && plan) {
    plan = filterItinerariesByFeedId(plan, config);
  }

  const from = otpToLocation(params.from);
  const to = otpToLocation(params.to);
  const viaPoints = getIntermediatePlaces(query);

  const hasItineraries = combinedEdges.length > 0;
  if (hasItineraries && match.routes.some(route => route.printPage)) {
    return cloneElement(props.content, {
      itinerary: combinedEdges[selectedIndex],
      focusToPoint,
      from,
      to,
    });
  }

  const searchTime = plan?.searchDateTime
    ? Date.parse(plan.searchDateTime)
    : query.time
      ? query.time * 1000
      : Date.now();

  // no map on mobile summary view
  const map =
    !detailView && breakpoint !== 'large'
      ? null
      : renderMap(from, to, viaPoints, combinedEdges, selectedIndex, detailView);

  const desktop = breakpoint === 'large';
  // must wait alternatives to render correct notifier
  const loadingAlt = altLoading();
  const waitAlternatives = hasNoTransitItineraries && loadingAlt;
  const loading =
    combinedMainState.loading === LOADSTATE.LOADING ||
    (relaxMainState.loading === LOADSTATE.LOADING && hasNoTransitItineraries) ||
    (combinedExternalRelaxState.loading === LOADSTATE.LOADING && hasNoTransitItineraries) ||
    waitAlternatives ||
    (streetHashes.includes(hash) && loadingAlt); // viewing unfinished alt plan

  const settingsDrawer = settingsState.settingsOpen ? (
    <div className={desktop ? 'offcanvas' : 'offcanvas-mobile'}>
      <CustomizeSearch onToggleClick={toggleSettings} mobile={!desktop} />
    </div>
  ) : null;

  const feedbackProp = personalization && !streetHashes.includes(hash) ? giveFeedback : null;

  // in mobile, settings drawer hides other content
  const panelHidden = !desktop && settingsDrawer !== null;
  let content; // bottom content of itinerary panel
  if (panelHidden) {
    content = null;
  } else if (loading) {
    content = (
      <div style={{ position: 'relative', height: 200 }}>
        <Loading />
      </div>
    );
  } else if (detailView) {
    if (naviMode) {
      content = (
        <div>
          {!isNavigatorIntroDismissed || locationPermissionsLoadState === LOADSTATE.LOADING ? (
            <>
              <NavigatorIntroModal
                isOpen
                onPrimaryClick={toggleNavigatorIntro}
                onClose={cancelNavigatorUsage}
                onOpenGeolocationInfo={toggleGeolocationInfo}
              />
              {isGeolocationInfoOpen && (
                <NaviGeolocationInfoModal isOpen onClose={toggleGeolocationInfo} />
              )}
            </>
          ) : (
            <NaviContainer
              focusToLeg={focusToLeg}
              focusToPoint={focusToPoint}
              relayEnvironment={relayEnvironment}
              setNavigation={setNavigation}
              mapRef={mwtRef.current}
              mapLayerRef={mapLayerRef}
              isNavigatorIntroDismissed={isNavigatorIntroDismissed}
              settings={settings}
            />
          )}
        </div>
      );
    } else {
      let carEmissions = carPlan?.edges?.[0]?.node.emissionsPerPerson?.co2;
      // show navi if search is not in past and not more than 24 hours in future
      const presentSearch =
        Date.parse(combinedEdges[selectedIndex]?.node.end) > Date.now() &&
        Date.parse(combinedEdges[selectedIndex]?.node.start) < Date.now() + 24 * 3600 * 1000;

      const navigateHook =
        !desktop && config.navigation && presentSearch
          ? () => startNavigationWithAnalytics(combinedEdges[selectedIndex]?.node)
          : undefined;
      carEmissions = carEmissions ? Math.round(carEmissions) : undefined;
      content = (
        <ItineraryTabs
          isMobile={!desktop}
          tabIndex={selectedIndex}
          recommendedIndex={recommendedItinerary.current}
          feedback={feedback}
          giveFeedback={feedbackProp}
          changeHash={changeHash}
          plan={plan}
          planEdges={combinedEdges}
          focusToPoint={focusToPoint}
          focusToLeg={focusToLeg}
          carEmissions={carEmissions}
          bikePublicItineraryCount={bikePublicPlan.bikePublicItineraryCount}
          carPublicItineraryCount={carPublicPlan.carPublicItineraryCount}
          openSettings={showSettingsPanel}
          relayEnvironment={relayEnvironment}
          startNavigation={navigateHook}
        />
      );
    }
  } else {
    if (mainState.loading === LOADSTATE.UNSET) {
      return null; // do not render 'no itineraries' before searches
    }
    const settingsNotification =
      !showRelaxedPlanNotifier && // show only on notifier about limitations
      settingsLimitRouting(config) &&
      !isEqualItineraries(mainState.plan?.edges, relaxMainState.plan?.edges) &&
      relaxMainState.plan?.edges?.length > 0 &&
      !settingsState.settingsChanged &&
      !hash; // no notifier on p&r or bike&public lists

    content = (
      <ItineraryListContainer
        activeIndex={selectedIndex}
        recommendedIndex={recommendedItinerary.current}
        feedback={feedback}
        giveFeedback={feedbackProp}
        planEdges={combinedEdges}
        bikeParkItineraryCount={bikePublicPlan.bikeParkItineraryCount}
        carDirectItineraryCount={carPublicPlan.carDirectItineraryCount}
        showRelaxedPlanNotifier={showRelaxedPlanNotifier}
        rentalVehicleNotifierId={rentalVehicleNotifierId}
        separator2={hash ? undefined : mainState.separator2}
        onLater={onLater}
        onEarlier={onEarlier}
        focusToHeader={focusToHeader}
        loading={loading}
        loadingMore={mainState.loadingMore}
        settingsNotification={settingsNotification}
        separator1={hash ? undefined : mainState.separator1}
        topNote={mainState.topNote}
        bottomNote={mainState.bottomNote}
        searchTime={searchTime}
        routingErrors={plan?.routingErrors}
        from={from}
        to={to}
        error={mainState.error}
        walking={walkPlan?.edges?.length > 0}
        biking={bikePlan?.edges?.length > 0 || !!bikePublicPlan?.edges?.length}
        driving={
          (settings.includeCarSuggestions && carPlan?.edges?.length > 0) ||
          !!carPublicPlan?.edges?.length ||
          !!parkRidePlan?.edges?.length
        }
      />
    );
  }

  const showCarPublicPlan = carPublicPlan.carPublicItineraryCount > 0;

  const showAltBar =
    !detailView &&
    !panelHidden &&
    !streetHashes.includes(hash) &&
    (loadingAlt || // show skeleton
      walkPlan?.edges?.length ||
      bikePlan?.edges?.length ||
      bikePublicPlan?.edges?.length ||
      parkRidePlan?.edges?.length ||
      (settings.includeCarSuggestions && carPlan?.edges?.length) ||
      carPublicPlan?.edges?.length);

  const alternativeItineraryBar = showAltBar ? (
    <AlternativeItineraryBar
      selectStreetMode={selectStreetMode}
      weatherData={weatherState.weatherData}
      walkPlan={walkPlan}
      bikePlan={bikePlan}
      bikePublicPlan={bikePublicPlan}
      parkRidePlan={parkRidePlan}
      carPlan={settings.includeCarSuggestions && !showCarPublicPlan ? carPlan : undefined}
      carPublicPlan={showCarPublicPlan ? carPublicPlan : undefined}
      loading={loading || loadingAlt || weatherState.loading}
    />
  ) : null;

  const header = !detailView && !panelHidden && (
    <>
      <SrMessage
        id={ariaRef.current}
        values={ariaValuesRef.current}
        role="status"
        aria-live="polite"
      />
      <ItineraryPageControls params={params} toggleSettings={toggleSettings} />
      {alternativeItineraryBar}
    </>
  );

  if (desktop) {
    const title = (
      <span ref={headerRef} tabIndex={-1}>
        <FormattedMessage
          id={detailView ? 'itinerary-page.title' : 'summary-page.title'}
          defaultMessage="Itinerary suggestions"
        />
      </span>
    );
    // in detail view or parkride and bike+public, back button should pop out last path segment
    const bckBtnFallback = detailView || altTransitHash.includes(hash) ? 'pop' : undefined;

    return (
      <DesktopView
        title={title}
        header={header}
        bckBtnFallback={bckBtnFallback}
        content={content}
        settingsDrawer={settingsDrawer}
        map={map}
        scrollable
      />
    );
  }

  return settingsDrawer ? (
    <div className="mobile">{settingsDrawer}</div>
  ) : (
    <MobileView
      header={header}
      content={content}
      map={map}
      ref={mobileRef}
      enableBottomScroll={!naviMode}
    />
  );
}

ItineraryPageContent.propTypes = {
  content: PropTypes.node,
  map: PropTypes.shape({ type: PropTypes.func.isRequired }),
};

export default function ItineraryPage(props) {
  return (
    <ItineraryContextProvider>
      <ItineraryPageContent {...props} />
    </ItineraryContextProvider>
  );
}
