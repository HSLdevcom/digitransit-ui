import { getSelector } from 'relay-runtime';
import { createSharedItinerarySnapshot } from '../../../shared/utils/sharedItinerary';
import { SharedItineraryFragment } from './queries/SharedItineraryFragment';

/**
 * Materialize the selected Relay itinerary with its planning inputs.
 */
export default function readSharedItinerary(environment, itineraryRef, planningInputs) {
  const selector = getSelector(SharedItineraryFragment, itineraryRef);
  if (!selector) {
    return { ok: false, error: 'invalid_snapshot' };
  }

  const snapshot = environment.lookup(selector);
  if (snapshot.isMissingData || !snapshot.data) {
    return { ok: false, error: 'invalid_snapshot' };
  }

  return createSharedItinerarySnapshot({
    ...planningInputs,
    itinerary: snapshot.data,
  });
}
