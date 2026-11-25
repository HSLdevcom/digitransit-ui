import { getLegGeometryPoints } from '../../../../src/client/utils/itineraryGeometry';

describe('getLegGeometryPoints', () => {
  it('returns no points when saved geometry is absent', () => {
    expect(getLegGeometryPoints({ legGeometry: null })).toEqual([]);
    expect(getLegGeometryPoints({ legGeometry: { points: '' } })).toEqual([]);
  });

  it('keeps only finite coordinates from encoded geometry', () => {
    const points = getLegGeometryPoints({ legGeometry: { points: '??' } });

    expect(points).toHaveLength(1);
    expect(points[0].every(Number.isFinite)).toBe(true);
  });
});
