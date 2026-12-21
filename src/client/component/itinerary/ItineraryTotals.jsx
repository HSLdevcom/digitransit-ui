import cx from 'classnames';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { itineraryShape } from '../../utils/shapes';
import { useConfigContext } from '../../hooks/ConfigContext';
import { displayDistance } from '../../../shared/utils/geo-utils';
import { getTotalDistance } from '../../utils/legUtils';

export default function ItineraryTotals({ itinerary, small = false }) {
  const intl = useIntl();
  const config = useConfigContext();
  return (
    <div className={cx('itinerary-profile-container', { small })}>
      <div className="itinerary-profile-item">
        <div className="itinerary-profile-item-title">
          {`${intl.formatMessage({ id: 'distance-total', defaultMessage: 'Distance' })}:`}
        </div>
        <div className="itinerary-profile-item-value">
          {displayDistance(getTotalDistance(itinerary), config, intl.formatNumber)}
        </div>
      </div>
    </div>
  );
}

ItineraryTotals.propTypes = { itinerary: itineraryShape.isRequired, small: PropTypes.bool };
