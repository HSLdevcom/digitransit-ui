import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import Icon from '@digitransit-component/digitransit-component-icon';
import DesktopPickerInputs from './DesktopPickerInputs';
import DepartureOrArrivalSelector from './DepartureOrArrivalSelector';
import DepartureNowButton from './DepartureNowButton';
import { getDateInfo, getTimeDisplay } from './utils';
import styles from './styles.scss';

export function ClosedPicker({
  isOpen,
  nowSelected,
  isArriveBy,
  displayTimestamp,
  htmlId,
  color,
  lang,
  embedWhenClosed,
  onOpen,
  alertRef,
  openPickerRef,
}) {
  const [t] = useTranslation(undefined, { lng: lang });

  const getSummaryText = () => {
    if (nowSelected && !isArriveBy) {
      return t('departure-now');
    }
    const { display: dateDisplay, isToday, isTomorrow } = getDateInfo(displayTimestamp, t);
    const timeDisplay = getTimeDisplay(displayTimestamp);
    const summary = t(isArriveBy ? 'arrival' : 'departure');
    if (isToday) {
      return `${summary} ${timeDisplay}`;
    }
    if (isTomorrow) {
      return `${summary} ${dateDisplay.toLowerCase()} ${timeDisplay}`;
    }
    return `${summary} ${dateDisplay} ${timeDisplay}`;
  };

  const summaryText = getSummaryText();

  return (
    <div
      className={
        !isOpen
          ? `${styles['top-row-container']} ${styles.closed} datetimepicker-top-row`
          : `${styles.hidden} datetimepicker-top-row`
      }
    >
      <label className={styles['label-open']} htmlFor={`${htmlId}-open`}>
        <span className={styles['time-icon']}>
          <Icon img="time" color={color} />
        </span>
        <span role="alert" className={styles['sr-only']} ref={alertRef} />
        <button
          id={`${htmlId}-open`}
          type="button"
          className={`${styles.textbutton} ${styles.active} ${styles['open-button']}`}
          aria-controls={`${htmlId}-root`}
          aria-expanded="false"
          // Name starts with the visible text (WCAG 2.5.3) and exposes the selected time
          aria-label={`${summaryText}. ${t('accessible-open')}`}
          onClick={onOpen}
          ref={openPickerRef}
        >
          {summaryText}
          <span className={styles['dropdown-icon']}>
            <Icon img="arrow-dropdown" color={color} />
          </span>
        </button>
      </label>
      <span className={styles['right-edge']}>{embedWhenClosed}</span>
    </div>
  );
}

ClosedPicker.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  nowSelected: PropTypes.bool.isRequired,
  isArriveBy: PropTypes.bool.isRequired,
  displayTimestamp: PropTypes.number.isRequired,
  htmlId: PropTypes.string.isRequired,
  color: PropTypes.string.isRequired,
  lang: PropTypes.string.isRequired,
  embedWhenClosed: PropTypes.node,
  onOpen: PropTypes.func.isRequired,
  alertRef: PropTypes.shape({ current: PropTypes.shape({ innerHTML: PropTypes.string }) })
    .isRequired,
  openPickerRef: PropTypes.shape({ current: PropTypes.shape({ focus: PropTypes.func.isRequired }) })
    .isRequired,
};

export function DesktopPicker({
  isOpen,
  isArriveBy,
  onModeChange,
  onNowClick,
  onClose,
  timestamp,
  displayTimestamp,
  serviceTimeRange,
  onDateChange,
  onTimeChange,
  htmlId,
  color,
  lang,
  stepMinutes,
  embedWhenOpen,
  alertRef,
  closePickerRef,
}) {
  const [t] = useTranslation(undefined, { lng: lang });

  return (
    <>
      <div className={`${styles['datetimepicker-open-container']} ${!isOpen ? styles.hidden : ''}`}>
        <div
          className={
            isOpen
              ? `${styles['top-row-container']} datetimepicker-top-row`
              : `${styles.hidden} datetimepicker-top-row`
          }
        >
          {' '}
          <span role="alert" className={styles['sr-only']} ref={alertRef} />
          <span />
          {/* This empty span prevents a weird focus bug on chrome */}
          {/* First in DOM order so it is the first stop after opening; shown at the right edge via CSS order */}
          <span className={`${styles['right-edge']} ${styles['close-edge']}`}>
            <button
              type="button"
              className={styles['close-button']}
              aria-controls={`${htmlId}-root`}
              aria-expanded="true"
              onClick={onClose}
              ref={closePickerRef}
            >
              <span className={styles['close-icon']}>
                <Icon img="close" color={color} />
              </span>
              <span className={styles['sr-only']}>{t('accessible-close')}</span>
            </button>
          </span>
          <DepartureOrArrivalSelector
            isArriveBy={isArriveBy}
            onChange={onModeChange}
            htmlId={htmlId}
            lang={lang}
          />
          <DepartureNowButton onClick={onNowClick} htmlId={htmlId} lang={lang} />
        </div>
        <DesktopPickerInputs
          timestamp={timestamp}
          displayTimestamp={displayTimestamp}
          serviceTimeRange={serviceTimeRange}
          onDateChange={onDateChange}
          onTimeChange={onTimeChange}
          htmlId={htmlId}
          color={color}
          lang={lang}
          isOpen={isOpen}
          stepMinutes={stepMinutes}
        />
      </div>
      <span className={isOpen ? '' : styles.hidden}>{embedWhenOpen}</span>
    </>
  );
}

DesktopPicker.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  isArriveBy: PropTypes.bool.isRequired,
  onModeChange: PropTypes.func.isRequired,
  onNowClick: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
  timestamp: PropTypes.number,
  displayTimestamp: PropTypes.number.isRequired,
  serviceTimeRange: PropTypes.number.isRequired,
  onDateChange: PropTypes.func.isRequired,
  onTimeChange: PropTypes.func.isRequired,
  htmlId: PropTypes.string.isRequired,
  color: PropTypes.string.isRequired,
  lang: PropTypes.string.isRequired,
  stepMinutes: PropTypes.number.isRequired,
  embedWhenOpen: PropTypes.node,
  alertRef: PropTypes.shape({ current: PropTypes.shape({ innerHTML: PropTypes.string }) })
    .isRequired,
  closePickerRef: PropTypes.shape({
    current: PropTypes.shape({ focus: PropTypes.func.isRequired }),
  }).isRequired,
};
