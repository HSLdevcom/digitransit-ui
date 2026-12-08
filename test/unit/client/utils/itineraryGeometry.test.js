import { getLegGeometryPoints } from '../../../../src/client/utils/itineraryGeometry';

describe('getLegGeometryPoints', () => {
  it('returns no points when saved geometry is absent', () => {
    expect(getLegGeometryPoints({ legGeometry: null })).toEqual([]);
    expect(getLegGeometryPoints({ legGeometry: { points: '' } })).toEqual([]);
  });

  it('retains a valid single point at latitude and longitude zero', () => {
    const points = getLegGeometryPoints({ legGeometry: { points: '??' } });

    expect(points).toEqual([[0, 0]]);
  });
});
