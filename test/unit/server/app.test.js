import fs, { existsSync, readdirSync, readFileSync } from 'fs';
import path from 'path';
import request from 'supertest';
import createApp, { onError } from '../../../src/server/app';
import * as config from '../../../src/server/utils/config';
import setUpOIDC from '../../../src/server/passport-openid-connect/openidConnect';
import createRedisClient from '../../../src/server/services/redisClient';

// Runs the app as in development (unstubbed in the afterAll hook below): the
// shell reads the region's sprite file from _static/ per request, hence the
// readFileSync stub below. The build's files come from a fake assets middleware.
vi.hoisted(() => vi.stubEnv('NODE_ENV', 'development'));

vi.mock('../../../src/server/passport-openid-connect/openidConnect', () => ({ default: vi.fn() }));

vi.mock('../../../src/server/services/redisClient', () => ({
  default: vi.fn(() => ({ quit: vi.fn() })),
}));

afterAll(() => {
  vi.unstubAllEnvs();
});

// Stands in for the assets middleware (see src/server/server.js).
function fakeAssetsMiddleware(req, res, next) {
  res.locals.assets = {
    manifest: {
      entrypoints: {
        default_theme: {
          assets: { css: ['css/default_theme.css'], js: ['js/runtime.js', 'js/default_theme.js'] },
        },
        main: { assets: { css: ['css/main.css'], js: ['js/runtime.js', 'js/main.js'] } },
      },
    },
    mainAssets: ['css/main.css', 'js/main.js'],
    manifestScript: '',
  };
  next();
}

