import isEmpty from 'lodash/isEmpty';
import isEqual from 'lodash/isEqual';
import pick from 'lodash/pick';
import SunCalc from 'suncalc';
import { PlannerMessageType, ExtendedRouteTypes } from '../../../shared/utils/constants';
import { addAnalyticsEvent } from '../../../shared/utils/analyticsUtils';
import { boundWithMinimumArea } from '../../../shared/utils/geo-utils';
import {
  compressLegs,
  getTotalBikingDistance,
  getTotalDrivingDistance,
  hasAirplaneLegs,
  hasScooterLegs,
  hasTaxiLegs,
  isBikeRentalLeg,
  isCallAgencyLeg,
  isDirectItineraryWithAllowedRouteTypes,
} from '../../utils/legUtils';
import { getLegGeometryPoints } from '../../utils/itineraryGeometry';
import { getMapLayerOptions } from '../../utils/mapLayerUtils';
import { getDefaultSettings, getSettings } from '../../utils/planParamUtil';
import { getStartTimeWithColon } from '../../utils/timeUtils';
import { splitGtfsId } from '../../../shared/utils/gtfs';
import { getItineraryPagePath } from '../../../shared/utils/path';
import { locationToUri } from '../../../shared/utils/otpStrings';

export const DEFAULT_ITINERARY_MAP_LAYER_OPTIONS = getMapLayerOptions({
  lockedMapLayers: ['vehicles', 'citybike', 'stop'],
  selectedMapLayers: ['vehicles'],
});

/** Returns whether the itinerary has started at the given time. */
export function isItineraryStarted(itinerary, now) {
  return Date.parse(itinerary.start) <= now;
}

/** Returns whether an itinerary is eligible for navigation by time. */
export function isItineraryInNavigationWindow(itinerary, now) {
  return Date.parse(itinerary?.end) > now && Date.parse(itinerary?.start) < now + 24 * 3600 * 1000;
}

/** Checks navigator mode limits against compressed legs. */
export function areNavigationModesSupported(legs) {
  const itinerary = { legs };
  return (
    !legs.every(leg => leg.mode === 'WALK') &&
    !legs.every(leg => leg.mode === 'BICYCLE') &&
    !hasTaxiLegs(itinerary) &&
    !hasScooterLegs(itinerary) &&
    !hasAirplaneLegs(itinerary) &&
    !legs.some(isBikeRentalLeg) &&
    getTotalDrivingDistance(itinerary) === 0
  );
}

/** Returns a planner path for the snapshot endpoints at the current time. */
export function getCurrentRoutesPath(snapshot) {
  const toPlannerLocation = point =>
    locationToUri({ ...point, lat: point.lat === 0 ? '0' : point.lat });
  return getItineraryPagePath(toPlannerLocation(snapshot.from), toPlannerLocation(snapshot.to));
}

/**
 * Returns the index of selected itinerary. Attempts to look for
 * the information in the location's state and pathname, respectively.
 * Otherwise, pre-selects the first non-cancelled itinerary or, failing that,
 * defaults to the index 0.
 *
 * @param {{ pathname: string, state: * }} location the current location object.
 * @param {*} edges the itineraries retrieved from OTP.
 * @param {number} defaultValue the default value, defaults to 0.
 */
export function getSelectedItineraryIndex({ pathname, state } = {}, edges = []) {
  // path defines the selection in detail view
  const lastURLSegment = pathname?.split('/').pop();
  if (lastURLSegment !== '') {
    const index = Number(pathname?.split('/').pop());
    if (!Number.isNaN(index)) {
      if (index >= edges.length) {
        return 0;
      }
      return index;
    }
  }

  // in summary view, look the location state
  if (state?.selectedItineraryIndex !== undefined) {
    if (state.selectedItineraryIndex < edges.length) {
      return state.selectedItineraryIndex;
    }
    return 0;
  }

  /*
   * If state does not exist, for example when accessing the summary
   * page by an external link, we check if an itinerary selection is
   * supplied in URL and make that the selection.
   */

  return 0;
}

