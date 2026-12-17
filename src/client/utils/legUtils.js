import cloneDeep from 'lodash/cloneDeep';
import { getTripOrRouteMode } from './modeUtils';
import { BIKEAVL_UNKNOWN } from '../../shared/utils/vehicleRentalUtils';
import { ExtendedRouteTypes, OtpCornerNamingPattern } from '../../shared/utils/constants';
import { stopCallTime, durationToString } from './timeUtils';
import { displayDistance } from '../../shared/utils/geo-utils';
import { splitStringToAddressAndPlace } from '../../shared/utils/otpStrings';

/**
 * Gets a (nested) property value from an object
 *
 * @param {Object.<string, any>} obj object with properties i.e. { foo: 'bar', baz: {qux: 'quux'} }
 * @param {string} propertyString string representation of object property i.e. foo, baz.qux
 * @returns {Object}
 */
function getNestedValue(obj, propertyString) {
  return propertyString.split('.').reduce((acc, part) => acc && acc[part], obj);
}

/**
 * Compares if given legs share any of the given properties.
 * Can be used to check if two separate leg objects are identical
 * Returns true if both legs are null|undefined
 *
 * @param {Object.<string, any>|undefined} leg1
 * @param {Object.<string, any>|undefined} leg2
 * @param {string[]} properties list of object fields to compare i.e. ['foo', 'bar.baz']
 * @returns {boolean}
 */
export function isAnyLegPropertyIdentical(leg1, leg2, properties) {
  if (leg1 === leg2) {
    return true;
  }

  if (!leg1 || !leg2) {
    return false;
  }

  for (let i = 0; i < properties.length; i++) {
    const property = properties[i];
    const val1 = getNestedValue(leg1, property);
    const val2 = getNestedValue(leg2, property);
    if (val1 && val2 && val1 === val2) {
      return true;
    }
  }
  return false;
}

/**
 * Get time as  milliseconds since the Unix Epoch
 */
export function legTime(lt) {
  const t = lt.estimated?.time || lt.scheduledTime;
  return Date.parse(t);
}

/**
 * Get time as 'hh:mm'
 */
export function legTimeStr(lt) {
  const t = lt.estimated?.time || lt.scheduledTime;
  const parts = t.split('T');
  const time = parts[1].split(':');
  return `${time[0]}:${time[1]}`;
}

/**
 * Get time as 'hh:mm:ss'
 */
export function legTimeAcc(lt) {
  const t = lt.estimated?.time || lt.scheduledTime;
  const parts = t.split('T')[1].split('+');
  return parts[0];
}

function sameBicycleNetwork(leg1, leg2) {
  if (leg1.from.vehicleRentalStation && leg2.from.vehicleRentalStation) {
    return (
      leg1.from.vehicleRentalStation.rentalNetwork.networkId ===
      leg2.from.vehicleRentalStation.rentalNetwork.networkId
    );
  }
  return true;
}

/**
 * Checks if both of the legs exist and are taken with a rented bicycle (rentedBike === true).
 *
 * @param {*} leg1 the first leg
 * @param {*} leg2 the second leg
 */
function continueWithRentedBicycle(leg1, leg2) {
  return (
    leg1 != null &&
    leg1.rentedBike === true &&
    leg2 != null &&
    leg2.rentedBike === true &&
    sameBicycleNetwork(leg1, leg2)
  );
}

/**
 * The leg mode depicts different types of leg available.
 */
export const LegMode = {
  Bicycle: 'BICYCLE',
  BicycleWalk: 'BICYCLE_WALK',
  CityBike: 'CITYBIKE',
  Walk: 'WALK',
  Car: 'CAR',
  Rail: 'RAIL',
  Wait: 'WAIT',
  Taxi: 'TAXI',
  Airplane: 'AIRPLANE',
  Scooter: 'SCOOTER',
};

/**
 * Extracts the mode for the given leg or mode.
 *
 * @param {*} legOrMode the leg or mode to extract the mode from
 * @returns LegMode, or undefined if the mode cannot be extracted
 */
export function getLegMode(legOrMode) {
  const mode =
    typeof legOrMode === 'string' || legOrMode instanceof String
      ? legOrMode
      : legOrMode && legOrMode.mode;
  switch ((mode || '').toUpperCase()) {
    case LegMode.Bicycle:
      return LegMode.Bicycle;
    case LegMode.BicycleWalk:
      return LegMode.BicycleWalk;
    case LegMode.CityBike:
      return LegMode.CityBike;
    case LegMode.Walk:
      return LegMode.Walk;
    case LegMode.Car:
      return LegMode.Car;
    case LegMode.Rail:
      return LegMode.Rail;
    case LegMode.Taxi:
      return LegMode.Taxi;
    case LegMode.Airplane:
      return LegMode.Airplane;
    case LegMode.Scooter:
      return LegMode.Scooter;
    default:
      return undefined;
  }
}

