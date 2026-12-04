import { FormattedMessage, useIntl } from 'react-intl';
import PropTypes from 'prop-types';
import SearchAutosuggest from '../../SearchAutosuggest';
import { useConfigContext } from '../../../hooks/ConfigContext';
import { useFilterContext } from './FiltersContext';

const searchSources = ['Favourite', 'History', 'Datasource'];

export default function EntitySearch({ filterId }) {
  const intl = useIntl();
  const {
    getAutoSuggestIcons,
    colors: { iconColors },
    iconModeSet,
  } = useConfigContext();
  const { selectedFilters, setFilter, removeFilter } = useFilterContext();

  const selectHandler = ({ address, gtfsId }) => {
    setFilter(filterId, { gtfsId, address });
  };

  return (
    <div>
      <FormattedMessage
        id="traffic-now_filters_entity-search"
        defaultMessage="Search for individual route or stop"
      >
        {msg => (
          <label id="entity-search-label" htmlFor="entity-search" className="input-legend">
            {msg}
          </label>
        )}
      </FormattedMessage>
      <SearchAutosuggest
        appElement="#app"
        icon="search"
        id="entity-search"
        lang={intl.locale}
        externalLabelId="entity-search-label"
        inputClassName="traffic-now__filters-entity-search--input"
        mobileLabel={intl.formatMessage({ id: 'traffic-now_filters_entity-search' })}
        placeholder="traffic-now_filters_entity-search--placeholder"
        geocodingSize={40}
        sources={searchSources}
        value={selectedFilters[filterId]?.address}
        targets={['Stops', 'Stations', 'Routes']}
        selectHandler={selectHandler} // prop for context handler
        getAutoSuggestIcons={getAutoSuggestIcons}
        modeIconColors={iconColors}
        modeSet={iconModeSet}
        onClear={() => removeFilter(filterId)}
      />
    </div>
  );
}

EntitySearch.propTypes = { filterId: PropTypes.string.isRequired };