/**
 * Report any errors that happen when showing summary
 *
 * @param {Error|string|any} error
 */
export function reportError(error) {
  addAnalyticsEvent({
    category: 'Itinerary',
    action: 'ErrorLoading',
    name: 'ItineraryPage',
    message: error.message || error,
    stack: error.stack || null,
  });
}

export function getTopics(legs, config) {
  const itineraryTopics = [];

  if (legs) {
    const { realTime, feedIds } = config;

    legs.forEach(leg => {
      if (leg.transitLeg && leg.trip?.stoptimesForDate?.[0] && leg.route) {
        const { feedId, entityId: tripId } = splitGtfsId(leg.trip.gtfsId);
        if (realTime && feedIds.includes(feedId)) {
          itineraryTopics.push({
            route: splitGtfsId(leg.route.gtfsId).entityId,
            shortName: leg.route.shortName,
            type: leg.route.type,
            feedId,
            mode: leg.mode.toLowerCase(),
            direction: Number(leg.trip.directionId),
            tripStartTime: getStartTimeWithColon(leg.trip.stoptimesForDate[0].scheduledDeparture),
            tripId,
          });
        }
      }
    });
  }
  return itineraryTopics;
}

export function getBounds(edges, from, to, viaPoints) {
  // Decode all legs of all itineraries into latlong arrays,
  // and concatenate into one big latlong array
  const bounds = [
    [from.lat, from.lon],
    [to.lat, to.lon],
  ];
  viaPoints.forEach(p => bounds.push([p.lat, p.lon]));
  return boundWithMinimumArea(
    bounds
      .concat(...edges.map(e => [].concat(...e.node.legs.map(getLegGeometryPoints))))
      .filter(([lat, lon]) => Number.isFinite(lat) && Number.isFinite(lon)),
  );
}

// Leg fields that identify a leg when comparing itineraries.
const legProperties = [
  'mode',
  'from.lat',
  'from.lon',
  'to.lat',
  'to.lon',
  'from.stop.gtfsId',
  'to.stop.gtfsId',
  'trip.gtfsId',
];

/**
 * Whether two itineraries consist of equivalent legs, compared by
 * legProperties. Timing is not considered.
 */
function hasSameLegs(a, b) {
  const legsA = a.node.legs;
  const legsB = b.node.legs;
  return (
    legsA.length === legsB.length &&
    legsA.every((leg, i) => isEqual(pick(leg, legProperties), pick(legsB[i], legProperties)))
  );
}

/**
 * Compare two itinerary lists as a whole: same length, and the itineraries at
 * each index have equivalent legs. Order-sensitive and ignores start/end times.
 * Returns true if the lists are equivalent.
 *
 * Use this to tell whether two plans are the same result. To drop individual
 * itineraries that are already shown, use removeDuplicateEdges instead.
 *
 * @param {Array} itins
 * @param {Array} itins2
 */
export function isEqualItineraries(itins, itins2) {
  if (!itins && !itins2) {
    return true;
  }
  if (!itins || !itins2 || itins.length !== itins2.length) {
    return false;
  }
  return itins.every((itin, i) => hasSameLegs(itin, itins2[i]));
}

/**
 * Remove edges that duplicate any already shown edge. Unlike
 * isEqualItineraries, this works per itinerary regardless of list position
 * and also requires matching start and end times, so the same route at a
 * different departure is kept.
 *
 * @param {Array} edges - newly fetched edges
 * @param {Array} shownEdges - edges already in the list
 */
export function removeDuplicateEdges(edges, shownEdges) {
  return edges.filter(
    edge =>
      !shownEdges.some(
        shown =>
          edge.node.start === shown.node.start &&
          edge.node.end === shown.node.end &&
          hasSameLegs(edge, shown),
      ),
  );
}