describe('server app', () => {
  const spritePath = path.join(process.cwd(), '_static', 'assets', 'svg-sprite.default.svg');
  let app;

  beforeAll(() => {
    vi.stubEnv('CONFIG', undefined);
    ({ app } = createApp(fakeAssetsMiddleware));
  });

  beforeEach(() => {
    vi.spyOn(fs, 'readFileSync').mockImplementation((file, ...args) =>
      file === spritePath ? Buffer.from('<svg></svg>') : readFileSync(file, ...args),
    );
  });

  afterEach(() => {
    vi.stubEnv('CONFIG', undefined);
  });

  describe('asset requests', () => {
    it.each(['/js/missing.js', '/css/missing.css', '/assets/missing.svg'])(
      'returns an asset 404 without resolving config for %s',
      async url => {
        const getConfig = vi.spyOn(config, 'getConfiguration');
        const response = await request(app).get(url);
        expect(response.status).toBe(404);
        expect(response.headers['content-type']).toContain('text/plain');
        expect(response.text).toBe('Static asset not found');
        expect(getConfig).not.toHaveBeenCalled();
      },
    );

    it('lets the development middleware serve the bundle before the 404', async () => {
      const devMiddleware = (req, res, next) => {
        if (req.path !== '/js/main.js') {
          return fakeAssetsMiddleware(req, res, next);
        }
        return res.type('js').send('bundle');
      };
      const { app: devApp } = createApp(devMiddleware);
      const getConfig = vi.spyOn(config, 'getConfiguration');

      const response = await request(devApp).get('/js/main.js');

      expect(response.status).toBe(200);
      expect(response.text).toBe('bundle');
      expect(getConfig).not.toHaveBeenCalled();
    });
  });

  describe('repeated slashes', () => {
    it('permanently redirects to single slashes, keeping the query', async () => {
      const response = await request(app).get('//sv//reitti?a=b');
      expect(response.status).toBe(301);
      expect(response.headers.location).toBe('/sv/reitti?a=b');
    });

    it('does not redirect to a protocol-relative URL', async () => {
      const response = await request(app).get('//example.com/x');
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
    // Configs are cached on first use, so the icon directory must be listed
    // before the first tampere request.
    const assetsDir = path.join(process.cwd(), '_static', 'assets');

    beforeEach(() => {
      vi.spyOn(fs, 'existsSync').mockImplementation(file =>
        file === assetsDir ? true : existsSync(file),
      );
      vi.spyOn(fs, 'readdirSync').mockImplementation((dir, ...args) =>
        dir === assetsDir ? ['icons-tampere-fixture'] : readdirSync(dir, ...args),
      );
    });

    it("redirects to the requesting config's generated favicon", async () => {
      vi.stubEnv('CONFIG', 'tampere');
      const response = await request(app).get('/favicon.ico');
      expect(response.status).toBe(302);
      expect(response.headers.location).toBe('/assets/icons-tampere-fixture/favicon.ico');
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
      expect(response.headers['cache-control']).toBe('private, no-cache');
    });

    it('links the theme first, then the entry CSS and JS from the manifest', async () => {
      const response = await request(app).get('/');
      const stylesheets = [
        ...response.text.matchAll(/<link rel="stylesheet"[^>]* href="([^"]+)"/g),
      ].map(([, href]) => href);
      expect(stylesheets.slice(0, 2)).toEqual(['/css/default_theme.css', '/css/main.css']);
      expect(response.text).toContain('<script src="/js/main.js" crossorigin defer></script>');
    });

    it('links the theme script before the entry script in development, without the shared runtime', async () => {
      const response = await request(app).get('/');
      const scripts = [...response.text.matchAll(/<script src="([^"]+)"/g)].map(([, src]) => src);
      expect(scripts).toEqual(['/js/default_theme.js', '/js/main.js']);
    });

    it('does not link the theme script in production', async () => {
      vi.stubEnv('NODE_ENV', 'production');
      try {
        const response = await request(app).get('/');
        expect(response.text).not.toContain('/js/default_theme.js');
      } finally {
        vi.stubEnv('NODE_ENV', 'development');
      }
    });

    it('fails with a clear error when the build lacks the config theme entry', async () => {
      vi.stubEnv('CONFIG', 'hsl');
      const response = await request(app).get('/');
      expect(response.status).toBe(500);
      expect(response.text).toContain('No hsl_theme entry in the build');
    });
  });

  describe('language links for search engines', () => {
    const linksOf = html =>
      [...html.matchAll(/<link rel="(alternate|canonical)"[^>]*>/g)].map(([tag]) => tag);

    it('links every language version, x-default and the canonical URL, without the query', async () => {
      const response = await request(app)
        .get('/en/reitti/a/b?time=1&arriveBy=true&utm_source=x&homescreen=1')
        .set('Host', 'example.com');
      expect(linksOf(response.text)).toEqual([
        '<link rel="alternate" hreflang="fi" href="https://example.com/reitti/a/b" />',
        '<link rel="alternate" hreflang="sv" href="https://example.com/sv/reitti/a/b" />',
        '<link rel="alternate" hreflang="en" href="https://example.com/en/reitti/a/b" />',
        '<link rel="alternate" hreflang="x-default" href="https://example.com/reitti/a/b" />',
        '<link rel="canonical" href="https://example.com/en/reitti/a/b" />',
      ]);
    });

    it('uses the root for the front page', async () => {
      const response = await request(app).get('/sv').set('Host', 'example.com');
      const links = linksOf(response.text);
      expect(links).toContain('<link rel="alternate" hreflang="fi" href="https://example.com/" />');
      expect(links).toContain('<link rel="canonical" href="https://example.com/sv/" />');
    });

    it('escapes the request URL in og:url', async () => {
      const response = await request(app).get('/x?a=1&b=2').set('Host', 'example.com');
      expect(response.text).toContain(
        '<meta property="og:url" content="https://example.com/x?a=1&amp;b=2"',
      );
    });

    it('keeps crafted paths inside the attribute', async () => {
      const response = await request(app).get('/x"><y').set('Host', 'example.com');
      expect(linksOf(response.text)).toContain(
        '<link rel="canonical" href="https://example.com/x%22%3E%3Cy" />',
      );
    });

    it.each(['/share', '/en/share', '/share/'])(
      'sets privacy headers and omits the identifier from %s metadata',
      async url => {
        const id = '123e4567-e89b-42d3-a456-426614174000';
        const response = await request(app).get(`${url}?journey=${id}`);

        expect(response.status).toBe(200);
        expect(response.headers['cache-control']).toBe('no-store');
        expect(response.headers['referrer-policy']).toBe('no-referrer');
        expect(response.headers['x-robots-tag']).toBe('noindex, nofollow');
        expect(response.headers['set-cookie']).toBeUndefined();
        expect(response.text).not.toContain(id);
        expect(response.text).toContain('name="referrer" content="no-referrer"');
        expect(response.text).toContain('name="robots" content="noindex,nofollow"');
      },
    );

    it.each(['/', '/other/share'])('does not apply share page headers to %s', async url => {
      const response = await request(app).get(url);

      expect(response.headers['referrer-policy']).toBeUndefined();
      expect(response.headers['x-robots-tag']).toBeUndefined();
      expect(response.headers['set-cookie']).toBeUndefined();
    });

    it('redirects an old share locale to the language path without cookies', async () => {
      const id = '123e4567-e89b-42d3-a456-426614174000';
      const redirect = await request(app)
        .get(`/share?journey=${id}&locale=en`)
        .set('Cookie', 'lang=sv');

      expect(redirect.status).toBe(302);
      expect(redirect.headers.location).toBe(`/en/share?journey=${id}`);
      expect(redirect.headers['cache-control']).toBe('no-store');
      expect(redirect.headers['referrer-policy']).toBe('no-referrer');
      expect(redirect.headers['x-robots-tag']).toBe('noindex, nofollow');
      expect(redirect.headers['set-cookie']).toBeUndefined();

      const response = await request(app).get(redirect.headers.location).set('Cookie', 'lang=sv');
      expect(response.status).toBe(200);
      expect(response.headers['set-cookie']).toBeUndefined();
      expect(response.text).toContain('<html lang="en">');
      expect(response.text).not.toContain(id);
      expect(response.headers['referrer-policy']).toBe('no-referrer');
    });

    it.each([
      ['//en//share?journey=secret', '/en/share?journey=secret'],
      ['/fi/share?journey=secret', '/share?journey=secret'],
    ])('protects share redirects for %s', async (url, location) => {
      const response = await request(app).get(url);
      expect(response.status).toBe(301);
      expect(response.headers.location).toBe(location);
      expect(response.headers['cache-control']).toBe('no-store');
      expect(response.headers['referrer-policy']).toBe('no-referrer');
      expect(response.headers['x-robots-tag']).toBe('noindex, nofollow');
    });

    it('keeps an explicit language path when a legacy locale disagrees', async () => {
      const response = await request(app).get('/en/share?journey=secret&locale=sv');
      expect(response.status).toBe(200);
      expect(response.text).toContain('<html lang="en">');
    });
  });

  describe('the page language', () => {
    it('renders the URL language as <html lang>, not into window.config', async () => {
      const response = await request(app).get('/sv/');
      expect(response.status).toBe(200);
      expect(response.text).toContain('<html lang="sv">');
      expect(response.text).not.toContain('"language":');
    });

    it('serves the default language without a prefix, ignoring cookies and Accept-Language', async () => {
      const response = await request(app)
        .get('/')
        .set('Cookie', 'lang=sv')
        .set('Accept-Language', 'en-GB,en;q=0.9');
      expect(response.text).toContain('<html lang="fi">');
      expect(response.headers['set-cookie']).toBeUndefined();
    });

    it('permanently redirects /fi/ to /', async () => {
      const response = await request(app).get('/fi/');
      expect(response.status).toBe(301);
      expect(response.headers.location).toBe('/');
    });

    it('keeps the language prefix in legacy URL redirects', async () => {
      const response = await request(app).get('/en/reitti?time=x&a=b');
      expect(response.status).toBe(302);
      expect(response.headers.location).toBe('/en/reitti?a=b');
    });
  });
});

describe('OIDC routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('OIDC_CLIENT_ID', undefined);
    vi.stubEnv('ITINERARY_SHARING', undefined);
    vi.stubEnv('REDIS_HOST', undefined);
    vi.stubEnv('REDIS_HOST_ITINERARY_SHARE', undefined);
    vi.stubEnv('REDIS_PORT_ITINERARY_SHARE', undefined);
    vi.stubEnv('REDIS_KEY_ITINERARY_SHARE', undefined);
  });

  afterEach(() => {
    vi.stubEnv('OIDC_CLIENT_ID', undefined);
    vi.stubEnv('ITINERARY_SHARING', undefined);
    vi.stubEnv('REDIS_HOST', undefined);
    vi.stubEnv('REDIS_HOST_ITINERARY_SHARE', undefined);
    vi.stubEnv('REDIS_PORT_ITINERARY_SHARE', undefined);
    vi.stubEnv('REDIS_KEY_ITINERARY_SHARE', undefined);
  });

  it('does not initialize Redis or OIDC when both features are disabled', () => {
    const { redisClient, sharingRedisClient, redisClients } = createApp(fakeAssetsMiddleware);

    expect(redisClient).toBeUndefined();
    expect(sharingRedisClient).toBeUndefined();
    expect(redisClients).toEqual([]);
    expect(createRedisClient).not.toHaveBeenCalled();
    expect(setUpOIDC).not.toHaveBeenCalled();
  });

  it('does not add config lookups for ordinary requests when debug logging is enabled', async () => {
    const previousDebug = process.env.DEBUGLOGGING;
    vi.stubEnv('OIDC_CLIENT_ID', 'test-client');
    try {
      vi.stubEnv('DEBUGLOGGING', undefined);
      const { app: normalApp } = createApp(fakeAssetsMiddleware);
      vi.stubEnv('DEBUGLOGGING', 'true');
      const { app: debugApp } = createApp(fakeAssetsMiddleware);
      const getConfig = vi.spyOn(config, 'getConfiguration');

      const normalResponse = await request(normalApp).get('/fi/ordinary');
      const normalCalls = getConfig.mock.calls.length;
      getConfig.mockClear();
      const debugResponse = await request(debugApp).get('/fi/ordinary');

      expect(normalResponse.status).toBe(301);
      expect(debugResponse.status).toBe(301);
      expect(normalCalls).toBeGreaterThan(0);
      expect(getConfig).toHaveBeenCalledTimes(normalCalls);
    } finally {
      vi.stubEnv('DEBUGLOGGING', previousDebug);
    }
  });

  it('initializes Redis for itinerary sharing without enabling OIDC', () => {
    vi.stubEnv('ITINERARY_SHARING', 'true');
    vi.stubEnv('REDIS_HOST_ITINERARY_SHARE', 'sharing.redis.example.com');

    const { redisClient, sharingRedisClient, redisClients } = createApp(fakeAssetsMiddleware);

    expect(createRedisClient).toHaveBeenCalledTimes(1);
    expect(createRedisClient).toHaveBeenCalledWith(
      { enable_offline_queue: false },
      { host: 'sharing.redis.example.com', port: 6379, key: undefined },
    );
    expect(redisClient).toBe(sharingRedisClient);
    expect(redisClients).toEqual([sharingRedisClient]);
    expect(setUpOIDC).not.toHaveBeenCalled();
  });

  it.each([undefined, '', '   '])(
    'defaults sharing to localhost instead of the OIDC host when the sharing host is %j',
    host => {
      vi.stubEnv('OIDC_CLIENT_ID', 'test-client');
      vi.stubEnv('ITINERARY_SHARING', 'true');
      vi.stubEnv('REDIS_HOST', 'oidc.redis.example.com');
      vi.stubEnv('REDIS_HOST_ITINERARY_SHARE', host);

      createApp(fakeAssetsMiddleware);

      expect(createRedisClient).toHaveBeenNthCalledWith(
        2,
        { enable_offline_queue: false },
        { host: 'localhost', port: 6379, key: undefined },
      );
    },
  );

  it('rejects an invalid sharing port before creating clients', () => {
    vi.stubEnv('ITINERARY_SHARING', 'true');
    vi.stubEnv('REDIS_HOST_ITINERARY_SHARE', 'sharing.redis.example.com');
    vi.stubEnv('REDIS_PORT_ITINERARY_SHARE', '70000');

    expect(() => createApp(fakeAssetsMiddleware)).toThrow(
      'REDIS_PORT_ITINERARY_SHARE must be an integer from 1 to 65535',
    );
    expect(createRedisClient).not.toHaveBeenCalled();
  });

  it('passes the app-owned Redis client to OIDC and returns it for shutdown', () => {
    vi.stubEnv('OIDC_CLIENT_ID', 'test-client');
    const { PORT, indexPath, hostnames } = config.getConfiguration();

    const { app, redisClient } = createApp(fakeAssetsMiddleware);

    expect(createRedisClient).toHaveBeenCalledTimes(1);
    expect(redisClient).toBe(createRedisClient.mock.results[0].value);
    expect(setUpOIDC).toHaveBeenCalledExactlyOnceWith(app, PORT, indexPath, hostnames, redisClient);
  });

  it('uses separate Redis clients for OIDC and itinerary sharing', () => {
    vi.stubEnv('OIDC_CLIENT_ID', 'test-client');
    vi.stubEnv('ITINERARY_SHARING', 'true');
    vi.stubEnv('REDIS_HOST_ITINERARY_SHARE', 'sharing.redis.example.com');
    vi.stubEnv('REDIS_PORT_ITINERARY_SHARE', '6381');
    vi.stubEnv('REDIS_KEY_ITINERARY_SHARE', 'sharing-key');
    const { PORT, indexPath, hostnames } = config.getConfiguration();

    const { app, redisClient, sharingRedisClient, redisClients } = createApp(fakeAssetsMiddleware);

    expect(createRedisClient).toHaveBeenCalledTimes(2);
    expect(createRedisClient).toHaveBeenNthCalledWith(1);
    expect(createRedisClient).toHaveBeenNthCalledWith(
      2,
      { enable_offline_queue: false },
      { host: 'sharing.redis.example.com', port: 6381, key: 'sharing-key' },
    );
    expect(redisClients).toEqual([redisClient, sharingRedisClient]);
    expect(setUpOIDC).toHaveBeenCalledExactlyOnceWith(app, PORT, indexPath, hostnames, redisClient);
  });

  it.each([undefined, 'test-client'])(
    'mounts the sharing API before body parsers with OIDC client %s',
    async oidcClientId => {
      vi.stubEnv('OIDC_CLIENT_ID', oidcClientId);
      vi.stubEnv('ITINERARY_SHARING', 'true');
      vi.stubEnv('REDIS_HOST_ITINERARY_SHARE', 'sharing.redis.example.com');
      const { app } = createApp(fakeAssetsMiddleware);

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
