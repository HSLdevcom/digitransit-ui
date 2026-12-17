import {
  getCurrentRoutesPath,
  getItineraryMapProps,
  isItineraryInNavigationWindow,
  isItineraryStarted,
  isStoredItineraryRelevant,
  removeDuplicateEdges,
} from '../../../../../src/client/component/itinerary/ItineraryPageUtils';
import { ExtendedRouteTypes } from '../../../../../src/shared/utils/constants';
import { otpToLocation } from '../../../../../src/shared/utils/otpStrings';

describe('itineraryPageUtils', () => {
  describe('isItineraryStarted', () => {
    it('uses the start time, including the boundary', () => {
      const itinerary = { start: '2026-01-01T08:00:00Z', end: '2026-01-01T08:10:00Z' };
      const start = Date.parse(itinerary.start);
      expect(isItineraryStarted(itinerary, start - 1)).toBe(false);
      expect(isItineraryStarted(itinerary, start)).toBe(true);
      expect(isItineraryStarted(itinerary, start + 1)).toBe(true);
    });
  });

  describe('isItineraryInNavigationWindow', () => {
    it('excludes journeys that ended or start at least 24 hours from now', () => {
      const now = Date.parse('2026-01-01T08:00:00Z');
      const start = new Date(now + 24 * 3600 * 1000).toISOString();
      const end = new Date(now + 25 * 3600 * 1000).toISOString();
      expect(isItineraryInNavigationWindow({ start, end }, now)).toBe(false);
      expect(
        isItineraryInNavigationWindow(
          { start: new Date(Date.parse(start) - 1).toISOString(), end },
          now,
        ),
      ).toBe(true);
      expect(isItineraryInNavigationWindow({ start, end: new Date(now).toISOString() }, now)).toBe(
        false,
      );
      expect(isItineraryInNavigationWindow(undefined, now)).toBe(false);
    });
  });

  describe('getCurrentRoutesPath', () => {
    it('keeps endpoint labels and zero latitude without adding saved search parameters', () => {
      const path = getCurrentRoutesPath({
        from: { name: 'Origin & home', lat: 0, lon: 24 },
        to: { name: 'Destination', lat: 60, lon: 25 },
        via: [{ name: 'Via', lat: 61, lon: 26 }],
        dateTime: '2026-01-01T08:00:00Z',
        arriveBy: true,
      });
      const location = new URL(path, 'https://example.com');
      const [, , from, to] = location.pathname.split('/');
      expect(otpToLocation(decodeURIComponent(from))).toMatchObject({
        address: 'Origin & home',
        lat: 0,
        lon: 24,
      });
      expect(otpToLocation(decodeURIComponent(to))).toMatchObject({
        address: 'Destination',
        lat: 60,
        lon: 25,
      });
      expect(location.search).toBe('');
    });

    it('keeps URL-like endpoint names inside the planner path', () => {
      const path = getCurrentRoutesPath({
        from: { name: 'https://example.net/?redirect=1#fragment', lat: 60, lon: 24 },
        to: { name: '//example.net/another', lat: 61, lon: 25 },
      });

      const location = new URL(path, 'https://example.com');
      expect(location.origin).toBe('https://example.com');
      expect(location.pathname.split('/')).toHaveLength(4);
      expect(location.pathname.startsWith('/reitti/')).toBe(true);
      expect(location.search).toBe('');
      expect(location.hash).toBe('');
    });
  });

  describe('getItineraryMapProps', () => {
    const from = { lat: 60, lon: 24 };
    const to = { lat: 61, lon: 25 };
    const defaultMapLayerOptions = { citybike: { isLocked: true, isSelected: false } };
    const makeProps = leg => ({
      planEdges: [{ node: { legs: [leg] } }],
      activeIndex: 0,
      from,
      to,
      viaPoints: [],
      mapState: {},
      mapLayers: { vehicles: false },
      defaultMapLayerOptions,
      config: { flex: { internal: { agencies: ['HSL:agency'] } } },
    });

    it('uses endpoint bounds when geometry is missing and respects explicit focus', () => {
      const props = makeProps({ from, to, legGeometry: null });
      expect(getItineraryMapProps(props).bounds).toEqual([
        [60, 24],
        [61, 25],
      ]);
      expect(
        getItineraryMapProps({ ...props, mapState: { center: from, zoom: 18 } }),
      ).toMatchObject({ lat: 60, lon: 24, zoom: 18 });
    });

    it('enables rental stations and hides the selected station', () => {
      const result = getItineraryMapProps(
        makeProps({ from: { ...from, vehicleRentalStation: { stationId: 'station' } }, to }),
      );
      expect(result.mapLayerOptions.citybike).toMatchObject({ isLocked: true, isSelected: true });
      expect(result.objectsToHide.vehicleRentalStations).toEqual(['station']);
    });

    it('adds the selected flex agency without mutating map layers', () => {
      const props = makeProps({
        from,
        to,
        route: { type: ExtendedRouteTypes.CallAgency, gtfsId: 'HSL:route' },
      });
      expect(getItineraryMapProps(props).mapLayers).toEqual({
        vehicles: false,
        areaStop: { routeGtfsId: 'HSL' },
      });
      expect(props.mapLayers).toEqual({ vehicles: false });
    });
  });

  describe('isStoredItineraryRelevant', () => {
    const TIME = 12345;
    const ARRIVE_BY = false;
    const INDEX = '0';
    const TEN_MINUTES_FROM_NOW = new Date(Date.now() + 600000).toISOString();

    let mockStoredItinerary;
    let mockMatch;

    beforeEach(() => {
      mockStoredItinerary = {
        itinerary: { end: TEN_MINUTES_FROM_NOW },
        params: {
          from: 'foo',
          to: 'bar',
          arriveBy: ARRIVE_BY,
          time: TIME,
          hash: INDEX,
          secondHash: undefined,
          queryTime: TIME,
        },
      };

      mockMatch = {
        params: { from: 'foo', to: 'bar', hash: INDEX, secondHash: undefined },
        location: { query: { time: TIME, arriveBy: ARRIVE_BY } },
      };
    });

    it('should return true for equal params', () => {
      expect(isStoredItineraryRelevant(mockStoredItinerary, mockMatch)).toBe(true);
    });

    it.each([
      ['without hashes', {}],
      ['with matching hashes', { hash: 'first', secondHash: 'second' }],
    ])('does not resume a shared session in the planner %s', (description, hashes) => {
      const params = {
        from: 'Origin%3A%3A60.17%2C24.94',
        to: 'Destination%3A%3A60.18%2C24.95',
        queryTime: '1767254400',
        arriveBy: 'true',
        ...hashes,
      };
      const match = {
        params: { from: params.from, to: params.to, ...hashes },
        location: { query: { time: params.queryTime, arriveBy: params.arriveBy } },
      };
      const ordinary = { itinerary: { end: TEN_MINUTES_FROM_NOW }, params };
      const shared = {
        ...ordinary,
        params: { ...params, sharedItineraryId: '123e4567-e89b-42d3-a456-426614174000' },
      };

      expect(isStoredItineraryRelevant(ordinary, match)).toBe(true);
      expect(isStoredItineraryRelevant(shared, match)).toBe(false);
    });

    it('should return true if stored index matches secondHash', () => {
      expect(
        isStoredItineraryRelevant(mockStoredItinerary, {
          ...mockMatch,
          hash: 'other',
          secondHash: INDEX,
        }),
      ).toBe(true);
    });

    it('should return true if arriveBy is undefined for both', () => {
      const itineraryWithoutArriveBy = { ...mockStoredItinerary };
      const matchWithoutArriveBy = { ...mockMatch };
      itineraryWithoutArriveBy.params.arriveBy = undefined;
      matchWithoutArriveBy.location.query.arriveBy = undefined;

      expect(isStoredItineraryRelevant(itineraryWithoutArriveBy, matchWithoutArriveBy)).toBe(true);
    });

    it('should return false for past itinerary', () => {
      const TEN_MINUTES_IN_THE_PAST = new Date(Date.now() - 600000).toISOString();

      expect(
        isStoredItineraryRelevant(
          { ...mockStoredItinerary, itinerary: { end: TEN_MINUTES_IN_THE_PAST } },
          mockMatch,
        ),
      ).toBe(false);
    });

    it('should return false on index and hash mismatch if secondHash is undefined', () => {
      const matchWithDifferentHash = { ...mockMatch };
      matchWithDifferentHash.params.hash = '999';
      matchWithDifferentHash.params.secondHash = undefined;

      expect(isStoredItineraryRelevant(mockStoredItinerary, matchWithDifferentHash)).toBe(false);
    });

    it('should return false on index and hash mismatch if hash and secondHash are undefined', () => {
      const matchWithDifferentHash = { ...mockMatch };
      matchWithDifferentHash.params.hash = undefined;
      matchWithDifferentHash.params.secondHash = undefined;

      expect(isStoredItineraryRelevant(mockStoredItinerary, matchWithDifferentHash)).toBe(false);
    });

    it('should throw error if match is undefined', () => {
      expect(() => isStoredItineraryRelevant(mockStoredItinerary, undefined)).toThrow(Error);
    });

    it('should not throw error if stored itinerary is empty object', () => {
      expect(() => isStoredItineraryRelevant({}, mockMatch)).not.toThrow(Error);
      expect(isStoredItineraryRelevant({}, mockMatch)).toBe(false);
    });

    it('should not throw error if stored itinerary is missing itinerary field', () => {
      expect(() =>
        isStoredItineraryRelevant({ ...mockStoredItinerary, itinerary: undefined }, mockMatch),
      ).not.toThrow(Error);
      expect(
        isStoredItineraryRelevant({ ...mockStoredItinerary, itinerary: undefined }, mockMatch),
      ).toBe(false);
    });

    it('should not throw error if stored itinerary is missing itinerary field', () => {
      expect(() =>
        isStoredItineraryRelevant({ ...mockStoredItinerary, params: undefined }, mockMatch),
      ).not.toThrow(Error);
      expect(
        isStoredItineraryRelevant({ ...mockStoredItinerary, params: undefined }, mockMatch),
      ).toBe(false);
    });
  });

  describe('removeDuplicateEdges', () => {
    const edge = (start, end, tripId) => ({
      node: {
        start,
        end,
        legs: [
          {
            mode: 'BUS',
            from: { lat: 1, lon: 2, stop: { gtfsId: 'a' } },
            to: { lat: 3, lon: 4, stop: { gtfsId: 'b' } },
            trip: { gtfsId: tripId },
          },
        ],
      },
    });

    it('should remove edges identical to already shown ones', () => {
      const shown = [edge('t1', 't2', 'trip1')];
      const result = removeDuplicateEdges(
        [edge('t1', 't2', 'trip1'), edge('t3', 't4', 'trip2')],
        shown,
      );
      expect(result).to.have.lengthOf(1);
      expect(result[0].node.start).to.equal('t3');
    });

    it('should keep the same trip on a different day', () => {
      const result = removeDuplicateEdges([edge('t5', 't6', 'trip1')], [edge('t1', 't2', 'trip1')]);
      expect(result).to.have.lengthOf(1);
    });
  });
});
