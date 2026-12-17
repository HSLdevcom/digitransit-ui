import { createHash, randomUUID } from 'node:crypto';
import {
  isSharedItineraryId,
  isValidSharedItineraryEnvelope,
  SHARED_ITINERARY_RETENTION_SECONDS,
  SHARED_ITINERARY_VERSION,
  validateSharedItinerarySnapshot,
} from '../../shared/utils/sharedItinerary.js';
import { isDevRunEnv } from '../utils/envUtils.js';
import { runRedisCommand, SharedItineraryStoreError } from './redis.js';

const RETENTION_MILLISECONDS = SHARED_ITINERARY_RETENTION_SECONDS * 1000;
const MAX_ID_COLLISION_ATTEMPTS = 3;
const CAPACITY_KEY = `shared-itinerary:v${SHARED_ITINERARY_VERSION}:active`;
const FINGERPRINT_KEY = `shared-itinerary:v${SHARED_ITINERARY_VERSION}:fingerprints`;
const CREATE_SCRIPT = `
local function removeStale(key)
  redis.call('SREM', KEYS[1], key)
  local fingerprint = redis.call('HGET', KEYS[3], 'r:' .. key)
  if fingerprint then
    if redis.call('HGET', KEYS[3], 'f:' .. fingerprint) == key then
      redis.call('HDEL', KEYS[3], 'f:' .. fingerprint)
    end
    redis.call('HDEL', KEYS[3], 'r:' .. key)
  end
end
local existingKey = redis.call('HGET', KEYS[3], 'f:' .. ARGV[4])
if existingKey then
  local raw = redis.call('GET', existingKey)
  if raw then
    local success, record = pcall(cjson.decode, raw)
    if not success or type(record) ~= 'table' or type(record.expiresAt) ~= 'number' then
      return {-2}
    end
    local snapshotStart = string.find(raw, ',"snapshot":', 1, true)
    if not snapshotStart then
      return {-2}
    end
    local expiry = math.max(record.expiresAt, tonumber(ARGV[5]))
    local header, substitutions = string.gsub(
      string.sub(raw, 1, snapshotStart - 1),
      ',"expiresAt":%d+',
      ',"expiresAt":' .. string.format('%.0f', expiry)
    )
    if substitutions ~= 1 then
      return {-2}
    end
    local renewed = header .. string.sub(raw, snapshotStart)
    local ttl = math.ceil((expiry - tonumber(ARGV[6])) / 1000)
    local result = redis.pcall('SET', existingKey, renewed, 'EX', ttl)
    if type(result) == 'table' and result.err then
      return {-2}
    end
    return {2, renewed}
  end
  removeStale(existingKey)
  redis.call('HDEL', KEYS[3], 'f:' .. ARGV[4])
end
if redis.call('EXISTS', KEYS[2]) == 1 then
  return {0}
end
removeStale(KEYS[2])
if redis.call('SCARD', KEYS[1]) >= tonumber(ARGV[3]) then
  for _, key in ipairs(redis.call('SMEMBERS', KEYS[1])) do
    if redis.call('EXISTS', key) == 0 then
      removeStale(key)
    end
  end
  if redis.call('SCARD', KEYS[1]) >= tonumber(ARGV[3]) then
    return {-1}
  end
end
redis.call('SADD', KEYS[1], KEYS[2])
local indexed = redis.pcall('HSET', KEYS[3], 'f:' .. ARGV[4], KEYS[2], 'r:' .. KEYS[2], ARGV[4])
if type(indexed) == 'table' and indexed.err then
  redis.call('SREM', KEYS[1], KEYS[2])
  return {-2}
end
local result = redis.pcall('SET', KEYS[2], ARGV[1], 'EX', ARGV[2], 'NX')
if not result or type(result) == 'table' and result.err then
  redis.call('SREM', KEYS[1], KEYS[2])
  redis.call('HDEL', KEYS[3], 'f:' .. ARGV[4], 'r:' .. KEYS[2])
  if not result then
    return {0}
  end
  return {-2}
end
return {1, ARGV[1]}
`;

