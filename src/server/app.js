import path from 'path';
import express from 'express';
import expressStaticGzip from 'express-static-gzip';
import logger from 'morgan';
import helmet from 'helmet';
import { getConfiguration } from './utils/config.js';
import setUpOIDC from './passport-openid-connect/openidConnect.js';
import slashMiddleware from './middleware/slashMiddleware.js';
import languageMiddleware from './middleware/languageMiddleware.js';
import legacyUrlMiddleware from './middleware/legacyUrlMiddleware.js';
import shell from './middleware/shell.js';
import { SERVICE_WORKER_REMOVAL_SCRIPT } from './html/serviceWorkerRemoval.js';

function setUpOpenId(app) {
  const config = getConfiguration();
  const { PORT, indexPath, hostnames } = config;

  if (process.env.DEBUGLOGGING) {
    app.use(logger('dev'));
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
  return setUpOIDC(app, PORT, indexPath, hostnames);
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

function isAssetRequest(req) {
  // Path starts with /js/, /css/ or /assets/
  return /^\/(js|css|assets)\//.test(req.path);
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

  // First, so that every later middleware sees single `/` separators only.
  app.use(slashMiddleware);
  // Before the static folders.
  app.use(assetsMiddleware);
  setUpStaticFolders(app);
  const redisClient = process.env.OIDC_CLIENT_ID ? setUpOpenId(app) : undefined;
  setUpRoutes(app);
  app.use(onError);

  return { app, redisClient };
}
