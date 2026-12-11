import PropTypes from 'prop-types';
import { FormattedMessage, useIntl } from 'react-intl';
import { legShape } from '../../utils/shapes';
import Icon from '../Icon';
import LegPlaceHeader from './LegPlaceHeader';
import LegDetails from './LegDetails';
import AddressPlace from './AddressPlace';
import LegCircleLineWithIcon from './LegCircleLineWithIcon';
import LegTimeColumn from './LegTimeColumn';
import LegRow from './LegRow';
import { legSummaryValues, legPlaceAddress, viaAwareDestination } from '../../utils/legUtils';
import LegCircleLineLong from './LegCircleLineLong';
import { useConfigContext } from '../../hooks/ConfigContext';
import LegArrowIcon from './LegArrowIcon';
import TransitConnectionNote, { TransitConnectionMessage } from './TransitConnectionNote';

export default function CarLeg({
  leg,
  index,
  focusAction,
  focusToLeg,
  children,
  carBoardingLeg,
  nextLeg,
}) {
  const intl = useIntl();
  const config = useConfigContext();
  const summary = legSummaryValues(intl, config, leg);
  const { time, distance, duration } = summary;
  const firstLegClassName = index === 0 ? 'first' : '';
  const modeClassName = 'car';

  const circleLine = carBoardingLeg ? (
    <LegCircleLineLong
      index={index}
      modeClassName={modeClassName}
      boardingLeg={carBoardingLeg}
      viaType={leg.from.viaLocationType}
    />
  ) : (
    <LegCircleLineWithIcon
      index={index}
      modeClassName={modeClassName}
      icon="icon_car"
      viaType={leg.from.viaLocationType}
    />
  );

  const [address, place] = legPlaceAddress(intl, leg);
  const values = {
    ...summary,
    origin: leg.from.viaLocationType && leg.viaAddress ? leg.viaAddress : summary.origin,
    ...viaAwareDestination(intl, summary.to, summary.destination, nextLeg),
  };

  return (
    <LegRow
      srText={
        <>
          {carBoardingLeg?.from.stop && (
            <>
              <TransitConnectionMessage
                connectingLeg={carBoardingLeg}
                mode="car"
                direction="from"
              />
              .{' '}
            </>
          )}
          <FormattedMessage id="itinerary-details.car-leg" values={values} />
          {carBoardingLeg?.to.stop && (
            <>
              .{' '}
              <TransitConnectionMessage connectingLeg={carBoardingLeg} mode="car" direction="to" />
            </>
          )}
        </>
      }
      timeColumn={<LegTimeColumn time={time} />}
      circleLine={circleLine}
      className={`${firstLegClassName} ${leg.mode.toLowerCase()}`}
    >
      <LegPlaceHeader noSeparator={index === 0} target={leg.from.name} focusAction={focusAction}>
        <AddressPlace address={address} place={place} srHidden>
          {leg.isViaPoint && <Icon img="icon_mapMarker" className="itinerary-mapmarker-icon" />}
          {leg.from.stop && <LegArrowIcon />}
        </AddressPlace>
        <div>{children}</div>
      </LegPlaceHeader>
      {carBoardingLeg?.from.stop && (
        <TransitConnectionNote
          connectingLeg={carBoardingLeg}
          mode="car"
          direction="from"
          target={leg.from.name}
          focusAction={focusAction}
        />
      )}
      <LegDetails target={leg.from.name} focusAction={focusToLeg}>
        <span aria-hidden="true">
          <FormattedMessage
            id={
              config.hideCarSuggestionDuration
                ? 'car-distance-no-duration'
                : 'car-distance-duration'
            }
            values={{ distance, duration }}
          />
        </span>
      </LegDetails>
      {carBoardingLeg?.to.stop && (
        <TransitConnectionNote
          connectingLeg={carBoardingLeg}
          mode="car"
          direction="to"
          target={leg.from.name}
          focusAction={focusAction}
        />
      )}
    </LegRow>
  );
}

CarLeg.propTypes = {
  leg: legShape.isRequired,
  index: PropTypes.number.isRequired,
  focusAction: PropTypes.func.isRequired,
  focusToLeg: PropTypes.func.isRequired,
  children: PropTypes.node,
  carBoardingLeg: legShape,
  nextLeg: legShape,
};
