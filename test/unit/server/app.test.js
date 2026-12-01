import request from 'supertest';
import fs from 'fs';
import path from 'path';
import createApp, { onError } from '../../../src/server/app';
import createRedisClient from '../../../src/server/services/redisClient';
import setUpOIDC from '../../../src/server/passport-openid-connect/openidConnect';
import { getConfiguration } from '../../../src/server/configs/config';

// src/server/app.js's import chain reaches src/server/html/assetManifest.js, which
// reads manifest.json from disk at *module load time* when
// NODE_ENV isn't 'development'. vi.hoisted runs before this file's static
// imports, so forcing 'development' here makes them safe without a real
// webpack build present (unstubbed in the afterAll hook below).
// src/server/middleware/shell.js's dev-mode branch is also re-checked live on
// every request though, so NODE_ENV stays 'development' for this suite's
// test bodies too - it still reads the region's sprite file from _static/
// per request in dev mode, hence the placeholder fixture below.
vi.hoisted(() => vi.stubEnv('NODE_ENV', 'development'));

// Stands in for the real OIDC setup (which needs Redis and an OIDC
// provider): registers a route that, like the real /login and /logout,
// reads req.cookies.
vi.mock('../../../src/server/passport-openid-connect/openidConnect', () => ({
  default: vi.fn(app => {
    app.get('/login', (req, res) => res.send(req.cookies.lang));
  }),
}));

vi.mock('../../../src/server/services/redisClient', () => ({
  default: vi.fn(() => ({ quit: vi.fn() })),
}));

afterAll(() => {
  vi.unstubAllEnvs();
});