/**
 * Checks if both of the legs exist and are taken with mode 'BICYCLE'.
 *
 * @param {*} leg1 the first leg
 * @param {*} leg2 the second leg
 */
function continueWithBicycle(leg1, leg2) {
  const isBicycle1 = leg1.mode === LegMode.Bicycle || leg1.mode === LegMode.Walk;
  const isBicycle2 = leg2.mode === LegMode.Bicycle || leg2.mode === LegMode.Walk;
  return isBicycle1 && isBicycle2 && !leg1.to.vehicleParking;
}

export function getTripOrRouteText(trip, route, config, interliningWithRoute) {
  const showAgency = config.agency?.show;
  const shortName = route.shortName || trip?.tripShortName;
  if (interliningWithRoute && interliningWithRoute !== shortName) {
    return shortName ? `${shortName} / ${interliningWithRoute}` : interliningWithRoute;
  }
  if (shortName) {
    return shortName;
  }
  if (showAgency && route.agency) {
    return route.agency.name;
  }
  return '';
}

/**
 * Returns all legs after a given index in which the user can wait in the vehicle for the next transit leg
 * to start.
 * @param {*} legs An array of itinerary legs
 * @param {*} index Current index on the array
 */
export function getInterliningLegs(legs, index) {
  const interliningLegs = [];
  const interliningLines = [];
  let i = index;
  while (legs[i + 1] && legs[i + 1].interlineWithPreviousLeg) {
    interliningLegs.push(legs[i + 1]);
    if (legs[i + 1].route?.shortName) {
      interliningLines.push(legs[i + 1].route.shortName);
    }
    i += 1;
  }
  const uniqueLines = Array.from(new Set(interliningLines));

  return [uniqueLines, interliningLegs];
}

/**
 * Checks if the given index is the first interlining leg in a set of interlining legs.
 * @param {*} legs An array of itinerary legs
 * @param {*} index Current index on the array
 */
export function isFirstInterliningLeg(legs, i) {
  return (
    i + 1 < legs.length && !legs[i].interlineWithPreviousLeg && legs[i + 1].interlineWithPreviousLeg
  );
}

function bikingEnded(leg1) {
  return leg1.from.vehicleRentalStation && leg1.mode === 'WALK';
}

function getViaPointAddress(from, viaPoints) {
  if (!from || !from.lat || !from.lon || !from.viaLocationType) {
    return null;
  }
  return viaPoints.find(
    p =>
      Math.round(p.lat * 1e5) === Math.round(from.lat * 1e5) &&
      Math.round(p.lon * 1e5) === Math.round(from.lon * 1e5),
  );
}

// Once a via place is matched, it is used and will not match again.
function includesAndRemove(array, id) {
  const index = array.indexOf(id);
  if (index >= 0) {
    array.splice(index, 1);
    return true;
  }
  return false;
}

// Converts a StopCall (from leg.stopCalls) to a Place-compatible shape
function stopCallToPlace(sc) {
  const stop = sc.stopLocation;
  return {
    stop,
    lat: stop?.lat,
    lon: stop?.lon,
    name: stop?.name,
    arrival: stopCallTime(sc, 'arrival'),
  };
}

function isViaPointMatch(stop, viaPoints) {
  return (
    stop &&
    (includesAndRemove(viaPoints, stop.gtfsId) ||
      (stop.parentStation && includesAndRemove(viaPoints, stop.parentStation.gtfsId)))
  );
}

function syntheticEndpoint(originalEndpoint, place) {
  return {
    ...originalEndpoint,
    stop: place.stop,
    lat: place.stop.lat,
    lon: place.stop.lon,
    name: place.stop.name,
  };
}

/**
 * Split legs in case the via point belongs in the middle.
 * Once a via point is used, it is not matched again.
 *
 * @param originalLegs Leg objects from graphql query
 * @param viaPlaces Location objects (otpToLocation) from query parameter
 * @returns {*[]}
 */
