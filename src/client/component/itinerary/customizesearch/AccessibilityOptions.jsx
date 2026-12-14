import PropTypes from 'prop-types';
import { useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { RadioGroup } from '@hsl-fi/form';
import { Text, TextButton } from '@hsl-fi/layout-primitives';
import SettingsToggle from './SettingsToggle';
import Icon from '../../Icon';
import AccessibilityInfoModal from '../AccessibilityInfoModal';
import { addAnalyticsEvent } from '../../../../shared/utils/analyticsUtils';
import { settingsShape } from '../../../utils/shapes';
import styles from './AccessibilityOptions.module.scss';

export default function AccessibilityOptions({ settings, updateSettings }) {
  const intl = useIntl();
  const [infoModalOpen, setInfoModalOpen] = useState(false);
  const infoLabel = intl.formatMessage({ id: 'accessibility-levels-info' });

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
      <AccessibilityInfoModal open={infoModalOpen} onOpenChange={setInfoModalOpen} />
    </>
  );
}

AccessibilityOptions.propTypes = {
  settings: settingsShape.isRequired,
  updateSettings: PropTypes.func.isRequired,
};
