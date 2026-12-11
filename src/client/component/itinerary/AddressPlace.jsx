import PropTypes from 'prop-types';

/**
 * Address on the first line and the municipality or other place below it.
 * Children are placed inside the address line, details between the address and the place.
 */
export default function AddressPlace({ address, place, details, srHidden = false, children }) {
  return (
    <div className="address-container" aria-hidden={srHidden || undefined}>
      <div className="address">
        {address}
        {children}
      </div>
      {details}
      <div className="place">{place}</div>
    </div>
  );
}

AddressPlace.propTypes = {
  address: PropTypes.node,
  place: PropTypes.string,
  details: PropTypes.node,
  /** Hide from screen readers when the row's sr-only text already tells the place. */
  srHidden: PropTypes.bool,
  children: PropTypes.node,
};
