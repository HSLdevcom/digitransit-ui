import cx from 'classnames';
import PropTypes from 'prop-types';
import { useRef, useLayoutEffect, useEffect, useState } from 'react';
import { useFragment } from 'react-relay';
import { FormattedMessage, useIntl } from 'react-intl';
import { useRouter } from 'found';
import { locationShape, itineraryShape } from '../../utils/shapes';
import Icon from '../Icon';
import Feedback from './Feedback';
import StreetBar from './StreetBar';
import TransitBar from './TransitBar';
import {
  getLegMode,
  compressLegs,
  getTotalDistance,
  getTripOrRouteText,
  legTime,
  LegMode,
  getZones,
  isCallAgencyLeg,
  isCarLeg,
  splitLegsAtViaPoints,
  hasTaxiLegs,
  isTaxiLeg,
  hasOneTransitLeg,
  isLegWithRoute,
  isBoardableLeg,
  isWalkOrBicycleWalkLeg,
} from '../../utils/legUtils';
import { modeToTranslationId } from '../../utils/modeUtils';
import { dateOrEmpty, durationToString, isTomorrow, timeStr } from '../../utils/timeUtils';
import { useBreakpoint } from '../../hooks/BreakpointContext';
import { isKeyboardSelectionEvent } from '../../../shared/utils/browser';
import { addAnalyticsEvent } from '../../../shared/utils/analyticsUtils';
import { getItineraryPagePath, streetHash } from '../../../shared/utils/path';
import {
  getRentalNetworkIcon,
  getRentalNetworkConfig,
} from '../../../shared/utils/vehicleRentalUtils';
import { getSummaryDescriptionText } from '../../utils/localeUtils';
import getCo2Value from '../../utils/emissions';
import { ItineraryFragment } from './queries/ItineraryFragment';
import { getTicketString } from '../../utils/fareUtils';
import { ViaLocationType } from '../../../shared/utils/constants';
import { useConfigContext } from '../../hooks/ConfigContext';
import FirstLegStartTime from './FirstLegStartTime';
import { normalizeLegLengths } from './itineraryLegProcessor';
import ThemedIcon from '../ThemedIcon';
import {
  ACCESSIBILITY_DISPLAY,
  getItineraryAccessibilityDetails,
} from '../../utils/accessibilityUtils';

const NAME_LENGTH_THRESHOLD = 65; // for truncating long short names

const stationId = place => place.stop?.parentStation?.gtfsId || place.stop?.gtfsId;

export const ViaLeg = () => (
  <div className="leg via">
    <Icon img="icon_mapMarker" className="itinerary-icon place" />
  </div>
);

const getBikeParkedIndex = legs => {
  const legsLength = legs.length;
  for (let i = 0; i < legsLength; i++) {
    if (legs[i].to && legs[i].to.vehicleParking) {
      return i;
    }
  }
  return legs.length;
};

