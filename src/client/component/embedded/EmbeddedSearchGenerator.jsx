import { useState } from 'react';
import clamp from 'lodash/clamp';
import escape from 'lodash/escape';
import { FormattedMessage, useIntl } from 'react-intl';
import LocationSearch from '../SearchAutosuggest';
import { useConfigContext } from '../../hooks/ConfigContext';
import { addQueryParams, EMBEDDED_SEARCH_PATH } from '../../../shared/utils/path';
import { getRefPoint } from '../../utils/apiUtils';
import { useBreakpoint } from '../../hooks/BreakpointContext';
import { getLocationSearchTargets } from '../../utils/searchUtils';

const sources = ['Favourite', 'History', 'Datasource'];
const MIN_WIDTH = 360;
const MAX_WIDTH = 640;

const languages = [
  { id: 'fi', name: 'finnish', defaultMessage: 'Finnish' },
  { id: 'sv', name: 'swedish', defaultMessage: 'Swedish' },
  { id: 'en', name: 'english', defaultMessage: 'English' },
  { id: 'pl', name: 'polish', defaultMessage: 'Polish' },
];

export default function EmbeddedSearchGenerator() {
  const breakpoint = useBreakpoint();
  const intl = useIntl();
  const config = useConfigContext();
  const { colors } = config;
  const { locale } = intl;

  const [searchLang, setSearchLang] = useState(locale);
  const [widthInput, setWidthInput] = useState(String(MIN_WIDTH));
  const searchWidth = clamp(Number(widthInput) || MIN_WIDTH, MIN_WIDTH, MAX_WIDTH);
  const [searchModeRestriction, setSearchModeRestriction] = useState('');

  const [chooseFreely, setChooseFreely] = useState(true);
  const [searchOriginDefined, setSearchOriginDefined] = useState(false);
  const [searchOrigin, setSearchOrigin] = useState();
  const [searchDestinationDefined, setSearchDestinationDefined] = useState(false);
  const [searchDestination, setSearchDestination] = useState();

  const originIsCurrentLocation = () => searchOrigin?.type === 'CurrentLocation';
  const destinationIsCurrentLocation = () => searchDestination?.type === 'CurrentLocation';

  const refPoint = getRefPoint(searchOrigin, searchDestination, {});

  const value = location => {
    return (
      location?.address ||
      location?.name ||
      (location?.gps && intl.formatMessage({ id: 'own-position' })) ||
      ''
    );
  };

  const onSelectLocation = (item, id) => {
    if (id === 'origin') {
      setSearchOrigin(item);
    } else {
      setSearchDestination(item);
    }
  };

  const searchProps = {
    embeddedSearch: true,
    appElement: '#app',
    icon: 'mapMarker',
    autoFocus: true,
    refPoint,
    lang: locale,
    sources,
    targets: getLocationSearchTargets(config, false),
    isMobile: breakpoint !== 'large',
    modeSet: config.iconModeSet,
    colors,
    selectHandler: onSelectLocation,
    getAutoSuggestIcons: config.getAutoSuggestIcons,
  };

  const getEmbedUrl = () => {
    const query = { lang: searchLang };
    if (searchModeRestriction) {
      query[searchModeRestriction] = 1;
    }
    if (!chooseFreely && searchOriginDefined && searchOrigin) {
      if (originIsCurrentLocation()) {
        query.originLoc = 1;
      } else {
        query.address1 = value(searchOrigin);
        query.lon1 = searchOrigin.lon;
        query.lat1 = searchOrigin.lat;
      }
    }
    if (!chooseFreely && searchDestinationDefined && searchDestination) {
      if (destinationIsCurrentLocation()) {
        query.destinationLoc = 1;
      } else {
        query.address2 = value(searchDestination);
        query.lon2 = searchDestination.lon;
        query.lat2 = searchDestination.lat;
      }
    }
    return addQueryParams(`${window.location.origin}${EMBEDDED_SEARCH_PATH}`, query);
  };

  const embedUrl = getEmbedUrl();
  const embedCode = `<iframe width="${searchWidth}" height="250" style="border: 0; border-radius: 10px;" src="${escape(
    embedUrl,
  )}" title="Digitransit UI embedded search" scrolling="no"></iframe>`;

  const handleLangChange = event => {
    if (event.target.value) {
      setSearchLang(event.target.value);
    }
  };

  return (
    <section id="mainContent" className="content">
      <div className={`embedded-search-generator ${breakpoint !== 'large' ? 'mobile' : ''}`}>
        <h1 id="embed-form-heading">{config.embeddedSearch.title[locale]}</h1>
        <p>{config.embeddedSearch.infoText[locale]}</p>
        <form onSubmit={event => event.preventDefault()} action="">
          <h2>
            <FormattedMessage
              id="embedded-search.form-heading"
              defaultMessage="Embedded search settings"
            />
          </h2>

          <fieldset id="lang">
            <legend>
              <h3>
                <FormattedMessage
                  id="embedded-search.choose-language"
                  defaultMessage="Search language"
                />
              </h3>
            </legend>

            {languages
              .filter(({ id }) => config.availableLanguages.includes(id))
              .map(language => (
                <label key={language.id} htmlFor={`lang-${language.id}`}>
                  <input
                    type="radio"
                    value={language.id}
                    name="lang"
                    id={`lang-${language.id}`}
                    onChange={event => handleLangChange(event)}
                    checked={searchLang === language.id}
                  />
                  <FormattedMessage id={language.name} defaultMessage={language.defaultMessage} />
                </label>
              ))}
          </fieldset>

          <fieldset id="width">
            <legend>
              <h3>
                <FormattedMessage
                  id="embedded-search.choose-width-component"
                  defaultMessage="Width of the component"
                />
                ({MIN_WIDTH} - {MAX_WIDTH} px)
              </h3>
            </legend>

            <label htmlFor="embedded-search-width">
              <input
                type="number"
                value={widthInput}
                name="embedded-search-width"
                id="embedded-search-width"
                min={MIN_WIDTH}
                max={MAX_WIDTH}
                onChange={event => setWidthInput(event.target.value)}
                onBlur={() => setWidthInput(String(searchWidth))}
              />
              <span> px x 250px</span>
            </label>
          </fieldset>

          <fieldset id="mode-restrictions">
            <legend>
              <h3>
                <FormattedMessage
                  id="embedded-search.choose-mode"
                  defaultMessage="Mode of transport"
                />
              </h3>
            </legend>

            <label htmlFor="mode-all">
              <input
                type="radio"
                value=""
                name="mode"
                id="mode-all"
                onChange={event => setSearchModeRestriction(event.target.value)}
                checked={searchModeRestriction === ''}
              />
              <FormattedMessage id="all" defaultMessage="All" />
            </label>

            <label htmlFor="mode-bike">
              <input
                type="radio"
                value="bikeOnly"
                name="mode"
                id="mode-bike"
                onChange={event => setSearchModeRestriction(event.target.value)}
                checked={searchModeRestriction === 'bikeOnly'}
              />
              <FormattedMessage id="bike-only" defaultMessage="Bike only" />
            </label>

            <label htmlFor="mode-walk">
              <input
                type="radio"
                value="walkOnly"
                name="mode"
                id="mode-walk"
                onChange={event => setSearchModeRestriction(event.target.value)}
                checked={searchModeRestriction === 'walkOnly'}
              />
              <FormattedMessage id="walk-only" defaultMessage="Walk only" />
            </label>
          </fieldset>

          <fieldset id="origin-and-destination">
            <legend>
              <h3>
                <FormattedMessage
                  id="origin-and-destination"
                  defaultMessage="Origin and destination"
                />
              </h3>
            </legend>

            <label htmlFor="choose-freely">
              <input
                type="checkbox"
                value="1"
                name="origin-and-destination"
                id="choose-freely"
                onChange={() => {
                  if (!chooseFreely) {
                    setSearchOriginDefined(false);
                    setSearchDestinationDefined(false);
                    setChooseFreely(!chooseFreely);
                  }
                }}
                checked={chooseFreely}
              />
              <FormattedMessage id="choose-freely" defaultMessage="Choose freely" />
            </label>

            <label htmlFor="origin">
              <input
                type="checkbox"
                value="1"
                name="origin-and-destination"
                id="origin"
                onChange={() => {
                  if (!searchOriginDefined) {
                    setChooseFreely(false);
                  }
                  if (!searchDestinationDefined && searchOriginDefined) {
                    setChooseFreely(true);
                  }
                  setSearchOriginDefined(!searchOriginDefined);
                }}
                checked={searchOriginDefined}
              />
              <FormattedMessage id="origin-defined" defaultMessage="Origin defined" />
            </label>
            {searchOriginDefined && (
              <div className="location-search-wrapper">
                <LocationSearch
                  id="origin"
                  placeholder="search-origin-index"
                  className="origin-search"
                  value={value(searchOrigin)}
                  onClear={() => setSearchOrigin(undefined)}
                  {...searchProps}
                />
              </div>
            )}

            <label htmlFor="destination">
              <input
                type="checkbox"
                value="1"
                name="origin-and-destination"
                id="destination"
                onChange={() => {
                  if (!searchDestinationDefined) {
                    setChooseFreely(false);
                  }
                  if (searchDestinationDefined && !searchOriginDefined) {
                    setChooseFreely(true);
                  }
                  setSearchDestinationDefined(!searchDestinationDefined);
                }}
                checked={searchDestinationDefined}
              />
              <FormattedMessage id="destination-defined" defaultMessage="Destination defined" />
            </label>
            {searchDestinationDefined && (
              <div className="location-search-wrapper">
                <LocationSearch
                  id="destination"
                  placeholder="search-destination-index"
                  className="destination-search"
                  value={value(searchDestination)}
                  onClear={() => setSearchDestination(undefined)}
                  {...searchProps}
                />
              </div>
            )}
          </fieldset>

          <div className="embed-preview">
            <h3>
              <FormattedMessage id="preview" defaultMessage="Preview" />
            </h3>
            <div className="embedded-search-container" inert="">
              <iframe
                src={embedUrl}
                width={searchWidth}
                height="250"
                style={{ border: 0, borderRadius: 10 }}
                scrolling="no"
                title="Digitransit UI embedded search"
              />
            </div>
          </div>

          <div>
            <h3>
              <FormattedMessage id="copy-code" defaultMessage="Copy code" />
            </h3>

            <label htmlFor="code" className="code-label">
              <p>HTML</p>
              <textarea id="code" name="code" rows="5" cols="50" value={embedCode} readOnly />
            </label>
          </div>
        </form>
        {config.embeddedSearch?.cookieLink && (
          <p>
            <a href={config.embeddedSearch.cookieLink[locale].url} target="_blank" rel="noreferrer">
              {config.embeddedSearch.cookieLink[locale].text}
            </a>
          </p>
        )}
      </div>
    </section>
  );
}
