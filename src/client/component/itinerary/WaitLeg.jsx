import PropTypes from 'prop-types';
import { FormattedMessage, useIntl } from 'react-intl';
import { legShape, legTimeShape } from '../../utils/shapes';
import { durationToString } from '../../utils/timeUtils';
import LegPlaceHeader from './LegPlaceHeader';
import PlaceWithStopCode from './PlaceWithStopCode';
import LegDetails from './LegDetails';
import AddressPlace from './AddressPlace';
import LegCircleLineWithIcon from './LegCircleLineWithIcon';
import { PREFIX_STOPS } from '../../../shared/utils/path';
import { legTimeStr, getValidatedLegName, isCallAgencyLeg } from '../../utils/legUtils';
import { splitStringToAddressAndPlace } from '../../../shared/utils/otpStrings';
import { ViaLocationType } from '../../../shared/utils/constants';
import LegTimeColumn from './LegTimeColumn';
import LegRow from './LegRow';
import LegPlaceLink from './LegPlaceLink';

export default function WaitLeg({
  children,
  leg,
  start,
  waitTime,
  focusAction,
  index,
  icon,
  hasPreviousTransitLeg = false,
}) {
  const intl = useIntl();
  const legName = getValidatedLegName(leg.to.name, intl, true);
  const duration = durationToString(intl, waitTime);
  const [address, place] = splitStringToAddressAndPlace(legName);

  return (
    <LegRow
      srText={<FormattedMessage id="wait-amount-of-time" values={{ duration }} />}
      timeColumn={<LegTimeColumn time={legTimeStr(start)} />}
      circleLine={
        <LegCircleLineWithIcon
          modeClassName="wait"
          index={index}
          icon={icon}
          isNotFirstLeg
          hasPreviousTransitLeg={hasPreviousTransitLeg}
        />
      }
      className="wait"
    >
      <LegPlaceHeader target={legName} focusAction={focusAction}>
        <PlaceWithStopCode stopCode={children}>
          {isCallAgencyLeg(leg) ? (
            <AddressPlace address={address} place={place} />
          ) : (
            <LegPlaceLink
              to={`/${PREFIX_STOPS}/${leg.to.stop.gtfsId}`}
              isViaPoint={leg.from.viaLocationType === ViaLocationType.PassThrough}
            >
              {legName}
            </LegPlaceLink>
          )}
        </PlaceWithStopCode>
      </LegPlaceHeader>
      <LegDetails focusAction={focusAction}>
        <span aria-hidden="true">
          <FormattedMessage id="wait-amount-of-time" values={{ duration: `(${duration})` }} />
        </span>
      </LegDetails>
    </LegRow>
  );
}

WaitLeg.propTypes = {
  start: legTimeShape.isRequired,
  focusAction: PropTypes.func.isRequired,
  index: PropTypes.number.isRequired,
  children: PropTypes.node,
  waitTime: PropTypes.number.isRequired,
  leg: legShape.isRequired,
  icon: PropTypes.string,
  hasPreviousTransitLeg: PropTypes.bool,
};
