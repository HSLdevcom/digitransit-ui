import PropTypes from 'prop-types';
import { useMemo } from 'react';
import { DateTime } from 'luxon';
import { useIntl } from 'react-intl';
import Icon from '@digitransit-component/digitransit-component-icon';
import DesktopDatetimepicker from './DesktopDatetimepicker';
import { getPickerChoices } from './utils';
import styles from './styles.module.scss';

/**
 * Date and time comboboxes of the desktop picker.
 */
export default function DesktopPickerInputs({
  timestamp,
  displayTimestamp,
  serviceTimeRange,
  onDateChange,
  onTimeChange,
  htmlId,
  color,
  isOpen,
  stepMinutes,
}) {
  const { formatMessage } = useIntl();

  // The choices also depend on the current day, so a picker that is kept open over midnight lists the new day
  const today = DateTime.now().startOf('day').toMillis();
  // compute choices only when their inputs change instead of every render
  const [timeChoices, dateChoices] = useMemo(
    () => getPickerChoices({ timestamp, displayTimestamp, serviceTimeRange, stepMinutes }),
    [timestamp, displayTimestamp, serviceTimeRange, today, stepMinutes],
  );

  return (
    <div
      className={
        isOpen ? `${styles['picker-container']}` : `${styles.hidden} datetimepicker-top-row`
      }
    >
      <span className={styles['combobox-left']}>
        <DesktopDatetimepicker
          value={displayTimestamp}
          onChange={onDateChange}
          timeChoices={dateChoices}
          icon={
            <span className={`${styles['combobox-icon']} ${styles['date-input-icon']}`}>
              <Icon img="calendar" color={color} />
            </span>
          }
          id={`${htmlId}-date`}
          label={formatMessage({ id: 'date' })}
          disableTyping
          datePicker
        />
      </span>
      <span className={styles['combobox-right']}>
        <DesktopDatetimepicker
          value={displayTimestamp}
          onChange={onTimeChange}
          timeChoices={timeChoices}
          icon={
            <span className={`${styles['combobox-icon']} ${styles['time-input-icon']}`}>
              <Icon img="time" color={color} />
            </span>
          }
          id={`${htmlId}-time`}
          label={formatMessage({ id: 'time' })}
        />
      </span>
    </div>
  );
}

DesktopPickerInputs.propTypes = {
  timestamp: PropTypes.number,
  displayTimestamp: PropTypes.number.isRequired,
  serviceTimeRange: PropTypes.number.isRequired,
  onDateChange: PropTypes.func.isRequired,
  onTimeChange: PropTypes.func.isRequired,
  htmlId: PropTypes.string.isRequired,
  color: PropTypes.string.isRequired,
  isOpen: PropTypes.bool.isRequired,
  stepMinutes: PropTypes.number.isRequired,
};
