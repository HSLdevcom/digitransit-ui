import PropTypes from 'prop-types';
import { useTranslation } from 'react-i18next';
import styles from './styles.scss';

/**
 * Radio controls for selecting departure or arrival time.
 */
export default function DepartureOrArrivalSelector({
  value,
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

  return (
    <Container className={containerClass}>
      {['departure', 'arrival'].map(mode => (
        <label
          key={mode}
          htmlFor={`${idPrefix}-${mode}`}
          className={`${labelClass}
            ${styles[value === mode ? 'active' : undefined]}`}
        >
          {t(mode)}
          <input
            id={`${idPrefix}-${mode}`}
            name={`${htmlId}-departureOrArrival`}
            type="radio"
            value={mode}
            className={styles['radio-textbutton']}
            onChange={() => onChange(mode)}
            checked={value === mode}
          />
        </label>
      ))}
    </Container>
  );
}

DepartureOrArrivalSelector.propTypes = {
  value: PropTypes.oneOf(['departure', 'arrival']).isRequired,
  onChange: PropTypes.func.isRequired,
  htmlId: PropTypes.string.isRequired,
  lang: PropTypes.string.isRequired,
  mobile: PropTypes.bool,
};
