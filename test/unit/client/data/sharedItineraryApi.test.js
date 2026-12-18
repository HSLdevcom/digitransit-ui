import {
  createSharedItinerary,
  getSharedItinerary,
} from '../../../../src/client/data/sharedItineraryApi';
import {
  SHARED_ITINERARY_LIMITS,
  SHARED_ITINERARY_RETENTION_SECONDS,
  validateSharedItinerarySnapshot,
} from '../../../../src/shared/utils/sharedItinerary';
import createSnapshot from '../../helpers/sharedItineraryFixture';

const id = '123e4567-e89b-42d3-a456-426614174000';
const metadata = {
  version: 1,
  id,
  createdAt: 1_000,
  expiresAt: 1_000 + SHARED_ITINERARY_RETENTION_SECONDS * 1000,
};
const options = { deployment: 'hsl', timeZone: 'Europe/Helsinki' };

function response(status, body) {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: () => 'application/json; charset=utf-8' },
    json: () => Promise.resolve(body),
  };
}

describe('shared itinerary API', () => {
  let fetchMock;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('creates a validated snapshot without retrying', async () => {
    const snapshot = createSnapshot();
    fetchMock.mockResolvedValue(response(201, metadata));

    await expect(createSharedItinerary(snapshot, options)).resolves.toEqual(metadata);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/shared-itineraries',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ version: 1, snapshot }) }),
    );
  });

  it('retrieves and validates the expected deployment and snapshot', async () => {
    const envelope = { ...metadata, deployment: 'hsl', snapshot: createSnapshot() };
    fetchMock.mockResolvedValue(response(200, envelope));

    await expect(getSharedItinerary(id, options)).resolves.toEqual(envelope);
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/shared-itineraries/${id}`,
      expect.objectContaining({ method: 'GET', referrerPolicy: 'no-referrer' }),
    );
  });

  it('rejects invalid input without making a request', async () => {
    await expect(getSharedItinerary('not-a-uuid', options)).rejects.toMatchObject({
      code: 'invalid_id',
    });
    await expect(
      createSharedItinerary({ ...createSnapshot(), arriveBy: 'true' }, options),
    ).rejects.toMatchObject({ code: 'invalid_snapshot' });
    await expect(
      createSharedItinerary(createSnapshot(), { ...options, timeZone: 'America/New_York' }),
    ).rejects.toMatchObject({ code: 'invalid_snapshot' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a structurally valid oversized snapshot without a request', async () => {
    const snapshot = createSnapshot();
    const leg = snapshot.itinerary.legs[0];
    const name = '😀'.repeat(SHARED_ITINERARY_LIMITS.stringCodePoints);
    snapshot.itinerary.legs = Array.from({ length: SHARED_ITINERARY_LIMITS.legs }, () => ({
      ...leg,
      from: { ...leg.from, name },
      to: { ...leg.to, name },
      headsign: name,
    }));
    expect(validateSharedItinerarySnapshot(snapshot, options)).toEqual({
      ok: false,
      error: 'payload_too_large',
    });

    await expect(createSharedItinerary(snapshot, options)).rejects.toMatchObject({
      code: 'payload_too_large',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects malformed or mismatched successful responses', async () => {
    fetchMock
      .mockResolvedValueOnce(response(201, { ...metadata, expiresAt: metadata.expiresAt - 1 }))
      .mockResolvedValueOnce(
        response(200, { ...metadata, deployment: 'other', snapshot: createSnapshot() }),
      )
      .mockResolvedValueOnce({
        status: 200,
        ok: true,
        headers: { get: () => 'application/json' },
        json: () => Promise.reject(new SyntaxError('invalid JSON')),
      });

    await expect(createSharedItinerary(createSnapshot(), options)).rejects.toMatchObject({
      code: 'invalid_response',
    });
    await expect(getSharedItinerary(id, options)).rejects.toMatchObject({
      code: 'invalid_response',
    });
    await expect(getSharedItinerary(id, options)).rejects.toMatchObject({
      code: 'invalid_response',
    });
  });

  it('distinguishes throttling and network failures without retrying creation', async () => {
    fetchMock
      .mockResolvedValueOnce(response(429, { error: { code: 'rate_limited' } }))
      .mockRejectedValueOnce(new TypeError('network failure'));

    await expect(createSharedItinerary(createSnapshot(), options)).rejects.toMatchObject({
      code: 'http',
      status: 429,
      serverCode: 'rate_limited',
    });
    await expect(createSharedItinerary(createSnapshot(), options)).rejects.toMatchObject({
      code: 'network',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('passes cancellation through to fetch and reports it separately', async () => {
    const controller = new AbortController();
    fetchMock.mockImplementation((path, { signal }) => {
      expect(signal).toBe(controller.signal);
      controller.abort();
      return Promise.reject(new DOMException('Aborted', 'AbortError'));
    });

    await expect(
      getSharedItinerary(id, { ...options, signal: controller.signal }),
    ).rejects.toMatchObject({ code: 'cancelled' });
  });
});