export function filterItinerariesByFeedId(plan, config) {
  if (!plan?.edges) {
    return plan;
  }
  const newEdges = [];
  plan.edges.forEach(edge => {
    let skip = false;
    for (let i = 0; i < edge.node.legs.length; i++) {
      const { feedId } = splitGtfsId(edge.node.legs[i].route?.gtfsId);

      if (
        feedId && // if feedId is undefined, leg  is non transit -> don't drop
        !config.feedIds.includes(feedId) // feedId is not allowed
      ) {
        skip = true;
        break;
      }
    }
    if (!skip) {
      newEdges.push(edge);
    }
  });
  return { ...plan, edges: newEdges };
}

const settingsToCompare = ['walkBoardCost', 'ticketTypes', 'walkReluctance'];
export function settingsLimitRouting(config) {
  const defaultSettings = getDefaultSettings(config);
  const currentSettings = getSettings(config);
  const defaultSettingsToCompare = pick(defaultSettings, settingsToCompare);
  const currentSettingsToCompare = pick(currentSettings, settingsToCompare);

  return !(
    isEqual(defaultSettingsToCompare, currentSettingsToCompare) &&
    defaultSettings.modes.every(m => currentSettings.modes.includes(m))
  );
}

export function setCurrentTimeToURL(config, match) {
  if (!match.location?.query?.time) {
    const newLocation = {
      ...match.location,
      query: { ...match.location.query, time: Math.floor(Date.now() / 1000).toString() },
    };
    match.router.replace(newLocation);
  }
}

function configClient(itineraryTopics, config) {
  const { realTime } = config;
  const feedIds = Array.from(new Set(itineraryTopics.map(topic => topic.feedId)));
  let feedId;
  /* handle multiple feedid case */
  feedIds.forEach(fId => {
    if (!feedId && realTime[fId]) {
      feedId = fId;
    }
  });
  const source = feedId && realTime[feedId];
  if (source && source.active) {
    return { ...source, feedId, options: itineraryTopics.length ? itineraryTopics : null };
  }
  return null;
}

export function stopClient(actions) {
  actions.stop();
}

export function startClient(itineraryTopics, actions, config) {
  if (!isEmpty(itineraryTopics)) {
    const clientConfig = configClient(itineraryTopics, config);
    if (clientConfig) {
      actions.start(clientConfig);
    }
  }
}

export function updateClient(itineraryTopics, actions, config) {
  const { client, topics } = actions;

  if (isEmpty(itineraryTopics)) {
    stopClient(actions);
    return;
  }
  if (client) {
    const clientConfig = configClient(itineraryTopics, config);
    if (clientConfig) {
      actions.changeTopics({ ...clientConfig, client, oldTopics: topics });
      return;
    }
    stopClient(actions);
  }
  startClient(itineraryTopics, actions, config);
}

export function addBikeStationMapForRentalVehicleItineraries() {
  return getMapLayerOptions({
    lockedMapLayers: ['vehicles', 'citybike', 'stop'],
    selectedMapLayers: ['vehicles', 'citybike'],
  });
}

/**
 * Return an object containing key vehicleRentalStations that is a list of rental
 * station ids to hide on map.
 *
 * @param {Boolean} hasVehicleRentalStation if there are rental stations.
 * @param {*} selectedItinerary itinerary which can contain rental stations.
 */
export function getRentalStationsToHideOnMap(hasVehicleRentalStation, selectedItinerary) {
  const objectsToHide = { vehicleRentalStations: [] };
  if (hasVehicleRentalStation) {
    objectsToHide.vehicleRentalStations = selectedItinerary?.legs
      ?.filter(leg => leg.from.vehicleRentalStation)
      .map(station => station.from?.vehicleRentalStation.stationId);
  }
  return objectsToHide;
}

