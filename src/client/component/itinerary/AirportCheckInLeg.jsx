import PropTypes from 'prop-types';
import { FormattedMessage } from 'react-intl';
import { legShape, legTimeShape } from '../../utils/shapes';
import { legTimeStr } from '../../utils/legUtils';
import LegCircleLine from './LegCircleLine';
import LegRow from './LegRow';
import LegTimeColumn from './LegTimeColumn';
import Icon from '../Icon';
import ShowOnMapButton from './ShowOnMapButton';
import { stopPagePath } from '../../../shared/utils/path';
import LegPlaceLink from './LegPlaceLink';

export default function AirportCheckInLeg({ leg, start, focusAction, index, children }) {
  const modeClassName = 'airport-wait';
  const { name } = leg.from;
  return (
    <LegRow
      srText={legTimeStr(start)}
      timeColumn={<LegTimeColumn time={legTimeStr(start)} />}
      circleLine={<LegCircleLine index={index} modeClassName={modeClassName} />}
      className="airport-wait"
    >
      <div className="itinerary-leg-first-row">
        <div className="itinerary-leg-row">
          <LegPlaceLink to={stopPagePath(false, leg.from.stop.gtfsId)}>{name}</LegPlaceLink>
          <div className="stop-code-container">{children}</div>
        </div>
        <ShowOnMapButton target={name || ''} focusAction={focusAction} />
      </div>

      <div className="info-message">
        <Icon img="icon_info" />
        <FormattedMessage id="airport-check-in" values={{ agency: leg.agency?.name }} />
      </div>
      <div className="info-message">
        <Icon img="icon_info" />
        <FormattedMessage id="airport-security-check-go-to-gate" />
      </div>
    </LegRow>
  );
}

AirportCheckInLeg.propTypes = {
  leg: legShape.isRequired,
  start: legTimeShape.isRequired,
  focusAction: PropTypes.func.isRequired,
  index: PropTypes.number.isRequired,
  children: PropTypes.node,
};
