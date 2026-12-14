import { useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import cx from 'classnames';
import { useFilterContext } from './FiltersContext';
import { useConfigContext } from '../../../hooks/ConfigContext';
import { getTransportModes } from '../../../utils/modeUtils';
import { TrafficNowTransportModes } from '../../../../shared/utils/constants';
import Icon from '../../Icon';
import { useBreakpoint } from '../../../hooks/BreakpointContext';

export default function VehicleModesFilter({ filterId }) {
  const config = useConfigContext();
  const intl = useIntl();
  const { selectedFilters, setFilter } = useFilterContext();
  const breakpoint = useBreakpoint();
  const isMobile = breakpoint !== 'large';

  const handleCheck = option => {
    const checked = selectedFilters[filterId] || [];

    if (checked.includes(option)) {
      setFilter(
        filterId,
        checked.filter(c => c !== option),
      );
    } else {
      setFilter(filterId, [...checked, option]);
    }
  };

  const availableModes = Object.entries(getTransportModes(config)).reduce((acc, [k, v]) => {
    if (v.availableForSelection && TrafficNowTransportModes.includes(k.toUpperCase())) {
      acc.push(k);
    }
    return acc;
  }, []);
  if (availableModes.length <= 1) {
    return null;
  }

  return (
    <fieldset className={cx({ mobile: isMobile })}>
      <legend className="input-legend">
        {intl.formatMessage({
          id: 'traffic-now_filters_vehicle-mode',
          defaultMessage: 'Filter by vehicle mode',
        })}
      </legend>
      {availableModes.map(option => {
        const isChecked = selectedFilters[filterId]?.includes(option) || false;
        return (
          <label
            key={option}
            className={cx(['traffic-now__filters-mode-option', { mobile: isMobile }])}
          >
            <input type="checkbox" checked={isChecked} onChange={() => handleCheck(option)} />
            <span className="tag-normal">
              <Icon
                img={`icon_${option.toLowerCase()}`}
                className={option.toLowerCase()}
                height={1.5}
                width={1.5}
              />
              {intl.formatMessage({ id: option.toLowerCase() })}
            </span>
            <span
              className={`traffic-now__filters-mode-option-checkbox${isChecked ? ' checked' : ''}`}
              aria-hidden="true"
            >
              <Icon img="icon_checkbox" height={1.5} width={1.5} />
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

VehicleModesFilter.propTypes = { filterId: PropTypes.string.isRequired };
