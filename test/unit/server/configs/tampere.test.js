import tampereConfig from '../../../../src/server/configs/tampere';

describe('tampere configuration', () => {
  describe.skip('vehiclePositions', () => {
    it('routeSelector should map the given props to something', () => {
      const props = { route: { shortName: 'foobar' } };
      const result = tampereConfig.vehiclePositions.tampere.routeSelector(props);
      expect(result).toBe('foobar');
    });
  });

  describe('fareMapping', () => {
    it('should return an empty string for a missing fareId', () => {
      const result = tampereConfig.fareMapping(undefined);
      expect(result).toBe('');
    });

    it('should return just the ticket name without feedId', () => {
      expect(tampereConfig.fareMapping('tampere:ABCDEFG')).toBe('ABCDEFG');
    });
  });
});