export function splitLegsAtViaPoints(originalLegs, viaPlaces) {
  const splitLegs = [];
  // Once a via place is matched, it is used and will not match again.
  const viaPoints = viaPlaces.map(p => p.gtfsId);
  let nextLegStartsWithIntermediate = false;
  originalLegs.forEach(originalLeg => {
    const leg = { ...originalLeg };
    const intermediatePlaces = leg.stopCalls
      ? leg.stopCalls.slice(1, -1).map(stopCallToPlace)
      : leg.intermediatePlaces;
    if (
      nextLegStartsWithIntermediate ||
      (leg.transitLeg && isViaPointMatch(leg.from.stop, viaPoints))
    ) {
      leg.viaStopCall = true;
      nextLegStartsWithIntermediate = false;
    }
    if (intermediatePlaces && intermediatePlaces.length > 0) {
      let start = 0;
      let lastSplit = -1;
      intermediatePlaces.forEach((place, i) => {
        if (isViaPointMatch(place.stop, viaPoints)) {
          const leftLeg = {
            ...leg,
            to: syntheticEndpoint(leg.to, place),
            end: place.arrival,
            intermediatePlaces: intermediatePlaces.slice(start, i),
          };
          leg.viaStopCall = true;
          leg.start = place.arrival;
          leg.from = syntheticEndpoint(leg.from, place);
          splitLegs.push(leftLeg);
          start = i + 1;
          lastSplit = i;
        }
      });
      if (lastSplit >= 0) {
        const lastPlace = intermediatePlaces[lastSplit];
        leg.from = syntheticEndpoint(leg.from, lastPlace);
        leg.start = lastPlace.arrival;
        leg.intermediatePlaces = intermediatePlaces.slice(lastSplit + 1);
      } else {
        leg.intermediatePlaces = intermediatePlaces;
      }
    } else {
      leg.intermediatePlaces = [];
    }
    splitLegs.push(leg);
    if (leg.transitLeg && isViaPointMatch(leg.to.stop, viaPoints)) {
      nextLegStartsWithIntermediate = true;
    }
  });
  return splitLegs;
}

/**
 * Mark via points to legs and possible intermediatePlaces in them. Once a via
 * point is matched, it is not used again. Used for expanded view of the
 * itinerary.
 *
 * @param originalLegs Leg objects from graphql query
 * @param viaPlaces Location objects (otpToLocation) from query parameter
 * @returns {*[]}
 */
export function markViaPoints(originalLegs, viaPlaces) {
  const legs = [];
  originalLegs.forEach(leg => {
    const viaAddress = getViaPointAddress(leg.from, viaPlaces)?.address;
    const isViaPoint = !!leg.from.viaLocationType;

    const rawPlaces = leg.stopCalls
      ? leg.stopCalls.slice(1, -1).map(stopCallToPlace)
      : leg.intermediatePlaces;
    if (rawPlaces && rawPlaces.length > 0) {
      // ViaLocationType pass_through
      const viaPoints = viaPlaces.map(p => p.gtfsId);
      const intermediatePlaces = rawPlaces.map(place => ({
        ...place,
        isViaPoint: isViaPointMatch(place.stop, viaPoints),
      }));
      legs.push({ ...leg, intermediatePlaces, isViaPoint, viaAddress });
    } else {
      legs.push({ ...leg, intermediatePlaces: [], isViaPoint, viaAddress });
    }
  });
  return legs;
}

/**
 * Compresses the incoming legs (affects only legs with mode BICYCLE, WALK or CITYBIKE). These are combined
 * so that the person will be walking their bicycle and there won't be multiple similar legs
 * one after the other.
 *
 * @param {*} originalLegs an array of legs
 * @param {boolean} keepBicycleWalk whether to keep bicycle walk legs before and after a public transport leg
 */
