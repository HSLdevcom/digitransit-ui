import PropTypes from 'prop-types';
import { FormattedMessage } from 'react-intl';
import { legShape } from '../../utils/shapes';
import { legTimeStr } from '../../utils/legUtils';
import Icon from '../Icon';
import LegCircleLine from './LegCircleLine';
import LegRow from './LegRow';
import LegTimeColumn from './LegTimeColumn';
import LegPlaceHeader from './LegPlaceHeader';
import PlaceWithStopCode from './PlaceWithStopCode';
import { stopPagePath } from '../../../shared/utils/path';
import LegPlaceLink from './LegPlaceLink';

export default function AirportCollectLuggageLeg({ index, leg, focusAction, children }) {
  const modeClassName = 'airport-wait';
  const { name } = leg.to;
  return (
    <LegRow
      srText={legTimeStr(leg.end)}
      timeColumn={<LegTimeColumn time={legTimeStr(leg.end)} />}
      circleLine={<LegCircleLine index={index} modeClassName={modeClassName} />}
      className="airport-wait"
    >
      <LegPlaceHeader target={name} focusAction={focusAction}>
        <PlaceWithStopCode stopCode={children}>
          <LegPlaceLink to={stopPagePath(false, leg.to.stop.gtfsId)}>{name}</LegPlaceLink>
        </PlaceWithStopCode>
      </LegPlaceHeader>

      <div className="info-message">
        <Icon img="icon_info" />
        <FormattedMessage id="airport-collect-luggage" />
      </div>
    </LegRow>
  );
}

AirportCollectLuggageLeg.propTypes = {
  index: PropTypes.number.isRequired,
  leg: legShape.isRequired,
  focusAction: PropTypes.func.isRequired,
  children: PropTypes.node,
};
