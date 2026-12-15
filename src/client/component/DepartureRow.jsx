import cx from 'classnames';
import { Link } from 'found';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { alertSeverityCompare, getAlertsForObject, isAlertValid } from '../utils/alertUtils';
import { addAnalyticsEvent } from '../../shared/utils/analyticsUtils';
import { ACCESSIBILITY_DISPLAY, getAccessibilityStatus } from '../utils/accessibilityUtils';
import { getHeadsignFromRouteLongName } from '../utils/legUtils';
import { getRouteMode } from '../utils/modeUtils';
import { capacityToTranslationId, getCapacity } from '../utils/occupancyUtil';
import { routePagePath, PREFIX_STOPS } from '../../shared/utils/path';
import { departureShape } from '../utils/shapes';
import { epochToTime } from '../utils/timeUtils';
import Icon from './Icon';
import IconBackground from './icon/IconBackground';
import PlatformNumber from './PlatformNumber';
import AccessibilityIcon from './itinerary/AccessibilityIcon';
import { useConfigContext } from '../hooks/ConfigContext';

/** Returns the icon props and screen reader flag for the most severe valid alert of the route. */
const getAlertIcon = (route, currentTime, config) => {
  const [alert] = getAlertsForObject(route)
    .filter(a => isAlertValid(a, currentTime))
    .sort(alertSeverityCompare);
  if (!alert) {
    return null;
  }
  if (alert.alertSeverityLevel === 'INFO') {
    return {
      img: 'icon_info',
      color: '#888',
      background: <IconBackground shape="circle" />,
      className: 'circle',
    };
  }
  return { img: 'icon_caution-white-excl-stroke', color: config.colors.caution };
};

