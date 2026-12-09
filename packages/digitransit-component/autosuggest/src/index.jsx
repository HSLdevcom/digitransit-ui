import PropTypes from 'prop-types';
import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { IntlProvider, useIntl } from 'react-intl';
import cx from 'classnames';
import { executeSearch } from '@digitransit-search-util/digitransit-search-util-execute-search-immediate';
import { useCombobox } from 'downshift';
import { STOP_STATUS } from '@digitransit-component/digitransit-component-suggestion-item';
import Icon, { defaultColors } from '@digitransit-component/digitransit-component-icon';
import translations from './utils/translations';
import styles from './components/styles.module.scss';
import { getSuggestionValue, scrollItemIntoView, suggestionAsAriaContent } from './utils/utils';
import MobileView from './components/MobileView';
import { Input } from './components/Input';
import { Suggestions } from './components/Suggestions';
import { searchReducer } from './utils/searchReducer';

// Hoisted so these defaults are referentially stable across renders. Using
// inline object/array literals as parameter defaults (e.g. `sources = []`)
// creates a brand-new reference on every render in which the caller omits
// the prop, which in turn invalidates every hook (useEffect/useCallback/
// useMemo) that depends on them - e.g. causing `fetchSuggestions` to be
// recreated and refetch on every render, and the `RESET_SOURCES` effect to
// fire in a loop.
const DEFAULT_SOURCES = [];
const DEFAULT_PATH_OPTS = { routesPrefix: 'linjat', stopsPrefix: 'pysakit' };
const DEFAULT_REF_POINT = {};

const getAriaProps = ({
  id,
  ariaLabel,
  externalLabelId,
  formatMessage,
  isMobile,
  suggestions,
  value,
  required,
  movesFocusOnSelect,
}) => {
  const ariaBarId = id.replace('searchfield-', '');
  const SearchBarId =
    ariaLabel ||
    (externalLabelId
      ? ''
      : formatMessage({ id: ariaBarId }).replace('searchfield-', '').concat('.')); // Full stop makes screen reader speech clearer.
  const ariaRequiredText = required ? `${formatMessage({ id: 'required' })}.` : '';
  const ariaLabelInstructions = isMobile
    ? formatMessage({ id: 'search-autosuggest-label-instructions-mobile' })
    : formatMessage({ id: 'search-autosuggest-label-instructions-desktop' });
  const movingToDestinationFieldText = movesFocusOnSelect
    ? formatMessage({ id: 'search-autosuggest-label-move-to-destination' })
    : '';
  const ariaLabelText = ariaLabelInstructions.concat(' ').concat(movingToDestinationFieldText);

  const ariaSuggestionLen = formatMessage(
    { id: 'search-autosuggest-len' },
    { count: suggestions.length },
  );

  const ariaCurrentSuggestion =
    suggestionAsAriaContent({ suggestions, formatMessage }) || value
      ? formatMessage(
          { id: 'search-current-suggestion' },
          {
            selection:
              suggestionAsAriaContent({ suggestions, formatMessage }).toLowerCase() || value,
          },
        )
      : '';

  return { SearchBarId, ariaRequiredText, ariaLabelText, ariaSuggestionLen, ariaCurrentSuggestion };
};

const positions = [
  'Valittu sijainti',
  'Nykyinen sijaintisi',
  'Current position',
  'Selected location',
  'Vald position',
  'Använd min position',
  'Min position',
  'Käytä nykyistä sijaintia',
  'Use current location',
  'Your current location',
  'Wybrane miejsce',
];

/**
 * Takes the targets and modifies them based on ownPlaces and isLocationSearch
 * @param {object} props
 * @param {string[]} props.targets
 * @param {boolean} props.isLocationSearch
 * @param {boolean} props.isMobile
 * @param {boolean} props.ownPlaces
 * @param {string[]} props.sources
 * @returns {string[]} newTargets
 */
