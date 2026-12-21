import PropTypes from 'prop-types';
import { useContext } from 'react';
import { ReactRelayContext } from 'react-relay';
import { FormattedMessage, useIntl } from 'react-intl';
import cx from 'classnames';
import { legShape } from '../../utils/shapes';
import {
  legTimeStr,
  legDestination,
  legPlaceAddress,
  rentalNetworkId,
  viaAwareDestination,
} from '../../utils/legUtils';
import LegPlaceHeader from './LegPlaceHeader';
import LegDetails from './LegDetails';
import { displayDistance } from '../../../shared/utils/geo-utils';
import { durationToString } from '../../utils/timeUtils';
import LegCircleLine from './LegCircleLine';
import LegTimeColumn from './LegTimeColumn';
import LegRow from './LegRow';
import LegCircleLineLong from './LegCircleLineLong';
import { stopPagePath } from '../../../shared/utils/path';
import {
  getRentalNetworkConfig,
  RentalNetworkType,
} from '../../../shared/utils/vehicleRentalUtils';
import LegCircleLineWithIcon from './LegCircleLineWithIcon';
import VehicleRentalLeg from './VehicleRentalLeg';
import { getSettings } from '../../utils/planParamUtil';
import StopCode from '../StopCode';
import PlatformNumber from '../PlatformNumber';
import useNearestScooters from './useNearestScooters';
import { useConfigContext } from '../../hooks/ConfigContext';
import { useItineraryLiveData } from './ItineraryLiveDataContext';
import LegPlaceLink from './LegPlaceLink';
import AddressPlace from './AddressPlace';
import TransitConnectionNote, { TransitConnectionMessage } from './TransitConnectionNote';
import ScooterSettingsPrompt from './ScooterSettingsPrompt';

const rentedModes = { BICYCLE: 'CITYBIKE', WALK: 'CITYBIKE_WALK' };

function getStopsMessageId(isWalking, isScooter) {
  if (isWalking) {
    return isScooter ? 'scooterwalk-distance-duration' : 'cyclewalk-distance-duration';
  }
  return isScooter ? 'scooter-distance-duration' : 'cycle-distance-duration';
}

/** Mode of the leg, the css class of its mode and whether the bicycle is walked. */
function getLegModeInfo(leg) {
  const isWalking = leg.mode === 'WALK' || leg.mode === 'BICYCLE_WALK';
  const mode = (leg.rentedBike && rentedModes[leg.mode]) || leg.mode;
  let modeClassName = 'bicycle';
  if (leg.rentedBike) {
    modeClassName = 'citybike';
  } else if (isWalking) {
    modeClassName = leg.mode.toLowerCase();
  }
  return { isWalking, mode, modeClassName };
}

