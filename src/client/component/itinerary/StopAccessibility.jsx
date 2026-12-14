import PropTypes from 'prop-types';
import { FormattedMessage } from 'react-intl';
import AccessibilityIcon from './AccessibilityIcon';
import { ACCESSIBILITY_DISPLAY, getStopAccessibility } from '../../utils/accessibilityUtils';
import styles from './StopAccessibility.module.scss';

/**
 * Accessibility of a stop. Start and end stops show a labelled badge, intermediate
 * stops only an icon.
 */
export default function StopAccessibility({ stop, intermediate = false }) {
  if (!stop) {
    return null;
  }
  const status = getStopAccessibility(stop);
  const { levelMessageId: messageId } = ACCESSIBILITY_DISPLAY[status];

  if (intermediate) {
    return (
      <span className={styles.icon} data-accessibility={status.toLowerCase()}>
        <AccessibilityIcon status={status} size="s" />
        <span className="sr-only">
          <FormattedMessage id={messageId} />
        </span>
      </span>
    );
  }

  return (
    <span className={styles.badge} data-accessibility={status.toLowerCase()}>
      <AccessibilityIcon status={status} size="s" />
      <FormattedMessage id={messageId} />
    </span>
  );
}

StopAccessibility.propTypes = {
  stop: PropTypes.shape({ wheelchairBoarding: PropTypes.string }),
  intermediate: PropTypes.bool,
};
