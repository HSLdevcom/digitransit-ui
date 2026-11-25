/* eslint-disable react/no-array-index-key -- Saved itineraries can visit the same location more than once. */
import PropTypes from 'prop-types';
import { useContext } from 'react';
import { FormattedMessage } from 'react-intl';
import { boundWithMinimumArea } from '../../../shared/utils/geo-utils';
import { isBikeParkLeg, isCarParkLeg } from '../../utils/legUtils';
import { getLegGeometryPoints } from '../../utils/itineraryGeometry';
import { itineraryShape, locationShape } from '../../utils/shapes';
import getSnapshotPresentationItinerary from '../../utils/snapshotPresentation';
import ItineraryLine from './ItineraryLine';
import LocationMarker from './LocationMarker';
import Map from './Map';
import MapBottomsheetContext from './MapBottomsheetContext';
import ParkingAreaMarker from './non-tile-layer/ParkingAreaMarker';

const SNAPSHOT_MAP_LAYERS = { geoJson: {}, vehicles: false };

function isLocation(value) {
  return Number.isFinite(value?.lat) && Number.isFinite(value?.lon);
}

function getSnapshotMapPoints(itinerary, from, to, viaPoints) {
  const points = [];
  const addPoint = location => {
    if (Array.isArray(location) && Number.isFinite(location[0]) && Number.isFinite(location[1])) {
      points.push([location[0], location[1]]);
    } else if (isLocation(location)) {
      points.push([location.lat, location.lon]);
    }
  };

  addPoint(from);
  addPoint(to);
  viaPoints.forEach(addPoint);
  itinerary.legs.forEach(leg => {
    addPoint(leg.from);
    addPoint(leg.to);
    leg.stopCalls?.forEach(stopCall => addPoint(stopCall.stopLocation));
    leg.intermediatePlaces?.forEach(place => addPoint(place.stop));
    getLegGeometryPoints(leg).forEach(addPoint);
  });
  return points;
}

export default function ItineraryMapPresentation({
  itinerary,
  from,
  to,
  viaPoints,
  breakpoint,
  mapRef,
}) {
  const bottomPadding = useContext(MapBottomsheetContext);
  const presentationItinerary = getSnapshotPresentationItinerary(itinerary);
  const mapPoints = getSnapshotMapPoints(presentationItinerary, from, to, viaPoints);
  const hasMissingLegGeometry = presentationItinerary.legs.some(
    leg => getLegGeometryPoints(leg).length === 0,
  );
  const leafletObjs = [
    <ItineraryLine
      key="snapshot-itinerary-line"
      legs={presentationItinerary.legs}
      showIntermediateStops
      snapshot
    />,
  ];

  presentationItinerary.legs.forEach((leg, index) => {
    const parking = leg.to?.vehicleParking;
    if (!parking?.vehicleParkingId) {
      return;
    }
    if (isBikeParkLeg(leg)) {
      leafletObjs.push(
        <ParkingAreaMarker
          key={`parking-${index}`}
          position={leg.to}
          type="bike"
          liipiId={parking.vehicleParkingId}
        />,
      );
    } else if (isCarParkLeg(leg)) {
      leafletObjs.push(
        <ParkingAreaMarker
          key={`parking-${index}`}
          position={leg.to}
          type="car"
          liipiId={parking.vehicleParkingId}
        />,
      );
    }
  });

  if (isLocation(from)) {
    leafletObjs.push(<LocationMarker key="from" position={from} type="from" />);
  }
  if (isLocation(to)) {
    leafletObjs.push(<LocationMarker key="to" position={to} type="to" />);
  }
  viaPoints.forEach((via, index) => {
    if (isLocation(via)) {
      leafletObjs.push(
        <LocationMarker key={`via-${index}`} position={via} showPopup={false} type="via" />,
      );
    }
  });

  return (
    <>
      {hasMissingLegGeometry && (
        <div className="itinerary-disclaimer" role="status">
          <FormattedMessage id="itinerary-snapshot-map-geometry-unavailable" />
        </div>
      )}
      {mapPoints.length > 0 && (
        <Map
          bounds={boundWithMinimumArea(mapPoints)}
          breakpoint={breakpoint}
          leafletMapRef={mapRef}
          leafletObjs={leafletObjs}
          locationPopup="none"
          mapLayers={SNAPSHOT_MAP_LAYERS}
          bottomPadding={bottomPadding}
          showPositionMarker={false}
        />
      )}
    </>
  );
}

ItineraryMapPresentation.propTypes = {
  itinerary: itineraryShape.isRequired,
  from: locationShape.isRequired,
  to: locationShape.isRequired,
  viaPoints: PropTypes.arrayOf(locationShape).isRequired,
  breakpoint: PropTypes.string.isRequired,
  mapRef: PropTypes.func,
};
