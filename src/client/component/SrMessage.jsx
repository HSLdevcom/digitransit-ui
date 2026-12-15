import PropTypes from 'prop-types';
import { FormattedMessage } from 'react-intl';

/**
 * Text that only screen readers get. Give either a translation id with optional values,
 * or a ready made value (or children). Other props, such as role and aria-live, are passed
 * to the span. Use htmlId for the id attribute of the span, since id is the translation id.
 */
export default function SrMessage({ id, htmlId, values, value, children, ...rest }) {
  return (
    <span {...rest} id={htmlId} className="sr-only">
      {id ? <FormattedMessage id={id} values={values} /> : (value ?? children)}
    </span>
  );
}

SrMessage.propTypes = {
  id: PropTypes.string,
  htmlId: PropTypes.string,
  values: PropTypes.objectOf(PropTypes.node),
  value: PropTypes.node,
  children: PropTypes.node,
};
