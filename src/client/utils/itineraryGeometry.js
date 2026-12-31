import polyUtil from 'polyline-encoded';

const geometryCache = new WeakMap();

function isValidCoordinate(point) {
  const [lat, lon] = Array.isArray(point) ? point : [point?.lat, point?.lon];
  return Number.isFinite(lat) && Number.isFinite(lon);
}

/** Returns cached coordinates that callers must treat as read-only. */
export function getLegGeometryPoints(leg) {
  const geometry = leg?.legGeometry;
  if (!geometry || typeof geometry !== 'object') {
    return [];
  }
  const encodedGeometry = geometry.points;
  if (typeof encodedGeometry !== 'string' || encodedGeometry.length === 0) {
    return [];
  }
  const cached = geometryCache.get(geometry);
  if (cached?.encodedGeometry === encodedGeometry) {
    return cached.points;
  }
  let points;
  try {
    points = polyUtil.decode(encodedGeometry).filter(isValidCoordinate);
  } catch {
    points = [];
  }
  geometryCache.set(geometry, { encodedGeometry, points });
  return points;
}
