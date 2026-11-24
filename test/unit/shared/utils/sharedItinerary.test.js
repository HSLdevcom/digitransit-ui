import itineraryFields from '../../../../src/shared/utils/__generated__/itineraryFields.json' with {
  type: 'json',
};
import {
  createSharedItinerarySnapshot,
  projectSharedItinerary,
  SHARED_ITINERARY_LIMITS,
  validateSharedItinerarySnapshot,
} from '../../../../src/shared/utils/sharedItinerary';

const dateTime = '2026-01-01T10:00:00+02:00';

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

function createItinerary(overrides = {}) {
  const itinerary = requiredValue(itineraryFields);
  const leg = requiredValue(itineraryFields.fields.legs.items);
  return {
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
        from: { ...leg.from, lat: 60.17, lon: 24.94 },
        to: { ...leg.to, lat: 60.18, lon: 24.95 },
      },
    ],
    ...overrides,
  };
}

function createSnapshot(overrides = {}) {
  return {
    from: { lat: 60.17, lon: 24.94, name: 'Origin' },
    to: { lat: 60.18, lon: 24.95, name: 'Destination' },
    via: [],
    dateTime,
    arriveBy: false,
    itinerary: createItinerary(),
    ...overrides,
  };
}

function validate(snapshot, options = {}) {
  return validateSharedItinerarySnapshot(snapshot, {
    timeZone: 'Europe/Helsinki',
    ...options,
  });
}

