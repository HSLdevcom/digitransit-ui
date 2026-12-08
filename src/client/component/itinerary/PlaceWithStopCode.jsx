import PropTypes from 'prop-types';

/** A place name with the stop code and platform shown after it. */
export default function PlaceWithStopCode({ stopCode, children }) {
  return (
    <div className="itinerary-leg-row">
      {children}
      <div className="stop-code-container">{stopCode}</div>
    </div>
  );
}

PlaceWithStopCode.propTypes = { stopCode: PropTypes.node, children: PropTypes.node };
