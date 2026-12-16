import PropTypes from 'prop-types';
import { RawIntlProvider, useIntl } from 'react-intl';
import { useRouter } from 'found';
import debounce from 'lodash/debounce';
import Datetimepicker from '@digitransit-component/digitransit-component-datetimepicker';
import { replaceQueryParams } from '../utils/queryUtils';
import { addAnalyticsEvent } from '../../shared/utils/analyticsUtils';
import { useConfigContext } from '../hooks/ConfigContext';
import { useBreakpoint } from '../hooks/BreakpointContext';

export default function DatetimepickerContainer({
  realtime,
  embedWhenClosed = null,
  embedWhenOpen = null,
  showUpdateInstructions = false,
}) {
  const config = useConfigContext();
  const breakpoint = useBreakpoint();
  const intl = useIntl();
  const { locale } = intl;
  const { match, router } = useRouter();
  const openPicker = !!match.location.query.setTime; // string to boolean

  const setParams = debounce((time, arriveBy, setTime) => {
    replaceQueryParams(router, match, { time: time?.toString(), arriveBy, setTime });
  }, 10);

  const setOpenParam = debounce(setTime => {
    replaceQueryParams(router, match, { setTime });
  }, 10);

  const onClose = () => {
    setOpenParam(undefined);
  };

  const onOpen = () => {
    setOpenParam('true');
  };

  const onTimeChange = (time, arriveBy, onSubmit = false) => {
    const keepPickerOpen = onSubmit === false ? 'true' : undefined;
    setParams(time, arriveBy ? 'true' : undefined, keepPickerOpen);
    addAnalyticsEvent({ action: 'EditJourneyTime', category: 'ItinerarySettings', name: null });
  };

  const onDateChange = (time, arriveBy) => {
    setParams(time, arriveBy ? 'true' : undefined, 'true');
    addAnalyticsEvent({ action: 'EditJourneyDate', category: 'ItinerarySettings', name: null });
  };

  const onNowClick = time => {
    if (realtime) {
      setParams(undefined, undefined, undefined);
    } else {
      // Lock the current time in url when clicked on itinerary page
      setParams(time, undefined, undefined);
    }
  };

  const onDepartureClick = time => {
    setParams(time, undefined, 'true');
    addAnalyticsEvent({
      event: 'sendMatomoEvent',
      category: 'ItinerarySettings',
      action: 'LeavingArrivingSelection',
      name: 'SelectLeaving',
    });
  };

  const onArrivalClick = time => {
    setParams(time, 'true', 'true');
    addAnalyticsEvent({
      event: 'sendMatomoEvent',
      category: 'ItinerarySettings',
      action: 'LeavingArrivingSelection',
      name: 'SelectArriving',
    });
  };

  const initialTime = match.location.query.time
    ? parseInt(match.location.query.time, 10)
    : undefined;

  return (
    <Datetimepicker
      realtime={realtime}
      initialTimestamp={initialTime}
      initialArriveBy={match.location.query.arriveBy === 'true'}
      onTimeChange={onTimeChange}
      onDateChange={onDateChange}
      onNowClick={onNowClick}
      onDepartureClick={onDepartureClick}
      onArrivalClick={onArrivalClick}
      embedWhenClosed={
        embedWhenClosed && <RawIntlProvider value={intl}>{embedWhenClosed}</RawIntlProvider>
      }
      embedWhenOpen={
        embedWhenOpen && <RawIntlProvider value={intl}>{embedWhenOpen}</RawIntlProvider>
      }
      lang={locale}
      color={config.colors.primary}
      timeZone={config.timeZone}
      serviceTimeRange={config.itinerary.serviceTimeRange}
      onOpen={onOpen}
      onClose={onClose}
      openPicker={openPicker}
      showUpdateInstructions={showUpdateInstructions}
      mobilePicker={breakpoint !== 'large'}
    />
  );
}

DatetimepickerContainer.propTypes = {
  realtime: PropTypes.bool.isRequired,
  embedWhenClosed: PropTypes.node,
  embedWhenOpen: PropTypes.node,
  showUpdateInstructions: PropTypes.bool,
};