export function compressLegs(originalLegs, keepBicycleWalk = false) {
  const usingOwnBicycle = originalLegs.some(
    leg => getLegMode(leg) === LegMode.Bicycle && leg.rentedBike === false,
  );
  const compressedLegs = [];
  let compressedLeg;
  let bikeParked = false;
  originalLegs.forEach((currentLeg, i) => {
    if (currentLeg.to?.vehicleParking && currentLeg.mode === LegMode.Bicycle) {
      bikeParked = true;
    }
    if (!compressedLeg) {
      compressedLeg = cloneDeep(currentLeg);
      return;
    }
    if (currentLeg.from.viaLocationType) {
      compressedLegs.push(compressedLeg);
      compressedLeg = cloneDeep(currentLeg);
      return;
    }

    if (keepBicycleWalk && usingOwnBicycle) {
      if (originalLegs[i + 1]?.transitLeg && currentLeg.mode !== 'BICYCLE') {
        compressedLegs.push(compressedLeg);
        compressedLeg = cloneDeep(currentLeg);
        return;
      }
      if (
        compressedLegs[compressedLegs.length - 1]?.transitLeg &&
        compressedLeg.mode !== 'BICYCLE'
      ) {
        compressedLegs.push(compressedLeg);
        compressedLeg = cloneDeep(currentLeg);
        return;
      }
    }
    if (usingOwnBicycle && continueWithBicycle(compressedLeg, currentLeg)) {
      // eslint-disable-next-line no-nested-ternary
      const newBikePark = compressedLeg.to.vehicleParking
        ? compressedLeg.to.vehicleParking
        : currentLeg.to.vehicleParking
          ? currentLeg.to.vehicleParking
          : null;
      compressedLeg.duration += currentLeg.duration;
      compressedLeg.distance += currentLeg.distance;
      compressedLeg.to = { ...currentLeg.to, ...{ vehicleParking: newBikePark } };
      compressedLeg.end = currentLeg.end;
      compressedLeg.mode = LegMode.Bicycle;
      return;
    }

    if (
      currentLeg.rentedBike &&
      continueWithRentedBicycle(compressedLeg, currentLeg) &&
      !bikingEnded(currentLeg)
    ) {
      compressedLeg.duration += currentLeg.duration;
      compressedLeg.distance += currentLeg.distance;
      compressedLeg.to = currentLeg.to;
      compressedLeg.end = currentLeg.end;
      compressedLeg.mode = LegMode.CityBike;
      return;
    }

    if (usingOwnBicycle && !bikeParked && getLegMode(compressedLeg) === LegMode.Walk) {
      compressedLeg.mode = LegMode.BicycleWalk;
    }

    compressedLegs.push(compressedLeg);
    compressedLeg = cloneDeep(currentLeg);

    if (usingOwnBicycle && !bikeParked && getLegMode(currentLeg) === LegMode.Walk) {
      compressedLeg.mode = LegMode.BicycleWalk;
    }
  });

  if (compressedLeg) {
    compressedLegs.push(compressedLeg);
  }
  return compressedLegs;
}

function sumDistances(legs) {
  return legs.map(l => l.distance).reduce((x, y) => (x || 0) + (y || 0), 0);
}
export function isWalkLeg(leg) {
  return LegMode.Walk === getLegMode(leg);
}
export function isWalkOrBicycleWalkLeg(leg) {
  return [LegMode.BicycleWalk, LegMode.Walk].includes(getLegMode(leg));
}
export function isBikeOrCityBikeLeg(leg) {
  return [LegMode.Bicycle, LegMode.CityBike].includes(getLegMode(leg));
}
export function isBikeOrScooterRentalLeg(leg) {
  return !!leg?.rentedBike;
}
export function isBikeRentalLeg(leg) {
  return isBikeOrCityBikeLeg(leg) && leg.rentedBike;
}
export function isBikeParkLeg(leg) {
  return LegMode.Bicycle === getLegMode(leg) && leg.to.vehicleParking;
}
export function isScooterLeg(leg) {
  return LegMode.Scooter === getLegMode(leg);
}
export function isAirplaneLeg(leg) {
  return LegMode.Airplane === getLegMode(leg);
}
export function isCarLeg(leg) {
  return LegMode.Car === getLegMode(leg);
}
/**
 * Whether the user's own car is used and never parked during the itinerary.
 */
export function isUsingOwnCarWholeTrip(legs) {
  return legs.some(isCarLeg) && legs.every(leg => !leg.to.vehicleParking);
}
export function isCarParkLeg(leg) {
  return LegMode.Car === getLegMode(leg) && leg.to.vehicleParking;
}
/** Rental network id of the bike station or vehicle at the place, if any. */
export function rentalNetworkId(place) {
  return (
    place?.vehicleRentalStation?.rentalNetwork.networkId ||
    place?.rentalVehicle?.rentalNetwork.networkId
  );
}

export function isTaxiLeg(leg) {
  return LegMode.Taxi === getLegMode(leg);
}
export function isCallAgencyLeg(leg) {
  return leg.route?.type === ExtendedRouteTypes.CallAgency;
}

