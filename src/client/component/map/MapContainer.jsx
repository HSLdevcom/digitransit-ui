import PropTypes from 'prop-types';
import cx from 'classnames';
import { useContext } from 'react';
import MapBottomsheetContext from './MapBottomsheetContext';
import Map from './Map';
import { useConfigContext } from '../../hooks/ConfigContext';
import useGeoJsonObjects from '../../hooks/useGeoJsonObjects';

export default function MapContainer({ className = '', children, ...props }) {
  const bottomsheet = useContext(MapBottomsheetContext);
  const config = useConfigContext();
  const geoJson = useGeoJsonObjects(config.geoJson);
  return (
    <div
      className={cx('map', className, { 'map--with-bottom-sheet': !!bottomsheet })}
      ref={bottomsheet?.setMapElement}
      style={
        bottomsheet ? { '--bottom-sheet-overlap': `${bottomsheet.bottomPadding}px` } : undefined
      }
    >
      <Map {...props} bottomPadding={bottomsheet?.bottomPadding} geoJson={geoJson} />
      {children}
    </div>
  );
}

MapContainer.propTypes = { className: PropTypes.string, children: PropTypes.node };
