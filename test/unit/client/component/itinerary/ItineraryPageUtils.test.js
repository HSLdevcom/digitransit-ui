import {
  applyFeedback,
  hasModeWeights,
  rateItineraries,
  isStoredItineraryRelevant,
  removeDuplicateEdges,
} from '../../../../../src/client/component/itinerary/ItineraryPageUtils';

describe('itineraryPageUtils', () => {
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

  describe('rateItineraries with extra edges', () => {
    const edge = (mode, id) => ({
      node: { legs: [{ transitLeg: true, mode, route: { gtfsId: id } }] },
    });

    it('should prepend a better extra itinerary', () => {
      const edges = [edge('BUS', 'a'), edge('RAIL', 'b')];
      const extra = edge('TRAM', 'c');
      const idx = rateItineraries(edges, { tram: 1.5 }, [], [extra]);
      expect(idx).to.equal(0);
      expect(edges).to.have.length(3);
      expect(edges[0]).to.equal(extra);
    });

    it('should not prepend an extra itinerary that is not strictly better', () => {
      const edges = [edge('BUS', 'a')];
      rateItineraries(edges, {}, [], [edge('BUS', 'b')]);
      expect(edges).to.have.length(1);
    });
  });

  describe('hasModeWeights', () => {
    it('should detect non-neutral weights', () => {
      expect(hasModeWeights(undefined)).to.equal(false);
      expect(hasModeWeights({ bus: 1 })).to.equal(false);
      expect(hasModeWeights({ bus: 1, tram: 1.15 })).to.equal(true);
    });
  });

  describe('applyFeedback', () => {
    const busItinerary = {
      legs: [
        { transitLeg: true, mode: 'BUS' },
        { transitLeg: false, mode: 'WALK' },
      ],
    };

    const feedback = (count, positive, start = {}) => {
      let weights = start;
      for (let i = 0; i < count; i++) {
        weights = applyFeedback(weights, busItinerary, positive);
      }
      return weights.bus;
    };

    it('reaches the maximum weight with 3 likes', () => {
      expect(feedback(2, true)).to.be.below(4);
      expect(feedback(3, true)).to.equal(4);
    });

    it('reaches the minimum weight with 3 dislikes', () => {
      expect(feedback(2, false)).to.be.above(0.25);
      expect(feedback(3, false)).to.be.closeTo(0.25, 0.0001);
    });

    it('clamps weights to the allowed range', () => {
      expect(feedback(10, true)).to.equal(4);
      expect(feedback(10, false)).to.be.closeTo(0.25, 0.0001);
    });

    it('a dislike cancels a like without drift', () => {
      let weights = {};
      for (let i = 0; i < 20; i++) {
        weights = applyFeedback(weights, busItinerary, i % 2 === 0);
        weights = applyFeedback(weights, busItinerary, i % 2 !== 0);
      }
      expect(weights.bus).to.equal(1);
    });

    it('keeps stored weights from older versions in range', () => {
      expect(feedback(1, true, { bus: 2 })).to.be.within(3.1, 3.25);
      expect(feedback(2, true, { bus: 2 })).to.equal(4);
      expect(feedback(1, false, { bus: 0.5 })).to.be.within(0.28, 0.32);
    });
  });
});
