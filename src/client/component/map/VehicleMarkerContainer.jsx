import PropTypes from 'prop-types';
import { useLayoutEffect } from 'react';
import { useRealTimeInformation } from '../../hooks/RealTimeInformationContext';
import { ExtendedRouteTypes } from '../../../shared/utils/constants';
import VehicleIcon from '../VehicleIcon';
import IconMarker from './IconMarker';
import { splitGtfsId } from '../../../shared/utils/gtfs';
import { useConfigContext } from '../../hooks/ConfigContext';

const MODES_WITH_ICONS = [
  'bus',
  'bus-express',
  'tram',
  'rail',
  'subway',
  'ferry',
  'speedtram',
  'replacement-bus',
];

function getVehicleIcon(mode, heading, vehicleNumber, color, useLargeIcon) {
  const modeOrDefault = MODES_WITH_ICONS.indexOf(mode) !== -1 ? mode : 'bus';

  return {
    element: (
      <VehicleIcon
        rotate={heading}
        mode={modeOrDefault}
        vehicleNumber={vehicleNumber}
        useLargeIcon={useLargeIcon}
        color={color}
      />
    ),
    className: `vehicle-icon ${modeOrDefault}`,
    // sizes match the svg sizes in map.scss; the large icon is drawn centered, so it needs no anchor
    iconSize: useLargeIcon ? [63, 63] : [18, 18],
    // the small icon is drawn slightly off center, see VehicleIcon
    ...(!useLargeIcon && { iconAnchor: [8, 8] }),
  };
}

export default function VehicleMarkerContainer({
  direction,
  headsign,
  pattern,
  topics,
  iconRoutes,
  useLargeIcon = true,
  mode,
}) {
  const config = useConfigContext();
  const { vehicles, actions } = useRealTimeInformation();

  // the provider selects the vehicles so that map clicks see the same ones
  // a view that sets the filter itself passes none of these
  const hasFilter = [direction, headsign, pattern, topics, mode].some(v => v !== undefined);
  useLayoutEffect(() => {
    if (hasFilter) {
      actions.setFilter({ direction, headsign, pattern, topics, mode });
    }
  }, [hasFilter, direction, headsign, pattern, topics, mode, actions]);
  useLayoutEffect(
    () => () => {
      if (hasFilter) {
        actions.setFilter(undefined);
      }
    },
    [hasFilter, actions],
  );

  return vehicles.map(message => {
    const { entityId: routeId } = splitGtfsId(message.route);
    const type = (iconRoutes ?? topics)?.find(
      t => t.shortName === message.shortName || t.route === routeId,
    )?.type;
    let vehicleMode;
    if (type === ExtendedRouteTypes.BusExpress) {
      vehicleMode = 'bus-express';
    } else if (type === ExtendedRouteTypes.SpeedTram) {
      vehicleMode = 'speedtram';
    } else if (
      type === ExtendedRouteTypes.ReplacementBus ||
      config.replacementBusRoutes?.includes(message.route)
    ) {
      vehicleMode = 'replacement-bus';
    } else {
      vehicleMode = message.mode;
    }
    const { feedId } = splitGtfsId(message.route);
    let vehicleNumber = message.shortName
      ? config.realTime[feedId].vehicleNumberParser(message.shortName)
      : routeId;
    // Fallback to a question mark if the vehicle number is too long to fit in the icon
    vehicleNumber = vehicleNumber.length > 5 ? '?' : vehicleNumber;
    return (
      <IconMarker
        // anchor and size are applied only when the Leaflet icon is created
        key={`${message.id}-${useLargeIcon}`}
        position={{ lat: message.lat, lon: message.long }}
        zIndexOffset={10000}
        icon={getVehicleIcon(
          vehicleMode,
          message.heading,
          vehicleNumber,
          message.color,
          useLargeIcon,
        )}
      />
    );
  });
}

VehicleMarkerContainer.propTypes = {
  headsign: PropTypes.string,
  direction: PropTypes.number,
  useLargeIcon: PropTypes.bool,
  mode: PropTypes.string,
  iconRoutes: PropTypes.arrayOf(PropTypes.shape({})),
};

export { getVehicleIcon };
