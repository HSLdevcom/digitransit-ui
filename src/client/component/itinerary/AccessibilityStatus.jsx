import PropTypes from 'prop-types';
import { FormattedMessage } from 'react-intl';
import AccessibilityIcon from './AccessibilityIcon';
import { ACCESSIBILITY_DISPLAY } from '../../utils/accessibilityUtils';
import styles from './AccessibilityStatus.module.scss';

/**
 * An accessibility status as a labelled badge, or only as an icon when `intermediate` is set.
 */
export default function AccessibilityStatus({ status, intermediate = false }) {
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

AccessibilityStatus.propTypes = {
  status: PropTypes.string.isRequired,
  intermediate: PropTypes.bool,
};
