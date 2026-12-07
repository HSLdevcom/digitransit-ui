import PropTypes from 'prop-types';
import { FormattedMessage } from 'react-intl';
import { legShape, legTimeShape } from '../../utils/shapes';
import { legTimeStr } from '../../utils/legUtils';
import LegCircleLine from './LegCircleLine';
import LegRow from './LegRow';
import LegTimeColumn from './LegTimeColumn';
import Icon from '../Icon';
import LegPlaceHeader from './LegPlaceHeader';
import PlaceWithStopCode from './PlaceWithStopCode';
import { stopPagePath } from '../../../shared/utils/path';
import LegPlaceLink from './LegPlaceLink';

/**
 * Airport instructions before (check-in) or after (collect luggage) a flight.
 * The departure variant describes leg.from, the arrival variant leg.to.
 */
export default function AirportLeg({ leg, time, arrival = false, focusAction, index, children }) {
  const modeClassName = 'airport-wait';
  const place = arrival ? leg.to : leg.from;
  const { name } = place;
  return (
    <LegRow
      srText={legTimeStr(time)}
      timeColumn={<LegTimeColumn time={legTimeStr(time)} />}
      circleLine={<LegCircleLine index={index} modeClassName={modeClassName} />}
      className={modeClassName}
    >
      <LegPlaceHeader target={name} focusAction={focusAction}>
        <PlaceWithStopCode stopCode={children}>
          <LegPlaceLink to={stopPagePath(false, place.stop.gtfsId)}>{name}</LegPlaceLink>
        </PlaceWithStopCode>
      </LegPlaceHeader>

      <div className="info-message">
        <Icon img="icon_info" />
        {arrival ? (
          <FormattedMessage id="airport-collect-luggage" />
        ) : (
          <FormattedMessage id="airport-check-in" values={{ agency: leg.agency?.name }} />
        )}
      </div>
      {!arrival && (
        <div className="info-message">
          <Icon img="icon_info" />
          <FormattedMessage id="airport-security-check-go-to-gate" />
        </div>
      )}
    </LegRow>
  );
}

AirportLeg.propTypes = {
  leg: legShape.isRequired,
  time: legTimeShape.isRequired,
  arrival: PropTypes.bool,
  focusAction: PropTypes.func.isRequired,
  index: PropTypes.number.isRequired,
  children: PropTypes.node,
};
