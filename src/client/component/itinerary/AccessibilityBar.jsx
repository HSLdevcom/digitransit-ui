import { useState } from 'react';
import { FormattedMessage } from 'react-intl';
import { Icon as HslIcon, ArrowRightS } from '@hsl-fi/icons';
import AccessibilityIcon from './AccessibilityIcon';
import ItineraryAccessibilityModal from './ItineraryAccessibilityModal';
import {
  ACCESSIBILITY_DISPLAY,
  ItineraryAccessibility,
  getItineraryAccessibilityDetails,
} from '../../utils/accessibilityUtils';
import { itineraryShape } from '../../utils/shapes';
import styles from './AccessibilityBar.module.scss';

/**
 * Bar showing the accessibility status of an itinerary. Opens a modal describing the status.
 */
export default function AccessibilityBar({ itinerary }) {
  const [modalOpen, setModalOpen] = useState(false);
  const { status } = getItineraryAccessibilityDetails(itinerary);
  const display = ACCESSIBILITY_DISPLAY[status];

  if (
    !display ||
    (status !== ItineraryAccessibility.Accessible && status !== ItineraryAccessibility.Partial)
  ) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        className={styles.bar}
        aria-haspopup="dialog"
        onClick={() => setModalOpen(true)}
      >
        <span className={styles.icon} data-accessibility={status.toLowerCase()}>
          <AccessibilityIcon status={status} />
        </span>
        <FormattedMessage id={display.routeMessageId} />
        <HslIcon icon={ArrowRightS} size="s" />
      </button>
      <ItineraryAccessibilityModal status={status} open={modalOpen} onOpenChange={setModalOpen} />
    </>
  );
}

AccessibilityBar.propTypes = { itinerary: itineraryShape.isRequired };
