import {
  filterVehicles,
  getVehicleSubscription,
  shouldShowVehicle,
} from '../../../../src/client/utils/vehiclePositionUtils';

describe('shouldShowVehicle', () => {
  it('should return false when lat is missing', () => {
    const message = { long: 23.77416, route: 'tampere:2' };

    const shouldShow = shouldShowVehicle(
      message,
      undefined,
      undefined,
      'tampere:2:0:02',
      'Pyynikintori',
    );
    expect(shouldShow).toBe(false);
  });

  it('should return false when long is missing', () => {
    const message = { lat: 61.50639, route: 'tampere:2' };

    const shouldShow = shouldShowVehicle(
      message,
      undefined,
      undefined,
      'tampere:2:0:02',
      'Pyynikintori',
    );
    expect(shouldShow).toBe(false);
  });

  it('should return false when route doesnt match', () => {
    const message = { lat: 61.50639, long: 23.77416, route: 'tampere:3' };

    const shouldShow = shouldShowVehicle(
      message,
      undefined,
      undefined,
      'tampere:2:0:02',
      'Pyynikintori',
    );
    expect(shouldShow).toBe(false);
  });

  it('should return true when lat, long and route exist/match', () => {
    const message = { lat: 61.50639, long: 23.77416, route: 'tampere:2' };

    const shouldShow = shouldShowVehicle(
      message,
      undefined,
      undefined,
      'tampere:2:0:02',
      'Pyynikintori',
    );
    expect(shouldShow).toBe(true);
  });

  it('should return false when headsign does not match', () => {
    const message = {
      lat: 61.50639,
      long: 23.77416,
      route: 'tampere:2',
      direction: 0,
      tripStartTime: '1514',
      headsign: 'Tampere',
    };

    const shouldShow = shouldShowVehicle(message, 0, '1514', 'tampere:2:0:02', 'Pyynikintori');
    expect(shouldShow).toBe(false);
  });

  it('should return false when direction does not match', () => {
    const message = {
      lat: 61.50639,
      long: 23.77416,
      route: 'tampere:2',
      direction: 1,
      tripStartTime: '1514',
      headsign: 'Pyynikintori',
    };

    const shouldShow = shouldShowVehicle(message, 2, '1514', 'tampere:2:0:02', 'Pyynikintori');
    expect(shouldShow).toBe(false);
  });

  it('should return false when tripStartTime does not match', () => {
    const message = {
      lat: 61.50639,
      long: 23.77416,
      route: 'tampere:2',
      direction: 1,
      tripStartTime: '1650',
      headsign: 'Pyynikintori',
    };

    const shouldShow = shouldShowVehicle(message, 1, '1514', 'tampere:2:0:02', 'Pyynikintori');
    expect(shouldShow).toBe(false);
  });

  it('should return true when headsign, direction and tripStartTime match', () => {
    const message = {
      lat: 61.50639,
      long: 23.77416,
      route: 'tampere:2',
      direction: 0,
      tripStartTime: '1514',
      headsign: 'Pyynikintori',
    };

    const shouldShow = shouldShowVehicle(message, 0, '1514', 'tampere:2:0:02', 'Pyynikintori');
    expect(shouldShow).toBe(true);
  });

  it('should return true when direction, tripStartTime, pattern and headsign are undefined in arguments', () => {
    const message = {
      lat: 61.50639,
      long: 23.77416,
      route: 'tampere:2',
      direction: 0,
      tripStartTime: '1514',
      headsign: 'Pyynikintori',
    };

    const shouldShow = shouldShowVehicle(message, undefined, undefined, undefined, undefined);
    expect(shouldShow).toBe(true);
  });
});

describe('filterVehicles', () => {
  const bus = { id: 'a', route: 'tampere:2', mode: 'bus', lat: 61.5, long: 23.7, direction: 0 };
  const reverse = { ...bus, id: 'b', direction: 1 };
  const tram = { ...bus, id: 'c', route: 'tampere:3', mode: 'tram' };
  const all = [bus, reverse, tram];
  const config = { vehiclePositions: { tampere: {} } };

  it('returns all vehicles without a filter', () => {
    expect(filterVehicles(all, undefined, config)).toEqual(all);
  });

  it('filters by direction and mode', () => {
    expect(filterVehicles(all, { direction: 1 }, config).map(v => v.id)).toEqual(['b']);
    expect(filterVehicles(all, { mode: 'TRAM' }, config).map(v => v.id)).toEqual(['c']);
  });

  it('takes the direction of the matching route topic when the filter has none', () => {
    const trips = [{ route: '2', direction: 1 }];
    expect(filterVehicles([bus, reverse], { trips }, config).map(v => v.id)).toEqual(['b']);
  });

  it('ignores the headsign for feeds that ask for it', () => {
    const filter = { headsign: 'Elsewhere' };
    const withHeadsign = [{ ...bus, headsign: 'Here' }];
    expect(filterVehicles(withHeadsign, filter, config)).toHaveLength(0);
    expect(
      filterVehicles(withHeadsign, filter, {
        vehiclePositions: { tampere: { ignoreHeadsign: true } },
      }),
    ).toHaveLength(1);
  });

  it('keeps only the vehicles that start at the times of the pattern', () => {
    const today = '2026-12-31';
    const vehicles = [
      { ...bus, id: 'own', tripStartTime: '0915', operatingDay: today },
      { ...bus, id: 'other', tripStartTime: '0930', operatingDay: today },
      { ...bus, id: 'yesterday', tripStartTime: '2530', operatingDay: '2026-12-30' },
      { ...bus, id: 'unknown', tripStartTime: undefined, operatingDay: today },
    ];
    const startTimes = { day: '20261231', times: ['0915'] };
    expect(filterVehicles(vehicles, { startTimes }, config).map(v => v.id)).toEqual([
      'own',
      'yesterday',
      'unknown',
    ]);
  });
});

describe('getVehicleSubscription', () => {
  const resolverA = () => 'a';
  const resolverB = () => 'b';
  const config = {
    feedIds: ['A', 'B', 'C'],
    vehiclePositions: {
      A: { active: true, mqtt: 'broker', mqttTopicResolver: resolverA },
      B: { active: true, mqtt: 'broker', mqttTopicResolver: resolverB },
      C: { active: false, mqtt: 'broker' },
    },
  };

  it('follows every active feed when no entries are given', () => {
    const result = getVehicleSubscription(config);
    expect(result.feedId).toBe('A');
    expect(result.mqtt).toBe('broker');
    expect(result.options).toEqual([{ feedId: 'A' }, { feedId: 'B' }]);
    expect(result.resolvers).toEqual({ A: resolverA, B: resolverB });
  });

  it('keeps the entries of active feeds and drops the others', () => {
    const entries = [
      { feedId: 'C', route: '1' },
      { feedId: 'B', route: '2' },
      { feedId: 'X', route: '3' },
      { feedId: 'A', route: '4' },
    ];
    const result = getVehicleSubscription(config, entries);
    expect(result.feedId).toBe('B');
    expect(result.options).toEqual([entries[1], entries[3]]);
  });

  it('returns null when no entry has a feed with active real-time data', () => {
    expect(getVehicleSubscription(config, [{ feedId: 'C' }, { feedId: 'X' }])).toBeNull();
  });
});
