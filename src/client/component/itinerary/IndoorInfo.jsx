import PropTypes from 'prop-types';
import cx from 'classnames';
import { FormattedMessage } from 'react-intl';
import Icon from '../Icon';
import { useConfigContext } from '../../hooks/ConfigContext';

export default function IndoorInfo({
  intermediateStepCount,
  showIntermediateSteps = false,
  toggleFunction,
}) {
  const config = useConfigContext();
  const message = (showIntermediateSteps && (
    <FormattedMessage id="itinerary-hide-indoor-route" defaultMessage="Hide indoor route" />
  )) || <FormattedMessage id="itinerary-indoor-route" defaultMessage="Indoor route" />;
  if (intermediateStepCount === 0) {
    return (
      <div className="intermediate-steps-clickable">
        <div className="intermediate-step-info-container">
          <span className="intermediate-steps-message-no-steps">{message}</span>
        </div>
      </div>
    );
  }
  return (
    <button
      type="button"
      aria-expanded={showIntermediateSteps}
      className="intermediate-steps-clickable cursor-pointer"
      onClick={e => {
        e.stopPropagation();
        toggleFunction();
      }}
    >
      <span className={cx('intermediate-step-info-container', { open: showIntermediateSteps })}>
        <span className="intermediate-steps-message">{message}</span>{' '}
        <Icon
          img="icon_arrow-collapse--right"
          className="itinerary-search-icon"
          color={config.colors.primary}
        />
      </span>
    </button>
  );
}

IndoorInfo.propTypes = {
  intermediateStepCount: PropTypes.number.isRequired,
  toggleFunction: PropTypes.func.isRequired,
  showIntermediateSteps: PropTypes.bool,
};
