import express from 'express';
import { DateTime } from 'luxon';
import { getConfiguration } from '../configs/config.js';
import { SHARED_ITINERARY_VERSION } from '../../shared/utils/sharedItinerary.js';
import { SharedItineraryStoreError } from './redis.js';

const errorResponses = {
  invalid_request: [400, 'The request is invalid.'],
  invalid_snapshot: [400, 'The shared itinerary is invalid.'],
  invalid_id: [400, 'The share identifier is invalid.'],
  share_unavailable: [404, 'The shared itinerary is unavailable.'],
  payload_too_large: [413, 'The request is too large.'],
  rate_limited: [429, 'The sharing limit has been reached.'],
  share_store_unavailable: [503, 'The sharing service is unavailable.'],
};

function sendError(res, code) {
  const [status, message] = errorResponses[code];
  return res.status(status).json({ error: { code, message } });
}

function resolveDeployment(req) {
  const { CONFIG, timeZone } = getConfiguration(req);
  if (
    typeof CONFIG !== 'string' ||
    !CONFIG ||
    typeof timeZone !== 'string' ||
    !timeZone ||
    !DateTime.now().setZone(timeZone).isValid
  ) {
    throw new SharedItineraryStoreError(
      'invalid_deployment',
      'The sharing deployment configuration is invalid.',
    );
  }
  return { deployment: CONFIG, timeZone };
}

function isValidRequest(body) {
  return (
    body !== null &&
    typeof body === 'object' &&
    !Array.isArray(body) &&
    Object.keys(body).length === 2 &&
    Object.hasOwn(body, 'version') &&
    body.version === SHARED_ITINERARY_VERSION &&
    Object.hasOwn(body, 'snapshot')
  );
}

/** Create the sharing API router. */
export default function createSharedItineraryRouter({ store }) {
  const router = express.Router();
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  router.post(
    '/',
    (req, res, next) => (req.is('application/json') ? next() : sendError(res, 'invalid_request')),
    express.json({ limit: 96 * 1024 }),
    async (req, res, next) => {
      if (!isValidRequest(req.body)) {
        return sendError(res, 'invalid_request');
      }
      try {
        const { version, id, createdAt, expiresAt } = await store.create(
          req.body.snapshot,
          resolveDeployment(req),
        );
        return res.status(201).json({ version, id, createdAt, expiresAt });
      } catch (error) {
        return next(error);
      }
    },
  );

  router.get('/:id', async (req, res, next) => {
    try {
      const envelope = await store.get(req.params.id, resolveDeployment(req));
      return res.status(200).json(envelope);
    } catch (error) {
      return next(error);
    }
  });

  router.use((req, res) => sendError(res, 'share_unavailable'));
  router.use((error, req, res, next) => {
    if (res.headersSent) {
      return next(error);
    }
    if (error.type === 'entity.too.large') {
      return sendError(res, 'payload_too_large');
    }
    if (error.type === 'entity.parse.failed' || error.status === 415) {
      return sendError(res, 'invalid_request');
    }
    if (error instanceof SharedItineraryStoreError) {
      if (
        ['invalid_deployment', 'corrupt_record', 'capacity_exceeded', 'store_unavailable'].includes(
          error.code,
        )
      ) {
        console.error('Shared itinerary API failed', { code: error.code });
      }
      const code = {
        invalid_snapshot: 'invalid_snapshot',
        invalid_id: 'invalid_id',
        invalid_deployment: 'share_store_unavailable',
        not_found: 'share_unavailable',
        corrupt_record: 'share_unavailable',
        capacity_exceeded: 'rate_limited',
        rate_limited: 'rate_limited',
        store_unavailable: 'share_store_unavailable',
      }[error.code];
      if (code) {
        return sendError(res, code);
      }
    }
    const errorType = error instanceof Error ? error.name : 'NonError';
    console.error('Shared itinerary API failed', { errorType });
    return sendError(res, 'share_store_unavailable');
  });

  return router;
}
