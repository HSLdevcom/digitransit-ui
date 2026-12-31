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
 * @param {{direction?: number, headsign?: string, pattern?: string, mode?: string, trips?: object[], startTimes?: {day: string, times: string[]}}} [filter]
 * all vehicles are returned without a filter; trips are the selected trips, each with a route and optional direction, start time and id;
 * startTimes are the HHmm start times of the pattern's trips on a day (yyyyLLdd), which tell the pattern apart from
 * others of the same direction. Vehicles of other operating days are not filtered by them.
 * @param {object} config app config, for the per-feed `ignoreHeadsign` setting
 */
export function filterVehicles(vehicles, filter, config) {
  if (!filter) {
    return vehicles;
  }
  const { direction, headsign, pattern, mode, trips, startTimes } = filter;
  return vehicles.filter(message => {
    if (mode && message.mode.toLowerCase() !== mode.toLowerCase()) {
      return false;
    }
    if (
      startTimes &&
      message.tripStartTime &&
      message.operatingDay?.replace(/-/g, '') === startTimes.day &&
      !startTimes.times.includes(message.tripStartTime.slice(0, 4))
    ) {
      return false;
    }
    const { feedId, entityId: routeId } = splitGtfsId(message.route);
    const ignoreHeadsign = config.vehiclePositions[feedId]?.ignoreHeadsign;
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
 * Builds the settings for a vehicle position subscription. All feeds share one MQTT
 * client, so the broker and transport settings come from the first active real-time
 * feed; each feed keeps its own topic resolver.
 * @param {object} config app config
 * @param {{feedId: string}[]} [entries] routes or trips to subscribe to; by default
 * every feed in config.feedIds, to follow all vehicles
 * @returns {object|null} settings for the select action, or null if no entry has a feed
 * with active real-time data
 */
export function getVehicleSubscription(config, entries) {
  const { vehiclePositions } = config;
  const options = (entries || config.feedIds.map(feedId => ({ feedId }))).filter(
    ({ feedId }) => vehiclePositions[feedId]?.active,
  );
  if (options.length === 0) {
    return null;
  }
  const { feedId } = options[0];
  return {
    ...vehiclePositions[feedId],
    feedId,
    options,
    resolvers: Object.fromEntries(
      options.map(option => [option.feedId, vehiclePositions[option.feedId].mqttTopicResolver]),
    ),
  };
}
