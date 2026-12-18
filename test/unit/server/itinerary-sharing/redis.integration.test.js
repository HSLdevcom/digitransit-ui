import redis from 'redis';
import createSharedItineraryStore from '../../../../src/server/itinerary-sharing/store';
import createSnapshot from '../../helpers/sharedItineraryFixture';

const port = process.env.SHARED_ITINERARY_REDIS_TEST_PORT;
const capacityKey = 'shared-itinerary:v1:active';
const fingerprintKey = 'shared-itinerary:v1:fingerprints';
const options = { deployment: 'hsl', timeZone: 'Europe/Helsinki' };
const retentionSeconds = 7 * 24 * 60 * 60;

describe.skipIf(!port)('shared itinerary store with isolated Redis', () => {
  let client;
  let connectionError;
  const ownedKeys = [];

  function command(name, ...args) {
    return new Promise((resolve, reject) => {
      client[name](...args, (error, result) => {
        if (error) {
          reject(error);
        } else {
          resolve(result);
        }
      });
    });
  }

  async function smembersCalls() {
    const info = await command('info', 'commandstats');
    const match = info.match(/(?:^|\r?\n)cmdstat_smembers:calls=(\d+)/);
    return match ? Number(match[1]) : 0;
  }

  beforeAll(async () => {
    if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
      throw new Error('SHARED_ITINERARY_REDIS_TEST_PORT must be a valid port.');
    }
    client = redis.createClient(Number(port), '127.0.0.1', { enable_offline_queue: false });
    client.on('error', error => {
      connectionError = error;
    });
    await new Promise((resolve, reject) => {
      client.once('ready', resolve);
      client.once('error', reject);
    });
    if ((await command('dbsize')) !== 0) {
      throw new Error('Redis integration tests require an empty, isolated database.');
    }
  });

  afterEach(async () => {
    if (client?.ready && ownedKeys.length) {
      await command('del', ...ownedKeys);
      await command('srem', capacityKey, ...ownedKeys);
      await command('del', fingerprintKey);
      ownedKeys.length = 0;
    }
  });

  afterAll(async () => {
    if (!client) {
      return;
    }
    try {
      if (ownedKeys.length) {
        await command('del', ...ownedKeys);
        await command('srem', capacityKey, ...ownedKeys);
        await command('del', fingerprintKey);
      }
    } finally {
      if (client.ready) {
        await command('quit');
      } else {
        client.end(true);
      }
    }
    if (connectionError) {
      throw connectionError;
    }
  });

  it('returns only the insert status and retains the renewed envelope', async () => {
    const replies = [];
    const forwardingClient = {
      get ready() {
        return client.ready;
      },
      get: (...args) => client.get(...args),
      eval: (...args) => {
        const callback = args.pop();
        return client.eval(...args, (error, reply) => {
          replies.push(reply);
          callback(error, reply);
        });
      },
    };
    const store = createSharedItineraryStore(forwardingClient);
    const snapshot = createSnapshot();
    const created = await store.create(snapshot, options);
    ownedKeys.push(`shared-itinerary:v1:hsl:${created.id}`);
    expect(replies[0]).toEqual([1]);
    expect(await store.get(created.id, options)).toEqual(created);

    const later = created.createdAt + 60000;
    const clock = vi.spyOn(Date, 'now').mockReturnValue(later);
    let renewed;
    try {
      renewed = await store.create(snapshot, options);
    } finally {
      clock.mockRestore();
    }

    expect(replies[1][0]).toBe(2);
    expect(JSON.parse(replies[1][1])).toEqual(renewed);
    expect(renewed).toEqual({ ...created, expiresAt: later + retentionSeconds * 1000 });
    expect(await store.get(created.id, options)).toEqual(renewed);
  });

  it('avoids set scans below capacity and cleans an expired matching fingerprint', async () => {
    vi.stubEnv('RUN_ENV', 'development');
    const store = createSharedItineraryStore(client);
    vi.unstubAllEnvs();
    const snapshots = ['A', 'B', 'C'].map(name => {
      const snapshot = createSnapshot();
      snapshot.from.name = `Origin ${name}`;
      return snapshot;
    });
    const createOwned = async snapshot => {
      const envelope = await store.create(snapshot, options);
      ownedKeys.push(`shared-itinerary:v1:hsl:${envelope.id}`);
      return envelope;
    };
    const a = await createOwned(snapshots[0]);
    const b = await createOwned(snapshots[1]);
    const bKey = `shared-itinerary:v1:hsl:${b.id}`;
    const bFingerprint = await command('hget', fingerprintKey, `r:${bKey}`);
    expect(bFingerprint).toBeTruthy();
    await command('del', bKey);

    const callsBeforeProbe = await smembersCalls();
    await command('smembers', capacityKey);
    expect(await smembersCalls()).toBe(callsBeforeProbe + 1);
    const before = await smembersCalls();
    expect((await createOwned(snapshots[0])).id).toBe(a.id);
    await createOwned(snapshots[2]);
    expect(await smembersCalls()).toBe(before);
    expect(await command('sismember', capacityKey, bKey)).toBe(1);
    expect(await command('hget', fingerprintKey, `r:${bKey}`)).toBe(bFingerprint);
    expect(await command('hget', fingerprintKey, `f:${bFingerprint}`)).toBe(bKey);

    const replacement = await createOwned(snapshots[1]);
    const replacementKey = `shared-itinerary:v1:hsl:${replacement.id}`;
    expect(replacement.id).not.toBe(b.id);
    expect(await command('sismember', capacityKey, bKey)).toBe(0);
    expect(await command('hget', fingerprintKey, `r:${bKey}`)).toBeNull();
    expect(await command('hget', fingerprintKey, `f:${bFingerprint}`)).toBe(replacementKey);
    expect(await smembersCalls()).toBe(before);
  });

  it('preserves live candidate keys and cleans stale candidates before reuse', async () => {
    vi.stubEnv('RUN_ENV', 'development');
    let script;
    const capturingClient = {
      ready: true,
      eval: (...args) => {
        [script] = args;
        client.eval(...args);
      },
    };
    const store = createSharedItineraryStore(capturingClient);
    vi.unstubAllEnvs();
    const snapshots = ['A', 'B'].map(name => {
      const snapshot = createSnapshot();
      snapshot.from.name = `Candidate ${name}`;
      return snapshot;
    });
    const a = await store.create(snapshots[0], options);
    const aKey = `shared-itinerary:v1:hsl:${a.id}`;
    ownedKeys.push(aKey);
    const b = await store.create(snapshots[1], options);
    const bKey = `shared-itinerary:v1:hsl:${b.id}`;
    ownedKeys.push(bKey);
    const aFingerprint = await command('hget', fingerprintKey, `r:${aKey}`);
    const bFingerprint = await command('hget', fingerprintKey, `r:${bKey}`);
    expect(aFingerprint).toBeTruthy();
    expect(bFingerprint).toBeTruthy();
    const now = Date.now();
    const envelope = { ...b, id: a.id, createdAt: now, expiresAt: now + retentionSeconds * 1000 };
    const raw = await command('get', aKey);
    const collision = await command(
      'eval',
      script,
      3,
      capacityKey,
      aKey,
      fingerprintKey,
      JSON.stringify(envelope),
      retentionSeconds,
      100,
      '0'.repeat(64),
      envelope.expiresAt,
      now,
    );
    expect(collision[0]).toBe(0);
    expect(await command('get', aKey)).toBe(raw);
    expect(await command('hget', fingerprintKey, `r:${aKey}`)).toBe(aFingerprint);
    await command('del', aKey, bKey);

    const reply = await command(
      'eval',
      script,
      3,
      capacityKey,
      aKey,
      fingerprintKey,
      JSON.stringify(envelope),
      retentionSeconds,
      100,
      bFingerprint,
      envelope.expiresAt,
      now,
    );

    expect(reply[0]).toBe(1);
    expect(await command('hget', fingerprintKey, `f:${aFingerprint}`)).toBeNull();
    expect(await command('hget', fingerprintKey, `r:${aKey}`)).toBe(bFingerprint);
    expect(await command('hget', fingerprintKey, `f:${bFingerprint}`)).toBe(aKey);
    expect(await command('sismember', capacityKey, bKey)).toBe(0);
  });

  it('enforces capacity atomically, preserves TTL on reads and reclaims expired shares', async () => {
    vi.stubEnv('RUN_ENV', 'development');
    const store = createSharedItineraryStore(client);
    vi.unstubAllEnvs();
    const attempts = await Promise.allSettled(
      Array.from({ length: 101 }, async (_, index) => {
        const snapshot = createSnapshot();
        snapshot.from.name = `Origin ${index}`;
        const envelope = await store.create(snapshot, options);
        ownedKeys.push(`shared-itinerary:v1:hsl:${envelope.id}`);
        return envelope;
      }),
    );
    const created = attempts
      .filter(result => result.status === 'fulfilled')
      .map(result => result.value);
    const rejected = attempts.filter(result => result.status === 'rejected');

    expect(created).toHaveLength(100);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason.code).toBe('capacity_exceeded');
    const firstKey = `shared-itinerary:v1:hsl:${created[0].id}`;
    const firstFingerprint = await command('hget', fingerprintKey, `r:${firstKey}`);
    expect(await command('ttl', firstKey)).toBeGreaterThan(retentionSeconds - 10);
    expect(await command('ttl', capacityKey)).toBe(-1);
    expect(await command('ttl', fingerprintKey)).toBe(-1);

    const { snapshot } = created[0];
    const reordered = Object.fromEntries(Object.entries(snapshot).reverse());
    const later = created[0].createdAt + 60000;
    const beforeRenewals = await smembersCalls();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(later);
    let duplicates;
    try {
      duplicates = await Promise.all(
        Array.from({ length: 5 }, () => store.create(reordered, options)),
      );
    } finally {
      clock.mockRestore();
    }
    expect(duplicates.every(envelope => envelope.id === created[0].id)).toBe(true);
    expect(duplicates.every(envelope => envelope.createdAt === created[0].createdAt)).toBe(true);
    expect(
      duplicates.every(envelope => envelope.expiresAt === later + retentionSeconds * 1000),
    ).toBe(true);
    expect(await smembersCalls()).toBe(beforeRenewals);
    expect(await command('scard', capacityKey)).toBe(100);
    expect((await store.get(created[0].id, options)).expiresAt).toBe(
      later + retentionSeconds * 1000,
    );

    await command('expire', firstKey, 1);
    expect((await store.get(created[0].id, options)).id).toBe(created[0].id);
    expect(await command('ttl', firstKey)).toBeLessThanOrEqual(1);
    await new Promise(resolve => {
      setTimeout(resolve, 1500);
    });
    await expect(store.get(created[0].id, options)).rejects.toMatchObject({ code: 'not_found' });

    const [replacement, duplicateReplacement] = await Promise.all([
      store.create(createSnapshot(), options),
      store.create(createSnapshot(), options),
    ]);
    ownedKeys.push(`shared-itinerary:v1:hsl:${replacement.id}`);
    expect(duplicateReplacement.id).toBe(replacement.id);
    expect(await command('sismember', capacityKey, firstKey)).toBe(0);
    expect(await command('hget', fingerprintKey, `r:${firstKey}`)).toBeNull();
    expect(await command('hget', fingerprintKey, `f:${firstFingerprint}`)).toBeNull();
    expect((await store.get(replacement.id, options)).id).toBe(replacement.id);

    await command('del', `shared-itinerary:v1:hsl:${created[1].id}`);
    const other = await store.create(snapshot, { ...options, deployment: 'tampere' });
    ownedKeys.push(`shared-itinerary:v1:tampere:${other.id}`);
    expect(other.id).not.toBe(created[0].id);
  });
});
