import cx from 'classnames';
import PropTypes from 'prop-types';
import Link from 'found/Link';
import { legTimeShape } from '../../utils/shapes';
import { legTimeStr } from '../../utils/legUtils';
import SrMessage from '../SrMessage';
import ZoneIcon from '../ZoneIcon';
import { isDotPathSegment, stopPagePath } from '../../../shared/utils/path';
import Icon from '../Icon';
import { splitGtfsId } from '../../../shared/utils/gtfs';
import { useConfigContext } from '../../hooks/ConfigContext';
import LegRow from './LegRow';

export default function IntermediateStopRow({
  placesCount = 0,
  color,
  mode,
  name,
  arrival,
  realTime = false,
  gtfsId,
  showCurrentZoneDelimiter = false,
  showZoneLimits = false,
  previousZoneId,
  currentZoneId,
  nextZoneId,
  isViaPoint = false,
  isCanceled = false,
  isLastPlace = false,
}) {
  const config = useConfigContext();
  const { feedIds, colors } = config;
  const modeClassName = mode.toLowerCase();
  const isDualZone = currentZoneId && (previousZoneId || nextZoneId);
  const isTripleZone = currentZoneId && previousZoneId && nextZoneId;

  const zoneNamesStyle = () => {
    if (placesCount === 1 && previousZoneId && currentZoneId && nextZoneId) {
      return { position: 'absolute', right: -3, top: '35%' };
    }
    return { position: 'relative' };
  };

  const zonesCircleStyle = () => {
    if (placesCount === 1 && previousZoneId && currentZoneId && nextZoneId) {
      return { position: 'absolute', right: -3, top: '35%' };
    }
    if (placesCount === 2 && !previousZoneId && !currentZoneId && !nextZoneId) {
      return { position: 'absolute', right: -3, top: '6px' };
    }
    if (placesCount === 1 && !nextZoneId && isDualZone) {
      return { position: 'absolute', right: -3, bottom: 2 };
    }
    if (placesCount === 1 && !nextZoneId) {
      return { position: 'absolute', right: -3, top: '5px' };
    }
    if (currentZoneId && previousZoneId) {
      return { position: 'absolute', right: -3, bottom: 2 };
    }
    return { position: 'absolute', right: -3, top: '-1px', bottom: 'unset' };
  };

  const stationNameStyle = () => {
    if (placesCount === 2 && !previousZoneId && !currentZoneId && !nextZoneId) {
      return { paddingTop: '5px', paddingBottom: '15px' };
    }
    if (placesCount === 1 && !isDualZone) {
      return { paddingTop: '5px', paddingBottom: '14px' };
    }
    if (isDualZone) {
      return { paddingTop: '0', paddingBottom: '14px' };
    }
    return { paddingTop: '0', paddingBottom: '22px' };
  };

  const canLink = !isDotPathSegment(gtfsId);
  const stopContent = (
    <div className="itinerary-leg-row-intermediate" style={stationNameStyle()}>
      <div className="itinerary-intermediate-stop-name">
        <span className={cx({ realtime: realTime })}>
          <span className={cx({ canceled: isCanceled })}>{legTimeStr(arrival)}</span>
        </span>
        {realTime && <SrMessage id="realtime" />}
        {` ${name}`}
      </div>
      {isViaPoint && <Icon img="icon_mapMarker" className="itinerary-mapmarker-icon" />}
      {canLink && (
        <Icon
          img="icon_arrow-collapse--right"
          className="itinerary-arrow-icon"
          color={colors.primary}
        />
      )}
    </div>
  );

  return (
    <LegRow
      rowClassName={
        showZoneLimits
          ? {
              'zone-dual': isDualZone && !isTripleZone,
              'zone-triple': isTripleZone,
              'zone-previous': currentZoneId && previousZoneId,
              'zone-single-stop': placesCount === 1,
            }
          : null
      }
      timeColumn={
        <div className="itinerary-time-column">
          {showZoneLimits &&
            currentZoneId &&
            gtfsId &&
            !isDotPathSegment(gtfsId) &&
            feedIds.includes(splitGtfsId(gtfsId).feedId) && (
              <div className="time-column-zone-icons-container intermediate-leg">
                {previousZoneId && <ZoneIcon zoneId={previousZoneId} />}
                <ZoneIcon
                  zoneId={currentZoneId}
                  className={cx({
                    'zone-delimiter': showCurrentZoneDelimiter || (previousZoneId && currentZoneId),
                  })}
                  showUnknown
                />
                {nextZoneId && (
                  <ZoneIcon zoneId={nextZoneId} className="zone-delimiter" showUnknown />
                )}
              </div>
            )}
        </div>
      }
      circleLine={
        <div className={`leg-before ${modeClassName}`}>
          <div
            style={zonesCircleStyle()}
            className={`leg-before-circle circle-fill ${modeClassName}`}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width={28}
              height={28}
              style={{ fill: '#fff', stroke: color }}
            >
              <circle strokeWidth="3" width={28} cx={11} cy={10} r={4} />
            </svg>
          </div>
          <div style={{ color }} className={`leg-before-line ${modeClassName}`} />
          {isLastPlace && (
            <div className={`leg-before-circle circle ${modeClassName}`}>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width={28}
                height={28}
                style={{ fill: '#fff' }}
              >
                <circle strokeWidth="4" width={28} cx={11} cy={10} r={6} />
              </svg>
            </div>
          )}
        </div>
      }
      style={zoneNamesStyle()}
      className={`intermediate ${modeClassName}`}
    >
      {canLink ? (
        <Link
          onClick={e => {
            e.stopPropagation();
          }}
          to={stopPagePath(false, gtfsId)}
        >
          {stopContent}
        </Link>
      ) : (
        stopContent
      )}
    </LegRow>
  );
}

IntermediateStopRow.propTypes = {
  placesCount: PropTypes.number,
  name: PropTypes.string.isRequired,
  arrival: legTimeShape.isRequired,
  realTime: PropTypes.bool,
  mode: PropTypes.string.isRequired,
  color: PropTypes.string,
  showCurrentZoneDelimiter: PropTypes.bool,
  showZoneLimits: PropTypes.bool,
  previousZoneId: PropTypes.string,
  currentZoneId: PropTypes.string,
  nextZoneId: PropTypes.string,
  isViaPoint: PropTypes.bool,
  isLastPlace: PropTypes.bool,
  gtfsId: PropTypes.string,
  isCanceled: PropTypes.bool,
};
