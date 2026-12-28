import PropTypes from 'prop-types';
import { useEffect, useState, useRef, Suspense } from 'react';
import { createPaginationContainer, graphql } from 'react-relay';
import { FormattedMessage, useIntl } from 'react-intl';
import { relayShape } from '../../utils/shapes';
import StopNearYou from './StopNearYou';
import { sortNearYouRentalStations, sortNearYouStops } from '../../utils/sortUtils';
import VehicleRentalStationNearYou from './VehicleRentalStationNearYou';
import ParkNearYou from './ParkNearYou';
import Loading from '../Loading';
import Icon from '../Icon';
import DisruptionBanner from '../DisruptionBanner';
import { useConfigContext } from '../../hooks/ConfigContext';
import SrMessage from '../SrMessage';

function NearYouContainer({
  places,
  currentTime,
  relay,
  position,
  withSeparator = false,
  prioritizedStops,
  mode,
  isParentTabActive = false,
  favouriteIds,
}) {
  const config = useConfigContext();
  const intl = useIntl();
  const ariaRef = useRef('stop-near-you');
  const searchPos = useRef(position); // position used for fetching nearest places
  const refetches = useRef(0);
  const stopCount = useRef(5);
  const [loading, setLoading] = useState(0);

  const updatePosition = () => {
    const variables = { ...position, startTime: currentTime };
    setLoading(1);
    relay.refetchConnection(
      stopCount.current,
      () => {
        setLoading(0);
        searchPos.current = position;
      },
      variables,
    );
  };

  const showMore = automatic => {
    if (!relay.hasMore() || loading) {
      return;
    }
    setLoading(2);
    if (!automatic) {
      ariaRef.current = 'loading';
    }
    relay.loadMore(5, error => {
      if (automatic) {
        refetches.current += 1;
      }
      if (error) {
        // stop collecting more
        refetches.current = config.maxNearYouRefetches;
      } else {
        stopCount.current += 5;
      }
      ariaRef.current = 'stop-near-you-update-alert';
      setLoading(0);
    });
  };

  useEffect(() => {
    const { edges } = places.nearest;
    const fetchMore =
      edges.filter(stop => !(stop.node.place.stoptimesWithoutPatterns?.length === 0)).length < 5 &&
      refetches.current < config.maxNearYouRefetches;
    if (fetchMore) {
      showMore(true);
    }
  }, [places]);

  useEffect(() => {
    if (position.lat !== searchPos.current.lat || position.lon !== searchPos.current.lon) {
      updatePosition();
    }
  }, [position.lat, position.lon]);

  const createNearYouPlaces = () => {
    if (!places?.nearest) {
      return { items: [], alerts: [] };
    }
    const walkRoutingThreshold =
      mode === 'RAIL' || mode === 'SUBWAY' || mode === 'FERRY' ? 3000 : 1500;
    const { edges } = places.nearest;
    let sorted;
    if (mode === 'CITYBIKE') {
      sorted = edges.slice().sort(sortNearYouRentalStations(favouriteIds));
    } else if (mode === 'BIKEPARK' || mode === 'CARPARK') {
      sorted = edges;
    } else {
      sorted = edges.slice().sort(sortNearYouStops(favouriteIds, walkRoutingThreshold));
    }

    const alerts = [];
    const stops = sorted.map(({ node }) => {
      const { place } = node;
      /* eslint-disable-next-line no-underscore-dangle */
      switch (place.__typename) {
        case 'Stop':
          if (place.stoptimesWithoutPatterns.length > 0) {
            if (!prioritizedStops.includes(place.gtfsId) && place.stopFragment) {
              // routes are selected on the place, not in the masked stop fragment
              alerts.push(...(place.routes || []).flatMap(route => route?.alerts || []));
              return (
                <StopNearYou
                  key={`${place.gtfsId}`}
                  stop={place.stopFragment}
                  isParentTabActive={isParentTabActive}
                />
              );
            }
          }
          break;
        case 'VehicleRentalStation':
          return place.stationFragment ? (
            <VehicleRentalStationNearYou
              key={`${place.stationId}`}
              station={place.stationFragment}
              isParentTabActive={isParentTabActive}
            />
          ) : null;
        case 'VehicleParking':
          return place.parkFragment ? (
            <ParkNearYou
              key={`${place.vehicleParkingId}`}
              park={place.parkFragment}
              isParentTabActive={isParentTabActive}
              mode={mode}
            />
          ) : null;
        default:
          return null;
      }
      return null;
    });
    return { items: stops, alerts };
  };

  const { items, alerts: allAlerts } = createNearYouPlaces();
  const alerts = allAlerts.filter(alert => alert.alertSeverityLevel === 'SEVERE');
  const noStopsFound = !items.length && refetches.current >= config.maxNearYouRefetches && !loading;
  return (
    <>
      {alerts?.length ? <DisruptionBanner alerts={alerts} mode={mode} /> : null}
      {((!relay.hasMore() && !items.length && !prioritizedStops.length) ||
        (noStopsFound && !prioritizedStops.length)) && (
        <>
          {withSeparator && <div className="separator" />}
          <div className="near-you-no-stops">
            <Icon img="icon_info" color={config.colors.primary} />
            <FormattedMessage id="nearest-no-stops" />
          </div>
        </>
      )}
      <SrMessage id={ariaRef.current} role="status" aria-live="polite" />
      {loading === 1 && (
        <div key="loading1" className="near-you-spinner-container">
          <Loading />
        </div>
      )}
      <div key="items" role="list" className="near-you-container">
        <Suspense fallback={<Loading />}>{items}</Suspense>
      </div>
      {loading === 2 && (
        <div key="loading2" className="near-you-spinner-container">
          <Loading />
        </div>
      )}
      {relay.hasMore() && !noStopsFound && (
        <button
          type="button"
          aria-label={intl.formatMessage({
            id: 'show-more-stops-near-you',
            defaultMessage: 'Load more nearby stops',
          })}
          className="show-more-button"
          onClick={() => showMore(false)}
        >
          <FormattedMessage id="show-more" defaultMessage="Show more" />
        </button>
      )}
    </>
  );
}

