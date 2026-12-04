import PropTypes from 'prop-types';
import { useState, useEffect, useRef, useCallback } from 'react';
import { DateTime } from 'luxon';
import { useIntl } from 'react-intl';
import Select, { components } from 'react-select';
import cx from 'classnames';
import { parseTypedTime, validateInput, getTs, getDateDisplay, getTimeDisplay } from './utils';
import styles from './styles.module.scss';

function FocusTrackingOption(props) {
  const { data, isFocused, selectProps } = props;
  const { onFocusedOptionChange } = selectProps;
  useEffect(() => {
    if (isFocused) {
      onFocusedOptionChange(data);
      return () => onFocusedOptionChange(null);
    }
    return undefined;
  }, [data, isFocused, onFocusedOptionChange]);
  return <components.Option {...props} />;
}

FocusTrackingOption.propTypes = {
  data: PropTypes.shape({ value: PropTypes.string.isRequired, label: PropTypes.string.isRequired })
    .isRequired,
  isFocused: PropTypes.bool.isRequired,
  selectProps: PropTypes.shape({ onFocusedOptionChange: PropTypes.func.isRequired }).isRequired,
};

function filterTimeOption(option, input, showAllOptions) {
  const [inputHour, inputMinutes] = input.split(':');
  const [optionHour, optionMinutes] = option.label.split(':');
  const isQuarterHour = optionMinutes % 15 === 0;
  const completeInput = input.length === 5 || (input.length === 4 && inputHour.length === 1);

  if (showAllOptions && isQuarterHour) {
    return true;
  }
  if (inputMinutes?.length === 1) {
    const paddedHour = inputHour.length === 1 ? `0${inputHour}` : inputHour;
    if (paddedHour === optionHour) {
      const difference = Number(optionMinutes) - Number(inputMinutes) * 10;
      return difference >= 0 && difference <= 9;
    }
  }
  if (completeInput && !showAllOptions) {
    return (input.length === 4 ? `0${input}` : input) === option.label;
  }
  if (isQuarterHour) {
    const hour = input.length <= 2 ? input : inputHour;
    const isValidHour = /^([0-1]?[0-9]|2[0-3])$/.test(hour);
    const paddedInput = hour.length === 1 ? `0${input}` : input;
    return !isValidHour || optionHour === paddedInput.split(':')[0];
  }
  return false;
}

/**
 * Component to display a date or time input on desktop.
 *
 * @param {Object} props
 * @param {Number} props.value    Currently selected time. Unix timestamp in milliseconds
 * @param {function} props.onChange     This is called with new timestamp when input is changed
 * @param {array}    props.timeChoices  Array of timestamps to choose from
 * @param {string} id                   Id prefix for labels and aria attributes. Should be unique in page
 * @param {string} label                Text to show as input label
 * @param {node} icon                   JSX for icon to show in input
 * @param {boolean} disableTyping       Set to true to disable typing in the input
 * @param {boolean} datePicker          Is the picker DatePicker or TimePicker
 *
 * @example
 * <DesktopDatetimepicker
 *   value={1590133823000}
 *   onChange={timestamp => update(timestamp)}
 *   timeChoices={[1590133823000]}
 *   id="timeinput"
 *   icon="<Icon />"
 *   disableTyping={false} // can be omitted if not true
 *   datePicker={true} // can be omitted if not true
 */
