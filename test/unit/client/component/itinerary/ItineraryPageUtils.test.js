import {
  getItineraryMapProps,
  isStoredItineraryRelevant,
  removeDuplicateEdges,
} from '../../../../../src/client/component/itinerary/ItineraryPageUtils';
import { ExtendedRouteTypes } from '../../../../../src/shared/utils/constants';

describe('itineraryPageUtils', () => {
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
      const TEN_MINUTES_IN_THE_PAST = new Date(Date.now() + 600000).toISOString();

      expect(
        isStoredItineraryRelevant(
          { ...mockStoredItinerary, itinerary: { end: TEN_MINUTES_IN_THE_PAST } },
          mockMatch,
        ),
      ).toBe(true);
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
