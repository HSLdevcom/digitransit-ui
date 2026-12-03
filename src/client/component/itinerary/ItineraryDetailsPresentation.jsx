import cx from 'classnames';
import PropTypes from 'prop-types';
import { FormattedMessage, useIntl } from 'react-intl';
import { getTripOrRouteMode } from '../../utils/modeUtils';
import {
  getFaresFromLegs,
  shouldShowFareInfo,
  shouldShowFarePurchaseInfo,
} from '../../utils/fareUtils';
import localizedUrl from '../../utils/urlUtils';
import {
  compressLegs,
  getTotalBikingDistance,
  getTotalBikingDuration,
  getTotalDrivingDistance,
  getTotalDrivingDuration,
  getTotalWalkingDistance,
  getTotalWalkingDuration,
  getZones,
  hasAirplaneLegs,
  hasScooterLegs,
  hasTaxiLegs,
  isCallAgencyLeg,
  isBikeParkLeg,
  isBikeRentalLeg,
  legTimeStr,
} from '../../utils/legUtils';
import { itineraryShape, locationShape } from '../../utils/shapes';
import { getFutureText } from '../../utils/timeUtils';
import { BreakpointConsumer } from '../../hooks/BreakpointContext';
import { getSettings } from '../../utils/planParamUtil';
import BackButton from '../BackButton';
import Emissions from './Emissions';
import EmissionsInfo from './EmissionsInfo';
import FareDisclaimer from './FareDisclaimer';
import Feedback from './Feedback';
import RouteDisclaimer from './RouteDisclaimer';
import ItinerarySummary from './ItinerarySummary';
import ItineraryActions from './ItineraryActions';
import Legs from './Legs';
import MobileTicketPurchaseInformation from './MobileTicketPurchaseInformation';
import StartNavi from './StartNavi';
import TicketInformation from './TicketInformation';
import VehicleRentalDurationInfo from './VehicleRentalDurationInfo';
import { useConfigContext } from '../../hooks/ConfigContext';
import getSnapshotPresentationItinerary from '../../utils/snapshotPresentation';

const noop = () => {};
const EMPTY_FARES = [];

function getExtraProps(itinerary, intl, snapshot, timeZone) {
  const compressedItinerary = { ...itinerary, legs: compressLegs(itinerary.legs) };
  const walkingDistance = getTotalWalkingDistance(compressedItinerary);
  const walkingDuration = getTotalWalkingDuration(compressedItinerary);
  const bikingDistance = getTotalBikingDistance(compressedItinerary);
  const bikingDuration = getTotalBikingDuration(compressedItinerary);
  const drivingDuration = getTotalDrivingDuration(compressedItinerary);
  const drivingDistance = getTotalDrivingDistance(compressedItinerary);
  const futureText = snapshot
    ? getFutureText(itinerary.start, intl, timeZone, 'dd.LL')
    : getFutureText(itinerary.start, intl);
  const isMultiRow =
    walkingDistance > 0 && (bikingDistance > 0 || drivingDistance > 0) && futureText !== '';
  return {
    walking: { duration: walkingDuration, distance: walkingDistance },
    biking: { duration: bikingDuration, distance: bikingDistance },
    driving: { duration: drivingDuration, distance: drivingDistance },
    futureText,
    isMultiRow,
  };
}