export function isDirectItineraryWithAllowedRouteTypes(itinerary, allowedRouteTypes) {
  const legsWithRoute = itinerary.legs.filter(leg => !!leg.route);
  return legsWithRoute.length === 1 && allowedRouteTypes.includes(legsWithRoute[0].route.type);
}
export function isTaxiZoneLeg(leg, allowedTaxiZoneRouteTypes) {
  return !leg.transitLeg && allowedTaxiZoneRouteTypes.includes(leg.route?.type);
}
export function isLegWithRoute(leg, allowedTaxiZoneRouteTypes) {
  return leg.transitLeg || isTaxiZoneLeg(leg, allowedTaxiZoneRouteTypes);
}
export function isBoardableLeg(leg, allowedTaxiZoneRouteTypes) {
  return (
    leg.transitLeg || isBikeOrScooterRentalLeg(leg) || isTaxiZoneLeg(leg, allowedTaxiZoneRouteTypes)
  );
}

export function hasTaxiLegs(itinerary) {
  return itinerary.legs.some(isTaxiLeg);
}
export function hasScooterLegs(itinerary) {
  return itinerary.legs.some(isScooterLeg);
}
export function hasAirplaneLegs(itinerary) {
  return itinerary.legs.some(isAirplaneLeg);
}

export function hasOneTransitLeg(itinerary) {
  return itinerary.legs.filter(leg => leg.transitLeg).length === 1;
}

/**
 * Calculates and returns the total walking distance undertaken in an itinerary.
 * This could be used as a fallback if the backend returns an invalid value.
 *
 * @param {*} itinerary the itinerary to extract the total walking distance from
 */
export function getTotalWalkingDistance(itinerary) {
  // TODO: could be itinerary.walkDistance, but that is invalid for CITYBIKE legs
  return sumDistances(itinerary.legs.filter(isWalkOrBicycleWalkLeg));
}

/**
 * Calculates and returns the total biking distance undertaken in an itinerary.
 *
 * @param {*} itinerary the itinerary to extract the total biking distance from
 */
export function getTotalBikingDistance(itinerary) {
  return sumDistances(itinerary.legs.filter(isBikeOrCityBikeLeg));
}

export function getTotalDrivingDistance(itinerary, config = {}) {
  // Don't rely only driving legs when calculating the one way journey.
  if (config.emphasizeOneWayJourney) {
    return sumDistances(itinerary.legs);
  }
  return sumDistances(itinerary.legs.filter(isCarLeg));
}

/**
 * Calculates and returns the total distance undertaken in an itinerary.
 *
 * @param {*} itinerary the itinerary to extract the total distance from
 */
export function getTotalDistance(itinerary) {
  return sumDistances(itinerary.legs);
}

/**
 * Gets the indicator color for the current amount of citybikes available.
 *
 * @param {number} available the number of bikes currently available
 * @param {*} config the configuration for the software installation
 */
export function getVehicleAvailabilityIndicatorColor(available, config) {
  return (
    // eslint-disable-next-line no-nested-ternary
    available === 0
      ? config.colors.caution
      : available > config.vehicleRental.fewAvailableCount
        ? '#3B7F00'
        : '#FCBC19'
  );
}

/* Gets the indicator text color if  few bikes are available
 *
 * @param {number} available the number of bikes currently available
 * @param {*} config the configuration for the software installation/
 */
export function getVehicleAvailabilityTextColor(available, config) {
  return available <= config.vehicleRental.fewAvailableCount && available > 0 ? '#333' : '#fff';
}

/**
 * Attempts to retrieve any relevant information from the leg that could be shown
 * as the related icon's badge.
 *
 * @param {*} leg the leg to extract the props from
 * @param {*} config the configuration for the software installation
 */
export function getLegBadgeProps(leg, config) {
  if (
    !leg.rentedBike ||
    !leg.from ||
    !leg.from.vehicleRentalStation ||
    config.vehicleRental.capacity === BIKEAVL_UNKNOWN ||
    leg.mode === 'WALK' ||
    leg.mode === 'SCOOTER'
  ) {
    return undefined;
  }
  const { total } = leg.from.vehicleRentalStation?.availableVehicles || 0;
  return {
    badgeFill: getVehicleAvailabilityIndicatorColor(total, config),
    badgeText: `${total}`,
    badgeTextFill: getVehicleAvailabilityTextColor(total, config),
  };
}

export function getZoneLabel(zoneId, config) {
  if (config.zoneIdMapping) {
    return config.zoneIdMapping[zoneId];
  }
  return zoneId;
}

export function getNewMinMaxCharCodes(newCharCode, minCharCode, maxCharCode) {
  let newMin = minCharCode;
  let newMax = maxCharCode;
  if (newMin === undefined || newMin > newCharCode) {
    newMin = newCharCode;
  }
  if (newMax === undefined || newMax < newCharCode) {
    newMax = newCharCode;
  }
  return [newMin, newMax];
}

