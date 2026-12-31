import PropTypes from 'prop-types';
import { FormattedMessage, useIntl } from 'react-intl';
import { legShape, parkShape } from '../../utils/shapes';
import LegPlaceHeader from './LegPlaceHeader';
import LegDetails from './LegDetails';
import LegCircleLineWithIcon from './LegCircleLineWithIcon';
import LegTimeColumn from './LegTimeColumn';
import LegRow from './LegRow';
import { PREFIX_BIKEPARK, PREFIX_CARPARK } from '../../../shared/utils/path';
import { legSummaryValues } from '../../utils/legUtils';
import { useConfigContext } from '../../hooks/ConfigContext';
import LegPlaceLink from './LegPlaceLink';

const PARK_TYPES = {
  bike: { prefix: PREFIX_BIKEPARK, labelId: 'bike-park' },
  car: { prefix: PREFIX_CARPARK, labelId: 'car-park' },
};

/** Walk between a parked vehicle and the park & ride facility. */
export default function ParkLeg({ leg, index, focusAction, park, type }) {
  const { prefix, labelId } = PARK_TYPES[type];
  const config = useConfigContext();
  const intl = useIntl();
  const values = legSummaryValues(intl, config, leg);
  const { time, distance, duration } = values;

  return (
    <LegRow
      srText={<FormattedMessage id="itinerary-details.walk-leg" values={values} />}
      timeColumn={<LegTimeColumn time={time} />}
      circleLine={
        <LegCircleLineWithIcon
          index={index}
          modeClassName="walk"
          bikePark={type === 'bike'}
          carPark={type === 'car'}
          viaType={leg.from.viaLocationType}
          isStop={!!leg.from.stop}
        />
      }
    >
      <LegPlaceHeader noSeparator={index === 0} target={leg.from.name} focusAction={focusAction}>
        <div className="address-container">
          <LegPlaceLink
            to={`/${prefix}/${encodeURIComponent(park.vehicleParkingId)}`}
            isViaPoint={leg.isViaPoint}
            asAddress
          >
            <FormattedMessage id={labelId} />
          </LegPlaceLink>
          <div className="place">{park.name}</div>
        </div>
      </LegPlaceHeader>
      <LegDetails target={leg.from.name} focusAction={focusAction}>
        <span aria-hidden="true">
          <FormattedMessage id="walk-distance-duration" values={{ distance, duration }} />
        </span>
      </LegDetails>
    </LegRow>
  );
}

ParkLeg.propTypes = {
  leg: legShape.isRequired,
  index: PropTypes.number.isRequired,
  focusAction: PropTypes.func.isRequired,
  park: parkShape.isRequired,
  type: PropTypes.oneOf(Object.keys(PARK_TYPES)).isRequired,
};
