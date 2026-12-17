import { useEffect, useState } from 'react';
import { fetchQuery, useRelayEnvironment } from 'react-relay';
import { locationToOTP } from '../../../shared/utils/otpStrings';
import { useConfigContext } from '../../hooks/ConfigContext';
import { getPlanParams, PLANTYPE } from '../../utils/planParamUtil';
import { planConnection } from './queries/PlanConnection';

function sameLeg(saved, current) {
  const start = Date.parse(saved.start?.scheduledTime);
  const end = Date.parse(saved.end?.scheduledTime);
  if (
    !current ||
    saved.mode !== current.mode ||
    !!saved.transitLeg !== !!current.transitLeg ||
    !!saved.rentedBike !== !!current.rentedBike ||
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start !== Date.parse(current.start?.scheduledTime) ||
    end !== Date.parse(current.end?.scheduledTime)
  ) {
    return false;
  }
  if (!saved.transitLeg) {
    return ['from', 'to'].every(
      point =>
        Number.isFinite(saved[point]?.lat) &&
        Number.isFinite(saved[point]?.lon) &&
        saved[point].lat === current[point]?.lat &&
        saved[point].lon === current[point]?.lon,
    );
  }
  return Boolean(
    saved.trip?.gtfsId &&
    saved.from?.stop?.gtfsId &&
    saved.to?.stop?.gtfsId &&
    saved.trip.gtfsId === current.trip?.gtfsId &&
    saved.from.stop.gtfsId === current.from?.stop?.gtfsId &&
    saved.to.stop.gtfsId === current.to?.stop?.gtfsId,
  );
}

export function hasUsableFares(leg) {
  return (
    Array.isArray(leg.fareProducts) &&
    leg.fareProducts.length > 0 &&
    leg.fareProducts.every(
      fare =>
        typeof fare?.id === 'string' &&
        typeof fare.product?.id === 'string' &&
        Number.isFinite(fare.product.price?.amount) &&
        fare.product.price.amount >= 0,
    )
  );
}

export default function useSharedItineraryFares(snapshot, enabled) {
  const relayEnvironment = useRelayEnvironment();
  const config = useConfigContext();
  const [result, setResult] = useState({ snapshot, status: 'loading' });

  useEffect(() => {
    const remaining = Date.parse(snapshot.itinerary.end) - Date.now();
    if (!enabled || remaining <= 0) {
      setResult({ snapshot, status: 'unavailable' });
      return undefined;
    }

    let active = true;
    const expiration = setTimeout(
      () => {
        active = false;
        setResult({ snapshot, status: 'unavailable' });
      },
      Math.min(remaining, 2147483647),
    );
    const savedLegs = snapshot.itinerary.legs.filter(leg => leg.transitLeg);
    if (
      savedLegs.length === 0 ||
      savedLegs.some(leg => !leg.legId) ||
      new Set(savedLegs.map(leg => leg.legId)).size !== savedLegs.length
    ) {
      setResult({ snapshot, status: 'unavailable' });
      return () => clearTimeout(expiration);
    }

    setResult({ snapshot, status: 'loading' });
    const timeout = setTimeout(() => {
      active = false;
      setResult({ snapshot, status: 'unavailable' });
    }, 10000);
    const toLocation = location =>
      locationToOTP({ ...location, lat: location.lat === 0 ? '0' : location.lat });
    const params = getPlanParams(
      config,
      {
        params: { from: toLocation(snapshot.from), to: toLocation(snapshot.to) },
        location: {
          query: {
            arriveBy: snapshot.arriveBy ? 'true' : undefined,
            time: String(Date.parse(snapshot.dateTime) / 1000),
            intermediatePlaces: snapshot.via.map(toLocation),
          },
        },
      },
      PLANTYPE.TRANSIT,
    );
    fetchQuery(relayEnvironment, planConnection, params, { force: true })
      .toPromise()
      .then(response => {
        clearTimeout(timeout);
        const matches = (response?.plan?.edges || []).flatMap(edge => {
          const legs = edge?.node?.legs;
          return legs?.length === snapshot.itinerary.legs.length &&
            legs.every((leg, index) => sameLeg(snapshot.itinerary.legs[index], leg))
            ? [legs.filter(leg => leg.transitLeg)]
            : [];
        });
        if (
          matches.length !== 1 ||
          !matches[0].every(hasUsableFares) ||
          Date.parse(snapshot.itinerary.end) <= Date.now()
        ) {
          throw new Error('Current fare data is unavailable.');
        }
        if (active) {
          setResult({
            snapshot,
            status: 'ready',
            faresByLegId: new Map(
              savedLegs.map((leg, index) => [leg.legId, matches[0][index].fareProducts]),
            ),
          });
        }
      })
      .catch(() => {
        clearTimeout(timeout);
        if (active) {
          setResult({ snapshot, status: 'unavailable' });
        }
      });

    return () => {
      active = false;
      clearTimeout(timeout);
      clearTimeout(expiration);
    };
  }, [enabled, snapshot, relayEnvironment]);

  return result;
}
