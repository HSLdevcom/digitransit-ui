import Icon from '@digitransit-component/digitransit-component-icon';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';

/**
 * Input clear button element
 * @typedef {object} ClearButtonProps
 * @property {string} color // hex color string
 * @property {() => void} clearInput
 * @property {() => void} [onKeyDown]
 * @property {(e: FocusEvent) => void} [onBlur]
 * @param {ClearButtonProps} props
 * @returns {JSX.Element}
 */
export const ClearButton = ({ color, clearInput, onKeyDown, onBlur, styles }) => {
  const { formatMessage } = useIntl();
  return (
    <button
      type="button"
      className={styles['clear-input']}
      onClick={clearInput}
      aria-label={formatMessage({ id: 'clear-button-label' })}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
    >
      <Icon img="close" color={color} />
    </button>
  );
};

ClearButton.propTypes = {
  color: PropTypes.string.isRequired,
  clearInput: PropTypes.func.isRequired,
  onKeyDown: PropTypes.func.isRequired,
  onBlur: PropTypes.func,
  styles: PropTypes.objectOf(PropTypes.string).isRequired,
};
