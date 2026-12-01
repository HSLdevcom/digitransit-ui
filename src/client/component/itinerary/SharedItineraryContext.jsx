import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import PropTypes from 'prop-types';
import {
  useDestination,
  useItineraryLocationActions,
  useOrigin,
  useViaPoints,
} from '../../hooks/ItineraryLocationContext';
import useSharedItinerary from './useSharedItinerary';

const inactiveState = {
  isViewerMode: false,
  status: 'idle',
  snapshot: null,
  journeyParameters: null,
  error: null,
};

const SharedItineraryContext = createContext(inactiveState);

function toItineraryLocation(location) {
  return {
    lat: location.lat,
    lon: location.lon,
    ...(location.name ? { address: location.name } : {}),
    ...(location.gtfsId ? { gtfsId: location.gtfsId } : {}),
  };
}

export function SharedItineraryProvider({ children = null, search, deployment, timeZone }) {
  const [reloadKey, setReloadKey] = useState(0);
  const result = useSharedItinerary(search, { deployment, timeZone, reloadKey });
  const snapshot = result.status === 'ready' ? result.envelope.snapshot : null;
  const origin = useOrigin();
  const destination = useDestination();
  const viaPoints = useViaPoints();
  const { setLocations } = useItineraryLocationActions();
  const recipientLocations = useRef({ origin, destination, viaPoints });
  const hydratedId = useRef(null);

  useEffect(() => {
    if (result.status === 'ready') {
      if (hydratedId.current !== result.id) {
        setLocations({
          origin: toItineraryLocation(snapshot.from),
          destination: toItineraryLocation(snapshot.to),
          viaPoints: snapshot.via.map(toItineraryLocation),
        });
        hydratedId.current = result.id;
      }
      return;
    }

    if (hydratedId.current !== null) {
      setLocations(recipientLocations.current);
      hydratedId.current = null;
    }
  }, [result.status, result.id, snapshot, setLocations]);

  useEffect(
    () => () => {
      if (hydratedId.current !== null) {
        setLocations(recipientLocations.current);
      }
    },
    [setLocations],
  );

  const retry = useCallback(() => setReloadKey(key => key + 1), []);
  const { status, id, error, code } = result;
  const createdAt = status === 'ready' ? result.envelope.createdAt : null;
  const value = useMemo(
    () => ({
      isViewerMode: true,
      status,
      id,
      reloadKey,
      snapshot,
      createdAt,
      journeyParameters: snapshot
        ? {
            from: snapshot.from,
            to: snapshot.to,
            via: snapshot.via,
            dateTime: snapshot.dateTime,
            arriveBy: snapshot.arriveBy,
          }
        : null,
      error,
      code,
      retry,
    }),
    [status, id, reloadKey, snapshot, createdAt, error, code, retry],
  );

  return (
    <SharedItineraryContext.Provider value={value}>{children}</SharedItineraryContext.Provider>
  );
}

SharedItineraryProvider.propTypes = {
  children: PropTypes.node,
  search: PropTypes.string,
  deployment: PropTypes.string.isRequired,
  timeZone: PropTypes.string.isRequired,
};

export function useSharedItineraryState() {
  return useContext(SharedItineraryContext);
}
