import { splitGtfsId } from '../../../../shared/utils/gtfs';

const SEVERITY_ORDER = ['SEVERE', 'WARNING', 'INFO'];

const severityRank = ({ alertSeverityLevel }) => {
  const rank = SEVERITY_ORDER.indexOf(alertSeverityLevel);
  return rank === -1 ? SEVERITY_ORDER.length : rank;
};

const validityPeriodFilter = (alert, { validityPeriod }) => {
  const now = Date.now() * 0.001;
  switch (validityPeriod) {
    case 'VALID':
      return now >= alert.effectiveStartDate && now <= alert.effectiveEndDate;
    case 'UPCOMING':
      return alert.effectiveStartDate && now < alert.effectiveStartDate;
    default:
      return true;
  }
};

/**
 * Filters alerts by selected vehicle modes. If no modes are selected, include all alerts.
 * If any entity matches a selected mode, include the alert.
 *
 * entities may contain objects with different properties:
 * - Stop: entity with a vehicleMode property
 * - Route: entity with a mode property
 * - StopOnRoute: entity with a nested route object that has a mode property
 *
 */
const vehicleModesFilter = ({ entities }, { vehicleModes }) => {
  const modes = (vehicleModes || []).map(m => m.toLowerCase());
  return (
    modes.length === 0 ||
    entities.some(e => {
      const mode =
        /* Stop */ e.vehicleMode?.toLowerCase() ||
        /* Route */ e.mode?.toLowerCase() ||
        /* StopOnRoute */ e.route?.mode?.toLowerCase();
      return modes.includes(mode);
    })
  );
};

const entityFilter = ({ entities }, { entity }) =>
  !entity ||
  entities.some(e => e.gtfsId === entity.gtfsId) ||
  entities.some(e => e.parentStation?.gtfsId === entity.gtfsId);

const favouriteFilter = ({ entities }, { favourites }) =>
  !favourites || entities.some(e => favourites.has(e.gtfsId));

/**
 * If this filter is present, only canceledTrips should be shown
 */
const cancellationsFilter = ({ __typename }, { cancellations }) =>
  !cancellations || __typename !== 'Alert';

/**
 * Filters alerts that aren't causing a disruption
 */
const noEffectFilter = (alert, { noEffect }) => alert.alertEffect !== noEffect;

const pastFilter = ({ effectiveEndDate }, { now }) => now < effectiveEndDate * 1000;

const feedIdFilter = ({ feed }, { selectedFeeds = [] }) =>
  !selectedFeeds.length || selectedFeeds.includes(feed);

export function filterAndSortAlerts(alerts, selectedFilters) {
  const filterFns = [
    pastFilter,
    noEffectFilter,
    validityPeriodFilter,
    vehicleModesFilter,
    entityFilter,
    favouriteFilter,
    feedIdFilter,
    cancellationsFilter,
  ];

  return alerts
    .filter(alert => filterFns.every(fn => fn(alert, selectedFilters)))
    .sort((a, b) => {
      // Upcoming: soonest start first, no severity grouping
      if (selectedFilters.validityPeriod === 'UPCOMING') {
        return a.effectiveStartDate - b.effectiveStartDate;
      }
      // Otherwise grouped by severity, newest first within a group
      const diff = severityRank(a) - severityRank(b);
      return diff || b.effectiveStartDate - a.effectiveStartDate;
    });
}

export function filterCanceledRoutes(routes, selectedFilters, configuredFeedIds = []) {
  const filterFns = [entityFilter, favouriteFilter];
  return routes.filter(({ route }) => {
    const feed = splitGtfsId(route.gtfsId)?.feedId;
    const feedMatches =
      (!configuredFeedIds.length || configuredFeedIds.includes(feed)) &&
      feedIdFilter({ feed }, selectedFilters);

    return feedMatches && filterFns.every(fn => fn({ entities: [route] }, selectedFilters));
  });
}

export function filterCanceledModes(canceledModes, selectedFilters, configuredFeedIds = []) {
  return canceledModes
    .map(canceledMode => ({
      ...canceledMode,
      routes: filterCanceledRoutes(canceledMode.routes, selectedFilters, configuredFeedIds),
    }))
    .filter(({ routes }) => routes.length);
}