export default function Itinerary({
  itinerary: itineraryRef,
  intermediatePlaces = [],
  hideSelectionIndicator = true,
  lowestCo2value = 0,
  passive = false,
  focusToHeader,
  ...props
}) {
  const intl = useIntl();
  const config = useConfigContext();
  const { formatMessage } = intl;
  const itinerary = useFragment(ItineraryFragment, itineraryRef);
  const { router, match } = useRouter();
  const breakpoint = useBreakpoint();

  const onSelectImmediately = () => {
    const modesWithSubpath = [
      streetHash.bikeAndVehicle,
      streetHash.parkAndRide,
      streetHash.carAndVehicle,
    ];
    const subpath = modesWithSubpath.includes(match.params.hash) ? `/${match.params.hash}/` : '/';

    const momentumScroll = document.getElementsByClassName('momentum-scroll')[0];
    if (momentumScroll) {
      momentumScroll.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
    }

    if (hasTaxiLegs(itinerary)) {
      addAnalyticsEvent({
        event: 'sendMatomoEvent',
        category: 'Itinerary',
        action: 'OpenItineraryDetailsWithMode',
        name: 'taxi',
      });
    }

    addAnalyticsEvent({
      event: 'sendMatomoEvent',
      category: 'Itinerary',
      action: 'OpenItineraryDetails',
      name: props.hash,
    });

    const basePath = `${getItineraryPagePath(match.params.from, match.params.to)}${subpath}`;
    const indexPath = `${basePath}${props.hash}`;
    const newLocation = {
      ...match.location,
      state: { ...match.location.state, selectedItineraryIndex: props.hash },
    };
    newLocation.pathname = basePath;
    router.replace(newLocation);
    newLocation.pathname = indexPath;
    router.push(newLocation);
    focusToHeader();
  };

  const onSelectActive = () => {
    if (!passive) {
      onSelectImmediately();
    } else {
      router.replace({
        ...match.location,
        state: { ...match.location.state, selectedItineraryIndex: props.hash },
      });
      addAnalyticsEvent({ category: 'Itinerary', action: 'HighlightItinerary', name: props.hash });
    }
  };

  const usingOwnBicycle = itinerary.legs.some(
    leg => getLegMode(leg) === 'BICYCLE' && leg.rentedBike === false,
  );
  const usingOwnBicycleWholeTrip =
    usingOwnBicycle && itinerary.legs.every(leg => !leg.to.vehicleParking);
  const usingOwnCar = itinerary.legs.some(isCarLeg);
  const usingOwnCarWholeTrip = usingOwnCar && itinerary.legs.every(leg => !leg.to.vehicleParking);
  const { refTime } = props;
  const startTime = Date.parse(itinerary.start);
  const endTime = Date.parse(itinerary.end);
  const departureTime = timeStr(itinerary.start);
  const arrivalTime = timeStr(itinerary.end);
  const duration = endTime - startTime;
  const co2value = getCo2Value(itinerary);
  const mobile = bp => !(bp === 'large');
  const splitLegs = splitLegsAtViaPoints(itinerary.legs, intermediatePlaces);
  const compressedLegs = compressLegs(splitLegs).map(leg => ({ ...leg }));
  let intermediateSlack = 0;
  let legWithRouteCount = 0;
  let containsScooterLeg = false;
  let nameLengthSum = 0; // approximate space required for route labels
  compressedLegs.forEach((leg, i) => {
    if (isLegWithRoute(leg, config.taxiZone.allowedRouteTypes)) {
      legWithRouteCount += 1;
      nameLengthSum += getTripOrRouteText(leg.trip, leg.route, config).length;
    }
    nameLengthSum += 10; // every leg requires some minimum space
    if (i > 0 && (leg.from.viaLocationType || leg.to.viaLocationType)) {
      intermediateSlack += legTime(leg.start) - legTime(compressedLegs[i - 1].end); // calculate time spent at each intermediate place
    }
    containsScooterLeg = leg.mode === 'SCOOTER' || containsScooterLeg;
  });
  const shortenLabels = nameLengthSum > NAME_LENGTH_THRESHOLD;
  const durationWithoutSlack = duration - intermediateSlack; // don't include time spent at intermediate places in calculations for bar lengths
  const relativeLength = durationMs =>
    durationWithoutSlack > 0 ? (100 * durationMs) / durationWithoutSlack : 0; // as %
  let renderBarThreshold = 6;
  const renderRouteNumberThreshold = 12; // route numbers will be rendered on legs that are longer than this
  if (breakpoint === 'small') {
    renderBarThreshold = 8.5;
  }
  const waitThreshold = 180000;
  const lastLeg = compressedLegs[compressedLegs.length - 1];
  const lastLegLength = lastLeg ? relativeLength(lastLeg.duration * 1000) : 0;
  const fitAllRouteNumbers = legWithRouteCount < 4; // if there are three or fewer legs with routes, we will show all the route numbers.
  const bikeParkedIndex = usingOwnBicycle ? getBikeParkedIndex(compressedLegs) : undefined;
  const renderModeIcons = compressedLegs.length < 10;

  const normalizedLegs = normalizeLegLengths(compressedLegs, {
    relativeLength,
    renderBarThreshold,
    lastLegLength,
    waitThreshold,
  });

  const legs = [];
  let onlyIconLegCount = 0;
  const vehicleNames = [];
  const stopNames = [];
  let bikeNetwork;
  let showRentalBikeDurationWarning = false;
  const citybikeNetworks = new Set();
  let citybikeicon;

  // Station of the latest via icon. Prevents a second icon when the next leg,
  // possibly after a transfer walk, starts at another platform of that station.
  let markedStationId;
  const addViaIcon = (place, key) => {
    markedStationId = stationId(place);
    onlyIconLegCount += 1;
    legs.push(<ViaLeg key={key} />);
  };

  normalizedLegs.forEach(processedLeg => {
    if (processedLeg.skipped) {
      return;
    }
    const {
      leg,
      index: i,
      legLength,
      renderBar,
      waiting,
      waitTime,
      waitLength,
      interliningWithRoute,
      nextLeg,
    } = processedLeg;
    const startMs = legTime(leg.start);
    const routeName = leg.route && getTripOrRouteText(leg.trip, leg.route, config);
    const longName = !routeName || routeName.length > 5;

    const viaKey = `via_${leg.mode}_${startMs}`;
    const startsAtMarkedStation = !!markedStationId && stationId(leg.from) === markedStationId;
    if (!isWalkOrBicycleWalkLeg(leg)) {
      markedStationId = undefined;
    }

    let viaPointAdded = false;
    if (leg.from.viaLocationType === ViaLocationType.Visit && !startsAtMarkedStation) {
      viaPointAdded = true;
      addViaIcon(leg.from, viaKey);
    }
    if (isWalkOrBicycleWalkLeg(leg) && renderBar) {
      const walkingTime = Math.floor(leg.duration / 60);
      let walkMode = 'walk';
      if (usingOwnBicycle && i < bikeParkedIndex) {
        walkMode = 'bicycle_walk';
      }
      legs.push(
        <StreetBar
          key={`${leg.mode}_${startMs}`}
          renderModeIcons={renderModeIcons}
          leg={leg}
          duration={walkingTime}
          mode={walkMode}
          legLength={legLength}
        />,
      );
      if (usingOwnBicycle && leg.to.vehicleParking) {
        onlyIconLegCount += 1;
        legs.push(
          <div className="leg bike_park" key={`${leg.mode}_${startMs}_bike_park_indicator`}>
            <Icon img="icon-bike_parking" className="itinerary-icon bike_park" />
          </div>,
        );
      }
    } else if ((leg.mode === 'CITYBIKE' || leg.mode === 'BICYCLE') && leg.rentedBike) {
      const bikingTime = Math.floor(leg.duration / 60);
      bikeNetwork =
        leg.from.vehicleRentalStation?.rentalNetwork.networkId ||
        leg.from.rentalVehicle?.rentalNetwork.networkId;
      if (
        bikeNetwork &&
        config.vehicleRental?.networks?.[bikeNetwork]?.timeBeforeSurcharge &&
        config.vehicleRental.networks[bikeNetwork].durationInstructions
      ) {
        const rentDurationOverSurchargeLimit =
          leg.duration > config.vehicleRental.networks[bikeNetwork].timeBeforeSurcharge;
        if (rentDurationOverSurchargeLimit) {
          citybikeNetworks.add(bikeNetwork);
        }
        showRentalBikeDurationWarning =
          showRentalBikeDurationWarning || rentDurationOverSurchargeLimit;
        if (!citybikeicon) {
          citybikeicon = getRentalNetworkIcon(getRentalNetworkConfig(bikeNetwork, config));
        }
      }
      legs.push(
        <StreetBar
          key={`${leg.mode}_${startMs}`}
          renderModeIcons={renderModeIcons}
          leg={leg}
          duration={bikingTime}
          mode="CITYBIKE"
          legLength={legLength}
        />,
      );
      vehicleNames.push(formatMessage({ id: `to-bicycle` }));
      stopNames.push(leg.from.name);
    } else if (leg.mode === 'SCOOTER' && leg.rentedBike) {
      const scooterDuration = Math.floor(leg.duration / 60);
      legs.push(
        <StreetBar
          key={`${leg.mode}_${leg.start.scheduledTime}`}
          renderModeIcons={renderModeIcons}
          leg={leg}
          duration={scooterDuration}
          mode="SCOOTER"
          legLength={legLength}
        />,
      );
      vehicleNames.push(formatMessage({ id: `to-e-scooter` }));
      stopNames.push('');
    } else if (leg.mode === 'CAR') {
      const drivingTime = Math.floor(leg.duration / 60);
      legs.push(
        <StreetBar
          key={`${leg.mode}_${startMs}`}
          leg={leg}
          duration={drivingTime}
          mode="CAR"
          legLength={legLength}
          icon="icon_car"
        />,
      );
      if (leg.to.vehicleParking) {
        onlyIconLegCount += 1;
        legs.push(
          <div className="leg car_park" key={`${leg.mode}_${startMs}_car_park_indicator`}>
            <Icon img="icon_car-park" className="itinerary-icon car_park" />
          </div>,
        );
      }
    } else if (isTaxiLeg(leg)) {
      const taxiTime = Math.floor(leg.duration / 60);
      legs.push(
        <StreetBar
          key={`${leg.mode}_${startMs}`}
          duration={taxiTime}
          renderModeIcons={renderModeIcons}
          leg={leg}
          mode="taxi-external"
          legLength={legLength}
          icon={config.flex.taxiExternalIcon}
        />,
      );
    } else if (leg.mode === 'BICYCLE' && renderBar) {
      const bikingTime = Math.floor(leg.duration / 60);
      legs.push(
        <StreetBar
          key={`${leg.mode}_${startMs}`}
          duration={bikingTime}
          renderModeIcons={renderModeIcons}
          leg={leg}
          mode={leg.mode}
          legLength={legLength}
        />,
      );
      if (leg.to.vehicleParking) {
        onlyIconLegCount += 1;
        legs.push(
          <div className="leg bike_park" key={`${leg.mode}_${startMs}_bike_park_indicator`}>
            <Icon img="icon-bike_parking" className="itinerary-icon bike_park" />
          </div>,
        );
      }
    }

    if (leg.route) {
      const withBicycle =
        usingOwnBicycleWholeTrip && config.bikeBoardingModes[leg.route.mode] !== undefined;
      const withCar = usingOwnCarWholeTrip && config.carBoardingModes[leg.route.mode] !== undefined;
      if (
        !startsAtMarkedStation &&
        (leg.from.viaLocationType === ViaLocationType.PassThrough ||
          (leg.viaStopCall && !viaPointAdded))
      ) {
        addViaIcon(leg.from, viaKey);
      }
      if (!isTaxiLeg(leg)) {
        const renderRouteNumberForALongLeg =
          legLength > renderRouteNumberThreshold && !longName && legWithRouteCount < 7;
        legs.push(
          <TransitBar
            key={`${leg.mode}_${startMs}`}
            leg={leg}
            fitRouteNumber={(fitAllRouteNumbers && !longName) || renderRouteNumberForALongLeg}
            interliningWithRoute={interliningWithRoute}
            legLength={legLength}
            withBicycle={withBicycle}
            withCar={withCar}
            hasOneTransitLeg={hasOneTransitLeg(itinerary)}
            shortenLabels={shortenLabels}
          />,
        );
      }
      vehicleNames.push(
        `${formatMessage({ id: modeToTranslationId(leg.mode, config) })} ${routeName || ''}`,
      );
      stopNames.push(leg.from.name);
      if (
        leg.to.viaLocationType === ViaLocationType.PassThrough &&
        !(
          nextLeg?.transitLeg &&
          !nextLeg.interlineWithPreviousLeg &&
          (nextLeg.from.viaLocationType || nextLeg.viaStopCall)
        )
      ) {
        addViaIcon(leg.to, viaKey);
      }
    }

    if (waiting && !nextLeg?.interlineWithPreviousLeg) {
      const waitingTimeinMin = Math.floor(waitTime / 1000 / 60);
      legs.push(
        <StreetBar
          key={`${leg.mode}_${startMs}_wait`}
          leg={leg}
          legLength={waitLength}
          renderModeIcons={renderModeIcons}
          duration={waitingTimeinMin}
          mode={LegMode.Wait}
          icon={usingOwnCarWholeTrip ? 'icon_wait-car' : 'icon_wait_standing'}
        />,
      );
    }
  });

  const normalLegCount = legs.length - onlyIconLegCount;
  // how many pixels to take from each 'normal' leg to give room for the icons
  const iconLegsInPixels = normalLegCount > 0 ? (24 * onlyIconLegCount) / normalLegCount : 0;
  const hasCallAgencyLeg = itinerary.legs.some(leg => isCallAgencyLeg(leg));

  const firstDeparture = compressedLegs.find(leg =>
    isBoardableLeg(leg, config.taxiZone.allowedRouteTypes),
  );
  const firstLegStartTime = (
    <FirstLegStartTime
      firstDeparture={firstDeparture}
      hasCallAgencyLeg={hasCallAgencyLeg}
      breakpoint={breakpoint}
      stopNames={stopNames}
    />
  );

  //  accessible representation for summary
  const summaryDescription = getSummaryDescriptionText(intl, {
    hasCallAgencyLeg,
    startTime,
    endTime,
    refTime,
    departureTime,
    arrivalTime,
    vehicleNames,
    firstDeparture,
    stopNames,
    duration,
  });
  const co2summary = (
    <FormattedMessage
      id="itinerary-co2.description-simple"
      defaultMessage="CO₂ emissions for this route"
      values={{ co2value }}
    />
  );

  const ariaLabelMessage = intl.formatMessage(
    { id: 'itinerary-page.show-details-label' },
    { number: props.hash + 1 },
  );

  const dateString = dateOrEmpty(startTime, refTime);
  const date = (
    <>
      {dateString}
      <span> </span>
      {dateString && <FormattedMessage id="at-time" />}
    </>
  );

  const startDate = isTomorrow(startTime, refTime) ? (
    <div className="tomorrow">
      <FormattedMessage id="tomorrow" />
    </div>
  ) : (
    date
  );
  const showCo2Info =
    config.showCO2InItinerarySummary && co2value !== null && co2value >= 0 && !containsScooterLeg;
  const accessibilityDetails = props.showAccessibility
    ? getItineraryAccessibilityDetails(itinerary)
    : undefined;
  const accessibility = accessibilityDetails?.status;
  const accessibilityDisplay = ACCESSIBILITY_DISPLAY[accessibility];
  const accessibilityMessageId = accessibilityDisplay?.messageId;
  const accessibilityLogKey = accessibilityDetails
    ? JSON.stringify(accessibilityDetails)
    : undefined;

  // Temporary debug logging
  useEffect(() => {
    if (accessibilityDetails) {
      // eslint-disable-next-line no-console
      console.log('[Itinerary accessibility]', {
        itinerary: { index: props.hash, start: itinerary.start, end: itinerary.end },
        status: accessibilityDetails.status,
        points: accessibilityDetails.points,
      });
    }
  }, [accessibilityLogKey, itinerary.end, itinerary.start, props.hash]);

  const gotFeedback = props.feedback !== undefined;
  const itineraryContainerOverflowRef = useRef(null);
  const [showOverflowIcon, setShowOverflowIcon] = useState(false);
  const [isExpanded, setIsExpanded] = useState(gotFeedback);
  // Once the feedback box has finished expanding, overflow: hidden is no
  // longer needed to hide the content mid-animation. Dropping it afterwards
  // avoids a Firefox rendering bug where the bottom border of .feedback-frame
  // is clipped by the animated ancestor's overflow when its computed height
  // is a fractional pixel value.
  const [feedbackExpandDone, setFeedbackExpandDone] = useState(gotFeedback);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsExpanded(true);
    }, 1000);

    return () => clearTimeout(timer);
  }, []);

  useLayoutEffect(() => {
    // If the itinerary length exceeds its boundaries an icon with dots is displayed.
    if (
      itineraryContainerOverflowRef.current.clientWidth <
      itineraryContainerOverflowRef.current.scrollWidth
    ) {
      setShowOverflowIcon(true);
    } else {
      setShowOverflowIcon(false);
    }
  }, []);

  return (
    <div
      role="listitem"
      className={cx([
        'itinerary-summary-row',
        { passive, 'bp-large': breakpoint === 'large', 'no-border': hideSelectionIndicator },
      ])}
      aria-atomic="true"
    >
      <div className="sr-only">
        <FormattedMessage id="summary-page.row-label" values={{ number: props.hash + 1 }} />{' '}
        {summaryDescription}
        {showCo2Info && <> {co2summary}</>}
        {accessibilityMessageId && (
          <>
            {' '}
            <FormattedMessage id={accessibilityMessageId} />
          </>
        )}
      </div>
      <div
        className="itinerary-summary-visible"
        style={{ display: 'flex' }}
        data-ticket-type={`${getTicketString(itinerary.legs, getZones(itinerary.legs), config)}`}
      >
        {/* This next clickable region does not have proper accessible role, tabindex and keyboard handler
            because screen reader works weirdly with nested buttons. Same functonality works from the inner button */}
        <div className="itinerary-summary-header">
          <div>
            <div
              className="summary-clickable-area cursor-pointer"
              onClick={e => {
                if (mobile(breakpoint)) {
                  e.stopPropagation();
                  onSelectImmediately();
                } else {
                  onSelectActive();
                }
              }}
              onKeyPress={e => isKeyboardSelectionEvent(e) && onSelectActive()}
              tabIndex="0"
              role="button"
              aria-label={ariaLabelMessage}
            >
              <span key="ShowOnMapScreenReader" className="sr-only">
                <FormattedMessage id="itinerary-summary-row.clickable-area-description" />
              </span>
              <div className="itinerary-duration-container" key="startTime" aria-hidden="true">
                {startDate && <div className="itinerary-start-date">{startDate}</div>}
                <div className="itinerary-start-time-and-end-time">
                  {hasCallAgencyLeg && <FormattedMessage id="estimate" />}{' '}
                  {`${departureTime} - ${arrivalTime}`}
                </div>

                <div style={{ flexGrow: 1 }} />
                {config.showDistanceInItinerarySummary && (
                  <div className="itinerary-total-distance">
                    {(getTotalDistance(itinerary) / 1000).toFixed(1)} km
                  </div>
                )}
                {accessibilityMessageId && (
                  <span
                    className="itinerary-accessibility-icon"
                    aria-hidden="true"
                    title={formatMessage({ id: accessibilityMessageId })}
                    data-accessibility={accessibility.toLowerCase()}
                  >
                    {accessibilityDisplay.icon ? (
                      <ThemedIcon name={accessibilityDisplay.icon} size="m" />
                    ) : (
                      <Icon img={accessibilityDisplay.img} viewBox="0 0 24 24" />
                    )}
                  </span>
                )}
                {showCo2Info && (
                  <div className="itinerary-co2-value-container">
                    {lowestCo2value === co2value && (
                      <Icon img="icon_co2_leaf" className="co2-leaf" />
                    )}
                    <div className="itinerary-co2-value">{co2value} g</div>
                  </div>
                )}
                <div className="itinerary-duration">
                  {hasCallAgencyLeg && '~'}
                  {durationToString(intl, duration)}
                </div>
              </div>
              <div
                className="legs-container"
                style={{ '--minus': `${iconLegsInPixels}px` }}
                key="legs"
                aria-hidden="true"
              >
                <div
                  className={cx('itinerary-legs', showOverflowIcon ? 'overflow-icon' : '')}
                  ref={itineraryContainerOverflowRef}
                >
                  {legs}
                </div>
                <div className="overflow-icon-container">
                  {showOverflowIcon && <Icon img="icon_three-dots" className="overflow-icon" />}
                </div>
              </div>
              <div
                className="itinerary-first-leg-start-time-container"
                key="endtime-distance"
                aria-hidden="true"
              >
                {firstLegStartTime}
              </div>
              {showRentalBikeDurationWarning &&
                (citybikeNetworks.size === 1 ? (
                  <div className="citybike-duration-info-short">
                    <Icon img={citybikeicon} height={1.2} width={1.2} />
                    <FormattedMessage
                      id="citybike-duration-info-short"
                      values={{
                        duration:
                          config.vehicleRental.networks[bikeNetwork].timeBeforeSurcharge / 60,
                      }}
                      defaultMessage=""
                    />
                  </div>
                ) : (
                  <div className="citybike-duration-info-short">
                    <Icon img={citybikeicon} height={1.2} width={1.2} />
                    <FormattedMessage id="citybike-duration-general-header" defaultMessage="" />
                  </div>
                ))}
            </div>
            {props.giveFeedback && props.recommended && (
              <div
                className={
                  gotFeedback
                    ? ''
                    : cx('feedback-animated', { open: isExpanded, expanded: feedbackExpandDone })
                }
                onTransitionEnd={e => {
                  if (e.propertyName === 'max-height' && isExpanded) {
                    setFeedbackExpandDone(true);
                  }
                }}
              >
                <div className={gotFeedback ? '' : 'feedback-motion'}>
                  <div className="feedback-frame">
                    <Feedback
                      recommended={props.recommended}
                      feedback={props.feedback}
                      giveFeedback={props.giveFeedback}
                    />
                  </div>
                </div>
              </div>
            )}
            <div className="summary-separator" />
          </div>
          {mobile(breakpoint) !== true && (
            <div
              tabIndex="0"
              role="button"
              title={formatMessage({ id: 'itinerary-page.show-details' })}
              key="arrow"
              className="action-arrow-click-area cursor-pointer"
              onClick={e => {
                e.stopPropagation();
                onSelectImmediately();
              }}
              onKeyPress={e => isKeyboardSelectionEvent(e) && onSelectImmediately()}
              aria-label={ariaLabelMessage}
            >
              <div className="action-arrow flex-grow">
                <Icon img="icon_arrow-collapse--right" />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

Itinerary.propTypes = {
  itinerary: itineraryShape.isRequired,
  refTime: PropTypes.number.isRequired,
  passive: PropTypes.bool,
  focusToHeader: PropTypes.func.isRequired,
  hash: PropTypes.number.isRequired,
  intermediatePlaces: PropTypes.arrayOf(locationShape),
  hideSelectionIndicator: PropTypes.bool,
  lowestCo2value: PropTypes.number,
  viaPoints: PropTypes.arrayOf(locationShape),
  recommended: PropTypes.bool,
  feedback: PropTypes.bool,
  giveFeedback: PropTypes.func,
  showAccessibility: PropTypes.bool,
};