export default function DesktopDatetimepicker({
  value,
  onChange,
  timeChoices,
  id,
  label,
  icon,
  disableTyping = false,
  datePicker = false,
}) {
  const { formatMessage, locale } = useIntl();
  const t = messageId => formatMessage({ id: messageId });
  const getDisplay = ts => (datePicker ? getDateDisplay(ts, t) : getTimeDisplay(ts));
  const [displayValue, changeDisplayValue] = useState(getDisplay(value));
  const [typing, setTyping] = useState(false);
  const [showAllOptions, setShowAllOptions] = useState(true);
  const [invalidInput, setinvalidInput] = useState(false);
  const focusedOptionRef = useRef(null);
  const navigatingOptionsRef = useRef(false);
  const onFocusedOptionChange = useCallback(option => {
    focusedOptionRef.current = option;
  }, []);
  useEffect(() => {
    changeDisplayValue(getDisplay(value));
    if (!datePicker) {
      setinvalidInput(false);
    }
  }, [value, locale]);

  // newValue is string
  const handleTimestamp = newValue => {
    const asNumber = Number(newValue);
    try {
      DateTime.fromMillis(asNumber);
    } catch (e) {
      // If the value is not a valid timestamp, we don't change it
      return;
    }
    onChange(asNumber);
  };
  // Typed text is accepted when it can be part of a time. Anything else is ignored and the previous text stays.
  function acceptTypedText(text) {
    if (!/^[0-9:]*$/.test(text) || text.length > 5) {
      return false;
    }
    setinvalidInput(!validateInput(text));
    return true;
  }
  const onInputChange = (newValue, { action }) => {
    if (action === 'menu-close') {
      setShowAllOptions(true);
      if (navigatingOptionsRef.current) {
        changeDisplayValue(getDisplay(value));
      }
      navigatingOptionsRef.current = false;
      focusedOptionRef.current = null;
    } else if (action === 'set-value') {
      navigatingOptionsRef.current = false;
    } else if (showAllOptions) {
      setShowAllOptions(false);
    }
    if (disableTyping || (newValue && !acceptTypedText(newValue))) {
      return;
    }
    if (action === 'input-change') {
      navigatingOptionsRef.current = false;
      const validated = parseTypedTime(newValue);
      changeDisplayValue(validated);
      setTyping(true);
    }
  };
  const options = timeChoices.map(time => {
    return { value: time.toString(), label: getDisplay(time) };
  });

  // Time picker has a list of minutes, instead of 15 minutes. We need to filter those out
  // so closest option will show up in the list.
  const closestOptions = datePicker
    ? options
    : options.filter(o => o.label.split(':')[1] % 15 === 0);
  const closestOption =
    closestOptions.length > 0
      ? closestOptions?.reduce((a, b) =>
          Math.abs(value - a.value) < Math.abs(value - b.value) ? a : b,
        )
      : undefined;
  const inputId = `${id}-input`;
  const labelId = `${id}-label`;
  const ariaError = t('invalid-input');
  return (
    <label className={styles['combobox-container']} htmlFor={inputId}>
      <span className={styles['sr-only']} id={labelId}>
        {label} {displayValue}
      </span>
      {icon}
      <Select
        aria-labelledby={labelId}
        ariaLiveMessages={{
          guidance: context => {
            // When user types invalid value, isDisabled becomes undefined instead of false
            if (context.isDisabled == null && invalidInput) {
              return ariaError;
            }
            return '.'; // this can't be empty for some reason
          },
          onChange: () => {
            return '';
          },
          onFilter: () => {
            return '';
          },
          onFocus: ({ context, label: itemLabel }) => {
            if (context === 'menu') {
              return itemLabel;
            }
            return '';
          },
        }}
        options={options}
        inputId={inputId}
        onChange={time => {
          if (typing) {
            handleTimestamp(time.value);
            setTyping(false);
            if (!datePicker) {
              setinvalidInput(false);
            }
            return;
          }
          if (!datePicker) {
            setinvalidInput(false);
          }
          handleTimestamp(time.value);
        }}
        components={{ IndicatorsContainer: () => null, Option: FocusTrackingOption }}
        onFocusedOptionChange={onFocusedOptionChange}
        className={cx(
          styles['datetimepicker-select-container'],
          invalidInput ? 'datetimepicker-invalid-input' : '',
        )}
        classNamePrefix="datetimepicker-select"
        onInputChange={onInputChange}
        inputValue={!disableTyping && displayValue}
        value={closestOption}
        noOptionsMessage={() => {
          return '';
        }}
        filterOption={(option, input) =>
          datePicker || filterTimeOption(option, input, showAllOptions)
        }
        controlShouldRenderValue={disableTyping}
        tabSelectsValue={false}
        placeholder=""
        onFocus={e => {
          if (!disableTyping) {
            e.target.select();
          }
        }}
        onBlur={() => {
          // removing focus also locks in value
          if (typing) {
            const validated = getTs(displayValue, value);
            if (validated !== null) {
              handleTimestamp(validated);
            } else {
              changeDisplayValue(getDisplay(value));
            }
            setTyping(false);
          } else if (navigatingOptionsRef.current) {
            changeDisplayValue(getDisplay(value));
          }
          if (!datePicker) {
            setinvalidInput(false);
          }
          navigatingOptionsRef.current = false;
        }}
        onKeyDown={e => {
          if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
            navigatingOptionsRef.current = true;
            setTyping(false);
          } else if (
            e.key === 'Tab' &&
            !datePicker &&
            navigatingOptionsRef.current &&
            focusedOptionRef.current
          ) {
            const option = focusedOptionRef.current;
            navigatingOptionsRef.current = false;
            changeDisplayValue(option.label);
            setinvalidInput(false);
            handleTimestamp(option.value);
          }
        }}
        isSearchable={!disableTyping}
      />
    </label>
  );
}
DesktopDatetimepicker.propTypes = {
  value: PropTypes.number.isRequired,
  onChange: PropTypes.func.isRequired,
  timeChoices: PropTypes.arrayOf(PropTypes.number).isRequired,
  id: PropTypes.string.isRequired,
  label: PropTypes.node.isRequired,
  icon: PropTypes.node.isRequired,
  disableTyping: PropTypes.bool,
  datePicker: PropTypes.bool,
};
