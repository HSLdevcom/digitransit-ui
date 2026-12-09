/* eslint-disable no-nested-ternary */
import { useState, useEffect, useRef } from 'react';
import { IntlProvider, useIntl } from 'react-intl';
import { useRouter } from 'found';
import CtrlPanel from '@digitransit-component/digitransit-component-control-panel';
import { getRefPoint } from '../../utils/apiUtils';
import { SearchAutosuggestPanel as LocationSearch } from '../SearchAutosuggest';
import { getLocationSearchTargets } from '../../utils/searchUtils';
import {
  buildQueryString,
  buildURL,
  getIndexPath,
  getPathWithEndpointObjects,
  PREFIX_ITINERARY_SUMMARY,
} from '../../../shared/utils/path';
import getAssetUrl from '../../assets/assetUrl';
import Icon from '../Icon';
import { addAnalyticsEvent } from '../../../shared/utils/analyticsUtils';
import useUTMCampaignParams from './hooks/useUTMCampaignParams';
import { locationToOTP } from '../../../shared/utils/otpStrings';
import { useConfigContext } from '../../hooks/ConfigContext';
import { getLanguagePrefix } from '../../../shared/utils/languageUtils';

const sources = ['Favourite', 'History', 'Datasource'];

const translations = {
  fi: {
    'own-position': 'Nykyinen sijaintisi',
    'find-bike-route': 'Löydä pyöräreitti',
    'find-walk-route': 'Löydä kävelyreitti',
    'find-route': 'Löydä reitti',
    'search-route': 'Hae reitti',
  },
  en: {
    'own-position': 'Your current location',
    'find-bike-route': 'Find a biking route',
    'find-walk-route': 'Find a walking route',
    'find-route': 'Find a route',
    'search-route': 'Search routes',
  },
  sv: {
    'own-position': 'Min position',
    'find-bike-route': 'Sök cykelrutt',
    'find-walk-route': 'Sök promenadrutt',
    'find-route': 'Sök rutt',
    'search-route': 'Söka rutter',
  },
  pl: {
    'own-position': 'Twoja obecna lokalizacja',
    'find-bike-route': 'Znajdź trasę rowerową',
    'find-walk-route': 'Znajdź trasę pieszo',
    'find-route': 'Znajdź trasę',
    'search-route': 'Znajdź trasę',
  },
};

// test case: http://localhost:8080/haku?address2=Opastinsilta%206%20A,%20Helsinki&lat2=60.199118&lon2=24.940652&bikeOnly=1

/**
 *  A search component that can be embedded to other sites using iframe
 *  optimized for widths 320px, 360px and  640px, and height 250px.
 *
 */
