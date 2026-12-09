import cx from 'classnames';
import PropTypes from 'prop-types';
import ShowOnMapButton from './ShowOnMapButton';

/**
 * Top line of a leg's instruction column: the place, and a button that focuses the map on it.
 */
export default function LegPlaceHeader({
  noSeparator = false,
  via = false,
  target,
  focusAction,
  children,
}) {
  return (
    <div className={cx('itinerary-leg-first-row', { first: noSeparator, via })}>
      {children}
      <ShowOnMapButton target={target} focusAction={focusAction} />
    </div>
  );
}

LegPlaceHeader.propTypes = {
  /** Omit the separator line above the row. */
  noSeparator: PropTypes.bool,
  /** Taller row for a via point. */
  via: PropTypes.bool,
  target: PropTypes.string,
  focusAction: PropTypes.func.isRequired,
  children: PropTypes.node,
};
