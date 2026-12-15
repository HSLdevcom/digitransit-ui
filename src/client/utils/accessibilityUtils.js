import { WheelchairBoarding } from '../../shared/utils/constants';

export const ItineraryAccessibility = Object.freeze({
  Accessible: 'ACCESSIBLE',
  Partial: 'PARTIAL',
  Unknown: 'UNKNOWN',
  NotAccessible: 'NOT_ACCESSIBLE',
});

/**
 * Translation message ids and icon per accessibility status.
 */
export const ACCESSIBILITY_DISPLAY = Object.freeze({
  [ItineraryAccessibility.Accessible]: {
    messageId: 'itinerary-accessibility.accessible',
    routeMessageId: 'accessibility-route.accessible',
    levelMessageId: 'accessibility-levels-modal.accessible.title',
    icon: 'Wheelchair',
  },
  [ItineraryAccessibility.Partial]: {
    messageId: 'itinerary-accessibility.partial',
    routeMessageId: 'accessibility-route.partial',
    levelMessageId: 'accessibility-levels-modal.partial.title',
    icon: 'WheelchairEscort',
  },
  [ItineraryAccessibility.Unknown]: {
    messageId: 'itinerary-accessibility.unknown',
    routeMessageId: 'accessibility-route.unknown',
    levelMessageId: 'accessibility-levels-modal.unknown.title',
    img: 'icon_accessibility-unknown',
  },
  [ItineraryAccessibility.NotAccessible]: {
    messageId: 'itinerary-accessibility.not-accessible',
    routeMessageId: 'accessibility-route.not-accessible',
    levelMessageId: 'accessibility-levels-modal.not-accessible.title',
    img: 'icon_accessibility-none',
  },
});

/**
 * Maps a wheelchairBoarding value of a stop or trip to an accessibility status.
 */
export function getAccessibilityStatus(wheelchairBoarding) {
  switch (wheelchairBoarding) {
    case WheelchairBoarding.Possible:
      return ItineraryAccessibility.Accessible;
    case WheelchairBoarding.NotPossible:
      return ItineraryAccessibility.NotAccessible;
    default:
      return ItineraryAccessibility.Unknown;
  }
}

/**
 * Maps a stop's wheelchairBoarding value to an accessibility status.
 */
export function getStopAccessibility(stop) {
  return getAccessibilityStatus(stop?.wheelchairBoarding);
}

/**
 * Summarizes the wheelchair accessibility of several trips, or returns null when no trip has a value:
 * - accessible: all trips are accessible
 * - partial: some trips are accessible, the rest are not or have no information
 * - not accessible: all trips are explicitly not accessible
 * - unknown: otherwise, including a mix of not accessible and no information
 * Trips without a value count as having no information.
 */
export function getTripsAccessibility(trips) {
  let known = 0;
  let possible = 0;
  let notPossible = 0;
  (trips || []).forEach(({ wheelchairAccessible: value }) => {
    if (value != null) {
      known += 1;
    }
    if (value === WheelchairBoarding.Possible) {
      possible += 1;
    } else if (value === WheelchairBoarding.NotPossible) {
      notPossible += 1;
    }
  });
  if (known === 0) {
    return null;
  }
  if (possible > 0) {
    return possible === trips.length
      ? ItineraryAccessibility.Accessible
      : ItineraryAccessibility.Partial;
  }
  return notPossible === trips.length
    ? ItineraryAccessibility.NotAccessible
    : ItineraryAccessibility.Unknown;
}

const getEntranceAccessibility = leg =>
  (leg.steps || [])
    .filter(
      step =>
        // eslint-disable-next-line no-underscore-dangle
        step.feature?.__typename === 'Entrance',
    )
    .map(step => step.feature.wheelchairAccessible);

/**
 * Classifies wheelchair accessibility of an itinerary from trip, transit stop and entrance data.
 * - NOT_ACCESSIBLE: any data point is NOT_POSSIBLE.
 * - UNKNOWN: no data point is POSSIBLE.
 * - PARTIAL: some point is POSSIBLE but another is missing, including an entrance without data.
 * - ACCESSIBLE: otherwise.
 * Points are returned with their source path for debugging.
 */
export function getItineraryAccessibilityDetails(itinerary) {
  const accessibilityPoints = (itinerary?.legs || []).flatMap((leg, legIndex) => {
    const values = getEntranceAccessibility(leg);
    const points = values.map((value, entranceIndex) => ({
      source: `legs[${legIndex}].steps.entrance[${entranceIndex}].wheelchairAccessible`,
      value: value ?? null,
    }));

    if (leg.transitLeg) {
      points.push(
        {
          source: `legs[${legIndex}].trip.wheelchairAccessible`,
          value: leg.trip?.wheelchairAccessible ?? null,
        },
        {
          source: `legs[${legIndex}].from.stop.wheelchairBoarding`,
          value: leg.from?.stop?.wheelchairBoarding ?? null,
        },
        {
          source: `legs[${legIndex}].to.stop.wheelchairBoarding`,
          value: leg.to?.stop?.wheelchairBoarding ?? null,
        },
      );
    }
    return points;
  });
  const accessibilityValues = accessibilityPoints.map(point => point.value);

  let status;
  if (accessibilityValues.includes(WheelchairBoarding.NotPossible)) {
    status = ItineraryAccessibility.NotAccessible;
  } else if (!accessibilityValues.includes(WheelchairBoarding.Possible)) {
    status = ItineraryAccessibility.Unknown;
  } else {
    const hasMissingInformation = accessibilityValues.some(
      value => value === undefined || value === null || value === WheelchairBoarding.NoInformation,
    );
    status = hasMissingInformation
      ? ItineraryAccessibility.Partial
      : ItineraryAccessibility.Accessible;
  }

  return { status, points: accessibilityPoints };
}
