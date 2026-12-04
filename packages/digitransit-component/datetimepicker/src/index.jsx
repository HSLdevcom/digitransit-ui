import PropTypes from 'prop-types';
import { useState, useEffect } from 'react';
import { IntlProvider } from 'react-intl';
import { DateTime } from 'luxon';
import debounce from 'lodash/debounce';
import Datetimepicker from './helpers/Datetimepicker';
import translations from './helpers/translations';
import useLuxonSettings from './helpers/useLuxonSettings';

/**
 * This component renders an input to choose a date and time. Renders separate input fields for date and time selection. Values for timestamp and arriveBy correspond to Digitransit query params time and arriveBy. Picker mode defaults to user-agent detection.
 *
 * @alias Datetimepicker
 *
 * @param {Object} props
 *
 * @param {boolean} props.realtime                  Determine if selected time should be updated in realtime when 'now' is selected.
 * @param {Number} props.initialTimestamp           Initial value for selected time. Unix timestamp in seconds. Updating this will change timepicker value but the correct value is kept in component state even if this is not updated.
 * @param {boolean} props.initialArriveBy           Initial value for arriveBy. Determines if picker is in arrival mode (true) or departure mode (false). Correct value is kept in component state even if this is not updated. Changing this will also trigger change in the component.
 * @param {function} props.onTimeChange             Called with (time, arriveBy) when time input changes. time is number timestamp in seconds, arriveBy is boolean
 * @param {function} props.onDateChange             Called with (time, arriveBy) when date input changes. time is number timestamp in seconds, arriveBy is boolean
 * @param {function} props.onNowClick               Called when "depart now" button is clicked. time is current input value in seconds
 * @param {function} props.onDepartureClick         Called with (time) when "departure" button is clicked. time is current input value in seconds
 * @param {function} props.onArrivalClick           Called with (time) when "arrival" button is clicked. time is current input value in seconds
 * @param {node} props.embedWhenClosed              JSX element to render in the corner when input is closed
 * @param {node} props.embedWhenOpen                JSX element to render when input is open
 * @param {string} props.lang                       Language selection. Default 'en'
 * @param {number} props.serviceTimeRange           Determine number of days shown in timepicker. Optional. default is 30.
 * @param {function} props.onOpen                   Determine what to do when timepicker is open. Optional. no default implementation.
 * @param {function} props.onClose                  Determine what to do when timepicker is closed. Optional. no default implementation.
 * @param {function} props.openPicker               Determine if timepicker should be open in intial render. Optional. Default is undefined.
 * @param {boolean} props.showUpdateInstructions    Add a hidden instruction that changing the time triggers a new search. Use only where a time change really starts a search. Optional. Default is false.
 * @param {boolean} props.mobilePicker              Select the mobile or desktop picker. When omitted, detect mobile from the user agent. Unsupported date/time inputs fall back to desktop, with 15-minute intervals for mobile mode and one-minute intervals for desktop mode.
 * @example
 * <Datetimepicker
 *   realtime={true}
 *   initialTimestamp={1590133823}
 *   initialArriveBy={false}
 *   onTimeChange={(time, arriveBy) => changeUrl(time, arriveBy)}
 *   onDateChange={(time, arriveBy) => changeUrl(time, arriveBy)}
 *   onNowClick={(time) => changeUrl(undefined, undefined)}
 *   onDepartureClick={(time) => changeUrl(time, 'true')}
 *   onArrivalClick={(time) => changeUrl(time, undefined)}
 *   embedWhenClosed={<button />}
 *   lang={'en'}
 *   serviceTimeRange={15}
 * />
 */
