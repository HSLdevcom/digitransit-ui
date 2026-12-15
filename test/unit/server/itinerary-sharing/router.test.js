import express from 'express';
import request from 'supertest';
import * as config from '../../../../src/server/configs/config';
import createSharedItineraryRouter from '../../../../src/server/itinerary-sharing/router';
import createSharedItineraryStore from '../../../../src/server/itinerary-sharing/store';
import createSnapshot from '../../helpers/sharedItineraryFixture';

describe('shared itinerary router', () => {
  let app;
  let redisClient;
  let records;
  let logError;

  beforeEach(() => {
    logError = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(config, 'getConfiguration').mockReturnValue({
      CONFIG: 'hsl',
      timeZone: 'Europe/Helsinki',
    });
    records = new Map();
    redisClient = {
      ready: true,
      eval: vi.fn((script, keyCount, capacityKey, key, indexKey, value, ...args) => {
        records.set(key, value);
        args.at(-1)(null, [1, value]);
      }),
      get: vi.fn((key, callback) => callback(null, records.get(key) || null)),
    };
    app = express();
    app.use(
      '/api/shared-itineraries',
      createSharedItineraryRouter({ store: createSharedItineraryStore(redisClient) }),
    );
  });

  it('creates and retrieves a validated snapshot with server-owned deployment', async () => {
    const snapshot = createSnapshot();
    const created = await request(app)
      .post('/api/shared-itineraries')
      .set('Content-Type', 'application/json; charset=utf-8')
      .send({ version: 1, snapshot });

    expect(created.status).toBe(201);
    expect(created.headers['cache-control']).toBe('no-store');
    expect(Object.keys(created.body).sort()).toEqual(['createdAt', 'expiresAt', 'id', 'version']);
    const response = await request(app).get(`/api/shared-itineraries/${created.body.id}`);

    expect(response.status).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.body).toMatchObject({ ...created.body, deployment: 'hsl', snapshot });
  });

  it('does not expose a share in another deployment', async () => {
    const created = await request(app)
      .post('/api/shared-itineraries')
      .send({ version: 1, snapshot: createSnapshot() });
    config.getConfiguration.mockReturnValue({ CONFIG: 'tampere', timeZone: 'Europe/Helsinki' });

    const response = await request(app).get(
      `/api/shared-itineraries/${created.body.id}?deployment=hsl`,
    );

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('share_unavailable');
    expect(redisClient.get).toHaveBeenCalledWith(
      `shared-itinerary:v1:tampere:${created.body.id}`,
      expect.any(Function),
    );
  });

  it.each([
    { timeZone: 'Europe/Helsinki' },
    { CONFIG: 'hsl' },
    { CONFIG: 'hsl', timeZone: 'invalid/timezone' },
  ])('reports missing or invalid deployment configuration as an outage', async region => {
    config.getConfiguration.mockReturnValue(region);
    const id = '123e4567-e89b-42d3-a456-426614174000';

    const read = await request(app).get(`/api/shared-itineraries/${id}`);
    const write = await request(app)
      .post('/api/shared-itineraries')
      .send({ version: 1, snapshot: createSnapshot() });

    expect([read.status, write.status]).toEqual([503, 503]);
    expect([read.body.error.code, write.body.error.code]).toEqual([
      'share_store_unavailable',
      'share_store_unavailable',
    ]);
    expect(redisClient.get).not.toHaveBeenCalled();
    expect(redisClient.eval).not.toHaveBeenCalled();
    expect(logError).toHaveBeenCalledWith('Shared itinerary API failed', {
      code: 'invalid_deployment',
    });
  });

  it('rejects invalid content types, JSON and request envelopes before storage', async () => {
    const invalidRequests = [
      request(app).post('/api/shared-itineraries').type('text').send('{}'),
      request(app)
        .post('/api/shared-itineraries')
        .set('Content-Type', 'application/json')
        .send('{'),
      request(app).post('/api/shared-itineraries').send({ version: 2, snapshot: {} }),
      request(app)
        .post('/api/shared-itineraries')
        .send({ version: 1, snapshot: {}, deployment: 'other' }),
    ];

    const responses = await Promise.all(invalidRequests);
    responses.forEach(response => {
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('invalid_request');
      expect(response.headers['cache-control']).toBe('no-store');
    });
    expect(redisClient.eval).not.toHaveBeenCalled();
  });

  it('rejects oversized HTTP bodies and invalid snapshots before writing', async () => {
    const oversized = await request(app)
      .post('/api/shared-itineraries')
      .send({ version: 1, snapshot: 'x'.repeat(96 * 1024) });
    const invalid = await request(app)
      .post('/api/shared-itineraries')
      .send({ version: 1, snapshot: { ...createSnapshot(), arriveBy: 'false' } });

    expect(oversized.status).toBe(413);
    expect(oversized.body.error.code).toBe('payload_too_large');
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('invalid_snapshot');
    expect(redisClient.eval).not.toHaveBeenCalled();
  });

  it('rejects deeply nested JSON without writing to Redis', async () => {
    const snapshot = JSON.stringify(createSnapshot()).replace(
      '"itinerary":{',
      `"itinerary":{"unexpected":${'['.repeat(30_000)}0${']'.repeat(30_000)},`,
    );
    const response = await request(app)
      .post('/api/shared-itineraries')
      .set('Content-Type', 'application/json')
      .send(`{"version":1,"snapshot":${snapshot}}`);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('invalid_snapshot');
    expect(redisClient.eval).not.toHaveBeenCalled();
  });

  it('distinguishes invalid identifiers, unavailable records and Redis failures', async () => {
    const id = '123e4567-e89b-42d3-a456-426614174000';
    const invalid = await request(app).get('/api/shared-itineraries/invalid');
    const unavailable = await request(app).get(`/api/shared-itineraries/${id}`);
    redisClient.get.mockImplementationOnce((key, callback) => callback(null, '{'));
    const corrupt = await request(app).get(`/api/shared-itineraries/${id}`);
    redisClient.get.mockImplementationOnce((key, callback) =>
      callback(new Error('private Redis detail')),
    );
    const failure = await request(app).get(`/api/shared-itineraries/${id}`);

    expect([invalid.status, unavailable.status, corrupt.status, failure.status]).toEqual([
      400, 404, 404, 503,
    ]);
    expect(
      [invalid, unavailable, corrupt, failure].map(response => response.body.error.code),
    ).toEqual(['invalid_id', 'share_unavailable', 'share_unavailable', 'share_store_unavailable']);
    expect(failure.text).not.toContain('private Redis detail');
    expect(logError.mock.calls).toEqual([
      ['Shared itinerary API failed', { code: 'corrupt_record' }],
      ['Shared itinerary API failed', { code: 'store_unavailable' }],
    ]);
    expect(JSON.stringify(logError.mock.calls)).not.toContain(id);
    expect(JSON.stringify(logError.mock.calls)).not.toContain('private Redis detail');
  });

  it('logs unexpected failure types without logging error messages', async () => {
    const id = '123e4567-e89b-42d3-a456-426614174000';
    config.getConfiguration.mockImplementationOnce(() => {
      throw new TypeError('private request detail');
    });

    const response = await request(app).get(`/api/shared-itineraries/${id}`);

    expect(response.status).toBe(503);
    expect(logError).toHaveBeenCalledWith('Shared itinerary API failed', {
      errorType: 'TypeError',
    });
    expect(JSON.stringify(logError.mock.calls)).not.toContain('private request detail');
  });

  it('returns a rate-limit error when aggregate share capacity is full', async () => {
    redisClient.eval.mockImplementationOnce((...args) => args.at(-1)(null, [-1]));

    const response = await request(app)
      .post('/api/shared-itineraries')
      .send({ version: 1, snapshot: createSnapshot() });

    expect(response.status).toBe(429);
    expect(response.body.error.code).toBe('rate_limited');
    expect(logError).toHaveBeenCalledWith('Shared itinerary API failed', {
      code: 'capacity_exceeded',
    });
  });
});
