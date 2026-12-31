import { useRef, useState } from 'react';
import cx from 'classnames';
import Link from 'found/Link';
import PropTypes from 'prop-types';
import { useIntl } from 'react-intl';
import { legShape } from '../../utils/shapes';
import { legTimeStr, isLocalCallAgency } from '../../utils/legUtils';
import { getTripOrRouteMode, modeToTranslationId } from '../../utils/modeUtils';
import RouteNumber from '../RouteNumber';
import { isDotPathSegment, routePagePath, PREFIX_STOPS } from '../../../shared/utils/path';
import { getCapacityForLeg, capacityToTranslationId } from '../../utils/occupancyUtil';
import Icon from '../Icon';
import CapacityModal from '../CapacityModal';
import { useConfigContext } from '../../hooks/ConfigContext';
import OnDemandInfo from './OnDemandInfo';
import RouteNumberContainer from '../RouteNumberContainer';

export default function LegInfo({
  leg,
  headsign,
  alertSeverityLevel,
  isAlternativeLeg,
  displayTime = false,
  changeHash,
  tabIndex,
  isCallAgency = false,
  mobile = false,
  isTransitLeg,
}) {
  const { formatMessage } = useIntl();
  const { shortName } = leg.route;
  const hasNoShortName = shortName && /^([^0-9]*)$/.test(shortName) && shortName.length > 3;
  const config = useConfigContext();
  const [capacityModalOpen, setCapacityModalOpen] = useState(false);
  const capacityButtonRef = useRef(null);
  const { constantOperationRoutes } = config;
  const shouldLinkToTrip = !constantOperationRoutes || !constantOperationRoutes[leg.route.gtfsId];
  const hasOnDemandInfo = isCallAgency && !!leg.pickupBookingInfo;
  const canLinkToRoute = ![
    leg.route.gtfsId,
    leg.trip?.pattern?.code,
    shouldLinkToTrip && leg.trip?.gtfsId,
  ].some(isDotPathSegment);
  const mode = isCallAgency
    ? 'call'
    : getTripOrRouteMode(
        leg.trip,
        { mode: leg.mode, type: leg.route.type, gtfsId: leg.route.gtfsId },
        config,
      );
  const capacity = getCapacityForLeg(config, leg);
  const startTime = legTimeStr(leg.start);
  const routeLabel = `${formatMessage({
    id: modeToTranslationId(mode, config),
    defaultMessage: 'Vehicle',
  })} ${(leg.route.shortName || leg.trip?.tripShortName)?.toLowerCase()}`;
  // Focusing the link reads only its label. The main leg's time is in the sentence around the link.
  const linkLabel = [
    routeLabel,
    headsign,
    isAlternativeLeg && leg.realTime && formatMessage({ id: 'realtime' }),
    isAlternativeLeg && displayTime && startTime,
  ]
    .filter(Boolean)
    .join(', ');

  const routeNumber = (
    <span aria-hidden="true">
      <RouteNumberContainer
        route={leg.route}
        className={`line ${mode}`}
        mode={mode}
        alertSeverityLevel={alertSeverityLevel}
        color={leg.route.color ? `#${leg.route.color}` : undefined}
        text={leg.route.shortName}
        realtime={false}
        withBar
        fadeLong
        isTransitLeg={isTransitLeg}
        appendClass={isLocalCallAgency(leg, config) ? 'call-local' : ''}
      />
    </span>
  );

  const [infoOpenState, setInfoOpenState] = useState(false);
  const openOnDemandInfo = () => {
    setInfoOpenState(true);
  };
  const closeOnDemandInfo = () => {
    setInfoOpenState(false);
  };
  if (infoOpenState) {
    return (
      <OnDemandInfo
        routeNumber={routeNumber}
        route={leg.route}
        pickupBookingInfo={leg.pickupBookingInfo}
        onClose={closeOnDemandInfo}
        mobile={mobile}
      />
    );
  }

  return (
    <div
      className={cx('itinerary-transit-leg-route', {
        'long-name': hasNoShortName,
        'alternative-leg-suggestion': isAlternativeLeg,
      })}
    >
      {hasOnDemandInfo && (
        <button type="button" onClick={openOnDemandInfo}>
          {routeNumber}
        </button>
      )}
      {!hasOnDemandInfo && !canLinkToRoute && (
        <>
          <span className="sr-only">
            {`${formatMessage({
              id: modeToTranslationId(mode, config),
              defaultMessage: 'Vehicle',
            })} ${leg.route.shortName || leg.trip?.tripShortName || ''}`}
          </span>
          {routeNumber}
        </>
      )}
      {!hasOnDemandInfo && canLinkToRoute && (
        <Link
          onClick={e => {
            e.stopPropagation();
          }}
          to={routePagePath(
            leg.route.gtfsId,
            PREFIX_STOPS,
            leg.trip?.pattern?.code,
            shouldLinkToTrip && leg.trip?.gtfsId,
          )}
          aria-label={linkLabel}
        >
          <span aria-hidden="true">
            <RouteNumber
              mode={mode}
              alertSeverityLevel={alertSeverityLevel}
              color={leg.route.color ? `#${leg.route.color}` : undefined}
              text={leg.route.shortName || leg.trip?.tripShortName}
              realtime={false}
              withBar
              fadeLong
            />
          </span>
        </Link>
      )}
      <div className="headsign" aria-hidden="true">
        {headsign}
      </div>
      {config.showTransitLegDistance && (
        <div className={cx({ 'distance-bold': config.emphasizeDistance })}>
          {(leg.distance / 1000).toFixed(1)} km
        </div>
      )}
      {capacity && (
        <button
          ref={capacityButtonRef}
          type="button"
          className="capacity-icon-container"
          onClick={() => setCapacityModalOpen(true)}
          aria-label={formatMessage({
            id: capacityToTranslationId(capacity),
            defaultMessage: 'Capacity status',
          })}
        >
          <Icon width={1.75} height={1.75} img={`icon_${capacity}`} color={config.colors.primary} />
        </button>
      )}
      {displayTime && (
        <span className={cx('leg-departure-time', { realtime: leg.realTime })} aria-hidden="true">
          {startTime}
        </span>
      )}
      {capacityModalOpen && (
        <CapacityModal
          onClose={() => {
            setCapacityModalOpen(false);
            // The dialog focuses its heading on open, so it can't restore focus itself.
            requestAnimationFrame(() => capacityButtonRef.current?.focus());
            if (changeHash) {
              setTimeout(() => {
                changeHash(tabIndex);
              }, 500);
            }
          }}
        />
      )}
    </div>
  );
}

LegInfo.propTypes = {
  leg: legShape.isRequired,
  headsign: PropTypes.string.isRequired,
  alertSeverityLevel: PropTypes.string,
  isAlternativeLeg: PropTypes.bool.isRequired,
  displayTime: PropTypes.bool,
  changeHash: PropTypes.func,
  tabIndex: PropTypes.number,
  isCallAgency: PropTypes.bool,
  isTransitLeg: PropTypes.bool,
  mobile: PropTypes.bool,
};
