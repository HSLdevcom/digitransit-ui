import { Fragment } from 'react';
import PropTypes from 'prop-types';
import { useLazyLoadQuery } from 'react-relay/hooks';
import FavouriteRouteContainer from '../../routepage/FavouriteRouteContainer';
import { PREFIX_TIMETABLE, routePagePath } from '../../../../shared/utils/path';
import PatternWithCancellations from './PatternWithCancellations';
import RouteBadgeGroup from './RouteBadgeGroup';
import DisruptionBadge from '../DisruptionBadge';
import { patternShape, routeShape } from '../../../utils/shapes';
import CanceledTripsForRouteQuery from '../queries/CanceledTripsForRouteQuery';

export default function CancellationContainer({ routeSummary, mode, dateTime }) {
  const {
    route: { shortName, gtfsId },
  } = routeSummary;
  const patternIds = routeSummary.patterns.map(({ pattern }) => pattern.code);
  const { patterns = [] } = useLazyLoadQuery(CanceledTripsForRouteQuery, {
    patternIds,
    runningTimeRanges: [{ start: dateTime, end: null }],
  });

  return (
    <div className="cancellation-container">
      <div className="cancellation-container--row">
        <div className="badges">
          <RouteBadgeGroup
            mode={mode}
            headsignGroupClassName={mode}
            routes={[
              {
                id: shortName,
                name: shortName,
                url: routePagePath(gtfsId, PREFIX_TIMETABLE),
                gtfsId,
              },
            ]}
          />
          <DisruptionBadge showIcon variant="WARNING" label="CANCELLATION" />
        </div>
        <FavouriteRouteContainer gtfsId={gtfsId} />
      </div>
      <div className="cancellation-container--row">
        <div className="cancellation-container__patterns--column">
          {patterns.filter(Boolean).map(pattern => (
            <Fragment key={`${shortName}-${pattern.code}`}>
              <PatternWithCancellations
                routeId={gtfsId}
                mode={mode}
                pattern={pattern}
                summarize={false}
              />
            </Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}

CancellationContainer.propTypes = {
  routeSummary: PropTypes.shape({
    route: routeShape.isRequired,
    patterns: PropTypes.arrayOf(PropTypes.shape({ pattern: patternShape.isRequired })).isRequired,
  }).isRequired,
  mode: PropTypes.string.isRequired,
  dateTime: PropTypes.string.isRequired,
};