describe('server app', () => {
  const staticDir = path.join(process.cwd(), '_static', 'assets');
  const spriteFixturePath = path.join(staticDir, 'svg-sprite.default.svg');
  const staticDirPreexisted = fs.existsSync(path.join(process.cwd(), '_static'));
  let app;

  beforeAll(() => {
    fs.mkdirSync(staticDir, { recursive: true });
    fs.writeFileSync(spriteFixturePath, '<svg></svg>');

    vi.stubEnv('CONFIG', undefined);
    ({ app } = createApp());
  });

  afterAll(() => {
    fs.rmSync(spriteFixturePath, { force: true });
    if (!staticDirPreexisted) {
      fs.rmSync(path.join(process.cwd(), '_static'), { recursive: true, force: true });
    }
  });

  afterEach(() => {
    vi.stubEnv('CONFIG', undefined);
  });

  describe('asset requests', () => {
    it('short-circuits /js/**, /css/** and /assets/** with a 404 instead of serving the shell', async () => {
      const response = await request(app).get('/js/main.js');
      expect(response.status).toBe(404);
    });
  });

  describe('repeated slashes in redirect path', () => {
    it('does not redirect to a protocol-relative URL', async () => {
      const response = await request(app).get('//example.com/x?time=abc');
      expect(response.status).toBe(302);
      expect(response.headers.location).toBe('/example.com/x');
    });
  });

  describe('/sw.js', () => {
    it('serves an uncached script that unregisters the old service worker', async () => {
      const response = await request(app).get('/sw.js');
      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toContain('application/javascript');
      expect(response.headers['cache-control']).toContain('max-age=0');
      expect(response.text).toContain('self.registration.unregister()');
    });
  });

  describe('/favicon.ico', () => {
    // Configs are cached on first use, so the icon directory must exist
    // before the first tampere request. A real build may have left one too,
    // hence the pattern rather than the fixture's exact name.
    const iconDir = path.join(staticDir, 'icons-tampere-fixture');

    beforeAll(() => {
      fs.mkdirSync(iconDir, { recursive: true });
    });

    afterAll(() => {
      fs.rmSync(iconDir, { recursive: true, force: true });
    });

    it("redirects to the requesting config's generated favicon", async () => {
      vi.stubEnv('CONFIG', 'tampere');
      const response = await request(app).get('/favicon.ico');
      expect(response.status).toBe(302);
      expect(response.headers.location).toMatch(/^\/assets\/icons-tampere-[^/]+\/favicon\.ico$/);
    });
  });

  describe('the HTML shell', () => {
    it('renders a 200 HTML document with the injected window.config script', async () => {
      const response = await request(app).get('/');
      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toContain('text/html');
      expect(response.text).toContain('<!doctype html>');
      expect(response.text).toContain('window.config=');
      expect(response.text).toContain('<div id="app"');
    });

    it('sets privacy headers and omits the identifier from share page metadata', async () => {
      const id = '123e4567-e89b-42d3-a456-426614174000';
      const response = await request(app).get(`/share?journey=${id}`);

      expect(response.status).toBe(200);
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.headers['referrer-policy']).toBe('no-referrer');
      expect(response.headers['x-robots-tag']).toBe('noindex, nofollow');
      expect(response.headers['set-cookie']).toBeUndefined();
      expect(response.text).not.toContain(id);
      expect(response.text).toContain('name="referrer" content="no-referrer"');
      expect(response.text).toContain('name="robots" content="noindex,nofollow"');
    });

    it('does not apply share page headers to ordinary pages', async () => {
      const response = await request(app).get('/');

      expect(response.headers['referrer-policy']).toBeUndefined();
      expect(response.headers['x-robots-tag']).toBeUndefined();
      expect(response.headers['set-cookie']).toBeDefined();
    });

    it('protects a localized share redirect and preserves its language without cookies', async () => {
      const id = '123e4567-e89b-42d3-a456-426614174000';
      const redirect = await request(app)
        .get(`/en/share?journey=${id}`)
        .set('Cookie', 'lang=sv');

      expect(redirect.status).toBe(302);
      expect(redirect.headers.location).toBe(`/share?journey=${id}&locale=en`);
      expect(redirect.headers['cache-control']).toBe('no-store');
      expect(redirect.headers['referrer-policy']).toBe('no-referrer');
      expect(redirect.headers['x-robots-tag']).toBe('noindex, nofollow');
      expect(redirect.headers['set-cookie']).toBeUndefined();

      const response = await request(app)
        .get(redirect.headers.location)
        .set('Cookie', 'lang=sv');
      expect(response.status).toBe(200);
      expect(response.headers['set-cookie']).toBeUndefined();
      expect(response.text).toContain('<html lang="en">');
      expect(response.text).not.toContain(id);
      expect(response.headers['referrer-policy']).toBe('no-referrer');
    });
  });

  describe('the page language', () => {
    it("serializes the request's cookie language into window.config", async () => {
      const response = await request(app).get('/').set('Cookie', 'lang=sv');
      expect(response.text).toContain('"language":"sv"');
    });
  });

  describe('legacy locale path redirects', () => {
    it('redirects /fi/ to /?locale=fi for a deployment with redirectReittiopasParams enabled', async () => {
      vi.stubEnv('CONFIG', 'hsl');
      const response = await request(app).get('/fi/');
      expect(response.status).toBe(302);
      expect(response.headers.location).toBe('/?locale=fi');
    });
  });
});

