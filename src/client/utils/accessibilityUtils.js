import { WheelchairBoarding } from '../../shared/utils/constants';

export const ItineraryAccessibility = Object.freeze({
  Accessible: 'ACCESSIBLE',
  Partial: 'PARTIAL',
  Unknown: 'UNKNOWN',
  NotAccessible: 'NOT_ACCESSIBLE',
});

/**
 * Translation message id and icon per accessibility status.
 */
export const ACCESSIBILITY_DISPLAY = Object.freeze({
  [ItineraryAccessibility.Accessible]: {
    messageId: 'itinerary-accessibility.accessible',
    icon: 'Wheelchair',
  },
  [ItineraryAccessibility.Partial]: {
    messageId: 'itinerary-accessibility.partial',
    icon: 'WheelchairEscort',
  },
  [ItineraryAccessibility.Unknown]: {
    messageId: 'itinerary-accessibility.unknown',
    img: 'icon_accessibility-unknown',
  },
  [ItineraryAccessibility.NotAccessible]: {
    messageId: 'itinerary-accessibility.not-accessible',
    img: 'icon_accessibility-none',
  },
});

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