/**
 * Retrieves all zones from the legs (from & to points) and the legs' stops.
 * This only works if zones have alphabetically continuous one letter zone names
 * and skipping a zone is not possible.
 *
 * @param {*} legs The legs to retrieve the zones from.
 */
export function getZones(legs) {
  if (!Array.isArray(legs)) {
    return [];
  }

  let minCharCode;
  let maxCharCode;
  legs.forEach(leg => {
    if (leg.from && leg.from.stop && leg.from.stop.zoneId) {
      const zoneCharCode = leg.from.stop.zoneId.charCodeAt(0);
      [minCharCode, maxCharCode] = getNewMinMaxCharCodes(zoneCharCode, minCharCode, maxCharCode);
    }
    if (leg.to && leg.to.stop && leg.to.stop.zoneId) {
      const zoneCharCode = leg.to.stop.zoneId.charCodeAt(0);
      [minCharCode, maxCharCode] = getNewMinMaxCharCodes(zoneCharCode, minCharCode, maxCharCode);
    }
    if (Array.isArray(leg.stopCalls)) {
      leg.stopCalls
        .slice(1, -1)
        .filter(sc => sc.stopLocation?.zoneId)
        .forEach(sc => {
          const zoneCharCode = sc.stopLocation.zoneId.charCodeAt(0);
          [minCharCode, maxCharCode] = getNewMinMaxCharCodes(
            zoneCharCode,
            minCharCode,
            maxCharCode,
          );
        });
    } else if (Array.isArray(leg.intermediatePlaces)) {
      leg.intermediatePlaces
        .filter(place => place.stop && place.stop.zoneId)
        .forEach(place => {
          const zoneCharCode = place.stop.zoneId.charCodeAt(0);
          [minCharCode, maxCharCode] = getNewMinMaxCharCodes(
            zoneCharCode,
            minCharCode,
            maxCharCode,
          );
        });
    }
  });

  // Add zones starting from the alphabetically first zone and ending in the alphabetically last.
  // This way zones, that are between other zones but never stopped at, will be also added.
  const zones = {};
  if (minCharCode !== undefined) {
    for (let charCode = minCharCode; charCode <= maxCharCode; charCode++) {
      zones[String.fromCharCode(charCode)] = true;
    }
  }
  return Object.keys(zones).sort();
}

export function getHeadsignFromRouteLongName(route) {
  const { longName, shortName } = route;
  let headsign = longName;
  if (
    longName &&
    shortName &&
    // Sometimes a "normal" shortname is included in longName, but sometimes
    // shortName is just a shortened version of longName.
    shortName.length < 7 &&
    longName.substring(0, shortName.length) === shortName &&
    longName.length > shortName.length
  ) {
    headsign = longName.substring(shortName.length);
  }
  return headsign;
}

/**
 * Returns the headsign of a transit leg, falling back to trip headsign and route long name.
 */
export function getLegHeadsign(leg) {
  return leg.headsign || leg.trip?.tripHeadsign || getHeadsignFromRouteLongName(leg.route);
}

/**
 * Calculates and returns the total duration undertaken in legs.
 *
 * @param {*} legs the legs to extract the total duration from
 */
function sumDurations(legs) {
  return legs.map(l => l.duration).reduce((x, y) => (x || 0) + (y || 0), 0);
}

/**
 * Calculates and returns the total walking duration undertaken in an itinerary.
 * This could be used as a fallback if the backend returns an invalid value.
 *
 * @param {*} itinerary the itinerary to extract the total walking duration from
 */
export function getTotalWalkingDuration(itinerary) {
  // TODO: could be itinerary.walkDuration, but that is invalid for CITYBIKE legs
  return sumDurations(itinerary.legs.filter(isWalkOrBicycleWalkLeg));
}

/**
 * Calculates and returns the total biking duration undertaken in an itinerary.
 *
 * @param {*} itinerary the itinerary to extract the total biking duration from
 */
export function getTotalBikingDuration(itinerary) {
  return sumDurations(itinerary.legs.filter(isBikeOrCityBikeLeg));
}

export function getTotalDrivingDuration(itinerary) {
  return sumDurations(itinerary.legs.filter(isCarLeg));
}

export function getExtendedMode(leg, config) {
  return config.useExtendedRouteTypes
    ? (leg.route && getTripOrRouteMode(leg.trip, leg.route)) || leg.mode?.toLowerCase()
    : leg.mode?.toLowerCase();
}

/**
 * Creates a boarding leg when a car or bike boards/alights a vehicle if certain criteria are met.
 */