/** Assemble map bounds and layers for an itinerary selection. */
export function getItineraryMapProps({
  planEdges,
  activeIndex,
  from,
  to,
  viaPoints,
  mapState,
  mapLayers,
  defaultMapLayerOptions,
  config,
}) {
  const view = {};
  if (mapState.bounds) {
    view.bounds = mapState.bounds;
  } else if (mapState.center) {
    view.lat = mapState.center.lat;
    view.lon = mapState.center.lon;
    view.zoom = mapState.zoom;
  } else {
    view.bounds = getBounds(planEdges, from, to, viaPoints);
  }

  const itinerary = planEdges?.[activeIndex]?.node;
  const hasRentalStation = itinerary?.legs.some(leg => leg.from.vehicleRentalStation);
  const flexLeg = itinerary?.legs.find(isCallAgencyLeg);
  const flexRouteGtfsId = flexLeg?.route?.gtfsId?.split(':')[0];
  const isFlexBus = config.flex.internal.agencies.find(
    agency => agency.split(':')[0] === flexRouteGtfsId,
  );
  const updatedMapLayers = { ...mapLayers };
  if (isFlexBus && flexRouteGtfsId) {
    updatedMapLayers.areaStop = { routeGtfsId: flexRouteGtfsId };
  }

  return {
    ...view,
    mapLayers: updatedMapLayers,
    mapLayerOptions: hasRentalStation
      ? addBikeStationMapForRentalVehicleItineraries()
      : defaultMapLayerOptions,
    objectsToHide: getRentalStationsToHideOnMap(hasRentalStation, itinerary),
  };
}

// These are icons that contains sun
const dayNightIconIds = [1, 2, 21, 22, 23, 41, 42, 43, 61, 62, 71, 72, 73];

export function checkDayNight(iconId, time, lat, lon) {
  const date = new Date(time);
  const sunCalcTimes = SunCalc.getTimes(date, lat, lon);
  const sunrise = sunCalcTimes.sunrise.getTime();
  const sunset = sunCalcTimes.sunset.getTime();
  if ((sunrise > time || sunset < time) && dayNightIconIds.includes(iconId)) {
    // Night icon = iconId + 100
    return iconId + 100;
  }
  return iconId;
}

const STREET_LEG_MODES = ['WALK', 'BICYCLE', 'CAR', 'SCOOTER'];

/**
 * Filters away itineraries that don't use transit
 */
export function transitEdges(edges) {
  if (!edges) {
    return [];
  }
  return edges.filter(edge => !edge.node.legs.every(leg => STREET_LEG_MODES.includes(leg.mode)));
}

/**
 * Filters away itineraries that
 * 1. don't use scooters
 * 2. only use scooters (unless allowed by allowDirectScooterJourneys)
 * 3. use scooters that are not vehicles
 */
export function filterScooterEdges(edges, allowDirectScooterJourneys) {
  if (!edges) {
    return [];
  }

  const filteredEdges = [];

  edges.forEach(edge => {
    let hasScooterLeg = false;
    let hasNonScooterLeg = false;
    let allScooterLegsHaveRentalVehicle = true;

    edge.node.legs.forEach(leg => {
      if (leg.mode === 'SCOOTER' && leg.from.rentalVehicle) {
        hasScooterLeg = true;
      } else if (leg.mode !== 'SCOOTER' && leg.mode !== 'WALK') {
        hasNonScooterLeg = true;
      }

      if (leg.mode === 'SCOOTER' && !leg.from.rentalVehicle) {
        allScooterLegsHaveRentalVehicle = false;
      }
    });

    if (
      hasScooterLeg &&
      allScooterLegsHaveRentalVehicle &&
      (hasNonScooterLeg || allowDirectScooterJourneys)
    ) {
      filteredEdges.push(edge);
    }
  });

  return filteredEdges;
}

/**
 * Filters away plain walk
 */
export function filterWalk(edges) {
  if (!edges) {
    return [];
  }
  return edges.filter(edge => !edge.node.legs.every(leg => leg.mode === 'WALK'));
}

/**
 * Filters itineraries that don't use given mode
 */
export function filterItineraries(edges, modes) {
  if (!edges) {
    return [];
  }
  return edges.filter(edge => edge.node.legs.some(leg => modes.includes(leg.mode)));
}

export function filterItinerariesByRouteType(edges, types) {
  if (!edges) {
    return [];
  }
  return edges.filter(edge => edge.node.legs.some(leg => types.includes(leg.route?.type)));
}

