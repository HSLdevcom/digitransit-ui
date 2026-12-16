import PropTypes from 'prop-types';
import { useState, useEffect, useRef } from 'react';
import cx from 'classnames';
import { FormattedMessage, useIntl } from 'react-intl';
import { getDefaultSettings, hasCustomizedSettings } from '../../../utils/planParamUtil';
import { getCustomizedSettings } from '../../../utils/localStorage';
import Icon from '../../Icon';
import Snackbar from '../../Snackbar';
import { useConfigContext } from '../../../hooks/ConfigContext';

export default function RestoreDefaultSettings({ updateSettings }) {
  const config = useConfigContext();
  const intl = useIntl();
  const [showSnackbar, setShowSnackbar] = useState(null);
  const [slideOutRestoreSettingsButton, setSlideOutRestoreSettingsButton] = useState(null);
  const [restoreButtonLiveRegionMessage, setRestoreButtonLiveRegionMessage] = useState('');
  const hasBeenShownButtonRef = useRef(false);
  const userHasCustomizedSettings = hasCustomizedSettings(config);
  const snackbarTimeout = useRef(null);
  const focusTargetRef = useRef(null);

  useEffect(() => {
    return () => {
      clearTimeout(snackbarTimeout.current);
    };
  }, []);

  useEffect(() => {
    if (userHasCustomizedSettings) {
      hasBeenShownButtonRef.current = true;
      setRestoreButtonLiveRegionMessage(
        intl.formatMessage({ id: 'settings-changed-by-you', defaultMessage: 'Settings changed' }),
      );
      const liveRegionTimeoutId = setTimeout(() => setRestoreButtonLiveRegionMessage(''), 1000);
      return () => clearTimeout(liveRegionTimeoutId);
    }
    if (userHasCustomizedSettings === false && hasBeenShownButtonRef.current) {
      setSlideOutRestoreSettingsButton(true);
      const timeoutId = setTimeout(() => {
        setSlideOutRestoreSettingsButton(false);
      }, 1000);
      return () => clearTimeout(timeoutId);
    }
    setSlideOutRestoreSettingsButton(false);
    return () => {};
  }, [userHasCustomizedSettings]);

  const restoreDefaultSettings = () => {
    const customizedSettings = getCustomizedSettings(config);
    const { personalization } = customizedSettings;
    const defaultSettings = getDefaultSettings(config);
    const restoredSettings = Object.keys(customizedSettings).reduce(
      (acc, setting) => ({ ...acc, [setting]: defaultSettings[setting] }),
      {},
    );
    // keep personalization state
    restoredSettings.personalization = personalization;

    // The restore button is removed once defaults are in use; move focus to a stable element
    // that is labelled with the result; the screen reader announces the label, so the snackbar has
    // no live region message of its own.
    focusTargetRef.current?.focus({ preventScroll: true });
    updateSettings(restoredSettings);
    setShowSnackbar(true);
    snackbarTimeout.current = setTimeout(() => {
      setShowSnackbar(false);
    }, 4000);
  };

  const handleSnackbarClose = () => {
    clearTimeout(snackbarTimeout.current);
    setShowSnackbar(false);
  };

  const noChangesSRContainer = (
    <span className="sr-only" aria-live="polite" role="status">
      <FormattedMessage
        id="restore-default-settings-aria-label-done"
        defaultMessage="Default settings are in use."
      />
    </span>
  );

  return (
    <div className="restore-settings-container">
      <div
        ref={focusTargetRef}
        className="sr-only"
        tabIndex={-1}
        role="group"
        aria-label={intl.formatMessage({
          id: 'restore-default-settings-success',
          defaultMessage: 'Settings restored to default.',
        })}
      />
      <Snackbar
        show={showSnackbar}
        messageId="restore-default-settings-success"
        defaultMessage="Settings restored to default."
        onClose={handleSnackbarClose}
      />
      <div className="sr-only" aria-live="polite" role="status">
        {restoreButtonLiveRegionMessage}
      </div>
      {userHasCustomizedSettings || slideOutRestoreSettingsButton ? (
        <div
          className={cx('restore-settings', {
            hide: userHasCustomizedSettings === false && !slideOutRestoreSettingsButton,
            show: userHasCustomizedSettings === true,
            'slide-out': slideOutRestoreSettingsButton,
          })}
        >
          <Icon img="icon_checkmark" />
          <FormattedMessage id="settings-changed-by-you" defaultMessage="Settings changed" />
          <button
            type="button"
            onClick={restoreDefaultSettings}
            className="noborder cursor-pointer restore-settings-button"
            aria-label={intl.formatMessage({
              id: 'restore-default-settings-aria-label',
              defaultMessage: 'Restore default settings',
            })}
          >
            <FormattedMessage
              id="restore-default-settings"
              defaultMessage="Restore default settings"
            />
          </button>
        </div>
      ) : (
        noChangesSRContainer
      )}
    </div>
  );
}

RestoreDefaultSettings.propTypes = { updateSettings: PropTypes.func.isRequired };
