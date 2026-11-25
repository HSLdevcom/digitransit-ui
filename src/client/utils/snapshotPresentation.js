const CURRENT_INFORMATION_FIELDS = new Set([
  'alerts',
  'availableSpaces',
  'availableVehicles',
  'bookingUrl',
  'estimated',
  'fareUrl',
  'infoUrl',
  'link',
  'occupancy',
  'pickupBookingInfo',
  'realTime',
  'realtimeState',
  'uri',
  'url',
]);

function withoutCurrentInformation(value) {
  if (Array.isArray(value)) {
    return value.map(withoutCurrentInformation);
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !CURRENT_INFORMATION_FIELDS.has(key))
        .map(([key, child]) => [key, withoutCurrentInformation(child)]),
    );
  }
  return value;
}

export default function getSnapshotPresentationItinerary(itinerary, from, to) {
  const presentationItinerary = withoutCurrentInformation(itinerary);
  const legs = presentationItinerary.legs.map((leg, index) => ({
    ...leg,
    ...(leg.from && leg.from.name == null
      ? {
          from: {
            ...leg.from,
            name: leg.from.stop?.name ?? (index === 0 ? from?.name : undefined) ?? '',
          },
        }
      : {}),
    ...(leg.to && leg.to.name == null
      ? {
          to: {
            ...leg.to,
            name:
              leg.to.stop?.name ??
              (index === presentationItinerary.legs.length - 1 ? to?.name : undefined) ??
              '',
          },
        }
      : {}),
  }));
  return { ...presentationItinerary, legs };
}
