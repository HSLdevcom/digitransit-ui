import {
  createOperationDescriptor,
  Environment,
  getRequest,
  getSelector,
  Network,
  RecordSource,
  Store,
} from 'relay-runtime';
import polyline from 'polyline-encoded';
import readSharedItinerary from '../../../../../src/client/component/itinerary/readSharedItinerary';
import { createSharedItinerary } from '../../../../../src/client/data/sharedItineraryApi';
import { hasUsableFares } from '../../../../../src/client/component/itinerary/useSharedItineraryFares';
import { planConnection } from '../../../../../src/client/component/itinerary/queries/PlanConnection';
import { sharedItineraryFares } from '../../../../../src/client/component/itinerary/queries/SharedItineraryFares';
import { SharedItineraryFragment } from '../../../../../src/client/component/itinerary/queries/SharedItineraryFragment';
import {
  projectSharedItinerary,
  SHARED_ITINERARY_RETENTION_SECONDS,
} from '../../../../../src/shared/utils/sharedItinerary';
// eslint-disable-next-line import/extensions -- JSON import attributes require the extension.
import itineraryFields from '../../../../../src/shared/utils/__generated__/itineraryFields.json' with { type: 'json' };

const dateTime = '2026-01-01T10:00:00+02:00';
const planningInputs = {
  from: { lat: 60.17, lon: 24.94 },
  to: { lat: 60.18, lon: 24.95 },
  via: [{ lat: 60.175, lon: 24.945, gtfsId: 'HSL:1234' }],
  dateTime,
  arriveBy: false,
  timeZone: 'Europe/Helsinki',
};

