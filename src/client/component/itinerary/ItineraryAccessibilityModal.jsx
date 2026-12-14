import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { Modal, ModalContent } from '@hsl-fi/dialog';
import AccessibilityReadMoreLink from './AccessibilityReadMoreLink';
import { ACCESSIBILITY_DISPLAY } from '../../utils/accessibilityUtils';
import { useConfigContext } from '../../hooks/ConfigContext';
import { hslfiLocale } from '../../utils/hslfiLocale';

const DESCRIPTION_KEYS = {
  ACCESSIBLE: 'accessible',
  PARTIAL: 'partial',
  NOT_ACCESSIBLE: 'not-accessible',
  UNKNOWN: 'unknown',
};

/**
 * Modal describing the accessibility status of a single itinerary.
 * The link is shown only when configured.
 */
export default function ItineraryAccessibilityModal({ status, open, onOpenChange }) {
  const intl = useIntl();
  const config = useConfigContext();
  const infoLink = config.URL.ACCESSIBILITY_INFO?.[intl.locale];
  const display = ACCESSIBILITY_DISPLAY[status];

  if (!display) {
    return null;
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent
        title={intl.formatMessage({ id: display.routeMessageId })}
        description={intl.formatMessage({
          id: `accessibility-levels-modal.${DESCRIPTION_KEYS[status]}.description`,
        })}
        lang={hslfiLocale}
        buttons={[
          {
            children: intl.formatMessage({ id: 'close' }),
            variant: 'primary',
            onClick: () => onOpenChange(false),
          },
        ]}
      >
        {infoLink && <AccessibilityReadMoreLink href={infoLink} />}
      </ModalContent>
    </Modal>
  );
}

ItineraryAccessibilityModal.propTypes = {
  status: PropTypes.string.isRequired,
  open: PropTypes.bool.isRequired,
  onOpenChange: PropTypes.func.isRequired,
};
