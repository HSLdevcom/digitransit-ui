import PropTypes from 'prop-types';
import { useState, useEffect, useContext } from 'react';
import { useFragment, fetchQuery, graphql, ReactRelayContext } from 'react-relay';
import sortBy from 'lodash/sortBy';
import enrichPatterns from '@digitransit-util/digitransit-util-enrich-patterns';
import cx from 'classnames';
import { useIntl } from 'react-intl';
import { useRouter } from 'found';
import { fragmentRefShape } from '../../utils/shapes';
import { useConfigContext } from '../../hooks/ConfigContext';
import { routePagePath, PREFIX_STOPS } from '../../../shared/utils/path';
import RoutePatternSelect from './RoutePatternSelect';
import RoutePatternHeader from './RoutePatternHeader';
import { getModeIconColor, ensureColorAccessibleOnWhite } from '../../../shared/utils/colorUtils';
import { getRouteMode } from '../../utils/modeUtils';
import RoutePatternSelectContainerFragment from './queries/RoutePatternSelectContainerFragment';

function filterSimilarRoutes(routes, currentRoute) {
  const withoutCurrent = routes.filter(r => r.shortName && r.gtfsId !== currentRoute.gtfsId);

  let routeBasename = currentRoute.shortName;
  if (Number.isNaN(Number(routeBasename))) {
    routeBasename = routeBasename.replace(/\D/g, ''); // Delete all non-digits from the string
  }
  const onlyRelatedRoutes = withoutCurrent.filter(r =>
    Number.isNaN(Number(r.shortName.replace(routeBasename, '')[0])),
  );
  return sortBy(onlyRelatedRoutes, 'shortName');
}

// GraphQL query used to find routes with similar names
const similarRoutesQuery = graphql`
  query RoutePatternSelectContainer_similarRoutesQuery($name: String) {
    routes(name: $name) {
      gtfsId
      shortName
      longName
      mode
      color
    }
  }
`;

export function getPatternOptions(patterns, serviceTimeRange) {
  if (patterns.length === 0) {
    return null;
  }
  const enriched = enrichPatterns(patterns, false, serviceTimeRange);
  if (enriched.length === 0) {
    return null;
  }
  // Sort: active-today patterns first, then by trip count descending
  return sortBy(sortBy(enriched, 'inFuture').reverse(), 'countTripsForDate').reverse();
}

