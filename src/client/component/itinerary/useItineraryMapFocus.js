import { useRef, useState } from 'react';
import { boundWithMinimumArea } from '../../../shared/utils/geo-utils';
import { getLegGeometryPoints } from '../../utils/itineraryGeometry';

export default function useItineraryMapFocus(mobileRef) {
  const mwtRef = useRef();
  const [mapState, setMapState] = useState({});

  const setMWTRef = ref => {
    mwtRef.current = ref;
  };

  const navigateMap = () => {
    mwtRef.current?.disableMapTracking?.();
    mwtRef.current?.forceRefresh?.();
  };

  const focusToPoint = (lat, lon) => {
    mobileRef.current?.setBottomSheet('bottom');
    navigateMap();
    setMapState({ center: { lat, lon }, zoom: 18, bounds: null });
  };

  const focusToLeg = leg => {
    mobileRef.current?.setBottomSheet('bottom');
    navigateMap();
    const points = [
      [leg.from.lat, leg.from.lon],
      [leg.to.lat, leg.to.lon],
      ...getLegGeometryPoints(leg),
    ].filter(([lat, lon]) => Number.isFinite(lat) && Number.isFinite(lon));
    if (points.length) {
      setMapState({ bounds: boundWithMinimumArea(points), center: undefined, zoom: undefined });
      setTimeout(() => mwtRef.current?.map?.updateZoom(), 1);
    }
  };

  return { mapState, setMapState, focusToPoint, focusToLeg, navigateMap, setMWTRef, mwtRef };
}