export default function ItineraryDetailsPresentation({
  itinerary,
  shareAction,
  afterSummary,
  focusToPoint,
  focusToLeg,
  isMobile,
  tabIndex,
  itineraryIndex,
  shouldShowDisclaimer,
  hideTitle = false,
  carEmissions,
  changeHash = noop,
  openSettings,
  startNavigation,
  viaPoints,
  snapshot = false,
  snapshotFrom,
  snapshotTo,
  bikePublicItineraryCount = 0,
  carPublicItineraryCount = 0,
  recommended = false,
  feedback,
  giveFeedback,
}) {
  const config = useConfigContext();
  const intl = useIntl();
  const { locale: language } = intl;
  const presentationItinerary = snapshot
    ? getSnapshotPresentationItinerary(itinerary, snapshotFrom, snapshotTo)
    : itinerary;
  if (!presentationItinerary?.legs[0]) {
    return null;
  }

  const shouldShowFeedback =
    !snapshot &&
    presentationItinerary.legs.some(l => l.transitLeg) &&
    config.personalization &&
    getSettings(config).personalization; // user has not turned it off

  const fares = snapshot ? EMPTY_FARES : getFaresFromLegs(presentationItinerary.legs, config);
  const extraProps = getExtraProps(presentationItinerary, intl, snapshot, config.timeZone);
  const { biking, walking, driving, futureText, isMultiRow } = extraProps;
  // This does not take into account if the user is using a car at the time of using transit,
  // instead this just calculates if the car is used for the whole trip.
  // A smarter approach would be to store the current personal mode of transport (walk, bike, car)
  // this could then be used to set the waiting icon legs that need it.
  const usingOwnCarWholeTrip =
    walking.distance === 0 && biking.distance === 0 && driving.distance > 0;
  const compressedLegs = compressLegs(presentationItinerary.legs);
  const legsWithRentalBike = compressedLegs.filter(leg => isBikeRentalLeg(leg));
  const legswithBikePark = compressedLegs.filter(leg => isBikeParkLeg(leg));
  const hasLegsWithTaxi = hasTaxiLegs({ legs: compressedLegs });
  const hasLegsWithScooter = hasScooterLegs({ legs: compressedLegs });
  const hasLegsWithAirplane = hasAirplaneLegs({ legs: compressedLegs });
  const onlyWalking = compressedLegs.every(leg => leg.mode === 'WALK');
  const onlyBiking = compressedLegs.every(leg => leg.mode === 'BICYCLE');
  const showStartNavi =
    startNavigation &&
    !onlyWalking &&
    !onlyBiking &&
    !hasLegsWithTaxi &&
    !hasLegsWithScooter &&
    !hasLegsWithAirplane &&
    legsWithRentalBike.length === 0 &&
    driving.distance === 0;
  const containsBiking = biking.duration > 0 && biking.distance > 0;
  const showBikeBoardingInformation =
    containsBiking && bikePublicItineraryCount > 0 && legswithBikePark.length === 0;
  const containsDriving = driving.duration > 0 && driving.distance > 0;
  const showCarBoardingInformation = containsDriving && carPublicItineraryCount > 0;
  const rentalBikeNetworks = new Set();
  let showRentalBikeDurationWarning = false;
  if (legsWithRentalBike.length > 0) {
    for (let i = 0; i < legsWithRentalBike.length; i++) {
      const leg = legsWithRentalBike[i];
      const network = leg.from.vehicleRentalStation?.rentalNetwork.networkId;
      if (
        config.vehicleRental.networks[network]?.timeBeforeSurcharge &&
        config.vehicleRental.networks[network].durationInstructions
      ) {
        const rentDurationOverSurchargeLimit =
          leg.duration > config.vehicleRental.networks[network].timeBeforeSurcharge;
        if (rentDurationOverSurchargeLimit) {
          rentalBikeNetworks.add(network);
          showRentalBikeDurationWarning =
            rentDurationOverSurchargeLimit || showRentalBikeDurationWarning;
        }
      }
    }
  }
  const disclaimers = [];
  const externalOperatorJourneys = hasLegsWithScooter || hasLegsWithTaxi;
  if (
    !snapshot &&
    shouldShowFareInfo(config, presentationItinerary.legs, fares) &&
    (fares.some(fare => fare.isUnknown) || externalOperatorJourneys)
  ) {
    const found = {};
    presentationItinerary.legs.forEach(leg => {
      if (config.modeDisclaimers?.[leg.mode] && !found[leg.mode]) {
        found[leg.mode] = true;
        const disclaimer = config.modeDisclaimers[leg.mode][language];
        disclaimers.push(
          <FareDisclaimer
            key={leg.mode}
            text={disclaimer.disclaimer}
            href={disclaimer.link}
            linkText={disclaimer.text}
          />,
        );
      }
    });

    // Show call agency ticket disclaimer for external agencies
    const callAgencyInfo = config.callAgencyInfo?.[language];
    if (
      callAgencyInfo &&
      presentationItinerary.legs.some(
        leg =>
          isCallAgencyLeg(leg) && !config.flex.internal.agencies.includes(leg.route.agency.gtfsId),
      )
    ) {
      disclaimers.push(
        <FareDisclaimer
          key={disclaimers.length}
          textId="separate-ticket-required-for-call-agency-disclaimer"
          href={callAgencyInfo.callAgencyInfoLink}
          linkText={callAgencyInfo.callAgencyInfoLinkText}
        />,
      );
    }

    if (!disclaimers.length) {
      disclaimers.push(
        <FareDisclaimer
          key="faredisclaimer-separate-ticket-key"
          textId="separate-ticket-required-disclaimer"
          values={{
            agencyName:
              typeof config.primaryAgencyName === 'string'
                ? config.primaryAgencyName
                : config.primaryAgencyName?.[language],
          }}
        />,
      );
    }
  }

  if (!snapshot && config.replacementBusNotification) {
    presentationItinerary.legs.forEach(({ route, trip }) => {
      const isReplacementRoute =
        route &&
        (getTripOrRouteMode(trip, route, config)?.includes('replacement') ||
          config.replacementBusRoutes?.includes(route.gtfsId));
      const isReplacementTrip =
        trip?.submode?.includes('replacement') || trip?.submode?.includes(714);

      if (isReplacementRoute || isReplacementTrip) {
        const notification =
          isReplacementRoute && config.showRouteDescNotification && route.desc?.length
            ? { content: route.desc, link: route.url }
            : {
                content: config.replacementBusNotification?.content?.[language]?.join(' '),
                link: config.replacementBusNotification?.link?.[language],
              };

        const key = `replacementBusNotification-${route.gtfsId || trip?.gtfsId}`;
        if (!disclaimers.some(d => d.props?.text === notification.content)) {
          disclaimers.push(
            <RouteDisclaimer
              key={key}
              text={notification.content}
              href={notification.link}
              linkText={intl.formatMessage({ id: 'extra-info' })}
              header={intl.formatMessage({ id: 'replacement-bus' })}
            />,
          );
        }
      }
    });
  }

  return (
    <>
      <h2 className="sr-only">
        <FormattedMessage id="summary-page.row-label" values={{ number: itineraryIndex }} />
        <FormattedMessage id="leaves">
          {msg => (
            <span id={`tab-${tabIndex}-context`}>{`, ${msg} ${legTimeStr(
              presentationItinerary.legs[0].start,
            )}.`}</span>
          )}
        </FormattedMessage>
      </h2>
      <BreakpointConsumer>
        {breakpoint => [
          breakpoint === 'large' && !snapshot && !hideTitle && (
            <div className="desktop-title" key="header">
              <BackButton
                title={
                  <FormattedMessage
                    id="itinerary-page.title"
                    defaultMessage="Itinerary suggestions"
                  />
                }
                fallback="pop"
              />
            </div>
          ),
          <ItinerarySummary
            itinerary={presentationItinerary}
            key="summary"
            walking={walking}
            biking={biking}
            driving={driving}
            futureText={futureText}
            isMultiRow={isMultiRow}
            isMobile={isMobile}
            hideBottomDivider={
              !snapshot && isMobile && shouldShowFarePurchaseInfo(config, breakpoint, fares)
            }
          />,
          afterSummary && <div key="after-summary">{afterSummary}</div>,
          showRentalBikeDurationWarning && (
            <VehicleRentalDurationInfo
              key="rentaldurationinfo"
              networks={Array.from(rentalBikeNetworks)}
              config={config}
            />
          ),
          !snapshot &&
            shouldShowFareInfo(config, presentationItinerary.legs, fares) &&
            (shouldShowFarePurchaseInfo(config, breakpoint, fares) ? (
              <MobileTicketPurchaseInformation
                key="mobileticketpurchaseinformation"
                fares={fares}
                zones={getZones(presentationItinerary.legs)}
              />
            ) : (
              <TicketInformation
                key="ticketinformation"
                fares={fares}
                zones={getZones(presentationItinerary.legs)}
                legs={presentationItinerary.legs}
                ticketLink={localizedUrl(config.ticketLink, language)}
              />
            )),

          snapshot && (
            <div className="itinerary-disclaimer" key="snapshot-current-info" role="status">
              <FormattedMessage id="itinerary-snapshot-current-info-unavailable" />
            </div>
          ),
          !snapshot && showStartNavi && (
            <StartNavi key="navigation" startNavigation={startNavigation} />
          ),
          config.showCO2InItinerarySummary && !hasLegsWithScooter && (
            <EmissionsInfo
              key="emissionsummary"
              itinerary={presentationItinerary}
              isMobile={isMobile}
            />
          ),
          <div
            className={cx('momentum-scroll itinerary-tabs__scroll', { multirow: isMultiRow })}
            key="legs"
          >
            <div
              className={cx('itinerary-main', { 'bp-large': breakpoint === 'large' })}
              key="legwrapper"
            >
              {disclaimers}
              <Legs
                key="itinerarylegs"
                fares={fares}
                itinerary={presentationItinerary}
                focusToPoint={focusToPoint}
                focusToLeg={focusToLeg}
                changeHash={changeHash}
                tabIndex={tabIndex}
                openSettings={openSettings}
                viaPoints={viaPoints}
                snapshot={snapshot}
                showBikeBoardingInformation={showBikeBoardingInformation}
                showCarBoardingInformation={showCarBoardingInformation}
                usingOwnCarWholeTrip={usingOwnCarWholeTrip}
              />
            </div>
            {config.showCO2InItinerarySummary && !hasLegsWithScooter && (
              <Emissions
                key="emissionsinfo"
                config={config}
                itinerary={presentationItinerary}
                carEmissions={carEmissions}
                emissionsInfolink={config.URL.EMISSIONS_INFO?.[language]}
              />
            )}
            <ItineraryActions shareAction={shareAction} />
            {shouldShowDisclaimer && (
              <div className="itinerary-disclaimer" key="disclaimer">
                <FormattedMessage
                  id="disclaimer"
                  defaultMessage="Results are based on estimated travel times"
                />
              </div>
            )}
            {shouldShowFeedback && (
              <div className="itinerary-disclaimer" key="feedback">
                <div className="separator" />
                <div className="itinerary-empty-space" />
                <Feedback
                  recommended={recommended}
                  feedback={feedback}
                  giveFeedback={giveFeedback}
                />
              </div>
            )}
            <div className="itinerary-empty-space" key="emptyspace" />
          </div>,
        ]}
      </BreakpointConsumer>
    </>
  );
}

ItineraryDetailsPresentation.propTypes = {
  itinerary: itineraryShape.isRequired,
  shareAction: PropTypes.node,
  afterSummary: PropTypes.node,
  focusToPoint: PropTypes.func.isRequired,
  focusToLeg: PropTypes.func.isRequired,
  isMobile: PropTypes.bool.isRequired,
  tabIndex: PropTypes.number.isRequired,
  itineraryIndex: PropTypes.number.isRequired,
  shouldShowDisclaimer: PropTypes.bool.isRequired,
  hideTitle: PropTypes.bool,
  carEmissions: PropTypes.number,
  changeHash: PropTypes.func,
  openSettings: PropTypes.func.isRequired,
  startNavigation: PropTypes.func,
  viaPoints: PropTypes.arrayOf(locationShape),
  snapshot: PropTypes.bool,
  snapshotFrom: locationShape,
  snapshotTo: locationShape,
  bikePublicItineraryCount: PropTypes.number,
  carPublicItineraryCount: PropTypes.number,
  recommended: PropTypes.bool,
  feedback: PropTypes.bool,
  giveFeedback: PropTypes.func,
};
