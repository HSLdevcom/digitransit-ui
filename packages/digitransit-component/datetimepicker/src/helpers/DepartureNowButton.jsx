import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import styles from './styles.scss';

/**
 * Button for selecting the current departure time.
 */
export default function DepartureNowButton({ onClick, htmlId, lang }) {
  const [t] = useTranslation(undefined, { lng: lang });

  return (
    <>
      <button
        id={`${htmlId}-now`}
        type="button"
        className={styles['departure-now-button']}
        onClick={onClick}
        aria-describedby={`${htmlId}-now-description`}
      >
        {t('departure-now')}
      </button>
      <span id={`${htmlId}-now-description`} className={styles['sr-only']}>
        {t('accessible-departure-now')}
      </span>
    </>
  );
}

DepartureNowButton.propTypes = {
  onClick: PropTypes.func.isRequired,
  htmlId: PropTypes.string.isRequired,
  lang: PropTypes.string.isRequired,
};
