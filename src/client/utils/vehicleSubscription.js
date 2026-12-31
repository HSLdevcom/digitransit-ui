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
