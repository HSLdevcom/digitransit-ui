import PropTypes from 'prop-types';
import cx from 'classnames';
import { FormattedMessage, useIntl } from 'react-intl';
import { useMatch } from 'found';
import { stopShape } from '../../utils/shapes';
import Icon from '../Icon';
import LegPlaceHeader from './LegPlaceHeader';
import PlaceWithStopCode from './PlaceWithStopCode';
import { parseLocation, PREFIX_STOPS } from '../../../shared/utils/path';
import { timeStr } from '../../utils/timeUtils';
import { getValidatedLegName } from '../../utils/legUtils';
import LegTimeColumn from './LegTimeColumn';
import LegRow from './LegRow';
import AddressPlace from './AddressPlace';
import LegPlaceLink from './LegPlaceLink';
import PlatformNumber from '../PlatformNumber';

/**
 * The end of the itinerary. When the destination is a stop (atStop) the row links to the stop.
 * When no walk precedes it (afterTransit), the pin is drawn below the transit leg's end circle.
 */
export default function EndLeg(props) {
  const match = useMatch();
  const intl = useIntl();
  const parsedAddress = parseLocation(match.params.to).address;
  const [address, place] = getValidatedLegName(props.to.name, intl, false).split(/, (.+)/);
  // Below check is needed for unit tests
  const [addressFromUrl, placeFromUrl] = !parsedAddress
    ? [address, place]
    : parsedAddress.split(/, (.+)/);
  const { stop } = props.to;
  const modeClassName = 'end';
  const time = timeStr(props.endTime);

  return (
    <LegRow
      srText={
        <FormattedMessage
          id="itinerary-details.end-leg"
          values={{ time, destination: props.to.name }}
        />
      }
      timeColumn={<LegTimeColumn time={time} />}
      circleLine={
        <div
          className={cx('leg-before', modeClassName, { 'after-transit': props.afterTransit })}
          aria-hidden="true"
        >
          {props.afterTransit && (
            <div className="leg-before-line end-connector walk default-dotted-line" />
          )}
          <div className={`leg-before-circle circle ${modeClassName}`} />
          <div className="itinerary-icon-container">
            <Icon img="icon_mapMarker" className="itinerary-icon to to-it" />
          </div>
        </div>
      }
      className={cx('to end', { 'after-transit': props.afterTransit })}
    >
      <LegPlaceHeader target={props.to.name} focusAction={props.focusAction}>
        {props.atStop ? (
          <div>
            <PlaceWithStopCode
              stopCode={
                <>
                  {props.children}
                  <PlatformNumber number={stop.platformCode} short mode={stop.vehicleMode || ''} />
                </>
              }
            >
              <LegPlaceLink to={`/${PREFIX_STOPS}/${stop.gtfsId}`}>{address}</LegPlaceLink>
            </PlaceWithStopCode>
            <div className="place" aria-hidden="true">
              {place || placeFromUrl}
            </div>
          </div>
        ) : (
          <AddressPlace
            address={!stop ? address : addressFromUrl}
            place={place || placeFromUrl}
            srHidden
          />
        )}
      </LegPlaceHeader>
    </LegRow>
  );
}

EndLeg.propTypes = {
  endTime: PropTypes.string.isRequired,
  to: stopShape.isRequired,
  focusAction: PropTypes.func.isRequired,
  atStop: PropTypes.bool,
  afterTransit: PropTypes.bool,
  children: PropTypes.node,
};