const getNewTargets = ({ targets, isLocationSearch, isMobile, ownPlaces, sources }) => {
  const useAll = !targets?.length;
  // Default: neither the ownPlaces nor the "explicit, non-empty targets"
  // case applies (e.g. the common "leave targets empty to search
  // everything" usage) - pass targets through unchanged rather than
  // leaving newTargets undefined, which would crash downstream calls like
  // `targets.includes(...)` in getSearchResults.
  let newTargets = targets;
  if (ownPlaces) {
    newTargets = ['Locations'];
    if (useAll || targets.includes('Stops')) {
      newTargets.push('Stops');
    }
    if (useAll || targets.includes('Stations')) {
      newTargets.push('Stations');
    }
    if (useAll || targets.includes('VehicleRentalStations')) {
      newTargets.push('VehicleRentalStations');
    }
  } else if (!useAll) {
    newTargets = [...targets];
    // in desktop, favorites are accessed via sub search
    if (isLocationSearch && !isMobile && (!sources.length || sources.includes('Favourite'))) {
      newTargets.push('SelectFromOwnLocations');
    }
  }
  return newTargets;
};

/**
 * An autosuggest search input for finding locations, stops, stations, routes and vehicle rental stations.
 *
 * @example
 * const searchContext = {
 *   isPeliasLocationAware: false // true / false does Let Pelias suggest based on current user location
 *   minimalRegexp: undefined // used for testing min. regexp. For example: new RegExp('.{2,}'),
 *   lineRegexp: undefined //  identify searches for route numbers/labels: bus | train | metro. For example: new RegExp(
 *    //   '(^[0-9]+[a-z]?$|^[yuleapinkrtdz]$|(^m[12]?b?$))',
 *    //  'i',
 *    //  ),
 *   URL_PELIAS: '' // url for pelias searches
 *   feedIDs: ['HSL', 'HSLLautta'] // FeedId's like  [HSL, HSLLautta]
 *   geocodingSources: ['oa','osm','nlsfi']  // sources for geocoding
 *   geocodingSearchParams; {}  // Searchparmas fro geocoding
 *   getFavouriteLocations: () => ({}),    // Function that returns array of favourite locations.
 *   getFavouriteStops: () => ({}),        // Function that returns array of favourite stops.
 *   getLanguage: () => ({}),              // Function that returns current language.
 *   getFavouriteRoutes: () => ({}),       // Function that returns array of favourite routes.
 *   getPositions: () => ({}),             // Function that returns user's geolocation.
 *   getRoutesQuery: () => ({}),           // Function that returns query for fetching routes.
 *   getStopAndStationsQuery: () => ({}),  // Function that fetches favourite stops and stations from graphql API.
 *   getFavouriteRoutesQuery: () => ({}),  // Function that returns query for fetching favourite routes.
 *   getFavouriteVehicleRentalStations: () => ({}),  // Function that returns favourite bike rental station.
 *   getFavouriteVehicleRentalStationsQuery: () => ({}), // Function that returns query for fetching favourite bike rental stations.
 *   getHasOtpLocationFavourites: () => ({}), // Optional. Function that returns whether any OTP-backed favourite is currently available.
 *   startLocationWatch: () => ({}),       // Function that locates users geolocation.
 *   saveSearch: () => ({}),               // Function that saves search to old searches store.
 *   clearOldSearches: () => ({}),         // Function that clears old searches store.
 *   getFutureRoutes: () => ({}),          // Function that return future routes
 *   saveFutureRoute: () => ({}),          // Function that saves a future route
 *   clearFutureRoutes: () => ({}),        // Function that clears future routes
 * };
 * const lang = 'fi'; // en, fi or sv
 * const onSelect = (item, id) => {
 *    // Funtionality when user selects a suggesions. No default implementation is given.
 *    return null;
 * };
 * const onClear = id => {
 *    // Called  when user clicks the clear search string button. No default implementation.
 *    return null;
 * };
 * const getAutoSuggestIcons: {
 *   // Called for every city bike station rendered as a search suggestion. Should return the icon and
 *   // color used for that station. Two icons are available, 'citybike-stop-digitransit' anditybike-stop-digitransit-secondary'.
 *   citybikes: station => {
 *      return ['citybike-stop-digitransit', '#f2b62d'];
 *   }
 * }
 * const transportMode = undefined;
 * const placeholder = "stop-near-you";
 * const targets = ['Locations', 'Stops', 'Routes']; // Defines what you are searching. Options are Locations, Stops, Stations, Routes, VehicleRentalStations, FutureRoutes, MapPosition and CurrentPosition. Leave empty to search all targets.
 * const sources = ['Favourite', 'History', 'Datasource'] // Defines where you are searching. all available are: Favourite, History (previously searched searches) and Datasource. Leave empty to use all sources.
 * return (
 *  <DTAutosuggest
 *    appElement={appElement} // Required. Root element's id. Needed for react-modal component.
 *    searchContext={searchContext}
 *    icon="origin" // Optional String for icon that is shown left of searchfield. used with Icon library
 *    id="origin" // used for style props and info for component.
 *    placeholder={placeholder} // String that is showns initally in search field
 *    value="" // e.g. user typed string that is shown in search field
 *    onSelect={onSelect}
 *    onClear={onClear}
 *    lang={lang}
 *    getAutoSuggestIcons={getAutoSuggestIcons}
 *    transportMode={transportMode} // transportmode with which we filter the routes, e.g. route-BUS
 *    geocodingSize={10} // defines how many stops and stations to fetch from geocoding. Useful if you want to filter the results and still get a reasonable amount of suggestions.
 *    filterResults={results => return results} // Optional filtering function for routes and stops
 *    handelViaPoints={() => return null } // Optional Via point handling logic. This is currently managed with DTAutosuggestpanel by default, but if DTAutosuggest is used seperatelly own implementation must be provided.
 *    focusChange={() => return null} // When suggestion is selected, handle changing focus. This is currently managed with DTAutosuggestpanel by default, but if DTAutosuggest is used seperatelly own implementation must be provided.
 *    storeRef={() => return null} // Functionality to store refs. Currenlty managed with DTAutosuggestpanel by default, but if DTAutosuggest is used seperatelly own implementation must be provided.
 *    sources={sources}
 *    targets={targets}
 *    isMobile  // Optional. Defaults to false. Whether to use mobile search.
 *    mobileLabel="Custom label" // Optional. Custom label text for autosuggest field on mobile.
 *    inputClassName="" // Optional. Custom classname applied to the input element of the component for providing CSS styles.
 *    translatedPlaceholder= // Optional. Custon translated placeholder text for autosuggest field.
 *
 * @typedef DTAutosuggestProps
 * @property {string} appElement
 * @property {string} id
 * @property {string} placeholder
 * @property {function} onSelect
 * @property {string} [icon]
 * @property {string} [value]
 * @property {function} [onClear]
 * @property {string} [lang]
 * @property {Object} [getAutoSuggestIcons]
 * @property {function} [handleViaPoints]
 * @property {function} [focusChange]
 * @property {function} [storeRef]
 * @property {boolean} [isMobile]
 * @property {string} [mobileLabel]
 * @property {string} [inputClassName]
 * @property {string} [translatedPlaceholder]
 * @property {boolean} [required]
 * @property {string} [externalLabelId] id of a visible <label for={id}> that names the input
 * @property {string} [extraDescription] text appended to the accessible description of the input
 * @property {boolean} [movesFocusOnSelect] whether the description says that focus moves to the destination field after selecting; defaults to true for the origin field
 * @property {Object} [colors]
 * @property {string} [modeSet]
 * @property {boolean} [showScroll]
 * @property {boolean} [isEmbedded]
 * Geocoding related props
 * @property {Object} searchContext
 * @property {string} [transportMode]
 * @property {string[]} [targets]
 * @property {string[]} [sources]
 * @property {number} [geocodingSize]
 * @property {function} [filterResults]
 * @property {Object} [pathOpts]
 * @property {Object} [refPoint]
 * @param {DTAutosuggestProps} props
 * @param {string[]} [props.sources=[]]
 * @param {Object} [props.pathOpts={routesPrefix: 'linjat', stopsPrefix: 'pysakit'}]
 * @param {Object} [props.refPoint={}]
 * @returns {JSX.Element}
 */