export default function RoutePatternSelectContainer({
  route: routeRef,
  onSelectChange,
  gtfsId,
  className,
}) {
  const config = useConfigContext();
  const intl = useIntl();
  const { environment: relayEnvironment } = useContext(ReactRelayContext);
  const route = useFragment(RoutePatternSelectContainerFragment, routeRef);

  const { router, match } = useRouter();
  const { params } = match;

  const [similarRoutes, setSimilarRoutes] = useState([]);
  const [loadingSimilar, setLoadingSimilar] = useState(!!config.showSimilarRoutesOnRouteDropDown);

  // Fetch routes with similar names (numeric routes only)
  useEffect(() => {
    let cancelled = false;

    if (config.showSimilarRoutesOnRouteDropDown) {
      const firstChar = route.shortName?.[0] ?? '';
      const isNumericRoute = firstChar >= '0' && firstChar <= '9';

      if (!isNumericRoute) {
        setLoadingSimilar(false);
      } else {
        // For alphanumeric routes like "23A", search by the numeric base "23"
        const searchName = Number.isNaN(Number(route.shortName))
          ? route.shortName?.replace(/\D/g, '')
          : route.shortName;

        if (!searchName) {
          setLoadingSimilar(false);
        } else {
          fetchQuery(relayEnvironment, similarRoutesQuery, { name: searchName }, { force: true })
            .toPromise()
            .then(results => {
              if (!cancelled) {
                setSimilarRoutes(filterSimilarRoutes(results.routes, route));
                setLoadingSimilar(false);
              }
            });
        }
      }
    }

    return () => {
      cancelled = true;
    };
  }, []);

  const options = getPatternOptions(route.patterns, config.itinerary.serviceTimeRange);

  // Redirect to first available pattern if the URL pattern is no longer valid
  useEffect(() => {
    if (options && options.every(o => o.code !== params.patternId)) {
      router.replace(routePagePath(gtfsId, PREFIX_STOPS, options[0].code));
    }
  }, [params.patternId, gtfsId, route]);

  if (!options) {
    return null;
  }

  const currentPattern = options.find(o => o.code === params.patternId);

  const nonFutureOptions = options.filter(o => !o.inFuture);
  const futureOptions = options.filter(o => o.inFuture);

  // Take up to 2 candidate main routes; collapse to 1 if both go the same direction
  let mainRoutes = nonFutureOptions.slice(0, 2);
  if (mainRoutes.length === 2 && mainRoutes[0].directionId === mainRoutes[1].directionId) {
    mainRoutes = [mainRoutes[0]];
  }
  const specialRoutes = nonFutureOptions.slice(mainRoutes.length);
  let mainFutureRoutes = futureOptions.slice(0, 2);
  if (
    mainFutureRoutes.length === 2 &&
    mainFutureRoutes[0].directionId === mainFutureRoutes[1].directionId
  ) {
    mainFutureRoutes = [mainFutureRoutes[0]];
  }

  let otherPattern;
  if (currentPattern?.directionId != null && currentPattern.directionId !== -1) {
    const opposite = [...mainRoutes, ...mainFutureRoutes].filter(
      o =>
        o.directionId != null &&
        o.directionId !== -1 &&
        o.directionId !== currentPattern.directionId,
    );
    const currentOptions = opposite.filter(o => !!o.inFuture === !!currentPattern.inFuture);
    const alternativeOptions = opposite.filter(o => !!o.inFuture !== !!currentPattern.inFuture);
    otherPattern = currentOptions[0] ?? alternativeOptions[0];
  }
  const canSwapDirection = !!otherPattern;

  const origin = currentPattern?.stops[0].name ?? '';
  const destination =
    currentPattern?.headsign || currentPattern?.stops[currentPattern.stops.length - 1].name || '';
  const modeColor = getModeIconColor(config, getRouteMode(route, config));
  const rawIconColor = route.color ? `#${route.color}` : modeColor;
  const iconColor = ensureColorAccessibleOnWhite(rawIconColor);
  const msg = id => intl.formatMessage({ id });
  const optionArray = [
    mainRoutes.length > 0 && { options: mainRoutes, name: msg('route-page.main-routes') },
    specialRoutes.length > 0 && { options: specialRoutes, name: msg('route-page.special-routes') },
    futureOptions.length > 0 && { options: futureOptions, name: msg('route-page.future-routes') },
    config.showSimilarRoutesOnRouteDropDown &&
      !loadingSimilar &&
      similarRoutes.length > 0 && {
        options: similarRoutes,
        name: msg('route-page.similar-routes'),
      },
  ].filter(Boolean);

  const hasExtraPatternOptions =
    specialRoutes.length > 0 ||
    futureOptions.length > 0 ||
    (config.showSimilarRoutesOnRouteDropDown && !loadingSimilar && similarRoutes.length > 0);

  return (
    <div className={cx('route-pattern-select', className)}>
      <RoutePatternHeader
        origin={origin}
        destination={destination}
        iconColor={rawIconColor}
        canSwap={canSwapDirection}
        onSwap={canSwapDirection ? () => onSelectChange(otherPattern.code) : undefined}
      />
      {currentPattern && optionArray.length > 0 && hasExtraPatternOptions && (
        <RoutePatternSelect
          currentPattern={currentPattern}
          optionArray={optionArray}
          onSelectChange={onSelectChange}
          className={className}
          iconColor={iconColor}
          rawIconColor={rawIconColor}
        />
      )}
    </div>
  );
}

RoutePatternSelectContainer.propTypes = {
  className: PropTypes.string.isRequired,
  route: fragmentRefShape,
  onSelectChange: PropTypes.func.isRequired,
  gtfsId: PropTypes.string.isRequired,
};
