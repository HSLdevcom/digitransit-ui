import polyline from 'polyline-encoded';
import { getLegGeometryPoints } from '../../../../src/client/utils/itineraryGeometry';

describe('getLegGeometryPoints', () => {
  it('returns no points when saved geometry is absent', () => {
    expect(getLegGeometryPoints({ legGeometry: null })).toEqual([]);
    expect(getLegGeometryPoints({ legGeometry: 'not an object' })).toEqual([]);
    expect(getLegGeometryPoints({ legGeometry: { points: '' } })).toEqual([]);
  });

  it('retains a valid single point at latitude and longitude zero', () => {
    const points = getLegGeometryPoints({ legGeometry: { points: '??' } });

    expect(points).toEqual([[0, 0]]);
  });

  it('decodes shared geometry once and decodes again when its points change', () => {
    const geometry = { points: '??' };
    const first = { legGeometry: geometry };
    const second = { legGeometry: geometry };
    const decode = vi.spyOn(polyline, 'decode');

    expect(getLegGeometryPoints(first)).toEqual([[0, 0]]);
    expect(getLegGeometryPoints(first)).toEqual([[0, 0]]);
    expect(getLegGeometryPoints(second)).toEqual([[0, 0]]);
    expect(decode).toHaveBeenCalledTimes(1);

    geometry.points = '_p~iF~ps|U_ulLnnqC_mqNvxq`@';
    expect(getLegGeometryPoints(second)).toEqual([
      [38.5, -120.2],
      [40.7, -120.95],
      [43.252, -126.453],
    ]);
    expect(getLegGeometryPoints(first)).toEqual(getLegGeometryPoints(second));
    expect(decode).toHaveBeenCalledTimes(2);
    expect(getLegGeometryPoints({ legGeometry: { points: '??' } })).toEqual([[0, 0]]);
    expect(decode).toHaveBeenCalledTimes(3);
  });

  it('filters non-finite points and caches a failed decode', () => {
    const filtered = { legGeometry: { points: 'filtered' } };
    const invalid = { legGeometry: { points: 'invalid' } };
    const decode = vi
      .spyOn(polyline, 'decode')
      .mockReturnValueOnce([
        [0, 0],
        [NaN, 1],
        [1, Infinity],
      ])
      .mockImplementationOnce(() => {
        throw new Error('Invalid geometry');
      });

    expect(getLegGeometryPoints(filtered)).toEqual([[0, 0]]);
    expect(getLegGeometryPoints(filtered)).toEqual([[0, 0]]);
    expect(getLegGeometryPoints(invalid)).toEqual([]);
    expect(getLegGeometryPoints(invalid)).toEqual([]);
    expect(decode).toHaveBeenCalledTimes(2);
  });
});