function DTAutosuggest({
  appElement,
  id,
  placeholder,
  onSelect,
  icon,
  value = '',
  onClear,
  getAutoSuggestIcons,
  handleViaPoints,
  focusChange,
  storeRef,
  isMobile = false,
  mobileLabel,
  inputClassName = '',
  translatedPlaceholder,
  required = false,
  externalLabelId,
  extraDescription = '',
  movesFocusOnSelect = id === 'origin',
  ariaLabel,
  colors = defaultColors,
  modeSet,
  showScroll = false,
  isEmbedded = false,
  transportMode,
  targets,
  sources = DEFAULT_SOURCES,
  geocodingSize,
  filterResults,
  searchContext,
  pathOpts = DEFAULT_PATH_OPTS,
  refPoint = DEFAULT_REF_POINT,
}) {
  const { formatMessage } = useIntl();
  const initialState = {
    suggestions: [],
    loading: false,
    sources,
    showOwnPlaces: false,
    pendingSelection: null,
    isCleared: false,
    renderMobile: false,
    value,
    isMenuOpen: false,
  };
  const [state, dispatch] = useReducer(searchReducer, initialState);
  // Reset the state when value or sources change, this also triggers a new search
  useEffect(() => dispatch({ type: 'RESET', initialState }), [value]);
  useEffect(() => dispatch({ type: 'RESET_SOURCES', sources }), [sources]);
  // create and store input ref in the parent if storeRef is provided
  const inputRef = useRef(id);
  // Tracks whether the user pressed enter/clicked an item while suggestions
  // were still loading; a ref (rather than reducer state) is used because
  // setting it is a pure bookkeeping side effect of the stateReducer below,
  // not something that should itself trigger a render or round-trip through
  // another dispatch.
  const pendingEnterRef = useRef(false);
  // Identifies the latest search so results of superseded searches are ignored.
  const searchIdRef = useRef(0);
  useEffect(() => {
    if (storeRef) {
      storeRef(inputRef.current);
    }
  }, [inputRef.current]);

  const fetchSuggestions = useCallback(() => {
    const useAll = !targets?.length;
    const isLocationSearch = useAll || targets.includes('Locations');

    const newTargets = getNewTargets({
      targets,
      isLocationSearch,
      isMobile,
      ownPlaces: state.showOwnPlaces,
      sources: state.sources,
    });
    // remove  location favourites in desktop search (collection item replaces it in target array)
    const newSources = state.sources
      ? state.sources.filter(
          s => !isLocationSearch || !s === 'Favourite' || state.showOwnPlaces || isMobile,
        )
      : state.sources;
    searchIdRef.current += 1;
    const searchId = searchIdRef.current;
    executeSearch(
      newTargets,
      newSources,
      transportMode,
      searchContext,
      filterResults,
      geocodingSize,
      { input: state.value || '' },
      searchResult => {
        if (searchId !== searchIdRef.current) {
          return;
        }
        if (searchResult == null) {
          dispatch({ type: 'FETCH_SUGGESTIONS', loading: true });
          return;
        }

        const newSuggestions = (searchResult.results || [])
          .filter(
            suggestion =>
              suggestion.type !== 'FutureRoute' ||
              (suggestion.type === 'FutureRoute' && suggestion.properties.time > Date.now() / 1000),
          )
          .map(suggestion => {
            if (
              suggestion.type === 'CurrentLocation' ||
              suggestion.type === 'SelectFromMap' ||
              suggestion.type === 'SelectFromOwnLocations' ||
              suggestion.type === 'back'
            ) {
              const translatedSuggestion = { ...suggestion };
              translatedSuggestion.properties.labelId = formatMessage({
                id: suggestion.properties.labelId,
              });
              return translatedSuggestion;
            }
            return suggestion;
          });

        dispatch({ type: 'FETCH_SUGGESTIONS', loading: false, suggestions: newSuggestions });
      },
      pathOpts,
      refPoint,
    );
  }, [
    state.value,
    state.sources,
    state.showOwnPlaces,
    targets,
    transportMode,
    searchContext,
    filterResults,
    geocodingSize,
    isMobile,
    pathOpts,
    refPoint,
    id,
    formatMessage,
  ]);

  const selectSuggestion = useCallback(
    (suggestion, index) => {
      if (!suggestion) {
        return;
      }
      if (handleViaPoints) {
        handleViaPoints(suggestion, index);
      } else {
        onSelect(suggestion, id);
      }
      if (focusChange && (!isMobile || isEmbedded)) {
        focusChange();
      }
      if (inputRef.current) {
        inputRef.current.blur();
      }
    },
    [isMobile],
  );

  const onSelectedItemChange = changes => {
    const { selectedItem } = changes;
    if (!selectedItem) {
      return;
    }
    // These are sentinel navigation items, not real suggestions: react to
    // them here (the designated place for side effects) instead of from
    // inside the stateReducer, which should stay a pure function computing
    // downshift's next state.
    if (selectedItem.type === 'SelectFromOwnLocations') {
      dispatch({
        type: 'SET_SOURCES',
        sources: ['Favourite', 'Back'],
        showOwnPlaces: true,
        pendingSelection: selectedItem.type,
      });
      return;
    }
    if (selectedItem.type === 'back') {
      dispatch({ type: 'SET_SOURCES', sources, showOwnPlaces: false, pendingSelection: null });
      return;
    }
    selectSuggestion(selectedItem, changes.highlightedIndex);
  };

  const {
    isOpen,
    highlightedIndex,
    getMenuProps,
    getInputProps,
    getItemProps,
    selectItem,
    openMenu,
    closeMenu,
  } = useCombobox({
    inputId: id,
    inputValue: state.value,
    scrollIntoView: scrollItemIntoView,
    defaultHighlightedIndex: 0,
    // Typing is dispatched synchronously by Input. Downshift reports it from an
    // effect a render late, which would overwrite newer keystrokes.
    onInputValueChange: ({ inputValue, type }) =>
      type !== useCombobox.stateChangeTypes.InputChange &&
      dispatch({ type: 'INPUT_CHANGE', value: inputValue }),
    stateReducer: useCallback(
      (oldState, { type, changes }) => {
        switch (type) {
          case useCombobox.stateChangeTypes.ItemClick:
          case useCombobox.stateChangeTypes.InputKeyDownEnter: {
            // If suggestions are still loading, remember that a selection was
            // requested and let the effect below make it once loading
            // finishes - see the "pending enter" effect near closeMenu().
            if (state.loading) {
              pendingEnterRef.current = true;
              return oldState;
            }
            if (!changes.selectedItem) {
              return changes;
            }
            if (
              changes.selectedItem.type === 'SelectFromOwnLocations' ||
              changes.selectedItem.type === 'back'
            ) {
              // Keep the menu open for these sentinel "navigation" items
              // instead of closing/committing a normal selection. The
              // source-switching side effect itself runs in
              // onSelectedItemChange once downshift commits this change.
              return { ...changes, isOpen: true };
            }
            return changes;
          }
          case useCombobox.stateChangeTypes.InputClick: {
            // clear input if current position or selected location is shown
            if (positions.includes(value)) {
              return { ...changes, inputValue: '', isOpen: true };
            }
            return { ...changes, isOpen: true };
          }
          case useCombobox.stateChangeTypes.InputBlur: {
            if (changes.selectedItem) {
              return {
                ...changes,
                selectedItem: oldState.selectedItem,
                inputValue: oldState.inputValue,
              };
            }
            return changes;
          }
          case useCombobox.stateChangeTypes.InputKeyDownEscape: {
            return { ...changes, inputValue: '' };
          }
          default: {
            return changes;
          }
        }
      },
      [state.loading, value, isMobile],
    ),
    items: state.suggestions,
    itemToString(suggestion) {
      return suggestion ? getSuggestionValue(suggestion) : '';
    },
    onSelectedItemChange,
    onIsOpenChange: changes => {
      if (changes.isOpen && !state.renderMobile) {
        dispatch({ type: 'TOGGLE_MENU', isMobile });
      }
    },
  });
  // True while focus moves from the input to its clear button, see inputOnBlur.
  const focusToClearButtonRef = useRef(false);
  const inputOnBlur = e => {
    // Moving between the input and its clear button must not reset the state, because that
    // unmounts the button before it gets the focus.
    if (e?.relatedTarget && e.currentTarget?.parentElement?.contains(e.relatedTarget)) {
      focusToClearButtonRef.current = e.currentTarget === inputRef.current;
      return;
    }
    focusToClearButtonRef.current = false;
    dispatch({ isMobile, value: !isMobile && value, type: 'INPUT_BLUR' });
    if (!isMobile) {
      dispatch({ type: 'RESET', initialState });
    }
  };

  const clearInput = ref => {
    dispatch({ type: 'CLEAR' });
    if (onClear) {
      onClear(id);
    }
    if (ref.current) {
      ref.current.focus();
    }
    openMenu();
  };

  const handleValueChange = useCallback(
    newValue => dispatch({ type: 'INPUT_CHANGE', value: newValue }),
    [],
  );

  // Fetch suggestions when isOpen, value, or fetchSuggestions dependencies change
  useEffect(() => {
    // Don't search when the search field (state.value) contains position strings that were given as a prop (value),
    // because they are UI labels not real search terms. Fetching suggestions with them caused a quickly flashing set of
    // irrelevant results, e.g. 'Käytä nykyistä sijaintia' -> 'City-käytävä'.
    if ((isOpen || state.renderMobile) && !(state.value === value && positions.includes(value))) {
      fetchSuggestions(state.value);
    }
  }, [isOpen, state.renderMobile, state.value, fetchSuggestions]);

  // this effect handles selecting the suggestion when enter was pressed but suggestions were still loading
  useEffect(() => {
    if (pendingEnterRef.current && !state.loading) {
      pendingEnterRef.current = false;
      selectSuggestion(state.suggestions[0], 0);
      closeMenu();
    }
  }, [state.loading, state.suggestions]);

  const baseItemProps = useMemo(
    () => ({
      loading: state.loading,
      isMobile,
      ariaFavouriteString: formatMessage({ id: 'favourite' }),
      getAutoSuggestIcons,
      colors,
      modeSet,
      showStopStatusMarkers: !!searchContext.showStopStatusMarkers,
      stopStatusLabels: {
        [STOP_STATUS.OUT_OF_SERVICE]: formatMessage({ id: 'stop-status-out-of-service' }),
        [STOP_STATUS.NO_SERVICE_TODAY]: formatMessage({ id: 'stop-status-no-service-today' }),
        [STOP_STATUS.ALERT]: formatMessage({ id: 'stop-status-alert' }),
        [STOP_STATUS.INFO]: formatMessage({ id: 'stop-status-info' }),
      },
    }),
    [
      state.loading,
      isMobile,
      formatMessage,
      getAutoSuggestIcons,
      colors,
      modeSet,
      searchContext.showStopStatusMarkers,
    ],
  );

  const { ariaCurrentSuggestion, ariaRequiredText, SearchBarId, ariaLabelText } = getAriaProps({
    id,
    externalLabelId,
    formatMessage,
    isMobile,
    ariaLabel,
    suggestions: state.suggestions,
    value: state.value,
    required,
    movesFocusOnSelect,
  });

  // Stable name that contains the visible placeholder text, so voice control can target the field.
  // An external <label for={id}> takes its place when externalLabelId is given.
  const visiblePlaceholder = translatedPlaceholder || formatMessage({ id: placeholder });
  const accessibleName = externalLabelId
    ? undefined
    : ariaRequiredText
        .concat(' ')
        .concat(ariaLabel || visiblePlaceholder)
        .trim();

  const mobileClearOldSearches = () => {
    const { clearOldSearches, clearFutureRoutes } = searchContext;
    if (clearOldSearches) {
      clearOldSearches();
      if (clearFutureRoutes) {
        clearFutureRoutes();
      }
      fetchSuggestions(state.value);
    }
  };

  useEffect(() => {
    if (!state.renderMobile && !isOpen && !focusToClearButtonRef.current) {
      dispatch({ type: 'RESET', initialState });
    }
  }, [state.renderMobile, isOpen]);

  // The input is hidden while the mobile modal is open, so focus is lost on close.
  const restoreFocusAfterModal = () => {
    const { activeElement } = document;
    if (!activeElement || activeElement === document.body) {
      inputRef.current?.focus?.();
    }
  };

  // Downshift keeps highlightedIndex when the suggestions change, and the
  // menu is hidden on mobile, so the highlighted item may not be shown.
  const activeItemHidden = isMobile || highlightedIndex >= state.suggestions.length;
  const getComboboxInputProps = props =>
    getInputProps({ ...props, ...(activeItemHidden && { 'aria-activedescendant': undefined }) });

  return (
    <>
      {isMobile && (
        <MobileView
          placeholder={formatMessage({ id: placeholder })}
          clearOldSearches={mobileClearOldSearches}
          appElement={appElement}
          mobileLabel={mobileLabel || formatMessage({ id })}
          ariaProps={{ ariaCurrentSuggestion, SearchBarId, ariaRequiredText }}
          extraDescription={extraDescription}
          onAfterClose={restoreFocusAfterModal}
          id={id}
          onSelectedItemChange={onSelectedItemChange}
          value={state.value}
          clearInput={clearInput}
          suggestionProps={baseItemProps}
          showScroll={!!showScroll}
          colors={colors}
          inputClassName={inputClassName}
          required={required}
          state={state}
          dispatch={dispatch}
          pendingEnterRef={pendingEnterRef}
        />
      )}

      <div
        className={cx([
          styles['autosuggest-input-container'],
          styles[id],
          state.renderMobile && 'hidden',
        ])}
        style={{
          '--color': colors.primary,
          '--accessible-primary-color': colors.accessiblePrimary,
          '--hover-color': colors.hover,
        }}
      >
        {icon && (
          <div
            className={cx([
              styles['autosuggest-input-icon'],
              styles[id],
              inputClassName && styles[`${inputClassName}-input-icon`],
            ])}
            aria-hidden="true"
          >
            <Icon img={`${icon}`} />
          </div>
        )}
        <Input
          inputClassName={inputClassName}
          ariaLabel={accessibleName}
          ariaDescription={formatMessage({ id: 'search-autosuggest-label' })
            .concat(' ')
            .concat(ariaLabelText)
            .concat(' ')
            .concat(extraDescription)
            .trim()}
          id={id}
          getInputProps={getComboboxInputProps}
          selectItem={selectItem}
          value={state.value}
          clearInput={clearInput}
          inputRef={inputRef}
          styles={styles}
          clearButtonColor={colors.primary}
          placeholder={visiblePlaceholder}
          required={required}
          transportMode={transportMode}
          isMobile={isMobile}
          inputOnBlur={inputOnBlur}
          onValueChange={handleValueChange}
        />

        <Suggestions
          hidden={!isOpen || !state.suggestions.length || isMobile}
          highlightedIndex={highlightedIndex}
          getItemProps={getItemProps}
          getMenuProps={getMenuProps}
          label={accessibleName}
          labelledBy={externalLabelId}
          suggestions={state.suggestions}
          styles={styles}
          {...baseItemProps}
        />
      </div>
    </>
  );
}

