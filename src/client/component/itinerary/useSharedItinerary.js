import { useEffect, useState } from 'react';
import { getSharedItinerary } from '../../data/sharedItineraryApi';
import { isSharedItineraryId } from '../../../shared/utils/sharedItinerary';

/** Retrieve the share selected by the URL without retaining stale results. */
export default function useSharedItinerary(search, { deployment, timeZone, reloadKey = 0 }) {
  const values = new URLSearchParams(search).getAll('journey');
  const id = values.length === 1 && isSharedItineraryId(values[0]) ? values[0] : undefined;
  const [result, setResult] = useState();

  useEffect(() => {
    if (!id) {
      setResult(undefined);
      return undefined;
    }

    const controller = new AbortController();
    let active = true;
    setResult({ id, deployment, timeZone, reloadKey, status: 'loading' });
    getSharedItinerary(id, { deployment, timeZone, signal: controller.signal }).then(
      envelope => {
        if (active) {
          setResult({ id, deployment, timeZone, reloadKey, status: 'ready', envelope });
        }
      },
      error => {
        if (active) {
          setResult({ id, deployment, timeZone, reloadKey, status: 'error', error });
        }
      },
    );
    return () => {
      active = false;
      controller.abort();
    };
  }, [id, deployment, timeZone, reloadKey]);

  if (!id) {
    return { status: 'error', code: 'invalid_id' };
  }
  if (
    result?.id !== id ||
    result.deployment !== deployment ||
    result.timeZone !== timeZone ||
    result.reloadKey !== reloadKey
  ) {
    return { status: 'loading' };
  }
  return result;
}
