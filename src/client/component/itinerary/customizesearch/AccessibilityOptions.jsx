import PropTypes from 'prop-types';
import { useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Modal, ModalContent } from '@hsl-fi/dialog';
import { RadioGroup } from '@hsl-fi/form';
import { ExternalLink, Icon as HslIcon } from '@hsl-fi/icons';
import { Text, TextButton, TextLink } from '@hsl-fi/layout-primitives';
import SettingsToggle from './SettingsToggle';
import Icon from '../../Icon';
import ThemedIcon from '../../ThemedIcon';
import { addAnalyticsEvent } from '../../../../shared/utils/analyticsUtils';
import { settingsShape } from '../../../utils/shapes';
import { useConfigContext } from '../../../hooks/ConfigContext';
import { hslfiLocale } from '../../../utils/hslfiLocale';
import styles from './AccessibilityOptions.module.scss';

const ACCESSIBILITY_INFO_ITEMS = [
  { key: 'accessible', icon: 'Wheelchair' },
  { key: 'partial', icon: 'WheelchairEscort' },
  { key: 'not-accessible', img: 'icon_accessibility-none' },
  { key: 'unknown', img: 'icon_accessibility-unknown' },
];

export default function AccessibilityOptions({ settings, updateSettings }) {
  const intl = useIntl();
  const [infoModalOpen, setInfoModalOpen] = useState(false);
  const infoLabel = intl.formatMessage({ id: 'accessibility-levels-info' });
  const modalTitle = intl.formatMessage({ id: 'accessibility-levels-modal-title' });
  const config = useConfigContext();
  const infoLink = config.URL.ACCESSIBILITY_INFO?.[intl.locale];

  const onToggle = () => {
    addAnalyticsEvent({
      category: 'ItinerarySettings',
      action: `Settings${settings.accessibilityOption ? 'Disable' : 'Enable'}WheelChair`,
      name: null,
    });
    updateSettings({ accessibilityOption: !settings.accessibilityOption });
  };

  const onAccessibilityLevelChange = onlyConsiderAccessible => {
    updateSettings({ onlyConsiderAccessible });
  };

  return (
    <>
      <div className="section-header">
        <FormattedMessage id="accessibility" />
      </div>
      <SettingsToggle
        labelId="accessibility-toggle"
        labelStyle="mode-label"
        leftElement={<Icon img="icon_wheelchair" height={2} width={2} />}
        toggled={!!settings.accessibilityOption}
        onToggle={onToggle}
      />
      {!!settings.accessibilityOption && (
        <div className={styles.options}>
          <RadioGroup
            backgroundColor="white"
            borderVariant="none"
            label={
              <span className="sr-only">
                <FormattedMessage id="accessibility-level-label" />
              </span>
            }
            items={[
              {
                id: 'accessibility-full-routes',
                key: 'full',
                name: 'accessibility-level',
                label: <FormattedMessage id="accessibility-full-routes" />,
                isChecked: !!settings.onlyConsiderAccessible,
                onChange: () => onAccessibilityLevelChange(true),
              },
              {
                id: 'accessibility-partial-routes',
                key: 'partial',
                name: 'accessibility-level',
                label: <FormattedMessage id="accessibility-partial-routes" />,
                isChecked: !settings.onlyConsiderAccessible,
                onChange: () => onAccessibilityLevelChange(false),
              },
            ]}
          />
          <Text variant="text-s" color="weak" className={styles.optionDescription}>
            <FormattedMessage id="accessibility-partial-routes-description" />
          </Text>
          <TextButton size="m" className={styles.infoButton} onClick={() => setInfoModalOpen(true)}>
            {infoLabel}
          </TextButton>
        </div>
      )}
      <Modal open={infoModalOpen} onOpenChange={setInfoModalOpen}>
        <ModalContent
          title={modalTitle}
          lang={hslfiLocale}
          buttons={[
            {
              children: intl.formatMessage({ id: 'close' }),
              variant: 'secondary',
              onClick: () => setInfoModalOpen(false),
            },
          ]}
        >
          <div className={styles.infoItems}>
            {ACCESSIBILITY_INFO_ITEMS.map(item => (
              <section className={styles.infoItem} key={item.key}>
                <div className={styles.infoIcon}>
                  {item.icon ? (
                    <ThemedIcon name={item.icon} size="m" />
                  ) : (
                    <Icon img={item.img} viewBox="0 0 24 24" />
                  )}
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
              <TextLink size="m" href={infoLink} target="_blank" rel="noreferrer">
                <span className={styles.externalLinkContent}>
                  <FormattedMessage id="accessibility-levels-modal-read-more" />
                  <HslIcon icon={ExternalLink} size="s" />
                </span>
              </TextLink>
            </div>
          )}
        </ModalContent>
      </Modal>
    </>
  );
}

AccessibilityOptions.propTypes = {
  settings: settingsShape.isRequired,
  updateSettings: PropTypes.func.isRequired,
};
