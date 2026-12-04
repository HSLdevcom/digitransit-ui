import Icon from '@digitransit-component/digitransit-component-icon';
import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';

/**
 * Input clear button element
 * @typedef {object} ClearButtonProps
 * @property {string} color // hex color string
 * @property {() => void} clearInput
 * @property {() => void} [onKeyDown]
 * @param {ClearButtonProps} props
 * @returns {JSX.Element}
 */
export const ClearButton = ({ color, clearInput, onKeyDown, styles }) => {
  const { formatMessage } = useIntl();
  return (
    <button
      type="button"
      className={styles['clear-input']}
      onClick={clearInput}
      aria-label={formatMessage({ id: 'clear-button-label' })}
      onKeyDown={onKeyDown}
    >
      <Icon img="close" color={color} />
    </button>
  );
};

ClearButton.propTypes = {
  color: PropTypes.string.isRequired,
  clearInput: PropTypes.func.isRequired,
  onKeyDown: PropTypes.func.isRequired,
  styles: PropTypes.objectOf(PropTypes.string).isRequired,
};
