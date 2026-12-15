import {
  getItineraryAccessibilityDetails,
  getStopAccessibility,
  getTripsAccessibility,
  ItineraryAccessibility,
} from '../../../../src/client/utils/accessibilityUtils';

const getItineraryAccessibility = itinerary => getItineraryAccessibilityDetails(itinerary).status;

const transitLeg = ({
  trip = 'POSSIBLE',
  from = 'POSSIBLE',
  to = 'POSSIBLE',
  steps = [],
} = {}) => ({
  transitLeg: true,
  trip: { wheelchairAccessible: trip },
  from: { stop: { wheelchairBoarding: from } },
  to: { stop: { wheelchairBoarding: to } },
  steps,
});

describe('getItineraryAccessibility', () => {
  it('returns accessible when every available data point is possible', () => {
    expect(getItineraryAccessibility({ legs: [transitLeg()] })).toBe(
      ItineraryAccessibility.Accessible,
    );
  });

  it('returns partial when some data is possible but a point is missing information', () => {
    expect(getItineraryAccessibility({ legs: [transitLeg({ to: 'NO_INFORMATION' })] })).toBe(
      ItineraryAccessibility.Partial,
    );
  });

  it('uses entrance accessibility as part of the itinerary status', () => {
    const steps = [{ feature: { __typename: 'Entrance', wheelchairAccessible: 'NO_INFORMATION' } }];

    expect(getItineraryAccessibility({ legs: [transitLeg({ steps })] })).toBe(
      ItineraryAccessibility.Partial,
    );
  });

  it('returns partial when an entrance without data accompanies accessible points', () => {
    const steps = [{ feature: { __typename: 'Entrance', wheelchairAccessible: null } }];

    expect(getItineraryAccessibility({ legs: [transitLeg({ steps })] })).toBe(
      ItineraryAccessibility.Partial,
    );
  });

  it('returns not accessible when an entrance is not possible', () => {
    const steps = [{ feature: { __typename: 'Entrance', wheelchairAccessible: 'NOT_POSSIBLE' } }];

    expect(getItineraryAccessibility({ legs: [transitLeg({ steps })] })).toBe(
      ItineraryAccessibility.NotAccessible,
    );
  });

  it('returns unknown for a walk-only itinerary', () => {
    expect(getItineraryAccessibility({ legs: [{ transitLeg: false, steps: [] }] })).toBe(
      ItineraryAccessibility.Unknown,
    );
  });

  it('returns unknown when no point has accessibility information', () => {
    expect(
      getItineraryAccessibility({
        legs: [transitLeg({ trip: 'NO_INFORMATION', from: null, to: 'NO_INFORMATION' })],
      }),
    ).toBe(ItineraryAccessibility.Unknown);
  });

  it('returns not accessible when any point is explicitly inaccessible', () => {
    expect(getItineraryAccessibility({ legs: [transitLeg({ trip: 'NOT_POSSIBLE' })] })).toBe(
      ItineraryAccessibility.NotAccessible,
    );
  });

  it('includes the source of each accessibility data point', () => {
    const details = getItineraryAccessibilityDetails({ legs: [transitLeg()] });

    expect(details.points).toEqual([
      { source: 'legs[0].trip.wheelchairAccessible', value: 'POSSIBLE' },
      { source: 'legs[0].from.stop.wheelchairBoarding', value: 'POSSIBLE' },
      { source: 'legs[0].to.stop.wheelchairBoarding', value: 'POSSIBLE' },
    ]);
  });
});

describe('getStopAccessibility', () => {
  it('maps wheelchairBoarding to a status', () => {
    expect(getStopAccessibility({ wheelchairBoarding: 'POSSIBLE' })).toBe(
      ItineraryAccessibility.Accessible,
    );
    expect(getStopAccessibility({ wheelchairBoarding: 'NOT_POSSIBLE' })).toBe(
      ItineraryAccessibility.NotAccessible,
    );
    expect(getStopAccessibility({ wheelchairBoarding: 'NO_INFORMATION' })).toBe(
      ItineraryAccessibility.Unknown,
    );
    expect(getStopAccessibility(undefined)).toBe(ItineraryAccessibility.Unknown);
  });
});

describe('getTripsAccessibility', () => {
  const trips = (...values) => values.map(wheelchairAccessible => ({ wheelchairAccessible }));

  it('is accessible when all trips are', () => {
    expect(getTripsAccessibility(trips('POSSIBLE', 'POSSIBLE'))).toBe(
      ItineraryAccessibility.Accessible,
    );
  });

  it('is partial when at least one trip is accessible', () => {
    expect(getTripsAccessibility(trips('POSSIBLE', 'NO_INFORMATION'))).toBe(
      ItineraryAccessibility.Partial,
    );
    expect(getTripsAccessibility(trips('POSSIBLE', 'NOT_POSSIBLE'))).toBe(
      ItineraryAccessibility.Partial,
    );
    expect(
      getTripsAccessibility(trips('NOT_POSSIBLE', 'NOT_POSSIBLE', 'NOT_POSSIBLE', 'POSSIBLE')),
    ).toBe(ItineraryAccessibility.Partial);
  });

  it('is not accessible only when all trips are explicitly not', () => {
    expect(getTripsAccessibility(trips('NOT_POSSIBLE', 'NOT_POSSIBLE'))).toBe(
      ItineraryAccessibility.NotAccessible,
    );
    expect(getTripsAccessibility(trips('NO_INFORMATION', 'NOT_POSSIBLE'))).toBe(
      ItineraryAccessibility.Unknown,
    );
  });

  it('is unknown when trips only have no information', () => {
    expect(getTripsAccessibility(trips('NO_INFORMATION'))).toBe(ItineraryAccessibility.Unknown);
  });

  it('is null when no trip has a value', () => {
    expect(getTripsAccessibility(trips(null, undefined))).toBeNull();
    expect(getTripsAccessibility([])).toBeNull();
  });
});
