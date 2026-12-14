import PropTypes from 'prop-types';
import Icon from '../Icon';

export default function MapControlButton({ handleClick, ariaLabel, color, img }) {
  return (
    <button
      type="button"
      className="map-control-button"
      onClick={handleClick}
      aria-label={ariaLabel}
    >
      <Icon img={img} color={color} />
    </button>
  );
}

MapControlButton.propTypes = {
  handleClick: PropTypes.func.isRequired,
  img: PropTypes.string.isRequired,
  color: PropTypes.string.isRequired,
  ariaLabel: PropTypes.string.isRequired,
};
