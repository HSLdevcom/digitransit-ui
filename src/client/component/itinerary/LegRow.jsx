import cx from 'classnames';
import PropTypes from 'prop-types';
import SrMessage from '../SrMessage';

/**
 * Layout of one itinerary row: time column, circle line and instruction column.
 * The children are rendered in the instruction column.
 */
export default function LegRow({
  srText,
  timeColumn,
  circleLine,
  className,
  style,
  rowClassName,
  after,
  children,
}) {
  return (
    <div className={cx('itinerary-row', rowClassName)}>
      {srText && <SrMessage>{srText}</SrMessage>}
      {timeColumn}
      {circleLine}
      <div className={cx('itinerary-instruction-column', className)} style={style}>
        {children}
      </div>
      {after}
    </div>
  );
}

LegRow.propTypes = {
  srText: PropTypes.node,
  timeColumn: PropTypes.node,
  circleLine: PropTypes.node,
  /** Extra classes for the instruction column. */
  className: PropTypes.oneOfType([PropTypes.string, PropTypes.array, PropTypes.object]),
  style: PropTypes.objectOf(PropTypes.oneOfType([PropTypes.string, PropTypes.number])),
  rowClassName: PropTypes.oneOfType([PropTypes.string, PropTypes.array, PropTypes.object]),
  /** Rendered after the instruction column. */
  after: PropTypes.node,
  children: PropTypes.node,
};