function fieldValue(descriptor) {
  if (descriptor.nullable) {
    return null;
  }
  if (descriptor.type === 'object') {
    const typename = descriptor.possibleTypes?.[0];
    return Object.fromEntries(
      Object.entries(descriptor.fields)
        .filter(([, field]) => !field.types || field.types.includes(typename))
        .map(([key, field]) => [key, key === '__typename' ? typename : fieldValue(field)]),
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

function populatedObject(descriptor) {
  return fieldValue({ ...descriptor, nullable: false });
}

function itinerary(id, agencyName) {
  const legFields = itineraryFields.fields.legs.items;
  const from = populatedObject(legFields.fields.from);
  const to = populatedObject(legFields.fields.to);
  return {
    ...populatedObject(itineraryFields),
    duration: 600,
    start: dateTime,
    end: '2026-01-01T10:10:00+02:00',
    walkDistance: 0,
    legs: [
      {
        ...populatedObject(legFields),
        id,
        legId: id,
        alerts: null,
        realTime: null,
        realtimeState: null,
        nextLegs: null,
        fareProducts: null,
        pickupBookingInfo: null,
        mode: 'BUS',
        transitLeg: true,
        start: { scheduledTime: dateTime, estimated: null },
        end: { scheduledTime: '2026-01-01T10:10:00+02:00', estimated: null },
        from: { ...from, lat: 60.17, lon: 24.94 },
        to: { ...to, lat: 60.18, lon: 24.95 },
        agency: { id: `agency-${id}`, name: agencyName, url: 'https://example.com', fareUrl: null },
        route: {
          ...populatedObject(legFields.fields.route),
          id: `route-${id}`,
          mode: 'BUS',
          shortName: id,
          alerts: null,
          url: null,
        },
        stopCalls: [
          {
            schedule: { time: { __typename: 'ArrivalDepartureTime', arrival: dateTime } },
            realTime: null,
            stopLocation: {
              __typename: 'Stop',
              id: `stop-${id}`,
              gtfsId: `HSL:${id}`,
              lat: 60.175,
              lon: 24.945,
              name: 'Intermediate stop',
              code: null,
              platformCode: null,
              zoneId: 'A',
              parentStation: null,
            },
          },
        ],
        legGeometry: { points: '??' },
      },
    ],
  };
}

async function createRelayData(itineraries, query = planConnection) {
  const payload = {
    plan: {
      searchDateTime: dateTime,
      routingErrors: [],
      pageInfo: { startCursor: null, endCursor: null },
      edges: itineraries.map(node => ({ node })),
    },
  };
  const environment = new Environment({
    network: Network.create(() => ({ data: payload })),
    store: new Store(new RecordSource()),
  });
  const operation = createOperationDescriptor(getRequest(query), {
    fromPlace: {},
    toPlace: {},
    modes: {},
    datetime: {},
    bookingTime: dateTime,
  });
  await environment.execute({ operation }).toPromise();
  return { environment, edges: environment.lookup(operation.fragment).data.plan.edges };
}

describe('readSharedItinerary', () => {
  it('validates the prepared Relay snapshot once before posting it', async () => {
    const { environment, edges } = await createRelayData([itinerary('selected', 'Agency')]);
    const metadata = {
      version: 1,
      id: '123e4567-e89b-42d3-a456-426614174000',
      createdAt: 1000,
      expiresAt: 1000 + SHARED_ITINERARY_RETENTION_SECONDS * 1000,
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValue({
        status: 201,
        ok: true,
        headers: { get: () => 'application/json' },
        json: async () => metadata,
      });
    vi.stubGlobal('fetch', fetchMock);
    const decode = vi.spyOn(polyline, 'decode');

    const prepared = readSharedItinerary(environment, edges[0].node, planningInputs);
    expect(prepared.ok).toBe(true);
    await expect(
      createSharedItinerary(prepared.value, { timeZone: planningInputs.timeZone }),
    ).resolves.toEqual(metadata);

    expect(decode).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, request] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/shared-itineraries');
    expect(request.method).toBe('POST');
    expect(request.headers).toEqual({ 'Content-Type': 'application/json' });
    const body = JSON.parse(request.body);
    expect(body).toEqual({ version: 1, snapshot: prepared.value });
    expect(body.snapshot).not.toHaveProperty('timeZone');
    expect(body.snapshot.itinerary.legs[0]).not.toHaveProperty('alerts');
    expect(body.snapshot.itinerary.legs[0].start).not.toHaveProperty('estimated');
    expect(body.snapshot.itinerary.legs[0]).not.toHaveProperty('__fragments');
  });

  it('reads the selected itinerary and nested fragment fields from a real Relay store', async () => {
    const { environment, edges } = await createRelayData([
      itinerary('first', 'First agency'),
      itinerary('second', 'Selected agency'),
    ]);

    const relaySnapshot = environment.lookup(getSelector(SharedItineraryFragment, edges[1].node));
    expect(relaySnapshot.isMissingData).toBe(false);
    expect(projectSharedItinerary(relaySnapshot.data).ok).toBe(true);

    const result = readSharedItinerary(environment, edges[1].node, planningInputs);

    expect(result.ok).toBe(true);
    expect(result.value.itinerary.legs[0].legId).toBe('second');
    expect(result.value.itinerary.legs[0]).not.toHaveProperty('alerts');
    expect(result.value.itinerary.legs[0].start).not.toHaveProperty('estimated');
    expect(result.value.itinerary.legs[0].agency.name).toBe('Selected agency');
    expect(result.value.itinerary.legs[0].route.mode).toBe('BUS');
    expect(result.value.itinerary.legs[0].stopCalls[0]).toMatchObject({
      schedule: { time: { __typename: 'ArrivalDepartureTime', arrival: dateTime } },
      stopLocation: { __typename: 'Stop', gtfsId: 'HSL:second', name: 'Intermediate stop' },
    });
    expect(result.value.via[0].gtfsId).toBe('HSL:1234');
    expect(JSON.parse(JSON.stringify(result.value))).toEqual(result.value);
    expect(result.value.itinerary.legs[0]).not.toHaveProperty('__fragments');
  });

  it('preserves fare products read from the Relay store', async () => {
    const journey = itinerary('first', 'Agency');
    journey.legs[0].fareProducts = [
      {
        id: 'fare-use',
        product: {
          __typename: 'DefaultFareProduct',
          id: 'HSL:AB',
          name: 'AB ticket',
          price: { amount: 3.1 },
        },
      },
    ];
    const { environment, edges } = await createRelayData([journey]);

    const leg = edges[0].node.legs[0];
    expect(leg.fareProducts).toMatchObject([
      { id: 'fare-use', product: { id: 'HSL:AB', price: { amount: 3.1 } } },
    ]);
    expect(hasUsableFares(leg)).toBe(true);

    const result = readSharedItinerary(environment, edges[0].node, planningInputs);

    expect(result.ok).toBe(true);
    expect(result.value.itinerary.legs[0].fareProducts).toEqual([
      {
        id: 'fare-use',
        product: { __typename: 'DefaultFareProduct', id: 'HSL:AB', price: { amount: 3.1 } },
      },
    ]);
  });

  it('reads both fare IDs and price from the dedicated fare query', async () => {
    const journey = itinerary('first', 'Agency');
    journey.legs[0].fareProducts = [
      {
        id: 'fare-use',
        product: { __typename: 'DefaultFareProduct', id: 'HSL:AB', price: { amount: 3.1 } },
      },
    ];
    const { edges } = await createRelayData([journey], sharedItineraryFares);
    const leg = edges[0].node.legs[0];
    expect(leg.fareProducts).toMatchObject([
      { id: 'fare-use', product: { id: 'HSL:AB', price: { amount: 3.1 } } },
    ]);
    expect(hasUsableFares(leg)).toBe(true);
  });

  it('rejects a missing fragment reference', async () => {
    const { environment } = await createRelayData([itinerary('first', 'Agency')]);

    expect(readSharedItinerary(environment, null, planningInputs)).toEqual({
      ok: false,
      error: 'invalid_snapshot',
    });
  });

  it('rejects Relay data that cannot be projected', async () => {
    const { environment, edges } = await createRelayData([itinerary('first', 'Agency')]);
    const selector = getSelector(SharedItineraryFragment, edges[0].node);
    environment.commitUpdate(store => {
      const leg = store.get(selector.dataID).getLinkedRecords('legs')[0];
      leg.setValue('x'.repeat(257), 'mode');
    });

    expect(readSharedItinerary(environment, edges[0].node, planningInputs)).toEqual({
      ok: false,
      error: 'invalid_snapshot',
    });
  });

  it('rejects a fragment whose nested data is missing from the Relay store', async () => {
    const { environment, edges } = await createRelayData([itinerary('first', 'Agency')]);
    const selector = getSelector(SharedItineraryFragment, edges[0].node);
    environment.commitUpdate(store => {
      const leg = store.get(selector.dataID).getLinkedRecords('legs')[0];
      leg.getLinkedRecord('agency').setValue(undefined, 'name');
    });

    expect(readSharedItinerary(environment, edges[0].node, planningInputs)).toEqual({
      ok: false,
      error: 'invalid_snapshot',
    });
  });
});
