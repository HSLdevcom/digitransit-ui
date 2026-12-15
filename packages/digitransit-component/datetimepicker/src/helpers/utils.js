import { DateTime } from 'luxon';

/**
 * Adds the ':' to a time typed as three or four digits in a row, e.g. 123 -> 12:3 and 1211 -> 12:11.
 * Other input is returned unchanged.
 *
 * @param {string} typedValue
 *
 * @return {string}
 */
export function parseTypedTime(typedValue) {
  if (!/^[0-9]{3,4}$/.test(typedValue)) {
    return typedValue;
  }
  // With three digits the hour is only two digits if it is a valid hour
  const hourLength = typedValue.length === 4 || Number(typedValue.slice(0, 2)) <= 23 ? 2 : 1;
  return `${typedValue.slice(0, hourLength)}:${typedValue.slice(hourLength)}`;
}

const isNumber = value => /^[0-9]{1,2}$/.test(value);

// Minutes can still be incomplete: a single digit can only be the tens of 0-59
const validateClock = (hours, minutes) => {
  if (!isNumber(hours) || Number(hours) > 23) {
    return false;
  }
  if (minutes === '') {
    return true;
  }
  return isNumber(minutes) && Number(minutes) <= (minutes.length === 2 ? 59 : 5);
};

/**
 * Checks that typed text is, or can still become, a valid time of day. Doesn't need a complete time.
 *
 * @param {string} inputValue
 *
 * @return {boolean}
 */
export function validateInput(inputValue) {
  const value = parseTypedTime(inputValue);
  const parts = value.split(':');
  // We don't accept seconds in the input
  if (parts.length > 2) {
    return false;
  }
  if (value.length <= 2 || value.length > 5) {
    // Too many options, don't validate
    return true;
  }
  // Three or more characters can only be a time if they contain the ':'
  const [hours, minutes] = parts;
  return minutes !== undefined && validateClock(hours, minutes);
}

export const getTs = (inputValue, currentTimestamp) => {
  const trimmed = inputValue.trim();
  if (trimmed.match(/^[0-9]{1,2}(\.|:)[0-9]{2}$/) !== null) {
    const splitter = trimmed.includes('.') ? '.' : ':';
    const values = trimmed.split(splitter);
    const hours = Number(values[0]);
    const hoursValid = !Number.isNaN(hours) && hours >= 0 && hours <= 23;
    const minutes = Number(values[1]);
    const minutesValid = !Number.isNaN(minutes) && minutes >= 0 && minutes <= 59;
    if (!minutesValid || !hoursValid) {
      return null;
    }
    const newStamp = DateTime.fromMillis(currentTimestamp)
      .set({ hour: hours, minute: minutes, second: 0, millisecond: 0 })
      .valueOf();
    return newStamp;
  }
  return null;
};

/**
 * @param {number} date time in milliseconds since unix epoch
 * @param {function} t translation function, bound to the selected language
 * @returns {{display: string, isToday: boolean, isTomorrow: boolean}} Date label and relative day
 */
export const getDateInfo = (date, t) => {
  const time = DateTime.fromMillis(date);
  const now = DateTime.now();
  const isToday = time.hasSame(now, 'day');
  const isTomorrow = !isToday && time.hasSame(now.plus({ days: 1 }), 'day');
  let display;
  if (isToday || isTomorrow) {
    const translated = t(isToday ? 'today' : 'tomorrow');
    display = `${translated.charAt(0).toUpperCase()}${translated.slice(1)}`;
  } else {
    display = time.toFormat('ccc d.L.');
  }
  return { display, isToday, isTomorrow };
};

export const getDateDisplay = (date, t) => getDateInfo(date, t).display;

/**
 * @param {number} time timestamp in milliseconds
 */
export const getTimeDisplay = time => DateTime.fromMillis(time).toFormat('HH:mm');

/**
 * Returns today with the selected hour and minute.
 *
 * @param {DateTime} selectedMoment Selected date and time
 * @returns {DateTime} Start of the date choices
 */
export const getDateSelectStartTime = selectedMoment =>
  DateTime.now().startOf('day').set({ hour: selectedMoment.hour, minute: selectedMoment.minute });

/**
 * Builds the selectable times and dates of the picker.
 *
 * @param {object} params
 * @param {number|null} params.timestamp Selected time in milliseconds, null when "now" is selected
 * @param {number} params.displayTimestamp Time shown in the picker in milliseconds
 * @param {number} params.serviceTimeRange Number of selectable days
 * @param {number} params.stepMinutes Interval between the selectable times in minutes
 * @returns {[number[], number[]]} Time choices of the selected day and date choices, in milliseconds
 */
export const getPickerChoices = ({
  timestamp,
  displayTimestamp,
  serviceTimeRange,
  stepMinutes,
}) => {
  const selectedMoment = DateTime.fromMillis(timestamp || DateTime.now().toMillis());
  const dayStart = selectedMoment.startOf('day').toMillis();
  const dayEnd = selectedMoment.endOf('day').toMillis();
  const step = stepMinutes * 60 * 1000;
  let timeChoices = [];
  for (let time = dayStart; time <= dayEnd; time += step) {
    timeChoices.push(time);
  }
  if (timestamp === null) {
    // if time is set to now
    // add times in 5 min intervals for next 30 mins, also past midnight
    const fiveMinutes = 1000 * 60 * 5;
    const nextFiveMin = Math.ceil(displayTimestamp / fiveMinutes) * fiveMinutes;
    const timesToAdd = Array(7)
      .fill()
      .map((_, i) => nextFiveMin + i * fiveMinutes);
    // the Set drops times that already are steps, the sort puts the added times in their place
    timeChoices = Array.from(new Set([...timeChoices, ...timesToAdd])).sort((a, b) => a - b);
  }
  const dateSelectStartTime = getDateSelectStartTime(selectedMoment);
  const dateChoices = Array(serviceTimeRange)
    .fill()
    .map((_, i) => dateSelectStartTime.plus({ days: i }).toMillis());
  return [timeChoices, dateChoices];
};

export default {
  parseTypedTime,
  validateInput,
  getTs,
  getDateInfo,
  getDateDisplay,
  getTimeDisplay,
  getDateSelectStartTime,
  getPickerChoices,
};
