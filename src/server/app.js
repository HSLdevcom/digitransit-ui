import path from 'path';
import express from 'express';
import expressStaticGzip from 'express-static-gzip';
import logger from 'morgan';
import helmet from 'helmet';
import { getConfiguration } from './utils/config.js';
import setUpOIDC from './passport-openid-connect/openidConnect.js';
import createRedisClient from './services/redisClient.js';
import createSharedItineraryStore from './itinerary-sharing/store.js';
import createSharedItineraryRouter from './itinerary-sharing/router.js';
import slashMiddleware from './middleware/slashMiddleware.js';
import languageMiddleware from './middleware/languageMiddleware.js';
import legacyUrlMiddleware from './middleware/legacyUrlMiddleware.js';
import shell from './middleware/shell.js';
import { SERVICE_WORKER_REMOVAL_SCRIPT } from './html/serviceWorkerRemoval.js';
import { isSharedItineraryPath, SHARED_ITINERARY_PATH } from '../shared/utils/path.js';
import normalizePath from '../shared/utils/normalizePath.js';

function isAssetRequest(req) {
  // Path starts with /js/, /css/ or /assets/
  return /^\/(js|css|assets)\//.test(req.path);
}

function isSharedItineraryRequest(req) {
  if (isAssetRequest(req)) {
    return false;
  }
  const normalized = normalizePath(req.path);
  return (
    normalized.endsWith(SHARED_ITINERARY_PATH) &&
    isSharedItineraryPath(normalized, getConfiguration(req))
  );
}

function setUpOpenId(app, redisClient) {
  const config = getConfiguration();
  const { PORT, indexPath, hostnames } = config;

  if (process.env.DEBUGLOGGING) {
    app.use(
      logger('dev', {
        skip: req =>
          req.path.startsWith('/api/shared-itineraries') || isSharedItineraryRequest(req),
      }),
    );
  }
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  // Keep the headers of helmet 4: opt out of the headers added since then
  app.use(
    helmet({
      contentSecurityPolicy: false,
      referrerPolicy: false,
      crossOriginOpenerPolicy: false,
      crossOriginResourcePolicy: false,
      originAgentCluster: false,
      strictTransportSecurity: { maxAge: 15552000 },
    }),
  );
  setUpOIDC(app, PORT, indexPath, hostnames, redisClient);
}

// The page's icon links are only added client-side (react-helmet, from
// config.metaData), so clients that don't run the bundle - crawlers, link
// previews - fall back to /favicon.ico. Send them the config's own icon.
function redirectFavicon(req, res) {
  const { iconPath } = getConfiguration(req);
  if (!iconPath) {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.setHeader('Cloudflare-CDN-Cache-Control', 'no-store');
    return res.status(404).type('text/plain').send('Static asset not found');
  }
  return res.redirect(`/${iconPath}favicon.ico`);
}

// expressStaticGzip below calls next() when the requested file doesn't
// exist. For asset-shaped paths specifically, that means the asset is
// genuinely missing - respond with 404 instead of letting the request fall
// through to src/server/middleware/shell.js, which would otherwise render an
// HTML page for what was clearly meant to be a JS/CSS/asset request.
function handleMissingAssetRequests(req, res, next) {
  if (!isAssetRequest(req)) {
    return next();
  }
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Cloudflare-CDN-Cache-Control', 'no-store');
  return res.status(404).type('text/plain').send('Static asset not found');
}

function setUpStaticFolders(app) {
  // Removes the old service worker from browsers that still have it
  // registered - see src/server/html/serviceWorkerRemoval.js.
  app.get('/sw.js', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, max-age=0');
    res.setHeader('Content-type', 'application/javascript; charset=UTF-8');
    res.send(SERVICE_WORKER_REMOVAL_SCRIPT);
  });
  app.get('/favicon.ico', redirectFavicon);

  const staticFolder = path.join(process.cwd(), '_static');
  // Sert cache for 1 week
  const oneDay = 86400000;
  app.use(
    '',
    expressStaticGzip(staticFolder, {
      enableBrotli: true,
      index: false,
      maxAge: 14 * oneDay,
      setHeaders(res) {
        // Always set cors header
        res.header('Access-Control-Allow-Origin', '*');
      },
    }),
  );
  app.use(handleMissingAssetRequests);
}

function setUpRoutes(app) {
  app.use(languageMiddleware);
  app.use(legacyUrlMiddleware);
  app.use(shell);

  // Make sure req has the correct hostname extracted from the proxy info
  app.enable('trust proxy');
}

function getSharingRedisSettings() {
  const configuredPort = process.env.REDIS_PORT_ITINERARY_SHARE;
  const port = configuredPort ? Number(configuredPort) : 6379;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('REDIS_PORT_ITINERARY_SHARE must be an integer from 1 to 65535');
  }

  return {
    host: process.env.REDIS_HOST_ITINERARY_SHARE?.trim() || 'localhost',
    port,
    key: process.env.REDIS_KEY_ITINERARY_SHARE,
  };
}

export function onError(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Cloudflare-CDN-Cache-Control', 'no-store');

  return res
    .status(500)
    .type('text/plain')
    .send(
      process.env.NODE_ENV === 'development'
        ? `${err.message}\n${err.stack}`
        : 'Internal server error',
    );
}

/**
 * Builds the Express app without listening (see server.js).
 *
 * @param {import('express').RequestHandler} assetsMiddleware Puts the client
 *   bundle's files on `res.locals.assets` for the shell.
 */
export default function createApp(assetsMiddleware) {
  const app = express();

  app.use((req, res, next) => {
    if (isSharedItineraryRequest(req)) {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    }
    next();
  });
  app.use(slashMiddleware);
  let redisClient;
  let sharingRedisClient;
  const redisClients = [];
  const isOidcEnabled = Boolean(process.env.OIDC_CLIENT_ID);
  const isItinerarySharingEnabled = process.env.ITINERARY_SHARING === 'true';
  const sharingRedisSettings = isItinerarySharingEnabled ? getSharingRedisSettings() : undefined;
  if (isOidcEnabled) {
    redisClient = createRedisClient();
    redisClients.push(redisClient);
  }
  if (isItinerarySharingEnabled) {
    sharingRedisClient = createRedisClient({ enable_offline_queue: false }, sharingRedisSettings);
    redisClients.push(sharingRedisClient);
    redisClient ||= sharingRedisClient;
    app.use(
      '/api/shared-itineraries',
      createSharedItineraryRouter({ store: createSharedItineraryStore(sharingRedisClient) }),
    );
  }
  // Before the static folders.
  app.use(assetsMiddleware);
  setUpStaticFolders(app);
  if (isOidcEnabled) {
    setUpOpenId(app, redisClient);
  }
  setUpRoutes(app);
  app.use(onError);

  return { app, redisClient, sharingRedisClient, redisClients };
}
