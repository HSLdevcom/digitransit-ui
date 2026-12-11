import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import styles from './styles.module.scss';

/**
 * Radio controls for selecting departure or arrival time.
 */
export default function DepartureOrArrivalSelector({
  isArriveBy,
  onChange,
  htmlId,
  mobile = false,
}) {
  const { formatMessage } = useIntl();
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
          {formatMessage({ id: value })}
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
  mobile: PropTypes.bool,
};