export function getBoardingLeg(nextLeg, previousLeg, waitLeg, leg, boardingMode) {
  if ((nextLeg?.transitLeg && !waitLeg) || previousLeg?.transitLeg) {
    let { from, to } = leg;
    // don't render instructions to walk bike out / drive car from vehicle
    // if biking / driving starts from stop (no transit first)
    if (!previousLeg?.transitLeg && leg.from.stop) {
      from = { ...from, stop: null };
    }
    if ((!nextLeg?.transitLeg && leg.to.stop) || waitLeg) {
      to = { ...to, stop: null };
    }
    return {
      duration: 0,
      start: leg.start,
      end: leg.start,
      boarding: true,
      rentedBike: leg.rentedBike,
      to,
      from,
      mode: boardingMode,
    };
  }
  return undefined;
}

/**
 * Determines whether to show a notification for a bike with public transit
 *
 * @param {object} leg - The leg object.
 * @param {object} config - Config data.
 * @returns {boolean} - Returns true if a notifier should be shown
 */
export const showBikeBoardingNote = (leg, config) => {
  const { bikeBoardingModes } = config;
  return bikeBoardingModes?.[leg.mode]?.showNotification;
};

/**
 * Determines whether to show a notification for a car with public transit
 *
 * @param {object} leg - The leg object.
 * @param {object} config - Config data.
 * @returns {boolean} - Returns true if a notifier should be shown
 */
export const showCarBoardingNote = (leg, config) => {
  const { carBoardingModes } = config;
  return carBoardingModes?.[leg.mode]?.showNotification;
};

/**
 * Returns the configured route notifications that apply to a transit leg.
 *
 * @param {object} leg - The transit leg.
 * @param {object} config - Config data.
 * @returns {Array<object>} the matching entries of config.routeNotifications.
 */
export const getLegNotifications = (leg, config) =>
  (config.routeNotifications || []).filter(
    notification =>
      (leg.showBikeBoardingInformation &&
        notification.showForBikeWithPublic &&
        showBikeBoardingNote(leg, config)) ||
      (leg.showCarBoardingInformation &&
        notification.showForCarWithPublic &&
        showCarBoardingNote(leg, config)) ||
      (!isCallAgencyLeg(leg) && notification.showForRoute?.(leg.route)),
  );

/**
 * Determines whether a leg after walk leg contains rental vehicles
 * @param {object} leg - The leg object
 * @param {object} nextLeg - The Leg after the current leg
 * @returns {boolean}
 */
export const isRental = (leg, nextLeg) =>
  leg.mode === 'WALK' &&
  (leg.to.vehicleRentalStation || leg.to.vehicleRental || nextLeg?.mode === 'SCOOTER');

/**
 * Return translated string that describes leg destination
 *
 * @param {object} intl - react-intl context
 * @param {object} leg - leg object
 * @param {object} secondary - optional second destination
 * @param {object} nextLeg - optional leg after the current leg
 * @returns {string}
 */
export const legDestination = (intl, leg, secondary, nextLeg = null) => {
  const { to } = leg;
  let id = 'modes.to-place';
  if (leg.mode === 'BICYCLE' && to.vehicleParking) {
    id = 'modes.to-bike-park';
  } else if (leg.mode === 'CAR' && to.vehicleParking) {
    id = 'modes.to-car-park';
  }
  const mode = to.stop?.vehicleMode || secondary?.stop?.vehicleMode;
  if (mode) {
    id = `modes.to-${mode.toLowerCase()}`;
  }
  if (isRental(leg, nextLeg)) {
    id = 'modes.from-place';
  }
  return intl.formatMessage({ id, defaultMessage: 'place' });
};

/**
 * Names the destination of a leg that ends at a via point by the address given for the via point.
 * @param {object} intl react-intl instance
 * @param {string} to default "to" word of the destination
 * @param {string} destination default destination name
 * @param {object} nextLeg the leg that starts from the destination
 * @returns {{to: string, destination: string}}
 */
export const viaAwareDestination = (intl, to, destination, nextLeg) =>
  nextLeg?.from.viaLocationType && nextLeg.viaAddress
    ? { to: intl.formatMessage({ id: 'modes.to-via-point' }), destination: nextLeg.viaAddress }
    : { to, destination };

/**
 * Values for the leg description messages (itinerary-details.*-leg) and the leg's visible texts.
 * @param {object} intl react-intl instance
 * @param {object} config app config
 * @param {object} leg a leg with distance, duration, start, from and to
 */
