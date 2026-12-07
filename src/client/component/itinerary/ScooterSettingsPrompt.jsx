import PropTypes from 'prop-types';
import { FormattedMessage } from 'react-intl';
import Icon from '../Icon';
import LegDetails from './LegDetails';

/**
 * Suggests turning scooter settings on permanently.
 */
export default function ScooterSettingsPrompt({ focusToLeg, openSettings }) {
  return (
    <div>
      <LegDetails
        ariaLabelId="itinerary-list-row.clickable-area-description"
        focusAction={focusToLeg}
      >
        <FormattedMessage id="settings-e-scooter-on" />
      </LegDetails>
      <button
        type="button"
        onClick={() => openSettings(true, true)}
        className="itinerary-transit-leg-route-with-link"
      >
        <span className="itinerary-with-link">
          <span className="itinerary-with-link-text-container">
            <span className="settings">
              <FormattedMessage id="open-settings" defaultMessage="Go to settings" />
            </span>
          </span>
        </span>
        <span className="link-to-e-scooter-operator">
          <Icon img="icon_arrow-collapse--right" height={1} width={1} />
        </span>
      </button>
    </div>
  );
}

ScooterSettingsPrompt.propTypes = {
  focusToLeg: PropTypes.func.isRequired,
  openSettings: PropTypes.func.isRequired,
};
