import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import styles from './styles.module.scss';

/**
 * Button for selecting the current departure time.
 */
export default function DepartureNowButton({ onClick, htmlId }) {
  const { formatMessage } = useIntl();

  return (
    <>
      <button
        id={`${htmlId}-now`}
        type="button"
        className={styles['departure-now-button']}
        onClick={onClick}
        aria-describedby={`${htmlId}-now-description`}
      >
        {formatMessage({ id: 'departure-now' })}
      </button>
      <span id={`${htmlId}-now-description`} className={styles['sr-only']}>
        {formatMessage({ id: 'accessible-departure-now' })}
      </span>
    </>
  );
}

DepartureNowButton.propTypes = {
  onClick: PropTypes.func.isRequired,
  htmlId: PropTypes.string.isRequired,
};
