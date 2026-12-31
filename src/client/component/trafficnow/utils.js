/* eslint-disable no-underscore-dangle */
import { getTransportModes, getRouteMode, getBaseTransportMode } from '../../utils/modeUtils';
import {
  AlertEntityType,
  LocationTypes,
  TrafficNowTransportModes,
} from '../../../shared/utils/constants';
import { stopPagePath, routePagePath } from '../../../shared/utils/path';

const sortAlphaNumeric = (a, b) => {
  const first = typeof a === 'string' ? a.toLowerCase() : a.toString();
  const second = typeof b === 'string' ? b.toLowerCase() : b.toString();

  return first.localeCompare(second, undefined, { numeric: true });
};

const getMode = (stopOrRoute, config) => {
  const routeMode = getRouteMode(stopOrRoute, config);
  if (routeMode) {
    return routeMode;
  }

  return stopOrRoute?.vehicleMode?.toLowerCase();
};

const addToModeGroup = (
  acc,
  {
    mode,
    id,
    shortName,
    name,
    gtfsId,
    platformCode,
    locationType,
    isStop = false,
    isStation = false,
  },
) => {
  const url = isStop || isStation ? stopPagePath(isStation, gtfsId) : routePagePath(gtfsId);
  const key = `${mode}_${isStop || isStation ? 'stop' : 'route'}`;

  if (!acc[key]) {
    acc[key] = {
      mode,
      isRoute: !isStop && !isStation,
      entities: [],
      ids: new Set(),
      platformCode,
      locationType,
    };
  }
  if (!acc[key].ids.has(id)) {
    acc[key].entities.push({ id, name: shortName || name, url, gtfsId, isStop, isStation });
    acc[key].ids.add(id);
  }
};

const groupEntitiesByMode = (entities, config) => {
  const grouped = entities
    .filter(e => e.__typename !== AlertEntityType.Unknown)
    .reduce((acc, e) => {
      if (!e.route && !e.stop) {
        addToModeGroup(acc, {
          ...e,
          mode: getMode(e, config),
          isStop: !!e.locationType,
          isStation: e.locationType === LocationTypes.STATION,
        });
        return acc;
      }

      if (e.route) {
        addToModeGroup(acc, { ...e.route, mode: getMode(e.route, config) });
      }
      if (e.stop) {
        addToModeGroup(acc, {
          ...e.stop,
          mode: getMode(e.stop, config),
          isStop: true,
          isStation: e.locationType === LocationTypes.STATION,
        });
      }
      return acc;
    }, {});

  Object.values(grouped).forEach(group => {
    group.entities.sort((a, b) => sortAlphaNumeric(a.name, b.name));
  });

  return grouped;
};

const getAvailableModes = config =>
  Object.entries(getTransportModes(config)).reduce((acc, [k, v]) => {
    if (v.availableForSelection && TrafficNowTransportModes.includes(k.toUpperCase())) {
      acc.push(k.toUpperCase());
    }
    return acc;
  }, []);

// Returns the distinct transport modes that should get their own card for an
// alert. If the alert has any route information, only the modes with routes are
// returned (stops are shown only in the drill-down view). Stop-only modes are
// returned only when the alert has no routes at all. Modes keep their
// first-seen order.
// selectedFilters.entity / selectedFilters.favourites narrow modes to only
// those whose entity group contains the relevant route or stop.
const getAlertModes = (entities, config, selectedFilters = {}) => {
  if (!entities) {
    return [];
  }
  const { entity, favourites } = selectedFilters;
  const routeModes = [];
  const stopModes = [];
  Object.values(groupEntitiesByMode(entities, config)).forEach(
    ({ mode, isRoute, entities: groupEntities }) => {
      if (!mode) {
        return;
      }
      if (entity && !groupEntities.some(e => e.gtfsId === entity.gtfsId)) {
        return;
      }
      if (favourites && !groupEntities.some(e => favourites.has(e.gtfsId))) {
        return;
      }
      const target = isRoute ? routeModes : stopModes;
      if (!target.includes(mode)) {
        target.push(mode);
      }
    },
  );
  return routeModes.length > 0 ? routeModes : stopModes;
};

// Splits each alert into one card per affected transport mode, respecting
// active filters (vehicleModes, entity, favourites). Alerts with no recognised
// mode produce a single card with mode=undefined.
const buildDisruptionCards = (disruptions, selectedFilters, config) =>
  disruptions.flatMap(alert => {
    const allModes = getAlertModes(alert.entities, config, selectedFilters);
    if (allModes.length === 0) {
      return [{ key: alert.id, alert, mode: undefined }];
    }
    const vehicleModes = selectedFilters.vehicleModes ?? [];
    const modes =
      vehicleModes.length > 0
        ? allModes.filter(m => vehicleModes.includes(getBaseTransportMode(m.toLowerCase())))
        : allModes;
    return modes.map(mode => ({ key: `${alert.id}-${mode}`, alert, mode }));
  });

const sortEntities = (entities, favouriteGtfsIds, highlightedGtfsId, getRoute = route => route) =>
  entities.slice().sort((a, b) => {
    const routeA = getRoute(a);
    const routeB = getRoute(b);
    const highlighted =
      Number(routeB.gtfsId === highlightedGtfsId) - Number(routeA.gtfsId === highlightedGtfsId);
    if (highlighted !== 0) {
      return highlighted;
    }

    const favourite =
      Number(favouriteGtfsIds.has(routeB.gtfsId)) - Number(favouriteGtfsIds.has(routeA.gtfsId));
    if (favourite !== 0) {
      return favourite;
    }

    return sortAlphaNumeric(routeA.shortName ?? routeA.name, routeB.shortName ?? routeB.name);
  });

// Sort routes by shortName, favourites, search entity
const sortRoutes = (routes, favRoutes, highlightedGtfsId) =>
  sortEntities(routes, new Set(favRoutes), highlightedGtfsId, route => route.route);

export {
  getAvailableModes,
  groupEntitiesByMode,
  getAlertModes,
  buildDisruptionCards,
  sortEntities,
  sortRoutes,
};
