import PropTypes from 'prop-types';
import { FormattedMessage, useIntl } from 'react-intl';
import { legShape } from '../../utils/shapes';
import { displayDistance } from '../../../shared/utils/geo-utils';
import { durationToString } from '../../utils/timeUtils';
import { getFromLocalizedMode, getToLocalizedMode } from '../../utils/modeUtils';
import { useConfigContext } from '../../hooks/ConfigContext';
import LegDetails from './LegDetails';

const MESSAGE_IDS = {
  bicycle: {
    from: {
      withDuration: 'bicycle-walk-from-transit',
      noDuration: 'bicycle-walk-from-transit-no-duration',
    },
    to: {
      withDuration: 'bicycle-walk-to-transit',
      noDuration: 'bicycle-walk-to-transit-no-duration',
    },
  },
  car: {
    from: { noDuration: 'car-drive-from-transit-no-duration' },
    to: { noDuration: 'car-drive-to-transit-no-duration' },
  },
};

/** Text of the instruction for moving the bike or car between a transit stop and the leg. */
export function TransitConnectionMessage({ connectingLeg, direction, mode }) {
  const intl = useIntl();
  const config = useConfigContext();
  const ids = MESSAGE_IDS[mode][direction];
  const getLocalizedMode = direction === 'from' ? getFromLocalizedMode : getToLocalizedMode;
  const transportMode = getLocalizedMode(connectingLeg[direction].stop.vehicleMode, intl);

  return connectingLeg.boarding ? (
    <FormattedMessage id={ids.noDuration} values={{ transportMode }} />
  ) : (
    <FormattedMessage
      id={ids.withDuration}
      values={{
        transportMode,
        duration: durationToString(intl, connectingLeg.duration * 1000),
        distance: displayDistance(connectingLeg.distance, config, intl.formatNumber),
      }}
    />
  );
}

const messagePropTypes = {
  connectingLeg: legShape.isRequired,
  direction: PropTypes.oneOf(['from', 'to']).isRequired,
  mode: PropTypes.oneOf(['bicycle', 'car']).isRequired,
};

TransitConnectionMessage.propTypes = messagePropTypes;

/**
 * Instruction for moving the bike or car between a transit stop and the leg.
 * The connecting leg is either an actual walk leg or a synthetic boarding leg.
 * Screen readers get the instruction from the leg's sr-only summary.
 */
export default function TransitConnectionNote({
  connectingLeg,
  direction,
  mode,
  target,
  focusAction,
}) {
  return (
    <LegDetails target={target} focusAction={focusAction}>
      <span aria-hidden="true">
        <TransitConnectionMessage connectingLeg={connectingLeg} direction={direction} mode={mode} />
      </span>
    </LegDetails>
  );
}

TransitConnectionNote.propTypes = {
  ...messagePropTypes,
  target: PropTypes.string.isRequired,
  focusAction: PropTypes.func.isRequired,
};
