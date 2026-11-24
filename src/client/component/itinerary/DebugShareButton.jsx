import { useState } from 'react';
import { useRouter } from 'found';
import { DateTime } from 'luxon';
import PropTypes from 'prop-types';
import { getIntermediatePlaces, otpToLocation } from '../../../shared/utils/otpStrings';
import { createSharedItinerary } from '../../data/sharedItineraryApi';
import { useConfigContext } from '../../hooks/ConfigContext';
import { fragmentRefShape } from '../../utils/shapes';
import readSharedItinerary from './readSharedItinerary';

function snapshotLocation(location, includeStopId = false) {
  const { lat, lon, address, gtfsId } = location;
  return {
    lat,
    lon,
    ...(address ? { name: address } : {}),
    ...(includeStopId && gtfsId ? { gtfsId } : {}),
  };
}

export default function DebugShareButton({ itineraryRef, relayEnvironment, plan }) {
  const { match } = useRouter();
  const { timeZone } = useConfigContext();
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState(null);

  async function handleClick() {
    setPending(true);
    setResult(null);
    try {
      const { params, location } = match;
      const query = location.query;
      const searchTime = query.time
        ? DateTime.fromSeconds(Number(query.time), { zone: timeZone })
        : DateTime.fromISO(plan?.searchDateTime || '', { setZone: true }).setZone(timeZone);
      const snapshot = readSharedItinerary(relayEnvironment, itineraryRef, {
        from: snapshotLocation(otpToLocation(params.from)),
        to: snapshotLocation(otpToLocation(params.to)),
        via: getIntermediatePlaces(query).map(place => snapshotLocation(place, true)),
        dateTime: searchTime.isValid ? searchTime.toFormat("yyyy-MM-dd'T'HH:mm:ss.SSSZZ") : null,
        arriveBy: query.arriveBy === 'true',
        timeZone,
      });
      if (!snapshot.ok) {
        setResult({ itineraryRef, message: `Error: ${snapshot.error}` });
        return;
      }
      const { id } = await createSharedItinerary(snapshot.value, { timeZone });
      const bytes = new TextEncoder().encode(JSON.stringify(snapshot.value)).byteLength;
      setResult({ itineraryRef, message: `Share ID: ${id} (${bytes} bytes)` });
    } catch (error) {
      const detail = error?.serverCode || (error?.status ? `HTTP ${error.status}` : error?.code);
      setResult({ itineraryRef, message: `Error: ${detail || error?.message || 'unknown error'}` });
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <button type="button" onClick={handleClick} disabled={pending}>
        {pending ? 'Saving itinerary...' : 'Save itinerary to Redis (debug)'}
      </button>
      {result?.itineraryRef === itineraryRef && <p role="status">{result.message}</p>}
    </div>
  );
}

DebugShareButton.propTypes = {
  itineraryRef: fragmentRefShape.isRequired,
  relayEnvironment: PropTypes.shape({ lookup: PropTypes.func.isRequired }).isRequired,
  plan: PropTypes.shape({ searchDateTime: PropTypes.string }),
};
