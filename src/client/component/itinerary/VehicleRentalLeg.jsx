import { FormattedMessage, useIntl } from 'react-intl';
import Link from 'found/Link';
import PropTypes from 'prop-types';
import cx from 'classnames';

import { vehicleRentalStationShape, rentalVehicleShape } from '../../utils/shapes';
import {
  BIKEAVL_UNKNOWN,
  getVehicleCapacity,
  getRentalNetworkConfig,
  getRentalNetworkIcon,
  hasVehicleRentalCode,
} from '../../../shared/utils/vehicleRentalUtils';
import { useBreakpoint } from '../../hooks/BreakpointContext';
import Icon from '../Icon';
import LegPlaceHeader from './LegPlaceHeader';
import { isDotPathSegment, PREFIX_BIKESTATIONS } from '../../../shared/utils/path';
import {
  getVehicleAvailabilityTextColor,
  getVehicleAvailabilityIndicatorColor,
} from '../../utils/legUtils';
import ScooterLinkContainer from './ScooterLinkContainer';
import IconBadge from '../icon/IconBadge';
import { useConfigContext } from '../../hooks/ConfigContext';
import { splitGtfsId } from '../../../shared/utils/gtfs';
import { useItineraryLiveData } from './ItineraryLiveDataContext';

export default function VehicleRentalLeg({
  stationName,
  isScooter = false,
  vehicleRentalStation,
  returnBike = false,
  rentalVehicle,
  nextLegMode,
  nearestScooters = [],
  focusAction,
}) {
  const breakpoint = useBreakpoint();
  const intl = useIntl();
  const config = useConfigContext();
  const liveData = useItineraryLiveData();
  const { locale } = intl;

  if (!vehicleRentalStation && !isScooter) {
    return null;
  }

  const network =
    vehicleRentalStation?.rentalNetwork.networkId || rentalVehicle?.rentalNetwork.networkId;

  const rentMessageId = isScooter ? 'rent-e-scooter-at' : 'rent-cycle-at';
  const returnMessageId = isScooter ? 'return-e-scooter-to' : 'return-cycle-to';
  const id = returnBike ? returnMessageId : rentMessageId;

  const networkConfig = getRentalNetworkConfig(network, config);
  const vehicleIcon = getRentalNetworkIcon(networkConfig);

  const availableVehicles = vehicleRentalStation?.availableVehicles?.total;
  const hasVehicleAvailability = typeof availableVehicles === 'number';
  const availabilityIndicatorColor = hasVehicleAvailability
    ? getVehicleAvailabilityIndicatorColor(availableVehicles, config)
    : null;

  const availabilityTextColor = hasVehicleAvailability
    ? getVehicleAvailabilityTextColor(availableVehicles, config)
    : null;

  const mobileReturn = breakpoint === 'small' && returnBike;

  const vehicleCapacity = vehicleRentalStation
    ? getVehicleCapacity(config, vehicleRentalStation?.rentalNetwork.networkId)
    : null;

  const rentalStationLink = `/${PREFIX_BIKESTATIONS}/${encodeURIComponent(
    vehicleRentalStation?.stationId,
  )}`;
  const canLinkToStation = !isDotPathSegment(vehicleRentalStation?.stationId);

  const header = (
    <div
      className={cx(
        'itinerary-leg-row-with-link',
        !focusAction && (!isScooter || !returnBike) && 'withPadding',
      )}
    >
      <span
        className={cx('leg-header', returnBike && isScooter && 'scooter-return')}
        aria-hidden={isScooter} // scooter screen reader message is already defined elsewhere
      >
        <FormattedMessage id={id} />
      </span>
    </div>
  );

  return (
    <>
      {(!isScooter || nextLegMode !== 'WALK') &&
        (focusAction ? (
          <LegPlaceHeader noSeparator target={stationName} focusAction={focusAction}>
            {header}
          </LegPlaceHeader>
        ) : (
          header
        ))}

      {vehicleRentalStation && (
        <div className="itinerary-transit-leg-route-with-link">
          <div className="itinerary-with-link">
            <div
              className={cx('citybike-icon', { small: mobileReturn }, isScooter && 'scooter-icon')}
            >
              <Icon
                img={vehicleIcon}
                width={1.655}
                height={1.655}
                foreground={
                  <IconBadge
                    badgeText={
                      hasVehicleAvailability && vehicleCapacity !== BIKEAVL_UNKNOWN && !returnBike
                        ? availableVehicles
                        : ''
                    }
                    badgeFill={returnBike ? null : availabilityIndicatorColor}
                    textFill={returnBike ? null : availabilityTextColor}
                  />
                }
              />
            </div>

            <div className="itinerary-with-link-text-container">
              <span className={cx('headsign', isScooter && 'scooter-headsign')}>
                {canLinkToStation ? (
                  <Link style={{ textDecoration: 'none', color: 'black' }} to={rentalStationLink}>
                    {stationName}
                  </Link>
                ) : (
                  stationName
                )}
              </span>

              <span className="citybike-station-text">
                {intl.formatMessage({ id: 'citybike-station-no-id' })}
                {hasVehicleRentalCode(vehicleRentalStation.stationId) && (
                  <span className="itinerary-stop-code">
                    {splitGtfsId(vehicleRentalStation.stationId).entityId}
                  </span>
                )}
              </span>
            </div>
          </div>

          {canLinkToStation && (
            <div className="link-to-stop">
              <Link to={rentalStationLink}>
                <Icon img="icon_arrow-collapse--right" height={1.3} width={1.3} />
              </Link>
            </div>
          )}
        </div>
      )}

      {rentalVehicle && !returnBike && isScooter && liveData && (
        <ScooterLinkContainer
          rentalVehicle={rentalVehicle}
          language={locale}
          mobileReturn={mobileReturn}
        />
      )}

      {liveData &&
        !returnBike &&
        isScooter &&
        nearestScooters.map(nearestScooter => (
          <ScooterLinkContainer
            key={`nearestScooter-${nearestScooter.node.place.vehicleId}`}
            rentalVehicle={nearestScooter.node.place}
            language={locale}
            mobileReturn={mobileReturn}
          />
        ))}
    </>
  );
}

VehicleRentalLeg.propTypes = {
  vehicleRentalStation: vehicleRentalStationShape,
  stationName: PropTypes.string,
  isScooter: PropTypes.bool,
  returnBike: PropTypes.bool,
  rentalVehicle: rentalVehicleShape,
  nextLegMode: PropTypes.string,
  nearestScooters: PropTypes.arrayOf(rentalVehicleShape),
  /** Adds a button that focuses the map on the station or vehicle. */
  focusAction: PropTypes.func,
};