export const legSummaryValues = (intl, config, leg) => ({
  time: legTimeStr(leg.start),
  distance: displayDistance(leg.distance, config, intl.formatNumber),
  duration: durationToString(intl, leg.duration * 1000),
  to: legDestination(intl, leg),
  origin: leg.from.name,
  destination: leg.to.name,
});

/** The platform status depicts the current state of changes to a platform for a leg. */
export const PLATFORM_STATUS = { NORMAL: 'normal', CHANGED: 'changed', RESTORED: 'restored' };

/**
 * Returns platform change status for a leg or a specific departure in the case of a terminal page.
 * @param {object} leg
 * @returns {string} status
 */
export function getPlatformChangeStatus(leg, prevPlatform) {
  let status = PLATFORM_STATUS.NORMAL;
  if (!leg?.trip || (!leg.start?.scheduledTime && !leg.time)) {
    return status;
  }
  const startTime = leg.start?.scheduledTime || leg.time * 1000;
  const startTimeEpoch = new Date(startTime).getTime();
  // Find a matching stop in the updated stoptimesForDate
  const updatedStop = leg.trip.stoptimesForDate?.find(s => {
    const departureTimeEpoch = (s.serviceDay + s.scheduledDeparture) * 1000;
    return departureTimeEpoch === startTimeEpoch;
  });
  const updatedPlatform = updatedStop?.stop?.platformCode;
  if (!updatedPlatform) {
    return status;
  }

  // Find a matching stop in the original stoptimes
  const originalStop = leg.trip.stoptimes?.find(s => {
    return s.scheduledDeparture === updatedStop.scheduledDeparture;
  });
  const originalPlatform = originalStop?.stop?.platformCode;
  if (!originalPlatform) {
    return status;
  }

  if (prevPlatform && prevPlatform !== updatedPlatform && originalPlatform === updatedPlatform) {
    status = PLATFORM_STATUS.RESTORED;
  } else if (originalPlatform !== updatedPlatform) {
    status = PLATFORM_STATUS.CHANGED;
  }
  return status;
}

/**
 * Checks if the platform has changed for a given leg.
 * Doesn't consider if it has returned to original.
 * @param {*} leg
 * @returns {boolean}
 */
export const isPlatformChanged = leg => {
  const status = getPlatformChangeStatus(leg);
  return status === PLATFORM_STATUS.CHANGED;
};

/**
 * Checks leg name for unwanted patterns and replaces the name if found.
 *
 * @param {string} name - Original leg name.
 * @param {object} intl - react-intl context.
 * @param {boolean} start - Whether this is the starting point.
 * @returns {string} - The validated or replaced leg name.
 */
export function getValidatedLegName(name, intl, start) {
  const terminusName = intl.formatMessage({ id: 'terminus', defaultMessage: 'Terminus' });
  const originName = intl.formatMessage({ id: 'origin', defaultMessage: 'Origin' });
  if (OtpCornerNamingPattern[intl.locale]?.test(name)) {
    return start ? originName : terminusName;
  }
  return name;
}

/**
 * Splits the name of a leg's place into an address and a place. A via point shows the address
 * the user gave for it.
 * @param {object} intl react-intl instance
 * @param {object} leg the leg
 * @param {object} point place of the leg to describe, the start of the leg by default
 * @param {boolean} start true if the place is a start, used for naming a terminus or an origin
 * @returns {string[]} [address, place]
 */
export function legPlaceAddress(intl, leg, point = leg.from, start = true) {
  const [address, place] = splitStringToAddressAndPlace(
    getValidatedLegName(point.name, intl, start),
  );
  return [point.viaLocationType && leg.viaAddress ? leg.viaAddress : address, place];
}

/**
 * Checks if the destination the user gave is the stop where the itinerary ends.
 * @param {string} destination destination address from the URL, e.g. 'Malmi, Helsinki'
 * @param {object} place end place of the last leg
 * @returns {boolean} true if the destination has the same name as the stop
 */
export function isDestinationStop(destination, place) {
  if (!destination || !place?.stop || !place.name) {
    return false;
  }
  const mainName = name =>
    name
      .split(/, (.+)/)[0]
      .trim()
      .toLowerCase();
  return mainName(destination) === mainName(place.name);
}

/** Checks if leg is a local call agency.
 * @param {object} leg - The leg object.
 * @param {object} config - Config data.
 * @returns {boolean} - Returns true if leg is a local call agency.
 */
export function isLocalCallAgency(leg, config) {
  if (!leg?.route) {
    return false;
  }
  return isCallAgencyLeg(leg) && config.flex.internal.agencies.includes(leg.route.agency.gtfsId);
}
