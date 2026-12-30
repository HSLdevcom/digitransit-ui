import { splitGtfsId } from '../../shared/utils/gtfs';

/**
 * Tells whether a real-time message belongs to the given trip, pattern and direction.
 * Undefined criteria match everything.
 */
export function shouldShowVehicle(message, direction, tripStart, pattern, headsign, trip) {
  const { entityId: tripId } = splitGtfsId(message.tripId);
  return (
    !Number.isNaN(parseFloat(message.lat)) &&
    !Number.isNaN(parseFloat(message.long)) &&
    (pattern === undefined || pattern.substr(0, message.route.length) === message.route) &&
    (headsign === undefined || message.headsign === undefined || headsign === message.headsign) &&
    (direction === undefined ||
      direction === -1 ||
      message.direction === undefined ||
      message.direction === direction) &&
    (tripStart === undefined ||
      message.tripStartTime === undefined ||
      message.tripStartTime === tripStart) &&
    (trip === undefined || tripId === undefined || tripId === trip)
  );
}

/**
 * Selects the vehicles to show.
 * @param {object[]} vehicles real-time messages
 * @param {{direction?: number, headsign?: string, pattern?: string, mode?: string, trips?: object[]}} [filter]
 * all vehicles are returned without a filter; trips are the selected trips, each with a route and optional direction, start time and id
 * @param {object} config app config, for the per-feed `ignoreHeadsign` setting
 */
export function filterVehicles(vehicles, filter, config) {
  if (!filter) {
    return vehicles;
  }
  const { direction, headsign, pattern, mode, trips } = filter;
  return vehicles.filter(message => {
    if (mode && message.mode.toLowerCase() !== mode.toLowerCase()) {
      return false;
    }
    const { feedId, entityId: routeId } = splitGtfsId(message.route);
    const ignoreHeadsign = config.realTime?.[feedId]?.ignoreHeadsign;
    const routeTrips = trips?.filter(t => t.route === routeId) ?? [];
    // without a matching trip, decide by the message alone
    const candidates = routeTrips.length ? routeTrips : [undefined];
    // the vehicle must belong to one of the selected trips of its route
    return candidates.some(trip =>
      shouldShowVehicle(
        message,
        direction ?? trip?.direction,
        trip?.tripStartTime?.replace(/:/g, ''),
        pattern,
        ignoreHeadsign ? undefined : headsign,
        trip?.tripId,
      ),
    );
  });
}

/**
 * Tells whether a vehicle message may be serving the given trip. Fields missing from
 * either side are not compared.
 * @param {object} vehicle vehicle message
 * @param {{gtfsId: string, directionId?: number, startTime: string}} trip startTime is HHmm
 */
export function matchesTrip(vehicle, { gtfsId, directionId, startTime }) {
  const direction = directionId === undefined || directionId === null ? -1 : Number(directionId);
  return (
    (vehicle.direction === undefined || direction === -1 || vehicle.direction === direction) &&
    (vehicle.tripStartTime === undefined || vehicle.tripStartTime === startTime) &&
    (vehicle.tripId === undefined || vehicle.tripId === gtfsId)
  );
}