const autosuggestContentPropTypes = {
  appElement: PropTypes.string.isRequired,
  icon: PropTypes.string,
  id: PropTypes.string.isRequired,
  placeholder: PropTypes.string.isRequired,
  translatedPlaceholder: PropTypes.string,
  value: PropTypes.string,
  transportMode: PropTypes.string,
  geocodingSize: PropTypes.number,
  filterResults: PropTypes.func,
  searchContext: PropTypes.shape({
    URL_PELIAS: PropTypes.string,
    // eslint-disable-next-line react/forbid-prop-types
    context: PropTypes.object,
    clearOldSearches: PropTypes.func,
    clearFutureRoutes: PropTypes.func,
    showStopStatusMarkers: PropTypes.bool,
  }).isRequired,
  sources: PropTypes.arrayOf(PropTypes.string),
  targets: PropTypes.arrayOf(PropTypes.string),
  ariaLabel: PropTypes.string,
  onSelect: PropTypes.func.isRequired,
  onClear: PropTypes.func,
  storeRef: PropTypes.func,
  handleViaPoints: PropTypes.func,
  focusChange: PropTypes.func,
  isMobile: PropTypes.bool,
  pathOpts: PropTypes.shape({ routesPrefix: PropTypes.string, stopsPrefix: PropTypes.string }),
  mobileLabel: PropTypes.string,
  refPoint: PropTypes.shape({
    address: PropTypes.string,
    lat: PropTypes.number,
    lon: PropTypes.number,
  }),
  inputClassName: PropTypes.string,
  colors: PropTypes.objectOf(PropTypes.string),
  getAutoSuggestIcons: PropTypes.objectOf(PropTypes.func),
  required: PropTypes.bool,
  externalLabelId: PropTypes.string,
  extraDescription: PropTypes.string,
  movesFocusOnSelect: PropTypes.bool,
  modeSet: PropTypes.string,
  showScroll: PropTypes.bool,
  isEmbedded: PropTypes.bool,
};

DTAutosuggest.propTypes = autosuggestContentPropTypes;

export default function Autosuggest({ lang = 'fi', ...props }) {
  return (
    <IntlProvider locale={lang} messages={translations[lang]}>
      <DTAutosuggest {...props} />
    </IntlProvider>
  );
}

Autosuggest.propTypes = { ...autosuggestContentPropTypes, lang: PropTypes.string };