describe('OIDC routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('OIDC_CLIENT_ID', undefined);
    vi.stubEnv('ITINERARY_SHARING', undefined);
  });

  afterEach(() => {
    vi.stubEnv('OIDC_CLIENT_ID', undefined);
    vi.stubEnv('ITINERARY_SHARING', undefined);
  });

  it('does not initialize Redis or OIDC when both features are disabled', () => {
    const { redisClient, sharingRedisClient, redisClients } = createApp();

    expect(redisClient).toBeUndefined();
    expect(sharingRedisClient).toBeUndefined();
    expect(redisClients).toEqual([]);
    expect(createRedisClient).not.toHaveBeenCalled();
    expect(setUpOIDC).not.toHaveBeenCalled();
  });

  it('initializes Redis for itinerary sharing without enabling OIDC', () => {
    vi.stubEnv('ITINERARY_SHARING', 'true');

    const { redisClient, sharingRedisClient, redisClients } = createApp();

    expect(createRedisClient).toHaveBeenCalledTimes(1);
    expect(createRedisClient).toHaveBeenCalledWith({ enable_offline_queue: false });
    expect(redisClient).toBe(sharingRedisClient);
    expect(redisClients).toEqual([sharingRedisClient]);
    expect(setUpOIDC).not.toHaveBeenCalled();
  });

  it('passes the app-owned Redis client to OIDC and returns it for shutdown', () => {
    vi.stubEnv('OIDC_CLIENT_ID', 'test-client');
    const { PORT, indexPath, hostnames } = getConfiguration();

    const { app, redisClient } = createApp();

    expect(createRedisClient).toHaveBeenCalledTimes(1);
    expect(redisClient).toBe(createRedisClient.mock.results[0].value);
    expect(setUpOIDC).toHaveBeenCalledExactlyOnceWith(
      app,
      PORT,
      indexPath,
      hostnames,
      redisClient,
    );
  });

  it('uses separate Redis clients for OIDC and itinerary sharing', () => {
    vi.stubEnv('OIDC_CLIENT_ID', 'test-client');
    vi.stubEnv('ITINERARY_SHARING', 'true');
    const { PORT, indexPath, hostnames } = getConfiguration();

    const { app, redisClient, sharingRedisClient, redisClients } = createApp();

    expect(createRedisClient).toHaveBeenCalledTimes(2);
    expect(createRedisClient).toHaveBeenNthCalledWith(1);
    expect(createRedisClient).toHaveBeenNthCalledWith(2, {
      enable_offline_queue: false,
    });
    expect(redisClients).toEqual([redisClient, sharingRedisClient]);
    expect(setUpOIDC).toHaveBeenCalledExactlyOnceWith(
      app,
      PORT,
      indexPath,
      hostnames,
      redisClient,
    );
  });

  it.each([undefined, 'test-client'])(
    'mounts the sharing API before body parsers with OIDC client %s',
    async oidcClientId => {
      vi.stubEnv('OIDC_CLIENT_ID', oidcClientId);
      vi.stubEnv('ITINERARY_SHARING', 'true');
      const { app } = createApp();

      const invalid = await request(app)
        .post('/api/shared-itineraries')
        .send({ version: 1, snapshot: {} });
      const oversized = await request(app)
        .post('/api/shared-itineraries')
        .send({ version: 1, snapshot: 'x'.repeat(96 * 1024) });

      expect(invalid.status).toBe(400);
      expect(invalid.body.error.code).toBe('invalid_snapshot');
      expect(oversized.status).toBe(413);
      expect(oversized.body.error.code).toBe('payload_too_large');
      expect(oversized.headers['cache-control']).toBe('no-store');
    },
  );

  it('can read cookies, since cookie parsing is registered before them', async () => {
    vi.stubEnv('OIDC_CLIENT_ID', 'test-client');
    const { app } = createApp();

    const response = await request(app).get('/login').set('Cookie', 'lang=sv');

    expect(response.status).toBe(200);
    expect(response.text).toBe('sv');
  });
});

// Plain-JS mocks rather than a mocking library: res only needs setHeader
// (untracked here, since no test asserts on it) plus the chainable
// status()/type()/send() trio, and next() just needs its call args recorded.
function createMockRes({ headersSent = false } = {}) {
  const calls = { status: [], type: [], send: [] };
  const res = {
    headersSent,
    setHeader: () => {},
    status: (...args) => {
      calls.status.push(args);
      return res;
    },
    type: (...args) => {
      calls.type.push(args);
      return res;
    },
    send: (...args) => {
      calls.send.push(args);
      return res;
    },
  };
  return { res, calls };
}

describe('onError', () => {
  it('delegates to next(err) instead of responding again once headers are already sent', () => {
    const err = new Error('boom');
    const { res, calls } = createMockRes({ headersSent: true });
    const nextCalls = [];

    onError(err, {}, res, (...args) => nextCalls.push(args));

    expect(nextCalls).toEqual([[err]]);
    expect(calls.status).toEqual([]);
  });

  it('includes the error message and stack in development', () => {
    vi.stubEnv('NODE_ENV', 'development');
    const err = new Error('boom');
    const { res, calls } = createMockRes();

    onError(err, {}, res, () => {});

    expect(calls.status).toEqual([[500]]);
    expect(calls.type).toEqual([['text/plain']]);
    expect(calls.send).toEqual([[`${err.message}\n${err.stack}`]]);
  });

  it('hides the error details behind a generic message outside development', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const err = new Error('boom');
    const { res, calls } = createMockRes();

    onError(err, {}, res, () => {});

    expect(calls.send).toEqual([['Internal server error']]);
  });
});
