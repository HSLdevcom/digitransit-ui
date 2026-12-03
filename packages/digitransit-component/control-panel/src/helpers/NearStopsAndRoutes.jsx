import PropTypes from 'prop-types';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { IntlContext, IntlProvider, useIntl } from 'react-intl';
import { defaultColors } from '@digitransit-component/digitransit-component-icon';
import AllModesModal from './AllModesModal';
import ModeButton from './ModeButton';
import styles from './styles.module.scss';
import useModesWithAlerts from './useModesWithAlerts';
import { VALID_NEAR_YOU_MODES, getModeUrl } from './utils';
import translations from './translations';

const MAX_VISIBLE_MODES = 7;
const MORE = 'more';

function NearStopsAndRoutesContent({
  horizontal = true,
  modeArray,
  title,
  alertsContext,
  origin,
  onClick,
  modeSet = 'hsl',
  colors = defaultColors,
  urlPrefix,
  omitLanguageUrl = false,
  loading = true,
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const moreRef = useRef(null);
  const wasOpen = useRef(false);

  // The dialog has no trigger element, so return focus to the "more" link after it closes.
  useEffect(() => {
    if (wasOpen.current && !modalOpen) {
      setTimeout(() => moreRef.current?.focus(), 0);
    }
    wasOpen.current = modalOpen;
  }, [modalOpen]);
  const { formatMessage, locale } = useIntl();
  const modesWithAlerts = useModesWithAlerts(alertsContext);

  const modes = modeArray.filter(mode => VALID_NEAR_YOU_MODES.includes(mode));
  const useModal = horizontal && modes.length > MAX_VISIBLE_MODES;
  const visibleModes = useModal ? [...modes.slice(0, MAX_VISIBLE_MODES - 1), MORE] : modes;

  const renderButton = (mode, inModal) => (
    <ModeButton
      key={mode}
      mode={mode}
      modeSet={modeSet}
      colors={colors}
      withAlert={modesWithAlerts.includes(mode.toUpperCase())}
      loading={loading}
      horizontal={horizontal}
      inModal={inModal}
      linkRef={mode === MORE ? moreRef : undefined}
      onActivate={
        mode === MORE
          ? () => setModalOpen(true)
          : e =>
              onClick(getModeUrl({ urlPrefix, language: locale, omitLanguageUrl, origin, mode }), e)
      }
    />
  );

  return (
    <div className={styles['near-you-container']}>
      {useModal && (
        <AllModesModal modalOpen={modalOpen} closeModal={() => setModalOpen(false)}>
          {modes.map((mode, i) => (
            <div key={mode}>
              {renderButton(mode, true)}
              {i < modes.length - 1 && <div className={styles.separator} />}
            </div>
          ))}
        </AllModesModal>
      )}
      <h2 className={styles['near-you-title']}>
        {title?.[locale] || formatMessage({ id: 'title' })}
      </h2>
      <div
        className={
          horizontal
            ? styles['near-you-buttons-container']
            : styles['near-you-buttons-container-wide']
        }
      >
        {visibleModes.map(mode => renderButton(mode, false))}
      </div>
    </div>
  );
}

const nearStopsAndRoutesContentPropTypes = {
  loading: PropTypes.bool,
  modeArray: PropTypes.arrayOf(PropTypes.string).isRequired,
  title: PropTypes.objectOf(PropTypes.string),
  horizontal: PropTypes.bool,
  alertsContext: PropTypes.shape({
    getModesWithAlerts: PropTypes.func,
    currentTime: PropTypes.number,
    feedIds: PropTypes.arrayOf(PropTypes.string),
  }),
  origin: PropTypes.shape({
    address: PropTypes.string,
    lat: PropTypes.number,
    lon: PropTypes.number,
  }),
  onClick: PropTypes.func.isRequired,
  colors: PropTypes.objectOf(PropTypes.string),
  modeSet: PropTypes.string,
  urlPrefix: PropTypes.string.isRequired,
  omitLanguageUrl: PropTypes.bool,
};

NearStopsAndRoutesContent.propTypes = nearStopsAndRoutesContentPropTypes;

export default function NearStopsAndRoutes({ language = 'fi', ...props }) {
  const parentMessages = useContext(IntlContext)?.messages;
  const packageMessages = translations[language]?.translation;
  const messages = useMemo(
    () => ({ ...parentMessages, ...packageMessages }),
    [parentMessages, packageMessages],
  );

  return (
    <IntlProvider locale={language} messages={messages}>
      <NearStopsAndRoutesContent {...props} />
    </IntlProvider>
  );
}

NearStopsAndRoutes.propTypes = {
  ...nearStopsAndRoutesContentPropTypes,
  language: PropTypes.string,
};