/**
 * Usually selects the first flex edge from a pre-filtered list.
 * If the showBothDirectAndTransitResults flag is true and a direct flex itinerary exists,
 * this function selects 2 edges: the direct flex itinerary and the next transit itinerary (if it exists).
 * OTP always returns the direct flex itinerary as the first result (if one exists).
 *
 * @param {Array} edges - Pre-filtered flex edges (must only contain flex itineraries of the given types).
 * @param {number[]} allowedRouteTypes - Allowed route types used to identify direct flex itineraries (e.g. ExtendedRouteTypes.CallAgency).
 * @param {boolean} showBothDirectAndTransitResults - When true, returns both a direct and transit itinerary if both exist; otherwise returns 1.
 */
function selectEdgesWithAllowedRouteTypes(
  edges,
  allowedRouteTypes,
  showBothDirectAndTransitResults,
) {
  const hasDirect = edges.some(e =>
    isDirectItineraryWithAllowedRouteTypes(e.node, allowedRouteTypes),
  );
  return edges.slice(0, hasDirect && showBothDirectAndTransitResults ? 2 : 1);
}

/**
 * Pick combination of itineraries for bike and transit
 */
export function mergeBikeTransitPlans(bikeParkPlan, bikeTransitPlan) {
  // filter plain walking / biking away, and also no biking
  const bikeParkEdges = transitEdges(bikeParkPlan?.edges).filter(
    i => getTotalBikingDistance(i.node) > 0,
  );
  const bikePublicEdges = transitEdges(bikeTransitPlan?.edges).filter(
    i => getTotalBikingDistance(i.node) > 0,
  );

  // show 6 bike + transit itineraries, preferably 3 of both kind.
  // If there is not enough of a kind, take more from the other kind
  let n1 = bikeParkEdges.length;
  let n2 = bikePublicEdges.length;
  if (n1 < 3) {
    n2 = Math.min(6 - n1, n2);
  } else if (n2 < 3) {
    n1 = Math.min(6 - n2, n1);
  } else {
    n1 = 3;
    n2 = 3;
  }
  return {
    searchDateTime: bikeParkPlan.searchDateTime,
    edges: [...bikeParkEdges.slice(0, n1), ...bikePublicEdges.slice(0, 3)].map(edge => {
      return { ...edge, node: { ...edge.node, legs: compressLegs(edge.node.legs) } };
    }),
    bikeParkItineraryCount: n1,
    bikePublicItineraryCount: n2,
  };
}

/**
 * Parse the car transit plan which possibly includes a direct route.
 */
export function parseCarTransitPlan(carTransitPlan) {
  let carEdges = carTransitPlan?.edges || [];
  let carDirectItineraryCount = 0;
  let carPublicItineraryCount = carEdges.length;
  const maxCarPublicCount = 5;

  if (carEdges.length > 0) {
    // If the first route is a direct route.
    if (carEdges?.[0]?.node.legs.every(leg => !leg.transitLeg)) {
      carDirectItineraryCount = 1;
      carPublicItineraryCount -= 1;
    } else if (carEdges.length > maxCarPublicCount) {
      carPublicItineraryCount = maxCarPublicCount;
      carEdges = carEdges.slice(0, maxCarPublicCount);
    }
  }

  return {
    searchDateTime: carTransitPlan.searchDateTime,
    edges: carEdges,
    carDirectItineraryCount,
    carPublicItineraryCount,
  };
}

export function getSortedEdges(edges, arriveBy) {
  const sortedEdges = [...edges];
  sortedEdges.sort((a, b) => {
    if (a.node.end === b.node.end) {
      return 0;
    }
    if (arriveBy) {
      return b.node.end > a.node.end ? 1 : -1;
    }
    return a.node.end > b.node.end ? 1 : -1;
  });
  return sortedEdges;
}

