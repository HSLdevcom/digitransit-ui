import {
  getNameLabel,
  getStopCode,
} from '@digitransit-search-util/digitransit-search-util-uniq-by-label';
import { getStopName } from '@digitransit-search-util/digitransit-search-util-helpers';
import getLabel from '@digitransit-search-util/digitransit-search-util-get-label';
import { DateTime } from 'luxon';

// The scrolling element is the menu's wrapper, outside downshift's menu node.
export const scrollItemIntoView = node => node.scrollIntoView({ block: 'nearest' });

export const isKeyboardSelectionEvent = event => {
  const space = [13, ' ', 'Spacebar'];
  const enter = [32, 'Enter'];
  const key = (event && (event.key || event.which || event.keyCode)) || '';

  if (!key || !space.concat(enter).includes(key)) {
    return false;
  }
  event.preventDefault();
  return true;
};

export const isPOISearch = id =>
  id === 'origin' || id === 'destination' || id === 'via-point' || id === 'origin-stop-near-you';

export const getPlatform = (addendum, formatMessage) => {
  if (!addendum || !addendum.GTFS.platform) {
    return undefined;
  }
  const { modes, platform } = addendum.GTFS;
  const type =
    modes && modes[0] === 'RAIL'
      ? formatMessage({ id: 'track' })
      : formatMessage({ id: 'platform' });
  return [type, platform];
};

export function getSuggestionContent(item, formatMessage) {
  if (item.type !== 'FutureRoute') {
    if (item.type === 'SelectFromMap') {
      return ['', formatMessage({ id: 'select-from-map' })];
    }
    if (item.type === 'CurrentLocation') {
      return ['', formatMessage({ id: 'use-own-position' })];
    }
    if (item.type === 'SelectFromOwnLocations') {
      return ['', formatMessage({ id: 'select-from-own-locations' })];
    }
    /* eslint-disable-next-line prefer-const */
    let [name, label] = getNameLabel(item.properties, true);
    let suggestionType;
    if (
      item.properties.layer.toLowerCase().includes('bikerental') ||
      item.properties.layer.toLowerCase().includes('bikestation')
    ) {
      suggestionType = formatMessage({ id: 'bikerentalstation' });
      const stopCode = item.properties.labelId;
      return [suggestionType, name, undefined, stopCode];
    }

    if (item.properties.layer === 'bikepark') {
      suggestionType = formatMessage({ id: 'bikepark' });
      return [suggestionType, name, undefined, undefined];
    }

    if (item.properties.layer === 'carpark') {
      suggestionType = formatMessage({ id: 'carpark' });
      return [suggestionType, name, undefined, undefined];
    }

    if (item.properties.mode) {
      const mode = item.properties.mode.toLowerCase().replace('favourite', '');
      suggestionType = formatMessage({ id: mode });
    } else {
      const layer = item.properties.layer
        .replace('route-', '')
        .toLowerCase()
        .replace('favourite', '');
      suggestionType = formatMessage({ id: layer });
    }

    if (
      item.properties.id &&
      (item.properties.layer === 'stop' || item.properties.layer === 'station')
    ) {
      const stopCode = getStopCode(item.properties);
      const mode = item.properties.addendum?.GTFS.modes;
      const platform = getPlatform(item.properties.addendum, formatMessage);
      return [suggestionType, getStopName(name, stopCode), label, stopCode, mode, platform];
    }
    if (item.properties.layer === 'favouriteStop' || item.properties.layer === 'favouriteStation') {
      const { address, code } = item.properties;
      const stoName = address ? getStopName(address.split(',')[0], code) : name;
      const platform = getPlatform(item.properties.addendum, formatMessage);
      return [suggestionType, stoName, label, code, undefined, platform];
    }
    return [suggestionType, name, label];
  }
  const { origin, destination } = item.properties;
  const tail1 = origin.locality ? `, ${origin.locality} foobar` : '';
  const tail2 = destination.locality ? `, ${destination.locality}` : '';
  const name1 = origin.name;
  const name2 = destination.name;
  return [
    formatMessage({ id: 'future-route' }),
    `${formatMessage({ id: 'origin' })} ${name1}${tail1} ${formatMessage({
      id: 'destination',
    })} ${name2}${tail2}`,
    item.translatedText,
  ];
}

export function translateFutureRouteSuggestionTime(item, lng, formatMessage) {
  const time = DateTime.fromSeconds(Number(item.properties.time));
  const now = DateTime.now();
  let str = item.properties.arriveBy
    ? formatMessage({ id: 'arrival' })
    : formatMessage({ id: 'departure' });
  if (time.hasSame(now, 'day')) {
    str = `${str} ${formatMessage({ id: 'today-at' })}`;
  } else if (time.hasSame(now.plus({ days: 1 }), 'day')) {
    str = `${str} ${formatMessage({ id: 'tomorrow-at' })}`;
  } else {
    str = `${str} ${time.toFormat('ccc d.L.', { locale: lng })}`;
  }
  str = `${str} ${time.toFormat('HH:mm')}`;
  return str;
}

export const getSuggestionValue = suggestion => {
  if (suggestion.type === 'SelectFromOwnLocations' || suggestion.type === 'back') {
    return '';
  }
  return getLabel(suggestion.properties);
};

export const suggestionAsAriaContent = ({ suggestions, formatMessage }) => {
  let label = [];
  const firstSuggestion = suggestions[0];
  if (firstSuggestion) {
    if (firstSuggestion.type && firstSuggestion.type.includes('Favourite')) {
      label.push(formatMessage({ id: 'favourite' }));
    }
    label = label.concat(getSuggestionContent(suggestions[0], formatMessage));
  }
  return [...new Set(label)].join(' - ');
};
