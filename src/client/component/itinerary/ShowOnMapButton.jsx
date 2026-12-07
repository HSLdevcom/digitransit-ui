import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import Icon from '../Icon';

export default function ShowOnMapButton({
  target,
  focusAction,
  ariaLabelId = 'itinerary-summary.show-on-map',
}) {
  const intl = useIntl();
  return (
    <button
      type="button"
      className="itinerary-map-action"
      onClick={focusAction}
      aria-label={intl.formatMessage({ id: ariaLabelId }, { target: target || '' })}
    >
      <Icon img="icon_show-on-map" className="itinerary-search-icon" />
    </button>
  );
}

ShowOnMapButton.propTypes = {
  focusAction: PropTypes.func.isRequired,
  target: PropTypes.string,
  ariaLabelId: PropTypes.string,
};