/**
 * Merges a small set of additional edges (flex or scooter) with the main
 * transit plan edges, sorts the combined result, and caps the total at 5.
 *
 * @param {Array} additionalEdges - Pre-selected flex or scooter edges to prepend (amount of edges should be 1 or 2).
 * @param {Object} transitPlan - The main transit plan object with an `edges` array.
 * @param {boolean} arriveBy - Whether the search is arrive-by (affects sort order).
 */
function sortAndMergePlans(additionalEdges, transitPlan, arriveBy) {
  const transitPlanEdges = transitPlan.edges || [];
  const maxTransitEdges = Math.max(5 - additionalEdges.length, 0);

  // special case: if transitplan only has one walk itinerary, don't show external plan if it arrives later.
  if (
    transitPlanEdges.length === 1 &&
    transitPlanEdges[0].node.legs.every(leg => leg.mode === 'WALK') &&
    transitPlanEdges[0].node.end < additionalEdges[0]?.node.end
  ) {
    return transitPlan;
  }

  return {
    edges: getSortedEdges(
      [...additionalEdges, ...transitPlanEdges.slice(0, maxTransitEdges)],
      arriveBy,
    ).map(edge => {
      return { ...edge, node: { ...edge.node, legs: compressLegs(edge.node.legs) } };
    }),
  };
}

/**
 * Combine a scooter plan with the main transit plan.
 */
export function mergeScooterTransitPlan(
  scooterPlan,
  transitPlan,
  arriveBy,
  allowDirectScooterJourneys,
) {
  const filteredScooterEdges = filterScooterEdges(scooterPlan.edges, allowDirectScooterJourneys);
  const selectedScooterEdges = filteredScooterEdges.slice(0, 1);
  return sortAndMergePlans(selectedScooterEdges, transitPlan, arriveBy);
}

/**
 * Combine an external flex plan with the main transit plan.
 */
export function mergeExternalFlexPlan(
  externalPlan,
  transitPlan,
  arriveBy,
  showBothDirectAndTransitResults,
  allowedExternalFlexRouteTypes,
) {
  const filteredExternalFlexEdges = filterItinerariesByRouteType(
    externalPlan.edges,
    allowedExternalFlexRouteTypes,
  );
  const selectedExternalFlexEdges = selectEdgesWithAllowedRouteTypes(
    filteredExternalFlexEdges,
    allowedExternalFlexRouteTypes,
    showBothDirectAndTransitResults,
  );
  return sortAndMergePlans(selectedExternalFlexEdges, transitPlan, arriveBy);
}

/** Combine an internal flex plan with the main transit plan. */
export function mergeInternalFlexPlan(flexPlan, plan, arriveBy, showBothDirectAndTransitResults) {
  const allowedInternalFlexRouteTypes = [ExtendedRouteTypes.CallAgency];
  const filteredInternalFlexEdges = filterItinerariesByRouteType(
    flexPlan.edges,
    allowedInternalFlexRouteTypes,
  );
  const selectedInternalFlexEdges = selectEdgesWithAllowedRouteTypes(
    filteredInternalFlexEdges,
    allowedInternalFlexRouteTypes,
    showBothDirectAndTransitResults,
  );
  return sortAndMergePlans(selectedInternalFlexEdges, plan, arriveBy);
}

/** Combine a taxi zone plan with the main transit plan. */
export function mergeTaxiZonePlan(
  taxiZonePlan,
  transitPlan,
  arriveBy,
  showBothDirectAndTransitResults,
  allowedTaxiZoneRouteTypes,
) {
  const filteredEdges = filterItinerariesByRouteType(taxiZonePlan.edges, allowedTaxiZoneRouteTypes);
  const selectedEdges = selectEdgesWithAllowedRouteTypes(
    filteredEdges,
    allowedTaxiZoneRouteTypes,
    showBothDirectAndTransitResults,
  );
  return sortAndMergePlans(selectedEdges, transitPlan, arriveBy);
}

/**
 * Combine two sets of external plans.
 */
