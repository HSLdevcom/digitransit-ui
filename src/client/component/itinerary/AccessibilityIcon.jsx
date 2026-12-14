import PropTypes from 'prop-types';
import Icon from '../Icon';
import ThemedIcon from '../ThemedIcon';
import { ACCESSIBILITY_DISPLAY } from '../../utils/accessibilityUtils';

/**
 * Icon for an accessibility status.
 */
export default function AccessibilityIcon({ status, size = 'm' }) {
  const display = ACCESSIBILITY_DISPLAY[status];
  if (!display) {
    return null;
  }
  return display.icon ? (
    <ThemedIcon name={display.icon} size={size} />
  ) : (
    <Icon img={display.img} viewBox="0 0 24 24" />
  );
}

AccessibilityIcon.propTypes = { status: PropTypes.string.isRequired, size: PropTypes.string };