describe('shared itinerary snapshots', () => {
  it('accepts a bounded itinerary snapshot with the deployment time zone', () => {
    expect(validate(createSnapshot()).ok).toBe(true);
  });

  it('projects Relay metadata away while preserving selected GraphQL fields', () => {
    const itinerary = createItinerary({
      __id: 'relay-record-id',
      legs: [
        {
          ...createItinerary().legs[0],
          __fragmentOwner: {},
        },
      ],
    });
    const result = projectSharedItinerary(itinerary);
    expect(result.ok).toBe(true);
    expect(result.value).not.toHaveProperty('__id');
    expect(result.value.legs[0]).not.toHaveProperty('__fragmentOwner');
  });

  it('rejects unknown itinerary fields and invalid coordinates', () => {
    expect(
      validate(createSnapshot({ itinerary: createItinerary({ relayRecord: true }) })).ok,
    ).toBe(false);
    expect(
      validate(createSnapshot({ from: { lat: 91, lon: 24.94 } })).ok,
    ).toBe(false);
  });

  it('accepts null optional fields but rejects null required fields', () => {
    expect(
      validate(
        createSnapshot({
          itinerary: createItinerary({
            legs: [{ ...createItinerary().legs[0], realTime: null }],
          }),
        }),
      ).ok,
    ).toBe(true);
    expect(
      validate(
        createSnapshot({
          itinerary: createItinerary({
            legs: [{ ...createItinerary().legs[0], mode: null }],
          }),
        }),
      ).ok,
    ).toBe(false);
  });

  it('validates fields against the concrete GraphQL feature type', () => {
    const snapshotWithFeature = feature =>
      createSnapshot({
        itinerary: createItinerary({
          legs: [{ ...createItinerary().legs[0], steps: [{ feature }] }],
        }),
      });
    const entrance = snapshotWithFeature({ __typename: 'Entrance', publicCode: 'A' });

    expect(validate(entrance).ok).toBe(true);
    expect(projectSharedItinerary(entrance.itinerary).ok).toBe(true);
    expect(
      validate(
        snapshotWithFeature({ __typename: 'EscalatorUse', verticalDirection: 'UP' }),
      ).ok,
    ).toBe(true);
    expect(
      validate(snapshotWithFeature({ __typename: 'EscalatorUse' })).ok,
    ).toBe(false);
    expect(
      validate(snapshotWithFeature({ __typename: 'Entrance', verticalDirection: 'UP' })).ok,
    ).toBe(false);
    expect(validate(snapshotWithFeature({ __typename: 'UnknownFeature' })).ok).toBe(false);
  });

  it('rejects inconsistent planning offsets and out-of-order legs', () => {
    expect(
      validateSharedItinerarySnapshot(createSnapshot(), { timeZone: 'America/New_York' }).ok,
    ).toBe(false);
    expect(
      validate(
        createSnapshot({
          itinerary: createItinerary({
            legs: [
              createItinerary().legs[0],
              {
                ...createItinerary().legs[0],
                start: { scheduledTime: '2026-01-01T10:05:00+02:00' },
              },
            ],
          }),
        }),
      ).ok,
    ).toBe(false);
  });

  it('enforces via point and Unicode string limits', () => {
    const via = Array.from({ length: SHARED_ITINERARY_LIMITS.viaPoints + 1 }, () => ({
      lat: 60,
      lon: 24,
    }));
    expect(validate(createSnapshot({ via })).ok).toBe(false);
    expect(
      validate(createSnapshot({ from: { lat: 60, lon: 24, name: '😀'.repeat(257) } })).ok,
    ).toBe(false);
  });

  it('validates encoded geometry and the aggregate point limit', () => {
    const validPoints = '_p~iF~ps|U_ulLnnqC_mqNvxq`@';
    expect(
      validate(
        createSnapshot({
          itinerary: createItinerary({
            legs: [
              {
                ...createItinerary().legs[0],
                legGeometry: { points: validPoints },
              },
            ],
          }),
        }),
      ).ok,
    ).toBe(true);

    const tooManyPoints = '??'.repeat(10_001);
    const legs = Array.from({ length: 2 }, (_, index) => {
      const start = index === 0 ? dateTime : '2026-01-01T10:10:00+02:00';
      const end =
        index === 0 ? '2026-01-01T10:10:00+02:00' : '2026-01-01T10:20:00+02:00';
      return {
        ...createItinerary().legs[0],
        start: { scheduledTime: start },
        end: { scheduledTime: end },
        legGeometry: { points: tooManyPoints },
      };
    });
    expect(
      validate(
        createSnapshot({
          itinerary: createItinerary({
            end: '2026-01-01T10:20:00+02:00',
            legs,
          }),
        }),
      ).ok,
    ).toBe(false);
    expect(
      validate(
        createSnapshot({
          itinerary: createItinerary({
            legs: [
              {
                ...createItinerary().legs[0],
                legGeometry: { points: 'not\nASCII' },
              },
            ],
          }),
        }),
      ).ok,
    ).toBe(false);
  });

  it.each(['?', '??_', '?? ', '_______?'])(
    'rejects malformed encoded geometry: %s',
    points => {
      const itinerary = createItinerary({
        legs: [{ ...createItinerary().legs[0], legGeometry: { points } }],
      });

      expect(validate(createSnapshot({ itinerary })).ok).toBe(false);
    },
  );

  it('rejects snapshots exceeding the UTF-8 byte limit', () => {
    const step = requiredValue(itineraryFields.fields.legs.items.fields.steps.items);
    const snapshotWithSteps = count =>
      createSnapshot({
        itinerary: createItinerary({
          legs: [
            {
              ...createItinerary().legs[0],
              steps: Array.from({ length: count }, () => step),
            },
          ],
        }),
      });
    let min = 0;
    let max = 1;
    while (
      new TextEncoder().encode(JSON.stringify(snapshotWithSteps(max))).byteLength <=
      SHARED_ITINERARY_LIMITS.snapshotBytes
    ) {
      min = max;
      max *= 2;
    }
    while (min < max) {
      const count = Math.ceil((min + max) / 2);
      const bytes = new TextEncoder().encode(JSON.stringify(snapshotWithSteps(count))).byteLength;
      if (bytes <= SHARED_ITINERARY_LIMITS.snapshotBytes) {
        min = count;
      } else {
        max = count - 1;
      }
    }

    expect(validate(snapshotWithSteps(min)).ok).toBe(true);
    expect(validate(snapshotWithSteps(min + 1))).toEqual({
      ok: false,
      error: 'payload_too_large',
    });
  });

  it('survives a JSON round trip with via points and Unicode labels', () => {
    const result = validate(
      createSnapshot({
        from: { lat: 60.17, lon: 24.94, name: 'Helsinki 😀' },
        via: [{ lat: 60.175, lon: 24.945, name: 'Via point', gtfsId: 'HSL:1234' }],
      }),
    );
    expect(result.ok).toBe(true);
    expect(JSON.parse(JSON.stringify(result.value))).toEqual(result.value);
  });

  it('accepts only bounded, nonempty via-point GTFS identifiers', () => {
    const snapshotWithId = gtfsId =>
      createSnapshot({ via: [{ lat: 60.175, lon: 24.945, gtfsId }] });

    expect(validate(snapshotWithId('HSL:1234')).ok).toBe(true);
    expect(validate(snapshotWithId('')).ok).toBe(false);
    expect(validate(snapshotWithId('x'.repeat(257))).ok).toBe(false);
    expect(validate(snapshotWithId(1234)).ok).toBe(false);
    expect(
      validate(createSnapshot({ from: { lat: 60.17, lon: 24.94, gtfsId: 'HSL:1234' } }))
        .ok,
    ).toBe(false);
  });

  it('allows the caller to validate and create from Relay fragment data', () => {
    const result = createSharedItinerarySnapshot({
      from: { lat: 60.17, lon: 24.94 },
      to: { lat: 60.18, lon: 24.95 },
      via: [],
      dateTime,
      arriveBy: false,
      itinerary: createItinerary(),
      timeZone: 'Europe/Helsinki',
    });
    expect(result.ok).toBe(true);
    expect(result.value.itinerary.legs).toHaveLength(1);
  });
});
