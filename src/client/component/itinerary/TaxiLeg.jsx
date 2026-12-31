import PropTypes from 'prop-types';
import { FormattedMessage, useIntl } from 'react-intl';
import cx from 'classnames';
import { legShape } from '../../utils/shapes';
import LegPlaceHeader from './LegPlaceHeader';
import { useConfigContext } from '../../hooks/ConfigContext';
import LegCircleLineWithIcon from './LegCircleLineWithIcon';
import { legSummaryValues, legPlaceAddress } from '../../utils/legUtils';
import TaxiLinkContainer from './TaxiLinkContainer';
import LegCircleLine from './LegCircleLine';
import LegTimeColumn from './LegTimeColumn';
import LegRow from './LegRow';
import LegArrowIcon from './LegArrowIcon';
import AddressPlace from './AddressPlace';
import LegDetails from './LegDetails';
import { useItineraryLiveData } from './ItineraryLiveDataContext';
import { isSafeExternalUrl } from '../ExternalLink';

// Other taxi operators to offer besides the leg's own. Each needs a `name`.
// Empty for now; the leg line grows to match the number of operators.
const ALTERNATIVE_OPERATORS = [];

const LINK_CONTAINER_HEIGHT = 41;
const LINK_CONTAINER_MARGIN = 8;
// Share of the extra height added to the top part of the vertical leg line
const TOP_RATIO = 0.6;

/**
 * Extends the leg line by the space the alternative operator links take.
 */
function getLegLineStyle(operatorCount) {
  const addedPixels = operatorCount * (LINK_CONTAINER_HEIGHT + LINK_CONTAINER_MARGIN);
  return {
    '--taxi-leg-line-top': `${addedPixels * TOP_RATIO}px`,
    '--taxi-leg-line-bottom': `${addedPixels * (1 - TOP_RATIO)}px`,
  };
}

export default function TaxiLeg({ leg, index, focusAction, focusToLeg }) {
  const intl = useIntl();
  const config = useConfigContext();
  const liveData = useItineraryLiveData();

  const values = legSummaryValues(intl, config, leg);
  const { time, distance, duration } = values;
  const firstLegClassName = index === 0 ? 'first' : '';
  const lowerCaseLegMode = leg.mode.toLowerCase();
  const modeClassName = 'taxi-external';

  const [address, place] = legPlaceAddress(intl, leg);
  const { bookingUrl, infoUrl } = leg.pickupBookingInfo?.contactInfo ?? {};
  const operatorName = leg.route?.agency?.name;
  const bookingTarget =
    typeof bookingUrl === 'string' && bookingUrl.startsWith('http') ? bookingUrl : infoUrl;
  const hasBookingLink =
    liveData &&
    !!operatorName &&
    typeof bookingUrl === 'string' &&
    !!bookingUrl.trim() &&
    isSafeExternalUrl(bookingTarget);
  const style = getLegLineStyle(hasBookingLink ? ALTERNATIVE_OPERATORS.length : 0);

  return (
    <>
      {index === 0 && (
        <LegRow
          timeColumn={<LegTimeColumn time={time} />}
          circleLine={
            <LegCircleLine
              index={index}
              modeClassName="walk"
              appendClass="taxi"
              viaType={leg.from.viaLocationType}
            />
          }
          className={`${firstLegClassName} ${lowerCaseLegMode}`}
        >
          <div className={cx('itinerary-leg-first-row', 'walk', 'first')}>
            <AddressPlace address={address} place={place}>
              {leg.from.stop && <LegArrowIcon />}
            </AddressPlace>
          </div>
          <div className="divider" />
        </LegRow>
      )}

      <LegRow
        srText={<FormattedMessage id="itinerary-details.taxi-leg" values={values} />}
        timeColumn={<LegTimeColumn time={time} />}
        circleLine={
          <LegCircleLineWithIcon
            index={index}
            modeClassName={modeClassName}
            taxi
            style={style}
            isNotFirstLeg
            viaType={leg.from.viaLocationType}
          />
        }
        className={`${firstLegClassName} ${lowerCaseLegMode}`}
      >
        <LegPlaceHeader noSeparator={index === 0} target={leg.from.name} focusAction={focusAction}>
          <div className="itinerary-leg-row-with-link">
            <span className="leg-header">
              {hasBookingLink ? (
                <FormattedMessage id="book-a-lift" />
              ) : (
                operatorName || <FormattedMessage id="taxi" />
              )}
            </span>
          </div>
        </LegPlaceHeader>
        {hasBookingLink && (
          <>
            <TaxiLinkContainer
              operatorName={operatorName}
              infoUrl={infoUrl}
              bookingUrl={bookingUrl}
              icon={config.flex.taxiExternalIcon}
            />
            {ALTERNATIVE_OPERATORS.map(operator => (
              <TaxiLinkContainer
                key={operator.name}
                operatorName={operator.name}
                infoUrl={infoUrl}
                bookingUrl={bookingUrl}
                icon={config.flex.taxiExternalIcon}
              />
            ))}
          </>
        )}
        <LegDetails focusAction={focusToLeg} target={leg.from.name}>
          <span aria-hidden="true">
            <FormattedMessage id="taxi-distance-duration" values={{ distance, duration }} />
          </span>
        </LegDetails>
      </LegRow>
    </>
  );
}

TaxiLeg.propTypes = {
  leg: legShape.isRequired,
  index: PropTypes.number.isRequired,
  focusAction: PropTypes.func.isRequired,
  focusToLeg: PropTypes.func.isRequired,
};
