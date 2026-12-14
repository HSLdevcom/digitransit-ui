import PropTypes from 'prop-types';
import { FormattedMessage, useIntl } from 'react-intl';
import { Modal, ModalContent } from '@hsl-fi/dialog';
import { Text } from '@hsl-fi/layout-primitives';
import AccessibilityIcon from './AccessibilityIcon';
import AccessibilityReadMoreLink from './AccessibilityReadMoreLink';
import { ItineraryAccessibility } from '../../utils/accessibilityUtils';
import { useConfigContext } from '../../hooks/ConfigContext';
import { hslfiLocale } from '../../utils/hslfiLocale';
import styles from './AccessibilityInfoModal.module.scss';

const INFO_ITEMS = [
  { key: 'accessible', status: ItineraryAccessibility.Accessible },
  { key: 'partial', status: ItineraryAccessibility.Partial },
  { key: 'not-accessible', status: ItineraryAccessibility.NotAccessible },
  { key: 'unknown', status: ItineraryAccessibility.Unknown },
];

/**
 * Modal explaining the accessibility levels.
 */
export default function AccessibilityInfoModal({ open, onOpenChange }) {
  const intl = useIntl();
  const config = useConfigContext();
  const infoLink = config.URL.ACCESSIBILITY_INFO?.[intl.locale];

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent
        title={intl.formatMessage({ id: 'accessibility-levels-modal-title' })}
        lang={hslfiLocale}
        buttons={[
          {
            children: intl.formatMessage({ id: 'close' }),
            variant: 'secondary',
            onClick: () => onOpenChange(false),
          },
        ]}
      >
        <div className={styles.infoItems}>
          {INFO_ITEMS.map(item => (
            <section className={styles.infoItem} key={item.key}>
              <div className={styles.infoIcon}>
                <AccessibilityIcon status={item.status} />
              </div>
              <div>
                <Text as="h2" variant="text-m" className={styles.infoHeading}>
                  <FormattedMessage id={`accessibility-levels-modal.${item.key}.title`} />
                </Text>
                <Text variant="text-s" color="weak" className={styles.infoDescription}>
                  <FormattedMessage id={`accessibility-levels-modal.${item.key}.description`} />
                </Text>
              </div>
            </section>
          ))}
        </div>
        {infoLink && (
          <div className={styles.externalLink}>
            <AccessibilityReadMoreLink href={infoLink} />
          </div>
        )}
      </ModalContent>
    </Modal>
  );
}

AccessibilityInfoModal.propTypes = {
  open: PropTypes.bool.isRequired,
  onOpenChange: PropTypes.func.isRequired,
};
