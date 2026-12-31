/* eslint-disable no-underscore-dangle -- __typename is a GraphQL field. */
import { DateTime } from 'luxon';
import polyline from 'polyline-encoded';
import itineraryFields from './__generated__/itineraryFields.json' with { type: 'json' };

export const SHARED_ITINERARY_VERSION = 1;
export const SHARED_ITINERARY_RETENTION_SECONDS = 7 * 24 * 60 * 60;

export const SHARED_ITINERARY_LIMITS = {
  snapshotBytes: 64 * 1024,
  legs: 32,
  viaPoints: 8,
  geometryPoints: 20_000,
  geometryCharacters: 32 * 1024,
  stringCodePoints: 256,
  nestingDepth: 16,
};

const ISO_DATE_TIME_WITH_NUMERIC_OFFSET =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?[+-]\d{2}:\d{2}$/;
const ISO_DATE_TIME_WITH_ZONE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function isRecord(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
  );
}

function isValidString(value, key) {
  if (typeof value !== 'string') {
    return false;
  }
  if (key === 'points') {
    return (
      value.length <= SHARED_ITINERARY_LIMITS.geometryCharacters && /^[\x20-\x7e]*$/.test(value)
    );
  }
  return Array.from(value).length <= SHARED_ITINERARY_LIMITS.stringCodePoints;
}

function appliesToType(descriptor, value) {
  return !descriptor.types || descriptor.types.includes(value.__typename);
}

function matchesItineraryFields(value, descriptor, key, ancestors, depth) {
  if (depth > SHARED_ITINERARY_LIMITS.nestingDepth) {
    return false;
  }
  if (value === null) {
    return descriptor.nullable;
  }
  if (descriptor.type === 'string') {
    return isValidString(value, key);
  }
  if (descriptor.type === 'number') {
    return typeof value === 'number' && Number.isFinite(value);
  }
  if (descriptor.type === 'boolean') {
    return typeof value === 'boolean';
  }
  if (descriptor.type === 'array') {
    if (!Array.isArray(value) || ancestors.has(value)) {
      return false;
    }
    ancestors.add(value);
    const matches = value.every(item =>
      matchesItineraryFields(item, descriptor.items, undefined, ancestors, depth + 1),
    );
    ancestors.delete(value);
    return matches;
  }
  if (descriptor.type !== 'object' || !isRecord(value) || ancestors.has(value)) {
    return false;
  }
  if (descriptor.possibleTypes && !descriptor.possibleTypes.includes(value.__typename)) {
    return false;
  }

  ancestors.add(value);
  const hasRequiredFields = Object.entries(descriptor.fields).every(
    ([childKey, childDescriptor]) =>
      !appliesToType(childDescriptor, value) ||
      childDescriptor.nullable ||
      Object.hasOwn(value, childKey),
  );
  const matches =
    hasRequiredFields &&
    Object.entries(value).every(
      ([childKey, childValue]) =>
        Object.hasOwn(descriptor.fields, childKey) &&
        appliesToType(descriptor.fields[childKey], value) &&
        childValue !== undefined &&
        matchesItineraryFields(
          childValue,
          descriptor.fields[childKey],
          childKey,
          ancestors,
          depth + 1,
        ),
    );
  ancestors.delete(value);
  return matches;
}

