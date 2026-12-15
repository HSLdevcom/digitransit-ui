import PropTypes from 'prop-types';
import { FormattedMessage } from 'react-intl';

/**
 * Text that only screen readers get. Give either a translation id with optional values,
 * or a ready made value (or children). Other props, such as role and aria-live, are passed
 * to the span.
 */
export default function SrMessage({ id, values, value, children, ...rest }) {
  return (
    <span {...rest} className="sr-only">
      {id ? <FormattedMessage id={id} values={values} /> : (value ?? children)}
    </span>
  );
}

SrMessage.propTypes = {
  id: PropTypes.string,
  values: PropTypes.objectOf(PropTypes.node),
  value: PropTypes.node,
  children: PropTypes.node,
};
