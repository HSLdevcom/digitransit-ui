import PropTypes from 'prop-types';
import cx from 'classnames';
import { FormattedMessage, useIntl } from 'react-intl';
import { durationToString } from '../../utils/timeUtils';
import Icon from '../Icon';
import { useConfigContext } from '../../hooks/ConfigContext';

export default function StopInfo({
  intermediateStopCount,
  toggleFunction,
  duration,
  showIntermediateStops = false,
}) {
  const config = useConfigContext();
  const intl = useIntl();
  const message = (showIntermediateStops && (
    <FormattedMessage id="itinerary-hide-stops" defaultMessage="Hide stops" />
  )) || (
    <FormattedMessage
      id="number-of-intermediate-stops"
      values={{ number: intermediateStopCount }}
      defaultMessage="{number, plural, =0 {No stops} one {1 stop} other {{number} stops} }"
    />
  );
  const durationText = (
    <span className="intermediate-stops-duration" aria-hidden="true">
      ({durationToString(intl, duration)})
    </span>
  );

  return (
    <button
      type="button"
      aria-expanded={showIntermediateStops}
      className="intermediate-stops-clickable cursor-pointer"
      onClick={toggleFunction}
    >
      <span className={cx('intermediate-stop-info-container', { open: showIntermediateStops })}>
        <span className="intermediate-stops-amount">{message}</span> {durationText}
        <Icon
          img="icon_arrow-collapse--right"
          className="itinerary-search-icon"
          color={config.colors.primary}
        />
      </span>
    </button>
  );
}

StopInfo.propTypes = {
  intermediateStopCount: PropTypes.number.isRequired,
  toggleFunction: PropTypes.func.isRequired,
  duration: PropTypes.number.isRequired,
  showIntermediateStops: PropTypes.bool,
};