function projectItineraryFields(value, descriptor, key, ancestors, depth) {
  if (depth > SHARED_ITINERARY_LIMITS.nestingDepth || value === undefined) {
    return { ok: false };
  }
  if (value === null) {
    return descriptor.nullable ? { ok: true, value: null } : { ok: false };
  }
  if (descriptor.type === 'string') {
    return isValidString(value, key) ? { ok: true, value } : { ok: false };
  }
  if (descriptor.type === 'number') {
    return typeof value === 'number' && Number.isFinite(value)
      ? { ok: true, value }
      : { ok: false };
  }
  if (descriptor.type === 'boolean') {
    return typeof value === 'boolean' ? { ok: true, value } : { ok: false };
  }
  if (descriptor.type === 'array') {
    if (!Array.isArray(value) || ancestors.has(value)) {
      return { ok: false };
    }
    ancestors.add(value);
    const projected = [];
    let valid = true;
    value.forEach(item => {
      if (!valid) {
        return;
      }
      const result = projectItineraryFields(
        item,
        descriptor.items,
        undefined,
        ancestors,
        depth + 1,
      );
      if (!result.ok) {
        valid = false;
        return;
      }
      projected.push(result.value);
    });
    ancestors.delete(value);
    return valid ? { ok: true, value: projected } : { ok: false };
  }
  if (descriptor.type !== 'object' || !isRecord(value) || ancestors.has(value)) {
    return { ok: false };
  }
  if (descriptor.possibleTypes && !descriptor.possibleTypes.includes(value.__typename)) {
    return { ok: false };
  }

  ancestors.add(value);
  const projected = {};
  let valid = true;
  Object.entries(descriptor.fields).forEach(([childKey, childDescriptor]) => {
    if (!valid) {
      return;
    }
    if (!appliesToType(childDescriptor, value)) {
      return;
    }
    if (!Object.hasOwn(value, childKey) || value[childKey] === undefined) {
      if (!childDescriptor.nullable) {
        valid = false;
      }
      return;
    }
    const result = projectItineraryFields(
      value[childKey],
      childDescriptor,
      childKey,
      ancestors,
      depth + 1,
    );
    if (!result.ok) {
      valid = false;
      return;
    }
    Object.defineProperty(projected, childKey, {
      value: result.value,
      enumerable: true,
      configurable: true,
      writable: true,
    });
  });
  ancestors.delete(value);
  return valid ? { ok: true, value: projected } : { ok: false };
}

function parseDateTime(value, timeZone, requireNumericOffset = false) {
  const format = requireNumericOffset ? ISO_DATE_TIME_WITH_NUMERIC_OFFSET : ISO_DATE_TIME_WITH_ZONE;
  if (typeof value !== 'string' || !format.test(value)) {
    return null;
  }
  const dateTime = DateTime.fromISO(value, { setZone: true });
  if (!dateTime.isValid) {
    return null;
  }
  if (timeZone) {
    const regionalDateTime = dateTime.setZone(timeZone);
    if (!regionalDateTime.isValid || regionalDateTime.offset !== dateTime.offset) {
      return null;
    }
  }
  return dateTime.toMillis();
}

function hasValidCoordinates(value, ancestors = new Set()) {
  if (Array.isArray(value)) {
    if (ancestors.has(value)) {
      return false;
    }
    ancestors.add(value);
    const valid = value.every(item => hasValidCoordinates(item, ancestors));
    ancestors.delete(value);
    return valid;
  }
  if (!isRecord(value)) {
    return true;
  }
  if (ancestors.has(value)) {
    return false;
  }
  ancestors.add(value);
  const hasLat = Object.hasOwn(value, 'lat') && value.lat !== null;
  const hasLon = Object.hasOwn(value, 'lon') && value.lon !== null;
  const coordinatesAreValid =
    hasLat === hasLon &&
    (!hasLat ||
      (typeof value.lat === 'number' &&
        Number.isFinite(value.lat) &&
        value.lat >= -90 &&
        value.lat <= 90 &&
        typeof value.lon === 'number' &&
        Number.isFinite(value.lon) &&
        value.lon >= -180 &&
        value.lon <= 180));
  const childrenAreValid =
    coordinatesAreValid &&
    Object.values(value).every(child => hasValidCoordinates(child, ancestors));
  ancestors.delete(value);
  return childrenAreValid;
}

function getLegTime(time) {
  if (!isRecord(time)) {
    return null;
  }
  return parseDateTime(time.scheduledTime);
}

function isValidPlace(place) {
  return (
    isRecord(place) &&
    typeof place.lat === 'number' &&
    Number.isFinite(place.lat) &&
    place.lat >= -90 &&
    place.lat <= 90 &&
    typeof place.lon === 'number' &&
    Number.isFinite(place.lon) &&
    place.lon >= -180 &&
    place.lon <= 180
  );
}