NearYouContainer.propTypes = {
  // eslint-disable-next-line react/forbid-prop-types
  places: PropTypes.object,
  currentTime: PropTypes.number.isRequired,
  relay: relayShape.isRequired,
  position: PropTypes.shape({ lat: PropTypes.number, lon: PropTypes.number }).isRequired,
  withSeparator: PropTypes.bool,
  prioritizedStops: PropTypes.arrayOf(PropTypes.string).isRequired,
  mode: PropTypes.string.isRequired,
  isParentTabActive: PropTypes.bool,
  // eslint-disable-next-line react/forbid-prop-types
  favouriteIds: PropTypes.object,
};

const refetchContainer = createPaginationContainer(
  NearYouContainer,
  {
    places: graphql`
      fragment NearYouContainer_places on QueryType
      @argumentDefinitions(
        startTime: { type: "Long!", defaultValue: 0 }
        omitNonPickups: { type: "Boolean!", defaultValue: false }
        lat: { type: "Float!" }
        lon: { type: "Float!", defaultValue: 0 }
        filterByPlaceTypes: { type: "[FilterPlaceType]", defaultValue: null }
        filterByModes: { type: "[Mode]", defaultValue: null }
        first: { type: "Int!", defaultValue: 5 }
        after: { type: "String" }
        maxResults: { type: "Int" }
        maxDistance: { type: "Int" }
        filterByNetwork: { type: "[String!]", defaultValue: null }
      ) {
        nearest(
          lat: $lat
          lon: $lon
          filterByPlaceTypes: $filterByPlaceTypes
          filterByModes: $filterByModes
          first: $first
          after: $after
          maxResults: $maxResults
          maxDistance: $maxDistance
          filterByNetwork: $filterByNetwork
        ) @connection(key: "NearYouContainer_nearest") {
          edges {
            node {
              distance
              place {
                __typename
                ... on VehicleRentalStation {
                  ...VehicleRentalStationNearYouFragment_station @alias(as: "stationFragment")
                  stationId
                  rentalNetwork {
                    networkId
                  }
                }
                ... on VehicleParking {
                  ...ParkNearYouFragment_park @alias(as: "parkFragment")
                  vehicleParkingId
                }
                ... on Stop {
                  ...StopNearYouFragment_stop
                    @alias(as: "stopFragment")
                    @arguments(startTime: $startTime, omitNonPickups: $omitNonPickups)
                  id
                  name
                  gtfsId
                  stoptimesWithoutPatterns(startTime: $startTime, omitNonPickups: $omitNonPickups) {
                    scheduledArrival
                  }
                  routes {
                    ... on Route {
                      alerts {
                        feed
                        id
                        alertSeverityLevel
                        alertHeaderText
                        alertEffect
                        alertCause
                        alertDescriptionText
                        effectiveStartDate
                        effectiveEndDate
                        entities {
                          __typename
                          ... on Route {
                            mode
                            shortName
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    `,
  },
  {
    direction: 'forward',
    getConnectionFromProps(props) {
      return props.places?.nearest;
    },
    getFragmentVariables(prevVars, totalCount) {
      return { ...prevVars, first: totalCount };
    },
    getVariables(props, pagevars, fragmentVariables) {
      return { ...fragmentVariables, first: pagevars.count, after: pagevars.cursor };
    },
    query: graphql`
      query NearYouContainerRefetchQuery(
        $lat: Float!
        $lon: Float!
        $filterByPlaceTypes: [FilterPlaceType]
        $filterByModes: [Mode]
        $first: Int!
        $after: String
        $maxResults: Int!
        $maxDistance: Int!
        $startTime: Long!
        $omitNonPickups: Boolean!
        $filterByNetwork: [String!]
      ) {
        viewer {
          ...NearYouContainer_places
            @arguments(
              startTime: $startTime
              omitNonPickups: $omitNonPickups
              lat: $lat
              lon: $lon
              filterByPlaceTypes: $filterByPlaceTypes
              filterByModes: $filterByModes
              first: $first
              after: $after
              maxResults: $maxResults
              maxDistance: $maxDistance
              filterByNetwork: $filterByNetwork
            )
        }
      }
    `,
  },
);

export { refetchContainer as default, NearYouContainer as Component };
