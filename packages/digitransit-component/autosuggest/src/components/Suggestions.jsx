import SuggestionItem from '@digitransit-component/digitransit-component-suggestion-item';
import { memo } from 'react';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import cx from 'classnames';
import { getSuggestionContent, translateFutureRouteSuggestionTime } from '../utils/utils';

const Suggestion = memo(function Suggestion({
  item,
  getItemProps,
  highlightedIndex,
  itemIndex,
  styles,
  ...rest
}) {
  const { formatMessage, locale } = useIntl();
  const newItem =
    item.type === 'FutureRoute'
      ? { ...item, translatedText: translateFutureRouteSuggestionTime(item, locale, formatMessage) }
      : item;
  const content = getSuggestionContent(item, formatMessage);
  return (
    <li
      className={cx(
        styles.suggestion,
        highlightedIndex === itemIndex && styles.suggestionHighlighted,
      )}
      {...getItemProps({ index: itemIndex })}
    >
      <SuggestionItem item={newItem} content={content} lng={locale} {...rest} />
    </li>
  );
});
const itemShape = PropTypes.shape({
  name: PropTypes.string,
  type: PropTypes.string,
  address: PropTypes.string,
  selectedIconId: PropTypes.string,
  iconColor: PropTypes.string,
  translatedText: PropTypes.string,
  properties: PropTypes.shape({
    layer: PropTypes.string,
    color: PropTypes.string,
    localadmin: PropTypes.string,
    mode: PropTypes.string,
    id: PropTypes.string,
    source: PropTypes.string,
    arrowClicked: PropTypes.bool,
    destination: PropTypes.shape({ name: PropTypes.string, localadmin: PropTypes.string }),
    origin: PropTypes.shape({ name: PropTypes.string, localadmin: PropTypes.string }),
  }),
});

Suggestion.propTypes = {
  item: itemShape.isRequired,
  getItemProps: PropTypes.func.isRequired,
  highlightedIndex: PropTypes.number.isRequired,
  itemIndex: PropTypes.number.isRequired,
  styles: PropTypes.objectOf(PropTypes.string).isRequired,
};

export const Suggestions = memo(function Suggestions({
  suggestions,
  getMenuProps,
  label,
  labelledBy,
  getItemProps,
  styles,
  hidden,
  renderClearHistoryButton = false,
  handleClearHistory = () => undefined,
  ...rest
}) {
  const { formatMessage } = useIntl();
  return (
    <div
      className={cx([
        styles.suggestionsContainerOpen,
        styles.suggestionsContainer,
        hidden && styles.hidden,
      ])}
    >
      <ul
        className={styles.suggestionsList}
        {...getMenuProps({
          // Downshift would otherwise reference its own, unrendered label.
          'aria-label': label,
          'aria-labelledby': labelledBy,
        })}
      >
        {suggestions.map((suggestion, i) => {
          return (
            <Suggestion
              key={`${suggestion.type}-${
                suggestion.properties.gid ||
                suggestion.properties.gtfsId ||
                JSON.stringify(suggestion.properties)
              }`}
              getItemProps={getItemProps}
              itemIndex={i}
              item={suggestion}
              styles={styles}
              {...rest}
            />
          );
        })}
      </ul>
      {renderClearHistoryButton && (
        <button
          onClick={handleClearHistory}
          type="button"
          className={styles['clear-search-history']}
        >
          {formatMessage({ id: 'clear-search-history' })}
        </button>
      )}
    </div>
  );
});

Suggestions.propTypes = {
  suggestions: PropTypes.arrayOf(itemShape).isRequired,
  getMenuProps: PropTypes.func.isRequired,
  label: PropTypes.string,
  labelledBy: PropTypes.string,
  getItemProps: PropTypes.func.isRequired,
  styles: PropTypes.objectOf(PropTypes.string).isRequired,
  hidden: PropTypes.bool.isRequired,
  renderClearHistoryButton: PropTypes.bool,
  handleClearHistory: PropTypes.func,
};
