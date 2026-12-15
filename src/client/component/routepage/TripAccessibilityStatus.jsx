import PropTypes from 'prop-types';
import { Suspense } from 'react';
import { graphql } from 'react-relay';
import { useLazyLoadQuery } from 'react-relay/hooks';
import AccessibilityStatus from '../itinerary/AccessibilityStatus';
import { getTripsAccessibility } from '../../utils/accessibilityUtils';
import ErrorBoundary from '../ErrorBoundary';

function TripAccessibilityQuery({ tripId }) {
  const { trip } = useLazyLoadQuery(
    graphql`
      query TripAccessibilityStatusQuery($tripId: String!) {
        trip(id: $tripId) {
          wheelchairAccessible
        }
      }
    `,
    { tripId },
  );
  const status = trip && getTripsAccessibility([trip]);
  return status ? <AccessibilityStatus status={status} /> : null;
}

TripAccessibilityQuery.propTypes = { tripId: PropTypes.string.isRequired };

/**
 * Accessibility of a single trip, fetched by id so it does not depend on the viewed date.
 */
export default function TripAccessibilityStatus({ tripId }) {
  return (
    <ErrorBoundary fallback={<span />}>
      <Suspense fallback={null}>
        <TripAccessibilityQuery tripId={tripId} />
      </Suspense>
    </ErrorBoundary>
  );
}

TripAccessibilityStatus.propTypes = { tripId: PropTypes.string.isRequired };