export default function DepartureRow({
  departure,
  departureTime,
  currentTime,
  showPlatformCode = false,
  capacityColumn = false,
  canceled = false,
  className = '',
  onCapacityClick,
  isParentTabActive = true,
  platformUpdated = false,
}) {
  const config = useConfigContext();
  const intl = useIntl();
  const { trip, trip: { route } = {} } = departure;
  const mode = getRouteMode(route, config);
  const departureTimeMs = departureTime * 1000;
  const time = epochToTime(departureTimeMs, config);
  const timeDiffInMinutes = Math.floor((departureTime - currentTime) / 60);
  const alertIcon = getAlertIcon(route, currentTime, config);
  const headsign = departure.headsign || trip.tripHeadsign || getHeadsignFromRouteLongName(route);
  let shownTime;
  if (timeDiffInMinutes <= 0) {
    shownTime = intl.formatMessage({ id: 'arriving-soon', defaultMessage: 'Now' });
  } else if (timeDiffInMinutes > config.minutesToDepartureLimit) {
    shownTime = undefined;
  } else {
    shownTime = intl.formatMessage(
      { id: 'departure-time-in-minutes', defaultMessage: '{minutes} min' },
      { minutes: timeDiffInMinutes },
    );
  }
  const { shortName } = route;
  const lowerCaseShortName = shortName?.toLowerCase();
  const nameOrIcon =
    shortName?.length > 6 || !shortName?.length ? (
      <Icon className={mode} img={`icon_${mode}`} />
    ) : (
      shortName
    );

  // null means the feed gives no data at all, which differs from an explicit NO_INFORMATION
  const accessibilityStatus = trip.wheelchairAccessible
    ? getAccessibilityStatus(trip.wheelchairAccessible)
    : null;
  const capacity = getCapacity(config, trip.occupancy?.occupancyStatus, departureTimeMs);

  // The row's own click handler must not fire for the capacity icon
  const handleCapacityClick = e => {
    e.preventDefault();
    e.stopPropagation();
    onCapacityClick();
  };

  // The row link already announces the occupancy, so the icon is a mouse-only shortcut, not a nested control
  const renderCapacityIcon = size => (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <span className="capacity-icon-container" onClick={onCapacityClick && handleCapacityClick}>
      <Icon width={size} height={size} img={`icon_${capacity}`} color={config.colors.primary} />
    </span>
  );

  // The near-you list still shows occupancy in its own column
  const detailsCapacity = capacity && !capacityColumn;
  const hasDetailsLine = detailsCapacity || accessibilityStatus;

  const { platformCode } = departure.stop || {};
  // The base message already ends with a comma
  const ariaLabel = [
    intl.formatMessage(
      { id: 'departure-page-sr' },
      { shortName: lowerCaseShortName, destination: headsign, time },
    ),
    [
      platformCode && intl.formatMessage({ id: 'platform-num' }, { platformCode }),
      capacity && intl.formatMessage({ id: capacityToTranslationId(capacity) }),
      accessibilityStatus &&
        intl.formatMessage({ id: ACCESSIBILITY_DISPLAY[accessibilityStatus].levelMessageId }),
    ]
      .filter(Boolean)
      .join(', '),
  ]
    .filter(Boolean)
    .join(' ');

  const handleClick = () => {
    addAnalyticsEvent({ category: 'Stop', action: 'OpenRouteViewFromStop', name: 'RightNowTab' });
  };

  // A <tr> has no native link activation, so Enter triggers the click
  const handleKeyDown = e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.currentTarget.click();
    }
  };

  return (
    <Link
      as="tr"
      role="link"
      tabIndex={isParentTabActive ? 0 : -1}
      to={routePagePath(trip.pattern.route.gtfsId, PREFIX_STOPS, trip.pattern.code, trip.gtfsId)}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      aria-label={ariaLabel}
      className={cx(
        'departure-row',
        'clickable',
        mode,
        departure.bottomRow ? 'bottom' : '',
        { 'with-details': hasDetailsLine },
        className,
      )}
    >
      <td
        className={cx('route-number-container', {
          long: shortName && shortName.length <= 6 && shortName.length >= 5,
        })}
        style={{ backgroundColor: route.color ? `#${route.color}` : undefined }}
      >
        <div aria-hidden="true" className="route-number">
          {nameOrIcon}
        </div>
        {lowerCaseShortName && <span className="sr-only">{lowerCaseShortName}</span>}
        {alertIcon && (
          <>
            <Icon
              className={alertIcon.className}
              img={alertIcon.img}
              color={alertIcon.color}
              background={alertIcon.background}
            />
            <span className="sr-only">
              {intl.formatMessage({ id: 'disruptions-tab.sr-disruptions' })}
            </span>
          </>
        )}
      </td>
      <td className={cx('route-headsign', departure.bottomRow ? 'bottom' : '')}>
        <div className="headsign">
          {headsign} {departure.bottomRow}
        </div>
        {hasDetailsLine && (
          <div className="departure-details">
            {detailsCapacity && renderCapacityIcon(1)}
            {detailsCapacity && accessibilityStatus && (
              <span className="departure-details-bullet" aria-hidden="true" />
            )}
            {accessibilityStatus && (
              <span className="departure-accessibility" aria-hidden="true">
                <AccessibilityIcon status={accessibilityStatus} size="s" />
              </span>
            )}
          </div>
        )}
      </td>
      <td className="time-cell">
        {shownTime && (
          <span
            className={cx('route-arrival', { realtime: departure.realtime, canceled })}
            aria-hidden="true"
          >
            {shownTime}
          </span>
        )}
        <span
          className={cx('route-time', { realtime: departure.realtime, canceled })}
          aria-hidden="true"
        >
          {time}
        </span>
        <span className="sr-only">
          {intl.formatMessage(
            { id: 'departure-time-sr' },
            {
              when: shownTime,
              time,
              realTime: departure.realtime ? intl.formatMessage({ id: 'realtime' }) : '',
            },
          )}
        </span>
      </td>
      {showPlatformCode && (
        <td className="platform-cell">
          <div className={!platformCode ? 'platform-code empty' : 'platform-code'}>
            <PlatformNumber
              number={platformCode}
              short
              mode={mode}
              withText={false}
              updated={platformUpdated}
            />
          </div>
        </td>
      )}
      {capacity && capacityColumn && (
        // Use inline styles here for simplicity, some overrides make it impossible via the SASS-file
        <td className="capacity-cell" style={{ marginRight: '8px', color: config.colors.primary }}>
          {renderCapacityIcon(1.5)}
        </td>
      )}
    </Link>
  );
}

DepartureRow.propTypes = {
  departure: departureShape.isRequired,
  departureTime: PropTypes.number.isRequired,
  currentTime: PropTypes.number.isRequired,
  showPlatformCode: PropTypes.bool,
  capacityColumn: PropTypes.bool,
  canceled: PropTypes.bool,
  className: PropTypes.string,
  onCapacityClick: PropTypes.func,
  isParentTabActive: PropTypes.bool,
  platformUpdated: PropTypes.bool,
};
