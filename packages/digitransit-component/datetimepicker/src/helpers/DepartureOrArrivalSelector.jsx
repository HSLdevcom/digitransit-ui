import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import styles from './styles.scss';

/**
 * Radio controls for selecting departure or arrival time.
 */
export default function DepartureOrArrivalSelector({
  isArriveBy,
  onChange,
  htmlId,
  lang,
  mobile = false,
}) {
  const [t] = useTranslation(undefined, { lng: lang });
  const containerClass = mobile ? styles['tab-row'] : styles['departure-or-arrival-container'];
  const labelClass = mobile ? styles['radio-tab-label'] : styles['radio-textbutton-label'];
  const idPrefix = mobile ? `${htmlId}-modal` : htmlId;
  const Container = mobile ? 'div' : 'span';
  const selectedValue = isArriveBy ? 'arrival' : 'departure';

  return (
    <Container className={containerClass}>
      {['departure', 'arrival'].map(value => (
        <label
          key={value}
          htmlFor={`${idPrefix}-${value}`}
          className={`${labelClass}
            ${styles[selectedValue === value ? 'active' : undefined]}`}
        >
          {t(value)}
          <input
            id={`${idPrefix}-${value}`}
            name={`${htmlId}-departureOrArrival`}
            type="radio"
            value={value}
            className={styles['radio-textbutton']}
            onChange={onChange}
            checked={selectedValue === value}
          />
        </label>
      ))}
    </Container>
  );
}

DepartureOrArrivalSelector.propTypes = {
  isArriveBy: PropTypes.bool.isRequired,
  onChange: PropTypes.func.isRequired,
  htmlId: PropTypes.string.isRequired,
  lang: PropTypes.string.isRequired,
  mobile: PropTypes.bool,
};
