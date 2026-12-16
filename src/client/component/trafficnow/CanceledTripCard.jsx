import { Suspense } from 'react';
import { useRouter } from 'found';
import PropTypes from 'prop-types';
import { useLazyLoadQuery } from 'react-relay/hooks';
import { useIntl } from 'react-intl';
import { useConfigContext } from '../../hooks/ConfigContext';
import { useFavourites } from '../../hooks/FavouriteContext';
import { TRAFFICNOW, routePagePath } from '../../../shared/utils/path';
import DisruptionCardShell from './DisruptionCardShell';
import CanceledDepartures from './components/CanceledDepartures';
import DisruptionStatus from './components/DisruptionStatus';
import RouteBadgeGroup from './components/RouteBadgeGroup';
import DisruptionBadge from './DisruptionBadge';
import EntityBadge from './components/EntityBadge';
import { patternShape, routeShape } from '../../utils/shapes';
import { useFilterContext } from './filters/FiltersContext';
import { sortRoutes } from './utils';
import CanceledTripsForRouteQuery from './queries/CanceledTripsForRouteQuery';

function InlineCanceledDepartures({ patterns, mode, dateTime }) {
  const { patterns: patternsWithCancellations = [] } = useLazyLoadQuery(
    CanceledTripsForRouteQuery,
    {
      patternIds: patterns.map(({ pattern }) => pattern.code),
      runningTimeRanges: [{ start: dateTime, end: null }],
    },
  );

  return (
    <CanceledDepartures
      inline
      mode={mode}
      departureLimit={5}
      patterns={patternsWithCancellations.filter(Boolean)}
    />
  );
}

InlineCanceledDepartures.propTypes = {
  patterns: PropTypes.arrayOf(PropTypes.shape({ pattern: patternShape.isRequired })).isRequired,
  mode: PropTypes.string.isRequired,
  dateTime: PropTypes.string.isRequired,
};

export default function CanceledTripCard({ mode, routes, cardKey, isMobile = false, dateTime }) {
  const { router } = useRouter();
  const intl = useIntl();
  const { trafficNowMaxRoutesPerCard } = useConfigContext();
  const { selectedFilters } = useFilterContext();
  const favourites = useFavourites();
  const favRoutes = favourites.map(({ gtfsId }) => gtfsId);

  const highlightedGtfsId = selectedFilters.entity?.gtfsId;
  const cancellationCount = routes.reduce((sum, { cancellationCount: count }) => sum + count, 0);
  const cancellations = intl.formatMessage(
    { id: 'traffic-now_canceled-trips--simple' },
    { amount: cancellationCount },
  );
  const buttonLabel = `${intl.formatMessage({ id: mode })}: ${cancellations}, ${intl.formatMessage({ id: 'disruption-view-details' })}`;

  return (
    <DisruptionCardShell
      cardKey={cardKey}
      onOpen={() => router.push(`/${TRAFFICNOW}/peruutukset/${mode}`)}
      ariaLabel={buttonLabel}
      headerLeft={
        <>
          <DisruptionBadge showIcon variant="WARNING" label="CANCELLATION" />
          {!isMobile && (
            <>
              <div className="separator vertical" />
              <DisruptionStatus active showDates={false} variant="text-xs-bold" />
            </>
          )}
        </>
      }
    >
      <div className="badges">
        <RouteBadgeGroup
          mode={mode}
          highlightedGtfsId={highlightedGtfsId}
          routes={sortRoutes(routes, favRoutes, highlightedGtfsId)
            .slice(0, trafficNowMaxRoutesPerCard)
            .map(({ route }) => ({
              name: route.shortName,
              gtfsId: route.gtfsId,
              id: route.gtfsId,
              url: routePagePath(route.gtfsId),
            }))}
          renderRouteSuffix={() =>
            routes.length === 1 ? (
              <Suspense fallback={null}>
                <InlineCanceledDepartures
                  mode={mode}
                  dateTime={dateTime}
                  patterns={routes[0].patterns}
                />
              </Suspense>
            ) : null
          }
          renderSuffix={
            routes.length > trafficNowMaxRoutesPerCard ? (
              <EntityBadge
                className="more-routes"
                entity={{ name: `+${routes.length - trafficNowMaxRoutesPerCard}` }}
                mode={mode}
                disableOnClick
                ariaLabel={intl.formatMessage(
                  { id: 'traffic-now_more-routes' },
                  { count: routes.length - trafficNowMaxRoutesPerCard },
                )}
              />
            ) : null
          }
        />
      </div>
      {isMobile && <DisruptionStatus active showDates={false} variant="text-xs-bold" />}
    </DisruptionCardShell>
  );
}

CanceledTripCard.propTypes = {
  mode: PropTypes.string.isRequired,
  cardKey: PropTypes.string,
  isMobile: PropTypes.bool,
  dateTime: PropTypes.string.isRequired,
  routes: PropTypes.arrayOf(
    PropTypes.shape({
      cancellationCount: PropTypes.number.isRequired,
      route: routeShape.isRequired,
      patterns: PropTypes.arrayOf(PropTypes.shape({ pattern: patternShape.isRequired }).isRequired)
        .isRequired,
    }),
  ).isRequired,
};
