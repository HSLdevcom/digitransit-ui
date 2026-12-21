import cx from 'classnames';
import PropTypes from 'prop-types';
import { useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import LegAgencyInfo from './LegAgencyInfo';
import LegCircleLine from './LegCircleLine';
import LegPlaceHeader from './LegPlaceHeader';
import PlaceWithStopCode from './PlaceWithStopCode';
import PlatformNumber from '../PlatformNumber';
import ServiceAlertIcon from '../ServiceAlertIcon';
import StopCode from '../StopCode';
import {
  alertSeverityCompare,
  getActiveAlertSeverityLevel,
  getActiveLegAlerts,
  getActiveLegAlertSeverityLevel,
  getMaximumAlertSeverityLevel,
} from '../../utils/alertUtils';
import { modeToTranslationId } from '../../utils/modeUtils';
import { durationToString } from '../../utils/timeUtils';
import { addAnalyticsEvent } from '../../../shared/utils/analyticsUtils';
import {
  getLegHeadsign,
  getLegNotifications,
  legTimeStr,
  legTime,
  isPlatformChanged,
  getValidatedLegName,
  isLocalCallAgency,
  getZoneLabel,
} from '../../utils/legUtils';
import { legShape } from '../../utils/shapes';
import StopInfo from './StopInfo';
import InterlineInfo from './InterlineInfo';
import AlternativeLegsInfo from './AlternativeLegsInfo';
import LegInfo from './LegInfo';
import {
  getBoardingInformationText,
  getTrackOrPierOrPlatformChangeText,
} from '../../utils/localeUtils';
import { useConfigContext } from '../../hooks/ConfigContext';
import useCanceledStopIds from './useCanceledStopIds';
import { useItineraryLiveData } from './ItineraryLiveDataContext';
import LegNotification from './LegNotification';
import LegOrigin from './LegOrigin';
import LegTimeColumn from './LegTimeColumn';
import LegRow from './LegRow';
import LegAlertLink from './LegAlertLink';
import AlertSeverityDescription from './AlertSeverityDescription';
import ZoneChange from './ZoneChange';
import LegFareDisclaimer from './LegFareDisclaimer';
import IntermediateStops from './IntermediateStops';

const stopCode = code => code && <StopCode code={code} />;
const NO_LEGS = [];

/**
 * Some next legs might be for example 24h in the future which seems confusing.
 * Only show alternatives that are less than 12h in the future.
 */
const filterNextLegs = l => {
  if (!l.nextLegs) {
    return [];
  }
  return l.nextLegs.filter(nextLeg => legTime(nextLeg.start) - legTime(l.start) < 12 * 3600 * 1000);
};

export default function TransitLeg({
  leg,
  interliningLegs,
  index,
  mode,
  focusAction,
  children,
  omitDivider,
  changeHash,
  tabIndex,
  usingOwnCarWholeTrip = false,
  mobile,
}) {
  const intl = useIntl();
  const config = useConfigContext();
  const liveData = useItineraryLiveData();

  const intermediateStopCount = interliningLegs.reduce(
    (prev, curr) => prev + curr.intermediatePlaces.length + 1,
    leg.intermediatePlaces.length,
  );

  const [showIntermediateStops, setShowIntermediateStops] = useState(intermediateStopCount < 2);
  const [showAlternativeLegs, setShowAlternativeLegs] = useState(false);

  const canceledStopIds = useCanceledStopIds(
    liveData ? [leg, ...interliningLegs] : NO_LEGS,
    liveData && showIntermediateStops,
  );
  const isRouteConstantOperation = config.constantOperationRoutes?.[leg.route.gtfsId];
  const isCallAgency = mode === 'call';
  const routeColor = leg.route.color ? `#${leg.route.color}` : undefined;
  const nextLegs = filterNextLegs(leg);
  const displayAlternativeLegs =
    config.showAlternativeLegs && !isCallAgency && nextLegs.length > 0 && !isRouteConstantOperation;
  const startMs = legTime(leg.start);
  const time = legTimeStr(leg.start);
  const modeClassName = mode.toLowerCase();
  const validatedFromLegName = getValidatedLegName(leg.from.name, intl, true);
  const validatedToLegName = getValidatedLegName(leg.to.name, intl, false);
  const platformChanged = isPlatformChanged(leg);
  const alerts = getActiveLegAlerts(leg, startMs / 1000);
  const alert = [...alerts].sort(alertSeverityCompare)[0];
  const alertSeverityLevel = getMaximumAlertSeverityLevel(alerts);
  const headsign = getLegHeadsign(leg) || '';
  const notifications = getLegNotifications(leg, config);

  const toggleShowIntermediateStops = () => {
    addAnalyticsEvent({
      event: 'sendMatomoEvent',
      category: 'Itinerary',
      action: showIntermediateStops ? 'HideIntermediateStops' : 'ShowIntermediateStops',
      name: null,
    });

    setShowIntermediateStops(prevState => !prevState);
  };

  const textVersionBeforeLink = (
    <FormattedMessage
      id="itinerary-details.transit-leg-part-1"
      values={{ time, realtime: leg.realTime ? intl.formatMessage({ id: 'realtime' }) : '' }}
    />
  );

  const zoneInfo = zoneId => {
    const zone = config.zones.itinerary && getZoneLabel(zoneId, config);
    return zone ? intl.formatMessage({ id: 'zone-info' }, { zone }) : '';
  };

  const textVersionAfterLink = (
    <>
      <FormattedMessage
        id="itinerary-details.transit-leg-part-2"
        values={{
          startStop: validatedFromLegName,
          startZoneInfo: zoneInfo(leg.from.stop.zoneId),
          endZoneInfo: zoneInfo(leg.to.stop.zoneId),
          endStop: validatedToLegName,
          duration: durationToString(intl, leg.duration * 1000),
          trackInfo: getBoardingInformationText(intl, leg, false),
        }}
      />
      {platformChanged && getTrackOrPierOrPlatformChangeText(intl, mode)}
    </>
  );

  return (
    <>
      <LegRow
        srText={
          <>
            {textVersionBeforeLink}{' '}
            {`${intl.formatMessage({
              id: modeToTranslationId(mode, config),
            })} ${leg.route.shortName || ''} ${headsign || ''}`}{' '}
            {textVersionAfterLink}
          </>
        }
        timeColumn={
          <LegTimeColumn time={time} estimate={isCallAgency} realTime={leg.realTime}>
            <ZoneChange leg={leg} showIntermediateStops={showIntermediateStops} />
          </LegTimeColumn>
        }
        circleLine={
          <LegCircleLine
            index={index}
            modeClassName={modeClassName}
            color={routeColor}
            renderBottomMarker={!showIntermediateStops || intermediateStopCount === 0}
            viaType={leg.from.viaLocationType}
            isStop
            appendClass={isLocalCallAgency(leg, config) ? 'call-local' : ''}
          />
        }
        style={{ color: routeColor }}
        className={cx({ first: index === 0 }, modeClassName)}
        after={<AlertSeverityDescription severityLevel={alertSeverityLevel} />}
      >
        <LegPlaceHeader
          noSeparator={index === 0}
          target={validatedFromLegName}
          focusAction={focusAction}
        >
          <PlaceWithStopCode
            stopCode={
              <>
                {stopCode(leg.from.stop.code)}
                <PlatformNumber
                  number={leg.from.stop.platformCode}
                  short
                  mode={mode}
                  updated={platformChanged}
                />
              </>
            }
          >
            <LegOrigin leg={leg} mode={mode} index={index} name={validatedFromLegName} />

            <ServiceAlertIcon
              className="inline-icon"
              severityLevel={getActiveAlertSeverityLevel(leg.from.stop.alerts, startMs / 1000)}
            />
          </PlaceWithStopCode>
        </LegPlaceHeader>

        <LegInfo
          leg={leg}
          headsign={headsign}
          alertSeverityLevel={alertSeverityLevel}
          isAlternativeLeg={false}
          displayTime={displayAlternativeLegs}
          changeHash={changeHash}
          tabIndex={tabIndex}
          isCallAgency={isCallAgency}
          mobile={mobile}
          isTransitLeg
        />

        {displayAlternativeLegs &&
          showAlternativeLegs &&
          nextLegs.map(l => (
            <LegInfo
              key={`${l.trip.gtfsId}-${legTime(l.start)}`}
              leg={l}
              headsign={getLegHeadsign(l)}
              isAlternativeLeg
              alertSeverityLevel={getActiveLegAlertSeverityLevel(l)}
              displayTime
              isCallAgency={isCallAgency}
              mobile={mobile}
              isTransitLeg
            />
          ))}

        {displayAlternativeLegs && (
          <AlternativeLegsInfo
            legs={nextLegs}
            showAlternativeLegs={showAlternativeLegs}
            toggle={() => setShowAlternativeLegs(prev => !prev)}
          />
        )}

        <LegAlertLink leg={leg} alert={alert} severityLevel={alertSeverityLevel} />

        {interliningLegs.length > 0 ? (
          <InterlineInfo
            legs={interliningLegs}
            leg={leg}
            usingOwnCarWholeTrip={usingOwnCarWholeTrip}
          />
        ) : (
          !omitDivider &&
          notifications.length === 0 &&
          intermediateStopCount > 1 && <div className="divider" />
        )}

        {notifications.map(notification => (
          <LegNotification key={notification.id} notification={notification} />
        ))}

        <LegAgencyInfo leg={leg} />
        {children}
        {intermediateStopCount > 1 && (
          <div className="intermediate-stops-button-container">
            <StopInfo
              toggleFunction={toggleShowIntermediateStops}
              leg={leg}
              intermediateStopCount={intermediateStopCount}
              duration={legTime((interliningLegs.at(-1) ?? leg).end) - startMs}
              showIntermediateStops={showIntermediateStops}
            />
          </div>
        )}
        {liveData && <LegFareDisclaimer leg={leg} mode={mode} />}
      </LegRow>

      {showIntermediateStops && (
        <IntermediateStops
          leg={leg}
          interliningLegs={interliningLegs}
          mode={mode}
          color={routeColor}
          canceledStopIds={canceledStopIds}
        />
      )}
    </>
  );
}

TransitLeg.propTypes = {
  leg: legShape.isRequired,
  interliningLegs: PropTypes.arrayOf(legShape).isRequired,
  index: PropTypes.number.isRequired,
  mode: PropTypes.string.isRequired,
  focusAction: PropTypes.func.isRequired,
  children: PropTypes.node,
  omitDivider: PropTypes.bool,
  changeHash: PropTypes.func,
  tabIndex: PropTypes.number,
  usingOwnCarWholeTrip: PropTypes.bool,
  mobile: PropTypes.bool,
};
