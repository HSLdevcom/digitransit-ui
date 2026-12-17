import PropTypes from 'prop-types';
import { FormattedMessage } from 'react-intl';

/**
 * Text that only screen readers get. Give either a translation id with optional values,
 * or the text as children. Other props, such as role and aria-live, are passed
 * to the element. Use htmlId for the id attribute of the element, since id is the translation id.
 * The element is a span unless another tag is given with as, for example as="h2".
 */
export default function SrMessage({ id, htmlId, values, children, as: Tag = 'span', ...rest }) {
  return (
    <Tag {...rest} id={htmlId} className="sr-only">
      {id ? <FormattedMessage id={id} values={values} /> : children}
    </Tag>
  );
}

SrMessage.propTypes = {
  id: PropTypes.string,
  htmlId: PropTypes.string,
  values: PropTypes.objectOf(PropTypes.node),
  children: PropTypes.node,
  as: PropTypes.elementType,
};
