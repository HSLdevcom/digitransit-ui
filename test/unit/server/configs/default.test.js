import defaultConfig from '../../../../src/server/configs/default';

describe('default configuration', () => {
  describe('vehiclePositions', () => {
    it('routeSelector should map the given props to something', () => {
      const props = { route: { gtfsId: 'HSL:12345' } };
      const result = defaultConfig.vehiclePositions.HSL.routeSelector(props);
      expect(result).toBe('12345');
    });
  });
});
