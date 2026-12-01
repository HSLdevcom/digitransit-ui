// eslint-disable-next-line import/extensions -- JSON import attributes require the extension.
import itineraryFields from '../../../src/shared/utils/__generated__/itineraryFields.json' with { type: 'json' };

function requiredValue(descriptor) {
  if (descriptor.type === 'object') {
    return Object.fromEntries(
      Object.entries(descriptor.fields)
        .filter(([, field]) => !field.nullable)
        .map(([key, field]) => [key, requiredValue(field)]),
    );
  }
  if (descriptor.type === 'array') {
    return [];
  }
  if (descriptor.type === 'string') {
    return 'value';
  }
  if (descriptor.type === 'number') {
    return 0;
  }
  return false;
}

export default function sharedItineraryFixture() {
  const dateTime = '2026-01-01T10:00:00+02:00';
  const itinerary = requiredValue(itineraryFields);
  const leg = requiredValue(itineraryFields.fields.legs.items);
  return {
    from: { lat: 60.17, lon: 24.94, name: 'Origin' },
    to: { lat: 60.18, lon: 24.95, name: 'Destination' },
    via: [],
    dateTime,
    arriveBy: false,
    itinerary: {
      ...itinerary,
      duration: 600,
      start: dateTime,
      end: '2026-01-01T10:10:00+02:00',
      legs: [
        {
          ...leg,
          mode: 'WALK',
          start: { scheduledTime: dateTime },
          end: { scheduledTime: '2026-01-01T10:10:00+02:00' },
          from: { ...leg.from, lat: 60.17, lon: 24.94, name: 'Origin' },
          to: { ...leg.to, lat: 60.18, lon: 24.95, name: 'Destination' },
        },
      ],
    },
  };
}