export function sortAndMergeExternalPlans(plan, planToMerge, arriveBy, maxTotalEdges = 5) {
  const edges = plan.edges || [];
  const edgesToMerge = planToMerge.edges || [];
  return {
    edges: getSortedEdges([...edges, ...edgesToMerge], arriveBy)
      .slice(0, maxTotalEdges)
      .map(edge => {
        return { ...edge, node: { ...edge.node, legs: compressLegs(edge.node.legs) } };
      }),
  };
}

const ITERATION_CANCEL_TIME = 20000; // ms, stop looking for more if something was found

export function quitIteration(plan, newPlan, planParams, startTime) {
  if (
    plan.edges.length >= planParams.numItineraries ||
    (plan.edges.length && plan.edges.length * (Date.now() - startTime) > ITERATION_CANCEL_TIME)
  ) {
    return true;
  }
  if (plan.routingErrors?.some(err => err.code === PlannerMessageType.WalkingBetterThanTransit)) {
    return true;
  }
  if (!plan.edges.length && planParams.noIterationsForShortTrips) {
    // searching short distance, and bike is available
    return true;
  }
  return false;
}

/**
 * Enables Navigator assisted journey on itinerary selection if all of the following resolve as true:
 * - a stored itinerary exists
 * - the stored itinerary is not a shared journey
 * - the stored itinerary ends in future
 * - the params stored along itinerary are identical to current URL parameters
 *
 * @param {{itinerary: itineraryShape, params: {from: string, to: string, queryTime: number, arriveBy: boolean, index: string}}} itinerary matchContext with URL params
 * @param {matchShape} match matchContext with URL params
 * @returns true if Navigator can be initialized with stored itinerary
 */
export const isStoredItineraryRelevant = ({ itinerary, params }, match) => {
  if (!itinerary || !params || params.sharedItineraryId) {
    return false;
  }

  return (
    Date.parse(itinerary.end) > Date.now() &&
    params.from === match.params.from &&
    params.to === match.params.to &&
    params.queryTime === match.location?.query?.time &&
    params.arriveBy === match.location?.query?.arriveBy &&
    params.hash === match.params.hash &&
    params.secondHash === match.params.secondHash
  );
};

const FAVOURITEBONUS = 0.5;
const ADJUSTMENT = 0.15;
const MINWEIGHT = 0.5;
const MAXWEIGHT = 2;

/**
 * Calculate itinerary score based on mode weights and favourite lines
 * Higher score = better match with user preferences
 */
function calculateScore(itinerary, weights, favourites) {
  const transitLegs = itinerary.legs.filter(leg => leg.transitLeg);

  if (!transitLegs.length) {
    return 0;
  }

  const totalWeight = transitLegs.reduce((sum, leg) => {
    const mode = leg.mode.toLowerCase();
    const weight = weights[mode] || 1.0;
    return sum + weight;
  }, 0);

  let score = totalWeight / transitLegs.length;

  // Add bonus if route contains a favourite line
  if (transitLegs.some(leg => favourites.includes(leg.route.gtfsId))) {
    score += FAVOURITEBONUS;
  }

  return score;
}

export function rateItineraries(edges, weights, favorites) {
  let topScore = 0;
  let topIndex = -1;
  let top;
  edges.forEach((e, i) => {
    const score = calculateScore(e.node, weights, favorites);
    if (score > topScore) {
      topScore = score;
      topIndex = i;
      top = e;
    }
  });
  if (topIndex > 0) {
    edges.splice(topIndex, 1);
    edges.unshift(top);
  }
  return top ? 0 : -1;
}

/**
 * Apply feedback to weights
 * Weights are clamped between MINWEIGHT and MAXWEIGHT
 */

export function applyFeedback(weights, itinerary, positive) {
  const adjustment = positive ? ADJUSTMENT : -ADJUSTMENT;
  const updated = { ...weights };

  const modes = new Set(
    itinerary.legs.filter(leg => leg.transitLeg).map(leg => leg.mode.toLowerCase()),
  );

  modes.forEach(mode => {
    const base = updated[mode] || 1;
    updated[mode] = Math.max(MINWEIGHT, Math.min(MAXWEIGHT, base + adjustment));
  });

  return updated;
}
