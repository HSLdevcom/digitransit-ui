import {
  filterVehicles,
  matchesTrip,
  shouldShowVehicle,
} from '../../../../src/client/utils/vehicleFilter';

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
  const config = { realTime: { tampere: {} } };

  it('returns all vehicles without a filter', () => {
    expect(filterVehicles(all, undefined, config)).toEqual(all);
  });

  it('filters by direction and mode', () => {
    expect(filterVehicles(all, { direction: 1 }, config).map(v => v.id)).toEqual(['b']);
    expect(filterVehicles(all, { mode: 'TRAM' }, config).map(v => v.id)).toEqual(['c']);
  });

  it('takes the direction of the matching route topic when the filter has none', () => {
    const topics = [{ route: '2', direction: 1 }];
    expect(filterVehicles([bus, reverse], { topics }, config).map(v => v.id)).toEqual(['b']);
  });

  it('ignores the headsign for feeds that ask for it', () => {
    const filter = { headsign: 'Elsewhere' };
    const withHeadsign = [{ ...bus, headsign: 'Here' }];
    expect(filterVehicles(withHeadsign, filter, config)).toHaveLength(0);
    expect(
      filterVehicles(withHeadsign, filter, { realTime: { tampere: { ignoreHeadsign: true } } }),
    ).toHaveLength(1);
  });
});

describe('matchesTrip', () => {
  const trip = { gtfsId: 'tampere:t1', directionId: 1, startTime: '0830' };

  it('should match by direction, start time and trip id', () => {
    expect(matchesTrip({ direction: 1, tripStartTime: '0830', tripId: 'tampere:t1' }, trip)).toBe(
      true,
    );
    expect(matchesTrip({ direction: 0 }, trip)).toBe(false);
    expect(matchesTrip({ tripStartTime: '0900' }, trip)).toBe(false);
    expect(matchesTrip({ tripId: 'tampere:t2' }, trip)).toBe(false);
  });

  it('should ignore direction when the trip has none', () => {
    expect(matchesTrip({ direction: 0 }, { ...trip, directionId: -1 })).toBe(true);
    expect(matchesTrip({ direction: 0 }, { ...trip, directionId: undefined })).toBe(true);
  });
});
