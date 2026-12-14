import cx from 'classnames';
import PropTypes from 'prop-types';
import { useRef, useState } from 'react';
import { FormattedMessage } from 'react-intl';
import SrMessage from '../SrMessage';
import Icon from '../Icon';
import WeatherDetailsPopup from './WeatherDetailsPopup';

const EMPTY_WEATHER_DATA = {};

export default function StreetModeSelectorWeather({ weatherData = EMPTY_WEATHER_DATA }) {
  const [popupOpen, changeOpen] = useState(false);
  const buttonRef = useRef(null);

  // The dialog focuses its heading on open and would restore focus to the previously focused
  // element, which is not the button in browsers that don't focus buttons on click (Safari).
  const restoreFocus = e => {
    e.preventDefault();
    buttonRef.current?.focus();
  };

  if (typeof weatherData.temperature === 'number') {
    const { temperature, iconId } = weatherData;
    const iconMsgId = iconId % 100;
    const tempLabel = `${Math.round(temperature)}\u00B0C`; // Temperature with Celsius
    return (
      <>
        <button
          ref={buttonRef}
          type="button"
          className={cx('street-mode-selector-weather-container')}
          onClick={() => changeOpen(true)}
        >
          <div className="hover-frame">
            <SrMessage>
              <FormattedMessage id="weather" />{' '}
              <FormattedMessage id={`weather-icon-${iconMsgId}`} /> {tempLabel}
            </SrMessage>
            <Icon img={`icon_weather_${iconId}`} />
            <div className="street-mode-selector-panel-weather-text" aria-hidden="true">
              {tempLabel}
            </div>
          </div>
        </button>
        {popupOpen && (
          <WeatherDetailsPopup
            weatherData={weatherData}
            onClose={() => changeOpen(false)}
            onCloseAutoFocus={restoreFocus}
          />
        )}
      </>
    );
  }
  return null;
}

StreetModeSelectorWeather.propTypes = {
  weatherData: PropTypes.oneOfType([
    PropTypes.shape({}),
    PropTypes.shape({
      temperature: PropTypes.number.isRequired,
      windSpeed: PropTypes.number.isRequired,
      iconId: PropTypes.number.isRequired,
    }),
  ]),
};