function hasValidPolylineEncoding(points) {
  let groups = 0;
  let coordinates = 0;
  for (let i = 0; i < points.length; i += 1) {
    const value = points.charCodeAt(i) - 63;
    groups += 1;
    if (value < 0 || value > 63 || groups > 6) {
      return false;
    }
    if (value < 32) {
      coordinates += 1;
      groups = 0;
    }
  }
  return groups === 0 && coordinates % 2 === 0;
}

function countGeometryPoints(itinerary) {
  let total = 0;
  let valid = true;
  itinerary.legs.forEach(leg => {
    if (!valid) {
      return;
    }
    const points = leg.legGeometry?.points;
    if (points == null) {
      return;
    }
    if (!hasValidPolylineEncoding(points)) {
      valid = false;
      return;
    }
    try {
      const decoded = polyline.decode(points);
      if (
        decoded.some(
          ([lat, lon]) =>
            !Number.isFinite(lat) ||
            lat < -90 ||
            lat > 90 ||
            !Number.isFinite(lon) ||
            lon < -180 ||
            lon > 180,
        )
      ) {
        valid = false;
        return;
      }
      total += decoded.length;
    } catch {
      valid = false;
    }
  });
  return valid ? total : null;
}

function isValidItinerary(itinerary) {
  if (
    !isRecord(itinerary) ||
    !matchesItineraryFields(itinerary, itineraryFields, undefined, new Set(), 0) ||
    !Array.isArray(itinerary.legs) ||
    itinerary.legs.length === 0 ||
    itinerary.legs.length > SHARED_ITINERARY_LIMITS.legs ||
    typeof itinerary.duration !== 'number' ||
    !Number.isFinite(itinerary.duration) ||
    itinerary.duration < 0
  ) {
    return false;
  }

  const itineraryStart = parseDateTime(itinerary.start);
  const itineraryEnd = parseDateTime(itinerary.end);
  if (itineraryStart === null || itineraryEnd === null || itineraryStart > itineraryEnd) {
    return false;
  }

  let previousStart = null;
  const validLegs = itinerary.legs.every(leg => {
    const start = getLegTime(leg?.start);
    const end = getLegTime(leg?.end);
    if (
      !isRecord(leg) ||
      typeof leg.mode !== 'string' ||
      !leg.mode.trim() ||
      !isValidPlace(leg.from) ||
      !isValidPlace(leg.to) ||
      start === null ||
      end === null ||
      start > end ||
      (previousStart !== null && previousStart > start)
    ) {
      return false;
    }
    previousStart = start;
    return true;
  });
  if (!validLegs) {
    return false;
  }
  if (
    typeof itinerary.legs[0].from.name !== 'string' ||
    typeof itinerary.legs[itinerary.legs.length - 1].to.name !== 'string'
  ) {
    return false;
  }

  const geometryPoints = countGeometryPoints(itinerary);
  return (
    geometryPoints !== null &&
    geometryPoints <= SHARED_ITINERARY_LIMITS.geometryPoints &&
    hasValidCoordinates(itinerary)
  );
}

function isValidLocation(location, isViaPoint = false) {
  return (
    isRecord(location) &&
    Object.keys(location).every(
      key => ['lat', 'lon', 'name'].includes(key) || (isViaPoint && key === 'gtfsId'),
    ) &&
    typeof location.lat === 'number' &&
    Number.isFinite(location.lat) &&
    location.lat >= -90 &&
    location.lat <= 90 &&
    typeof location.lon === 'number' &&
    Number.isFinite(location.lon) &&
    location.lon >= -180 &&
    location.lon <= 180 &&
    (location.name === undefined || isValidString(location.name, 'name')) &&
    (!isViaPoint ||
      location.gtfsId === undefined ||
      (isValidString(location.gtfsId, 'gtfsId') && location.gtfsId.length > 0))
  );
}

function hasValidSnapshotSize(snapshot) {
  return (
    new TextEncoder().encode(JSON.stringify(snapshot)).byteLength <=
    SHARED_ITINERARY_LIMITS.snapshotBytes
  );
}

