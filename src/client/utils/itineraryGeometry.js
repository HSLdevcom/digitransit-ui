import polyUtil from 'polyline-encoded';

function isValidCoordinate(point) {
  const [lat, lon] = Array.isArray(point) ? point : [point?.lat, point?.lon];
  return Number.isFinite(lat) && Number.isFinite(lon);
}

export function getLegGeometryPoints(leg) {
  const encodedGeometry = leg?.legGeometry?.points;
  if (typeof encodedGeometry !== 'string' || encodedGeometry.length === 0) {
    return [];
  }
  try {
    return polyUtil.decode(encodedGeometry).filter(isValidCoordinate);
  } catch {
    return [];
  }
}
