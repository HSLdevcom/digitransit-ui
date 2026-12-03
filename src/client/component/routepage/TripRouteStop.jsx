import PropTypes from 'prop-types';
import { FormattedMessage } from 'react-intl';
import Link from 'found/Link';
import cx from 'classnames';
import isEmpty from 'lodash/isEmpty';
import { alertShape, vehicleShape } from '../../utils/shapes';
import TripLink from './TripLink';
import FuzzyTripLink from './FuzzyTripLink';
import AddressRow from '../AddressRow';
import ServiceAlertIcon from '../ServiceAlertIcon';
import { fromStopTime } from './DepartureTime';
import { stopPagePath } from '../../../shared/utils/path';
import { getActiveAlertSeverityLevel } from '../../utils/alertUtils';
import { estimateItineraryDistance } from '../../../shared/utils/geo-utils';
import ZoneIcon from '../ZoneIcon';
import { getZoneLabel } from '../../utils/legUtils';
import getVehicleState from '../../utils/vehicleStateUtils';
import Icon from '../Icon';
import { ensureColorAccessibleOnWhite } from '../../../shared/utils/colorUtils';
import { splitGtfsId } from '../../../shared/utils/gtfs';
import {
  getServiceAvailability,
  getStopStatusFromStopData,
  STOP_STATUS_BADGE_IMGS,
} from '../../utils/stopStatusUtils';
import { useConfigContext } from '../../hooks/ConfigContext';
import StopAlertLink from './StopAlertLink';

const EMPTY_VEHICLES = [];

export default function TripRouteStop({
  className,
  color,
  currentTime,
  mode,
  stop,
  nextStop,
  nextCanceled = false,
  lone = false,
  stopPassed,
  stoptime,
  shortName,
  setHumanScrolling,
  keepTracking = false,
  first = false,
  last = false,
  prevStop,
  vehicles = EMPTY_VEHICLES,
  pattern,
  route,
  selectedVehicle,
}) {
  const config = useConfigContext();

  const getVehiclePatternLink = vehicle => {
    const maxDistance = vehicle.mode === 'rail' ? 100 : 50;
    const { realtimeDeparture, realtimeArrival, serviceDay } = stoptime;
    const arrivalTimeToStop = (serviceDay + realtimeArrival) * 1000;
    const departureTimeFromStop = (serviceDay + realtimeDeparture) * 1000;
    const vehicleTime = vehicle.timestamp * 1000;
    const distanceToStop = estimateItineraryDistance(stop, { lat: vehicle.lat, lon: vehicle.long });

    const vehicleState = getVehicleState(
      distanceToStop,
      maxDistance,
      vehicleTime,
      arrivalTimeToStop,
      departureTimeFromStop,
      first,
      last,
    );
    const { feedId } = splitGtfsId(vehicle.route);
    const vehicleWithParsedShortname = {
      ...vehicle,
      shortName:
        vehicle.shortName && config.realTime[feedId].vehicleNumberParser(vehicle.shortName),
    };
    const linkProps = {
      stopName: vehicleState === 'arriving' ? prevStop?.name : stop.name,
      nextStopName: vehicleState === 'arriving' ? stop?.name : nextStop?.name,
      mode,
      pattern,
      route,
      vehicleNumber: vehicleWithParsedShortname.shortName || shortName,
      selected: selectedVehicle?.id === vehicle.id,
      color: !stopPassed ? vehicle.color : '',
      setHumanScrolling,
      keepTracking,
      vehicleState,
    };
    return (
      <div className={cx('route-stop-now', vehicleState)} key={vehicle.id}>
        {vehicle.tripId ? (
          <TripLink
            key={vehicle.id}
            shortName={shortName}
            vehicle={vehicleWithParsedShortname}
            {...linkProps}
          />
        ) : (
          <FuzzyTripLink key={vehicle.id} vehicle={vehicleWithParsedShortname} {...linkProps} />
        )}
      </div>
    );
  };
  const stopStatus = getStopStatusFromStopData({
    stop,
    nowUnixTime: currentTime,
    showStopStatusMarkers: config.showStopStatusMarkers,
    ...(config.showStopStatusMarkers && getServiceAvailability(stop.firstDeparture, currentTime)),
  });
  const badgeImg = stopStatus && STOP_STATUS_BADGE_IMGS[stopStatus];
  const canceled = stoptime.realtimeState === 'CANCELED';
  // the line is dotted on either side of a canceled stop
  const dottedLine = (canceled && !lone) || nextCanceled;

  const vehicleLinks = vehicles.map(
    vehicle => vehicle.route === route && getVehiclePatternLink(vehicle),
  );
  return (
    <div className={cx('route-stop location-details_container', { passed: stopPassed }, className)}>
      {vehicleLinks}
      <div className={cx('route-stop-now_circleline', mode)}>
        {canceled && (
          <Icon
            img="icon_canceled-stop"
            viewBox="0 0 20 20"
            className="route-stop-status-badge canceled-badge"
          />
        )}
        {!canceled && badgeImg && <Icon img={badgeImg} className="route-stop-status-badge" />}
        {!canceled && !badgeImg && (
          <svg
            className={cx({ 'route-stop-replacement': stoptime.realtimeState === 'ADDED' })}
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            style={{ fill: !stopPassed ? color : null, stroke: !stopPassed ? color : null }}
          >
            <circle
              cx="8"
              cy="8"
              r="6"
              fill="white"
              stroke={(!stopPassed && color) || 'currentColor'}
              strokeWidth="4"
            />
            {stoptime.realtimeState === 'ADDED' && (
              // a replacement stop has a dot in the center
              <circle
                cx="8"
                cy="8"
                r="2"
                stroke="none"
                fill={(!stopPassed && color) || 'currentColor'}
              />
            )}
          </svg>
        )}
        <div
          className={cx('route-stop-now_line', mode, { canceled: dottedLine })}
          style={{ backgroundColor: !stopPassed && !dottedLine ? color : null }}
        />
      </div>
      <div className="route-stop-row_content-container">
        <Link as="button" type="button" to={stopPagePath(false, stop.gtfsId)}>
          <div>
            <div className="route-details-upper-row">
              <div className={`route-details_container ${mode}`}>
                <div
                  className="route-stop-name"
                  style={{ color: ensureColorAccessibleOnWhite(color) }}
                >
                  <span>{stop.name}</span>
                  {!config.showStopStatusMarkers && (
                    <ServiceAlertIcon
                      className="inline-icon"
                      severityLevel={getActiveAlertSeverityLevel(stop.alerts, currentTime)}
                    />
                  )}
                </div>
              </div>
              <div className="departure-times-container">
                <div className="route-stop-time">
                  {!isEmpty(stoptime) && fromStopTime(stoptime, currentTime, false)}
                </div>
              </div>
            </div>
            <div className="route-details-bottom-row">
              <AddressRow desc={stop.desc} code={stop.code} />
              {config.zones.stops && stop.zoneId ? (
                <ZoneIcon
                  className="itinerary-zone-icon"
                  zoneId={getZoneLabel(stop.zoneId, config)}
                  showUnknown={false}
                />
              ) : (
                <div className="itinerary-zone-icon" />
              )}
              {lone && (
                <span className="route-stop-skipped-label">
                  <FormattedMessage id="stop-skipped" />
                </span>
              )}
            </div>
          </div>
        </Link>
        <StopAlertLink
          alerts={stop.alerts}
          stopName={stop.name}
          currentTime={currentTime}
          pattern={pattern}
          route={route}
          className="route-stop-alert-link"
        />
      </div>
    </div>
  );
}