function EmbeddedSearchContent() {
  const { formatMessage, locale } = useIntl();
  const { match } = useRouter();
  const config = useConfigContext();
  const { query } = match.location;
  const { colors } = config;
  const bikeOnly = query?.bikeOnly;
  const walkOnly = query?.walkOnly;
  // The page that embeds this search, for analytics.
  const url =
    window.location !== window.parent.location
      ? document.referrer
      : // eslint-disable-next-line no-restricted-syntax
        document.location.href;

  const buttonRef = useRef(null);
  const logo = config.secondaryLogo && getAssetUrl(config.secondaryLogo);

  const defaultOriginExists = query.lat1 && query.lon1;
  const defaultOrigin = {
    lat: Number(query.lat1),
    lon: Number(query.lon1),
    address: query.address1,
    name: query.address1,
  };
  const useOriginLocation = query?.originLoc;
  const defaultDestinationExists = query.lat2 && query.lon2;
  const defaultDestination = {
    lat: Number(query.lat2),
    lon: Number(query.lon2),
    address: query.address2,
    name: query.address2,
  };
  const useDestinationLocation = query?.destinationLoc;
  const [origin, setOrigin] = useState(
    useOriginLocation
      ? {
          type: 'CurrentLocation',
          status: 'no-location',
          address: formatMessage({ id: 'own-position' }),
        }
      : defaultOriginExists
        ? defaultOrigin
        : {},
  );
  const [destination, setDestination] = useState(
    useDestinationLocation
      ? {
          type: 'CurrentLocation',
          status: 'no-location',
          address: formatMessage({ id: 'own-position' }),
        }
      : defaultDestinationExists
        ? defaultDestination
        : {},
  );

  useEffect(() => {
    setOrigin(
      useOriginLocation
        ? {
            type: 'CurrentLocation',
            status: 'no-location',
            address: formatMessage({ id: 'own-position' }),
          }
        : defaultOriginExists
          ? defaultOrigin
          : {},
    );
    setDestination(
      useDestinationLocation
        ? {
            type: 'CurrentLocation',
            status: 'no-location',
            address: formatMessage({ id: 'own-position' }),
          }
        : defaultDestinationExists
          ? defaultDestination
          : {},
    );
  }, [query]);

  const appElement = 'embedded-root';
  let titleText;
  if (bikeOnly) {
    titleText = formatMessage({ id: 'find-bike-route' });
  } else if (walkOnly) {
    titleText = formatMessage({ id: 'find-walk-route' });
  } else {
    titleText = formatMessage({ id: 'find-route' });
  }

  const refPoint = getRefPoint(origin, destination, {});

  const onSelectLocation = (item, id) => {
    const selectedItem =
      item?.type === 'CurrentLocation'
        ? { ...item, address: formatMessage({ id: 'own-position' }) }
        : item;
    if (id === 'origin') {
      addAnalyticsEvent({
        category: 'EmbeddedSearch',
        action: 'setOrigin',
        name: url,
        origin: selectedItem.address,
      });
      setOrigin(selectedItem);
    } else {
      addAnalyticsEvent({
        category: 'EmbeddedSearch',
        action: 'setDestination',
        name: url,
        destination: selectedItem.address,
      });
      setDestination(selectedItem);
      if (origin) {
        buttonRef.current?.focus();
      }
    }
  };

  const locationSearchProps = {
    appElement: '#app',
    origin,
    destination,
    lang: locale,
    sources,
    targets: getLocationSearchTargets(config, false),
    refPoint,
    searchPanelText: titleText,
    originPlaceHolder: 'search-origin-index',
    destinationPlaceHolder: 'search-destination-index',
    selectHandler: onSelectLocation,
    onGeolocationStart: onSelectLocation,
    colors,
    modeSet: config.iconModeSet,
    isMobile: true,
    showScroll: true,
    isEmbedded: true,
  };

  const mode = bikeOnly ? 'bike' : walkOnly ? 'walk' : 'all';

  const utmCampaignParams = useUTMCampaignParams({
    mode,
    hasOrigin: Boolean(defaultOriginExists),
    hasDest: Boolean(defaultDestinationExists),
  });

  const executeSearch = () => {
    const urlEnd = bikeOnly ? '/bike' : walkOnly ? '/walk' : '';

    // if origin or destination is missing and current location is not used,
    // redirect to index page instead
    const isComplete =
      (origin.address && destination.address) ||
      origin.type === 'CurrentLocation' ||
      destination.type === 'CurrentLocation';
    const targetUrl = isComplete
      ? buildURL([
          getLanguagePrefix(config, locale),
          getPathWithEndpointObjects(origin, destination, PREFIX_ITINERARY_SUMMARY),
          urlEnd,
        ])
      : buildURL([
          getLanguagePrefix(config, locale),
          getIndexPath(locationToOTP(origin), locationToOTP(destination), config.indexPath || ''),
        ]);

    targetUrl.search += buildQueryString(utmCampaignParams);
    addAnalyticsEvent({
      category: 'EmbeddedSearch',
      action: 'executeSearch',
      name: url,
      mode,
      origin: origin?.address,
      destination: destination?.address,
    });
    window.open(targetUrl.href, '_blank');
  };

  // eslint-disable-next-line consistent-return
  const drawBackgroundIcon = () => {
    if (bikeOnly) {
      return (
        <Icon
          img="icon-embedded-search-bike-background"
          className="background bike"
          color={config.colors.primary}
        />
      );
    }
    if (walkOnly) {
      return (
        <Icon
          img="icon-embedded-search-walk-background"
          className="background walk"
          color={config.colors.primary}
        />
      );
    }
  };

  return (
    <div
      className={`embedded-seach-container ${bikeOnly ? 'bike' : walkOnly ? 'walk' : ''}`}
      id={appElement}
    >
      <div className="background-container">{drawBackgroundIcon()}</div>
      <div className="control-panel-container">
        <CtrlPanel instance="HSL" language={locale} origin={origin} position="left">
          <LocationSearch {...locationSearchProps} embeddedSearch />
          <div className="embedded-search-button-container">
            {logo && <img src={logo} className="brand-logo" alt={`${config.title} logo`} />}
            <button ref={buttonRef} className="search-button" type="button" onClick={executeSearch}>
              {formatMessage({ id: 'search-route' })}
            </button>
          </div>
        </CtrlPanel>
      </div>
    </div>
  );
}

export default function EmbeddedSearch() {
  const { match } = useRouter();
  const config = useConfigContext();
  const queryLang = match.location.query?.lang;
  const lang = Object.hasOwn(translations, queryLang) ? queryLang : config.defaultLanguage;
  return (
    <IntlProvider locale={lang} messages={translations[lang]}>
      <EmbeddedSearchContent />
    </IntlProvider>
  );
}