export default function DatetimepickerStateContainer({
  realtime = false,
  initialArriveBy,
  initialTimestamp,
  onDepartureClick,
  onArrivalClick,
  onTimeChange,
  onDateChange,
  onNowClick,
  embedWhenClosed,
  embedWhenOpen,
  lang = 'en',
  color = '#007ac9',
  timeZone = 'Europe/Helsinki',
  serviceTimeRange = 30,
  onOpen,
  onClose,
  openPicker,
  showUpdateInstructions = false,
  mobilePicker,
}) {
  useLuxonSettings(lang, timeZone);
  const initialNow = realtime ? null : DateTime.now().toMillis();
  const [timestamp, setTimestamp] = useState(
    initialTimestamp ? initialTimestamp * 1000 : initialNow,
  );
  // true indicates arrival, false indicates departure
  const [isArriveBy, setIsArriveBy] = useState(!!initialArriveBy);

  useEffect(() => {
    const nextTimestamp = initialTimestamp === undefined ? null : initialTimestamp * 1000;
    const timestampMatches =
      initialTimestamp === undefined
        ? timestamp === null
        : timestamp !== null && Math.round(timestamp / 1000) === initialTimestamp;
    if (!timestampMatches) {
      setTimestamp(nextTimestamp);
    }
  }, [initialTimestamp]);

  useEffect(() => {
    setIsArriveBy(!!initialArriveBy);
  }, [initialArriveBy]);

  const timeChanged = debounce(newTime => {
    if (newTime === null) {
      setTimestamp(DateTime.now().toMillis());
      onTimeChange(DateTime.now().toUnixInteger(), isArriveBy);
      return;
    }
    setTimestamp(newTime);
    onTimeChange(Math.round(newTime / 1000), isArriveBy);
  }, 10);

  const dateChanged = debounce(newDate => {
    if (newDate === null) {
      setTimestamp(DateTime.now().toMillis());
      onDateChange(DateTime.now().toUnixInteger(), isArriveBy);
      return;
    }
    setTimestamp(newDate);
    onDateChange(Math.round(newDate / 1000), isArriveBy);
  }, 10);

  const nowClicked = () => {
    setIsArriveBy(false);
    const newTimestamp = realtime ? null : DateTime.now().toMillis();
    setTimestamp(newTimestamp);
    onNowClick(Math.round(newTimestamp / 1000));
  };

  const changeMode = () => {
    let newTime = timestamp;
    if (timestamp === null) {
      const now = DateTime.now().toMillis();
      setTimestamp(now);
      newTime = now;
    }
    const onChange = !isArriveBy ? onArrivalClick : onDepartureClick;
    setIsArriveBy(arriveBy => !arriveBy);
    onChange(Math.round(newTime / 1000));
  };
  const onModalSubmit = (time, nextIsArriveBy) => {
    setTimestamp(time);
    setIsArriveBy(nextIsArriveBy);
    onTimeChange(Math.round(time / 1000), nextIsArriveBy, true);
  };

  return (
    <IntlProvider
      locale={lang}
      messages={translations[lang] || translations[lang.split('-')[0]] || translations.fi}
    >
      <Datetimepicker
        timestamp={timestamp}
        onTimeChange={timeChanged}
        onDateChange={dateChanged}
        isArriveBy={isArriveBy}
        onNowClick={nowClicked}
        onModeChange={changeMode}
        embedWhenClosed={embedWhenClosed}
        embedWhenOpen={embedWhenOpen}
        color={color}
        onModalSubmit={onModalSubmit}
        serviceTimeRange={serviceTimeRange}
        onOpen={onOpen}
        onClose={onClose}
        openPicker={openPicker}
        showUpdateInstructions={showUpdateInstructions}
        mobilePicker={mobilePicker}
      />
    </IntlProvider>
  );
}

DatetimepickerStateContainer.propTypes = {
  realtime: PropTypes.bool,
  initialTimestamp: PropTypes.number,
  initialArriveBy: PropTypes.bool,
  onDepartureClick: PropTypes.func.isRequired,
  onArrivalClick: PropTypes.func.isRequired,
  onTimeChange: PropTypes.func.isRequired,
  onDateChange: PropTypes.func.isRequired,
  onNowClick: PropTypes.func.isRequired,
  embedWhenClosed: PropTypes.node,
  embedWhenOpen: PropTypes.node,
  lang: PropTypes.string,
  color: PropTypes.string,
  timeZone: PropTypes.string,
  serviceTimeRange: PropTypes.number,
  onOpen: PropTypes.func,
  onClose: PropTypes.func,
  openPicker: PropTypes.bool,
  showUpdateInstructions: PropTypes.bool,
  mobilePicker: PropTypes.bool,
};
