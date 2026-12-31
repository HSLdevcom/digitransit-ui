import createSharedItineraryStore from '../../../../src/server/itinerary-sharing/store';
import { SharedItineraryStoreError } from '../../../../src/server/itinerary-sharing/redis';
import createSnapshot from '../../helpers/sharedItineraryFixture';

const storeOptions = { deployment: 'hsl', timeZone: 'Europe/Helsinki' };

function createRedisClient() {
  return { ready: true, get: vi.fn(), eval: vi.fn() };
}

describe('shared itinerary store', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it('stores a server-owned envelope atomically with the retention TTL', async () => {
    vi.stubEnv('RUN_ENV', 'production');
    const redisClient = createRedisClient();
    redisClient.eval.mockImplementation((...args) => args.at(-1)(null, [1]));
    const store = createSharedItineraryStore(redisClient);

    const envelope = await store.create(createSnapshot(), storeOptions);

    expect(envelope.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(envelope.expiresAt - envelope.createdAt).toBe(7 * 24 * 60 * 60 * 1000);
    const [
      script,
      keyCount,
      capacityKey,
      key,
      indexKey,
      serialized,
      ttl,
      maxShares,
      fingerprint,
      ,
      ,
      callback,
    ] = redisClient.eval.mock.calls[0];
    expect(script).toContain("'EX', ARGV[2], 'NX'");
    expect(keyCount).toBe(3);
    expect(capacityKey).toBe('shared-itinerary:v1:active');
    expect(indexKey).toBe('shared-itinerary:v1:fingerprints');
    expect(key).toBe(`shared-itinerary:v1:hsl:${envelope.id}`);
    expect(JSON.parse(serialized)).toEqual(envelope);
    expect(ttl).toBe(7 * 24 * 60 * 60);
    expect(maxShares).toBe(2000);
    expect(fingerprint).toMatch(/^[a-f0-9]{64}$/);
    expect(callback).toEqual(expect.any(Function));
  });

  it('uses the development capacity in a development deployment', async () => {
    vi.stubEnv('RUN_ENV', 'development');
    const redisClient = createRedisClient();
    redisClient.eval.mockImplementation((...args) => args.at(-1)(null, [1]));
    const store = createSharedItineraryStore(redisClient);

    await store.create(createSnapshot(), storeOptions);

    expect(redisClient.eval.mock.calls[0][7]).toBe(100);
  });

  it('rejects invalid snapshots before issuing Redis commands', async () => {
    const redisClient = createRedisClient();
    const store = createSharedItineraryStore(redisClient);

    await expect(
      store.create({ ...createSnapshot(), arriveBy: 'false' }, storeOptions),
    ).rejects.toMatchObject({ code: 'invalid_snapshot' });
    expect(redisClient.eval).not.toHaveBeenCalled();
  });

  it('retries UUID collisions and succeeds on the next identifier', async () => {
    const redisClient = createRedisClient();
    redisClient.eval
      .mockImplementationOnce((...args) => args.at(-1)(null, [0]))
      .mockImplementationOnce((...args) => args.at(-1)(null, [1]));
    const store = createSharedItineraryStore(redisClient);

    await store.create(createSnapshot(), storeOptions);

    expect(redisClient.eval).toHaveBeenCalledTimes(2);
    expect(redisClient.eval.mock.calls[0][3]).not.toBe(redisClient.eval.mock.calls[1][3]);
  });

  it('fails after repeated identifier collisions', async () => {
    const redisClient = createRedisClient();
    redisClient.eval.mockImplementation((...args) => args.at(-1)(null, [0]));
    const store = createSharedItineraryStore(redisClient);

    await expect(store.create(createSnapshot(), storeOptions)).rejects.toMatchObject({
      code: 'store_unavailable',
    });
    expect(redisClient.eval).toHaveBeenCalledTimes(3);
  });

  it.each([
    [-1, 'capacity_exceeded'],
    [-2, 'store_unavailable'],
  ])('reports Redis status %i without retrying', async (status, code) => {
    const redisClient = createRedisClient();
    redisClient.eval.mockImplementation((...args) => args.at(-1)(null, [status]));
    const store = createSharedItineraryStore(redisClient);

    await expect(store.create(createSnapshot(), storeOptions)).rejects.toMatchObject({ code });
    expect(redisClient.eval).toHaveBeenCalledTimes(1);
  });

  it('accepts a matching renewal and rejects malformed or mismatched records', async () => {
    const redisClient = createRedisClient();
    redisClient.eval.mockImplementationOnce((...args) => args.at(-1)(null, [1]));
    const store = createSharedItineraryStore(redisClient);
    const snapshot = createSnapshot();
    const original = await store.create(snapshot, storeOptions);
    const renewed = { ...original, expiresAt: original.expiresAt + 60000 };
    redisClient.eval
      .mockImplementationOnce((...args) => args.at(-1)(null, [2, JSON.stringify(renewed)]))
      .mockImplementationOnce((...args) =>
        args.at(-1)(null, [2, JSON.stringify({ ...renewed, snapshot: createSnapshot() })]),
      )
      .mockImplementationOnce((...args) => args.at(-1)(null, [2, '{']));

    const reordered = Object.fromEntries(Object.entries(snapshot).reverse());
    await expect(store.create(reordered, storeOptions)).resolves.toEqual(renewed);
    await expect(store.create({ ...snapshot, arriveBy: true }, storeOptions)).rejects.toMatchObject(
      { code: 'store_unavailable' },
    );
    await expect(store.create(snapshot, storeOptions)).rejects.toMatchObject({
      code: 'store_unavailable',
    });
  });

  it('retrieves and validates a stored envelope without extending its TTL', async () => {
    const redisClient = createRedisClient();
    const records = new Map();
    redisClient.eval.mockImplementation(
      (script, keyCount, capacityKey, key, indexKey, value, ...args) => {
        records.set(key, value);
        args.at(-1)(null, [1]);
      },
    );
    redisClient.get.mockImplementation((key, callback) => callback(null, records.get(key) || null));
    const store = createSharedItineraryStore(redisClient);

    const created = await store.create(createSnapshot(), storeOptions);
    const retrieved = await store.get(created.id, storeOptions);

    expect(retrieved).toEqual(created);
    expect(redisClient.eval).toHaveBeenCalledTimes(1);
    expect(redisClient.get).toHaveBeenCalledWith(
      `shared-itinerary:v1:hsl:${created.id}`,
      expect.any(Function),
    );
    await expect(
      store.get(created.id, { ...storeOptions, deployment: 'tampere' }),
    ).rejects.toMatchObject({ code: 'not_found' });
  });

  it('returns not found for missing records and rejects malformed identifiers', async () => {
    const redisClient = createRedisClient();
    redisClient.get.mockImplementation((key, callback) => callback(null, null));
    const store = createSharedItineraryStore(redisClient);

    await expect(store.get('not-a-uuid', storeOptions)).rejects.toMatchObject({
      code: 'invalid_id',
    });
    await expect(
      store.get('123E4567-E89B-42D3-A456-426614174000', storeOptions),
    ).rejects.toMatchObject({ code: 'invalid_id' });
    await expect(
      store.get('123e4567-e89b-42d3-a456-426614174000', storeOptions),
    ).rejects.toMatchObject({ code: 'not_found' });
  });

  it('rejects corrupt records', async () => {
    const redisClient = createRedisClient();
    redisClient.get.mockImplementation((key, callback) => callback(null, '{'));
    const store = createSharedItineraryStore(redisClient);

    await expect(
      store.get('123e4567-e89b-42d3-a456-426614174000', storeOptions),
    ).rejects.toMatchObject({ code: 'corrupt_record' });
  });

  it('rejects a valid JSON envelope with modified server metadata', async () => {
    const redisClient = createRedisClient();
    redisClient.eval.mockImplementation((...args) => args.at(-1)(null, [1]));
    const store = createSharedItineraryStore(redisClient);
    const created = await store.create(createSnapshot(), storeOptions);
    redisClient.get.mockImplementation((key, callback) =>
      callback(null, JSON.stringify({ ...created, deployment: 'tampere' })),
    );

    await expect(store.get(created.id, storeOptions)).rejects.toMatchObject({
      code: 'corrupt_record',
    });
  });

  it('reports Redis callback failures without exposing their contents', async () => {
    const redisClient = createRedisClient();
    redisClient.get.mockImplementation((key, callback) =>
      callback(new Error('private Redis detail')),
    );
    const store = createSharedItineraryStore(redisClient);

    await expect(
      store.get('123e4567-e89b-42d3-a456-426614174000', storeOptions),
    ).rejects.toMatchObject({ code: 'store_unavailable', message: 'Redis operation failed.' });
  });

  it('fails immediately when Redis is not ready and bounds a stalled operation', async () => {
    const redisClient = createRedisClient();
    const store = createSharedItineraryStore(redisClient);
    redisClient.ready = false;
    await expect(
      store.get('123e4567-e89b-42d3-a456-426614174000', storeOptions),
    ).rejects.toMatchObject({ code: 'store_unavailable' });

    redisClient.ready = true;
    redisClient.get.mockImplementation(() => {});
    vi.useFakeTimers();
    const read = store.get('123e4567-e89b-42d3-a456-426614174000', storeOptions);
    const rejection = expect(read).rejects.toBeInstanceOf(SharedItineraryStoreError);
    await vi.advanceTimersByTimeAsync(5000);
    await rejection;
  });
});