function invalid(error = 'invalid_snapshot') {
  return { ok: false, error };
}

export function projectSharedItinerary(itinerary) {
  if (!isRecord(itinerary)) {
    return invalid();
  }
  const result = projectItineraryFields(itinerary, itineraryFields, undefined, new Set(), 0);
  return result.ok ? result : invalid();
}

export function validateSharedItinerarySnapshot(snapshot, { timeZone } = {}) {
  if (
    typeof timeZone !== 'string' ||
    !timeZone ||
    !isRecord(snapshot) ||
    Object.keys(snapshot).length !== 6 ||
    !['from', 'to', 'via', 'dateTime', 'arriveBy', 'itinerary'].every(key =>
      Object.hasOwn(snapshot, key),
    ) ||
    !isValidLocation(snapshot.from) ||
    !isValidLocation(snapshot.to) ||
    !Array.isArray(snapshot.via) ||
    snapshot.via.length > SHARED_ITINERARY_LIMITS.viaPoints ||
    !snapshot.via.every(location => isValidLocation(location, true)) ||
    parseDateTime(snapshot.dateTime, timeZone, true) === null ||
    typeof snapshot.arriveBy !== 'boolean' ||
    !isValidItinerary(snapshot.itinerary)
  ) {
    return invalid();
  }
  if (!hasValidSnapshotSize(snapshot)) {
    return invalid('payload_too_large');
  }
  return { ok: true, value: snapshot };
}

export function isSharedItineraryId(id) {
  return typeof id === 'string' && UUID_V4.test(id);
}

function hasValidMetadata(value) {
  return (
    value.version === SHARED_ITINERARY_VERSION &&
    isSharedItineraryId(value.id) &&
    Number.isSafeInteger(value.createdAt) &&
    Number.isSafeInteger(value.expiresAt) &&
    value.expiresAt - value.createdAt >= SHARED_ITINERARY_RETENTION_SECONDS * 1000
  );
}

export function isValidSharedItineraryCreation(value) {
  const keys = ['version', 'id', 'createdAt', 'expiresAt'];
  return (
    isRecord(value) &&
    Object.keys(value).length === keys.length &&
    keys.every(key => Object.hasOwn(value, key)) &&
    hasValidMetadata(value)
  );
}

export function isValidSharedItineraryEnvelope(value, { id, deployment, timeZone }) {
  const keys = ['version', 'id', 'deployment', 'createdAt', 'expiresAt', 'snapshot'];
  return (
    isRecord(value) &&
    Object.keys(value).length === keys.length &&
    keys.every(key => Object.hasOwn(value, key)) &&
    hasValidMetadata(value) &&
    value.id === id &&
    typeof deployment === 'string' &&
    deployment.length > 0 &&
    value.deployment === deployment &&
    validateSharedItinerarySnapshot(value.snapshot, { timeZone }).ok
  );
}

/** Prepare a snapshot for validation without retaining unshared itinerary fields. */
export function prepareSharedItinerarySnapshot({ from, to, via, dateTime, arriveBy, itinerary }) {
  const projected = projectSharedItinerary(itinerary);
  if (!projected.ok) {
    return projected;
  }
  const { legs } = projected.value;
  const normalizedItinerary = Array.isArray(legs)
    ? {
        ...projected.value,
        legs: legs.map((leg, index) => ({
          ...leg,
          ...(leg?.from && leg.from.name == null
            ? {
                from: {
                  ...leg.from,
                  name: leg.from.stop?.name ?? (index === 0 ? from?.name : undefined) ?? '',
                },
              }
            : {}),
          ...(leg?.to && leg.to.name == null
            ? {
                to: {
                  ...leg.to,
                  name:
                    leg.to.stop?.name ?? (index === legs.length - 1 ? to?.name : undefined) ?? '',
                },
              }
            : {}),
        })),
      }
    : projected.value;
  return { ok: true, value: { from, to, via, dateTime, arriveBy, itinerary: normalizedItinerary } };
}