export default function BicycleLeg({
  focusAction,
  focusEnd,
  index,
  leg,
  focusToLeg,
  bicycleWalkLeg,
  openSettings,
  nextLegMode,
  nextLeg,
}) {
  const config = useConfigContext();
  const liveData = useItineraryLiveData();
  const intl = useIntl();
  const relayEnvironment = useContext(ReactRelayContext)?.environment;
  const distance = displayDistance(leg.distance, config, intl.formatNumber);
  const duration = durationToString(intl, leg.duration * 1000);
  const time = legTimeStr(leg.start);
  const { isWalking, mode, modeClassName } = getLegModeInfo(leg);
  const [address, place] = legPlaceAddress(intl, leg);
  const rentalVehicleNetwork = rentalNetworkId(leg.from);
  const networkConfig =
    leg.rentedBike && rentalVehicleNetwork && getRentalNetworkConfig(rentalVehicleNetwork, config);
  const isScooter = networkConfig?.type === RentalNetworkType.Scooter;
  const settings = getSettings(config);
  const scooterSettingsOn = settings.scooterNetworks?.length > 0;
  const nearestScooters = useNearestScooters(
    relayEnvironment,
    leg.from,
    rentalVehicleNetwork,
    isScooter && liveData && Boolean(relayEnvironment),
  );

  const stopsDescription = (
    <FormattedMessage
      id={getStopsMessageId(isWalking, isScooter)}
      values={{ distance, duration }}
    />
  );

  const circleLineProps = { index, viaType: leg.from.viaLocationType, isStop: !!leg.from.stop };

  const getCircleLine = () => {
    if (isScooter) {
      return (
        <LegCircleLineWithIcon
          {...circleLineProps}
          modeClassName={mode.toLowerCase()}
          icon="icon_scooter_rider"
          appendClass={scooterSettingsOn ? 'scooter' : 'settings'}
          style={{ '--scooter-amount': `${nearestScooters.length}%` }}
        />
      );
    }
    if (bicycleWalkLeg) {
      return (
        <LegCircleLineLong
          {...circleLineProps}
          modeClassName={modeClassName}
          boardingLeg={bicycleWalkLeg}
        />
      );
    }
    if (mode === 'BICYCLE') {
      return <LegCircleLineWithIcon {...circleLineProps} modeClassName={modeClassName} />;
    }
    return <LegCircleLine {...circleLineProps} modeClassName={modeClassName} />;
  };

  // Stops where the bicycle is walked from and to when the leg is next to a transit leg
  const boardingStop = bicycleWalkLeg?.from.stop;
  const alightingStop = bicycleWalkLeg?.to.stop;
  const fromStop = leg.from.stop || boardingStop;
  const origin =
    boardingStop && !bicycleWalkLeg.from.viaLocationType ? bicycleWalkLeg.from.name : address;
  const destination = alightingStop ? bicycleWalkLeg.to.name : leg.to.name;
  const startsFromPlace = index === 0 || !!boardingStop || !!leg.from.viaLocationType;

  const srDescription = (
    <>
      {boardingStop && (
        <>
          <TransitConnectionMessage
            connectingLeg={bicycleWalkLeg}
            mode="bicycle"
            direction="from"
          />
          .{' '}
        </>
      )}
      {leg.rentedBike && (
        <>
          <FormattedMessage
            id={isScooter ? 'rent-e-scooter-at' : 'rent-cycle-at'}
            values={{ station: leg.from.name }}
          />
          .{' '}
        </>
      )}
      {isWalking && <>{stopsDescription}. </>}
      <FormattedMessage
        id={isScooter ? 'itinerary-details.scooter-leg' : 'itinerary-details.biking-leg'}
        values={{
          time,
          distance,
          origin: isScooter ? intl.formatMessage({ id: 'from-scooter-location' }) : origin,
          duration,
          ...viaAwareDestination(
            intl,
            legDestination(intl, leg, bicycleWalkLeg?.to),
            destination,
            nextLeg,
          ),
        }}
      />
      {alightingStop && (
        <>
          .{' '}
          <TransitConnectionMessage connectingLeg={bicycleWalkLeg} mode="bicycle" direction="to" />
        </>
      )}
    </>
  );

  return (
    <LegRow
      srText={srDescription}
      timeColumn={<LegTimeColumn time={time} />}
      circleLine={getCircleLine()}
      className={cx({ start: index === 0 }, mode.toLowerCase())}
    >
      {(!startsFromPlace || leg.from.viaLocationType) && <div className="divider" />}
      {startsFromPlace ? (
        <LegPlaceHeader noSeparator target={leg.from.name} focusAction={focusAction}>
          <AddressPlace
            address={
              fromStop ? (
                <LegPlaceLink to={stopPagePath(false, fromStop.gtfsId)} isViaPoint={leg.isViaPoint}>
                  {origin}
                </LegPlaceLink>
              ) : (
                address
              )
            }
            place={place}
            srHidden={!fromStop}
            details={
              boardingStop?.code && (
                <>
                  <StopCode code={boardingStop.code} />
                  <PlatformNumber
                    number={boardingStop.platformCode}
                    short
                    mode={boardingStop.vehicleMode}
                  />
                </>
              )
            }
          />
        </LegPlaceHeader>
      ) : (
        <VehicleRentalLeg
          stationName={leg.from.name}
          isScooter={isScooter}
          vehicleRentalStation={leg.from.vehicleRentalStation}
          rentalVehicle={leg.from.rentalVehicle}
          nearestScooters={nearestScooters}
          focusAction={focusAction}
        />
      )}
      {boardingStop && (
        <TransitConnectionNote
          connectingLeg={bicycleWalkLeg}
          mode="bicycle"
          direction="from"
          target={leg.from.name}
          focusAction={focusAction}
        />
      )}
      {isScooter && !scooterSettingsOn && liveData && (
        <ScooterSettingsPrompt focusToLeg={focusToLeg} openSettings={openSettings} />
      )}
      <LegDetails
        ariaLabelId="itinerary-list-row.clickable-area-description"
        focusAction={focusToLeg}
      >
        <span aria-hidden="true">{stopsDescription}</span>
      </LegDetails>
      {alightingStop && (
        <TransitConnectionNote
          connectingLeg={bicycleWalkLeg}
          mode="bicycle"
          direction="to"
          target={leg.to.name}
          focusAction={focusEnd}
        />
      )}
      {isScooter && (
        <VehicleRentalLeg
          stationName={leg.from.name}
          isScooter={isScooter}
          vehicleRentalStation={leg.from.vehicleRentalStation}
          returnBike
          rentalVehicle={leg.from.rentalVehicle}
          nextLegMode={nextLegMode}
          focusAction={focusEnd}
        />
      )}
    </LegRow>
  );
}

BicycleLeg.propTypes = {
  leg: legShape.isRequired,
  bicycleWalkLeg: legShape,
  index: PropTypes.number.isRequired,
  focusAction: PropTypes.func.isRequired,
  focusEnd: PropTypes.func,
  focusToLeg: PropTypes.func.isRequired,
  openSettings: PropTypes.func.isRequired,
  nextLegMode: PropTypes.string,
  nextLeg: legShape,
};