function canonicalize(value) {
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map(key => [key, canonicalize(value[key])]),
    );
  }
  return value;
}

function fingerprintSnapshot(snapshot, deployment) {
  return createHash('sha256')
    .update(JSON.stringify([deployment, canonicalize(snapshot)]))
    .digest('hex');
}

function getKey(deployment, id) {
  return `shared-itinerary:v${SHARED_ITINERARY_VERSION}:${deployment}:${id}`;
}

export default function createSharedItineraryStore(redisClient) {
  const maxActiveShares = isDevRunEnv() ? 100 : 2000;

  async function create(snapshot, { deployment, timeZone }) {
    const validation = validateSharedItinerarySnapshot(snapshot, { timeZone });
    if (!validation.ok || typeof deployment !== 'string' || !deployment) {
      throw new SharedItineraryStoreError('invalid_snapshot', 'The shared itinerary is invalid.');
    }

    const createdAt = Date.now();
    const expiresAt = createdAt + RETENTION_MILLISECONDS;
    const fingerprint = fingerprintSnapshot(validation.value, deployment);
    for (let attempt = 0; attempt < MAX_ID_COLLISION_ATTEMPTS; attempt += 1) {
      const id = randomUUID();
      const envelope = {
        version: SHARED_ITINERARY_VERSION,
        id,
        deployment,
        createdAt,
        expiresAt,
        snapshot: validation.value,
      };
      // Collisions must be resolved before attempting another write.
      // eslint-disable-next-line no-await-in-loop
      const reply = await runRedisCommand(redisClient, 'eval', [
        CREATE_SCRIPT,
        3,
        CAPACITY_KEY,
        getKey(deployment, id),
        FINGERPRINT_KEY,
        JSON.stringify(envelope),
        SHARED_ITINERARY_RETENTION_SECONDS,
        maxActiveShares,
        fingerprint,
        expiresAt,
        createdAt,
      ]);
      if (reply?.[0] === 1) {
        return envelope;
      }
      if (reply?.[0] === 2) {
        let renewed;
        try {
          renewed = JSON.parse(reply[1]);
        } catch {
          throw new SharedItineraryStoreError('store_unavailable', 'Redis returned invalid data.');
        }
        if (
          !isValidSharedItineraryEnvelope(renewed, { id: renewed?.id, deployment, timeZone }) ||
          fingerprintSnapshot(renewed.snapshot, deployment) !== fingerprint
        ) {
          throw new SharedItineraryStoreError('store_unavailable', 'Redis returned invalid data.');
        }
        return renewed;
      }
      if (reply?.[0] === -1) {
        throw new SharedItineraryStoreError('capacity_exceeded', 'Share capacity is full.');
      }
      if (reply?.[0] !== 0) {
        throw new SharedItineraryStoreError('store_unavailable', 'Redis rejected the write.');
      }
    }

    throw new SharedItineraryStoreError(
      'store_unavailable',
      'Could not allocate a share identifier.',
    );
  }

  async function get(id, { deployment, timeZone }) {
    if (!isSharedItineraryId(id)) {
      throw new SharedItineraryStoreError('invalid_id', 'The share identifier is invalid.');
    }
    if (typeof deployment !== 'string' || !deployment) {
      throw new SharedItineraryStoreError('invalid_deployment', 'The deployment is invalid.');
    }

    const raw = await runRedisCommand(redisClient, 'get', [getKey(deployment, id)]);
    if (raw === null) {
      throw new SharedItineraryStoreError('not_found', 'The shared itinerary is unavailable.');
    }

    let envelope;
    try {
      envelope = JSON.parse(raw);
    } catch {
      throw new SharedItineraryStoreError('corrupt_record', 'The stored itinerary is invalid.');
    }
    if (!isValidSharedItineraryEnvelope(envelope, { id, deployment, timeZone })) {
      throw new SharedItineraryStoreError('corrupt_record', 'The stored itinerary is invalid.');
    }
    return envelope;
  }

  return { create, get };
}
