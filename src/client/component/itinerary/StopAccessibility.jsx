import PropTypes from 'prop-types';
import AccessibilityStatus from './AccessibilityStatus';
import { getStopAccessibility } from '../../utils/accessibilityUtils';

/**
 * Accessibility of a stop. Start and end stops show a labelled badge, intermediate
 * stops only an icon.
 */
export default function StopAccessibility({ stop, intermediate = false }) {
  if (!stop) {
    return null;
  }
  return <AccessibilityStatus status={getStopAccessibility(stop)} intermediate={intermediate} />;
}

StopAccessibility.propTypes = {
  stop: PropTypes.shape({ wheelchairBoarding: PropTypes.string }),
  intermediate: PropTypes.bool,
};
