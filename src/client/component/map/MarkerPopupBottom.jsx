import PropTypes from 'prop-types';
import { FormattedMessage } from 'react-intl';
import { useLeaflet } from 'react-leaflet/es/context';
import { locationShape } from '../../utils/shapes';
import { addAnalyticsEvent } from '../../../shared/utils/analyticsUtils';

export default function MarkerPopupBottom({
  location,
  onSelectLocation,
  locationPopup = 'all', // show add via point by default
}) {
  const leaflet = useLeaflet();
  const routeFrom = () => {
    addAnalyticsEvent({
      action: 'EditJourneyStartPoint',
      category: 'ItinerarySettings',
      name: 'MapPopup',
    });
    onSelectLocation(location, 'origin');
    leaflet.map.closePopup();
  };

  const routeTo = () => {
    addAnalyticsEvent({
      action: 'EditJourneyEndPoint',
      category: 'ItinerarySettings',
      name: 'MapPopup',
    });
    onSelectLocation(location, 'destination');
    leaflet.map.closePopup();
  };

  const routeAddViaPoint = () => {
    addAnalyticsEvent({
      action: 'AddJourneyViaPoint',
      category: 'ItinerarySettings',
      name: 'MapPopup',
    });
    onSelectLocation(location, 'via');
    leaflet.map.closePopup();
  };

  return (
    <div className="bottom location">
      <button type="button" onClick={() => routeFrom()} className="route cursor-pointer">
        <FormattedMessage id="route-from-here" defaultMessage="Route from here" />
      </button>
      {locationPopup === 'all' && (
        <button
          type="button"
          onClick={() => routeAddViaPoint()}
          className="route cursor-pointer route-add-viapoint"
        >
          <FormattedMessage id="route-add-viapoint" defaultMessage="Via point" />
        </button>
      )}
      <button type="button" onClick={() => routeTo()} className="route cursor-pointer">
        <FormattedMessage id="route-here" defaultMessage="Route here" />
      </button>
    </div>
  );
}

MarkerPopupBottom.propTypes = {
  location: locationShape.isRequired,
  onSelectLocation: PropTypes.func.isRequired,
  locationPopup: PropTypes.string,
};