TripRouteStop.propTypes = {
  vehicles: PropTypes.arrayOf(vehicleShape),
  mode: PropTypes.string.isRequired,
  color: PropTypes.string,
  stopPassed: PropTypes.bool.isRequired,
  stop: PropTypes.shape({
    code: PropTypes.string,
    name: PropTypes.string,
    desc: PropTypes.string,
    gtfsId: PropTypes.string,
    alerts: PropTypes.arrayOf(alertShape),
    zoneId: PropTypes.string,
    firstDeparture: PropTypes.arrayOf(
      PropTypes.shape({ serviceDay: PropTypes.number, realtimeDeparture: PropTypes.number }),
    ),
  }).isRequired,
  nextStop: PropTypes.shape({ name: PropTypes.string }),
  nextCanceled: PropTypes.bool,
  lone: PropTypes.bool,
  prevStop: PropTypes.shape({ name: PropTypes.string }),
  stoptime: PropTypes.shape({
    realtimeDeparture: PropTypes.number,
    realtimeArrival: PropTypes.number,
    serviceDay: PropTypes.number,
    realtimeState: PropTypes.string,
  }).isRequired,
  currentTime: PropTypes.number.isRequired,
  pattern: PropTypes.string.isRequired,
  route: PropTypes.string.isRequired,
  className: PropTypes.string,
  selectedVehicle: vehicleShape,
  shortName: PropTypes.string,
  setHumanScrolling: PropTypes.func.isRequired,
  keepTracking: PropTypes.bool,
  first: PropTypes.bool,
  last: PropTypes.bool,
};
