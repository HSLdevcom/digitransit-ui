import PropTypes from 'prop-types';
import LegPlaceHeader from './LegPlaceHeader';
import LegArrowIcon from './LegArrowIcon';
import AddressPlace from './AddressPlace';

export default function WalkLegOrigin({ address, place, showArrow, target, focusAction }) {
  return (
    <LegPlaceHeader noSeparator target={target} focusAction={focusAction}>
      <AddressPlace address={address} place={place} srHidden>
        {showArrow && <LegArrowIcon />}
      </AddressPlace>
    </LegPlaceHeader>
  );
}

WalkLegOrigin.propTypes = {
  address: PropTypes.string,
  place: PropTypes.string,
  showArrow: PropTypes.bool.isRequired,
  target: PropTypes.string.isRequired,
  focusAction: PropTypes.func.isRequired,
};
