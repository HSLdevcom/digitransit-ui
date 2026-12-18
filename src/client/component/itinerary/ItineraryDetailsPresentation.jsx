import cx from 'classnames';
import PropTypes from 'prop-types';
import { FormattedMessage, useIntl } from 'react-intl';
import { Divider, Spacer } from '@hsl-fi/layout-primitives';
import { getFaresFromLegs, shouldShowMobilePurchaseInfo } from '../../utils/fareUtils';
import {
  compressLegs,
  getTotalBikingDistance,
  getTotalBikingDuration,
  getTotalDrivingDistance,
  getTotalDrivingDuration,
  getTotalWalkingDistance,
  getTotalWalkingDuration,
  hasScooterLegs,
  legTimeStr,
} from '../../utils/legUtils';
import { itineraryShape, locationShape } from '../../utils/shapes';
import { getFutureText } from '../../utils/timeUtils';
import { useBreakpoint } from '../../hooks/BreakpointContext';
import { useConfigContext } from '../../hooks/ConfigContext';
import BackButton from '../BackButton';
import Emissions from './Emissions';
import EmissionsInfo from './EmissionsInfo';
import Feedback from './Feedback';
import { FareInfo } from './FareInfo';
import ItineraryDisclaimers from './ItineraryDisclaimers';
import ItinerarySummary from './ItinerarySummary';
import ItineraryActions from './ItineraryActions';
import Legs from './Legs';
import StartNavi from './StartNavi';
import VehicleRentalDurationInfo from './VehicleRentalDurationInfo';
import { areNavigationModesSupported } from './ItineraryPageUtils';
import { useItineraryLiveData } from './ItineraryLiveDataContext';
import { getBoardingInformationFlags } from './itineraryDetailsUtils';

const noop = () => {};
const EMPTY_FARES = [];

function getExtraProps(itinerary, compressedLegs, intl, liveData, timeZone) {
  const compressedItinerary = { ...itinerary, legs: compressedLegs };
  const walkingDistance = getTotalWalkingDistance(compressedItinerary);
  const walkingDuration = getTotalWalkingDuration(compressedItinerary);
  const bikingDistance = getTotalBikingDistance(compressedItinerary);
  const bikingDuration = getTotalBikingDuration(compressedItinerary);
  const drivingDuration = getTotalDrivingDuration(compressedItinerary);
  const drivingDistance = getTotalDrivingDistance(compressedItinerary);
  const futureText = liveData
    ? getFutureText(itinerary.start, intl)
    : getFutureText(itinerary.start, intl, timeZone, 'dd.LL');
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
  renderShareAction,
  afterSummary,
  focusToPoint,
  focusToLeg,
  isMobile,
  tabIndex,
  itineraryIndex,
  destinationName,
  shouldShowDisclaimer,
  hideTitle = false,
  carEmissions,
  changeHash = noop,
  openSettings,
  startNavigation,
  viaPoints,
  bikePublicItineraryCount = 0,
  carPublicItineraryCount = 0,
  recommended = false,
  feedback,
  giveFeedback,
  shouldShowFeedback = false,
}) {
  const config = useConfigContext();
  const liveData = useItineraryLiveData();
  const intl = useIntl();
  const { locale } = intl;
  const breakpoint = useBreakpoint();
  if (!itinerary?.legs[0]) {
    return null;
  }

  const fares = liveData ? getFaresFromLegs(itinerary.legs, config) : EMPTY_FARES;
  const compressedLegs = compressLegs(itinerary.legs);
  const { biking, walking, driving, futureText, isMultiRow } = getExtraProps(
    itinerary,
    compressedLegs,
    intl,
    liveData,
    config.timeZone,
  );
  const showEmissions =
    config.showCO2InItinerarySummary && !hasScooterLegs({ legs: compressedLegs });
  const showStartNavi = startNavigation && areNavigationModesSupported(compressedLegs);
  const { showBikeBoardingInformation, showCarBoardingInformation } = getBoardingInformationFlags({
    legs: compressedLegs,
    biking,
    driving,
    bikePublicItineraryCount,
    carPublicItineraryCount,
  });

  return (
    <>
      <h2 className="sr-only" id={`itinerary-${tabIndex}-heading`}>
        {intl.formatMessage({ id: 'summary-page.row-label' }, { number: itineraryIndex })}
      </h2>
      <span className="sr-only" aria-hidden="true" id={`tab-${tabIndex}-context`}>
        {`${intl.formatMessage({ id: 'leaves' })} ${legTimeStr(itinerary.legs[0].start)}.`}
      </span>
      {breakpoint === 'large' && !hideTitle && (
        <div className="desktop-title">
          <BackButton title={<FormattedMessage id="itinerary-page.title" />} fallback="pop" />
        </div>
      )}
      <ItinerarySummary
        itinerary={itinerary}
        walking={walking}
        biking={biking}
        driving={driving}
        futureText={futureText}
        isMultiRow={isMultiRow}
        isMobile={isMobile}
        hideBottomDivider={
          isMobile ||
          (liveData && shouldShowMobilePurchaseInfo(config, itinerary.legs, fares, isMobile))
        }
      />
      {afterSummary && <div>{afterSummary}</div>}
      {liveData && <VehicleRentalDurationInfo legs={compressedLegs} config={config} />}
      {liveData && fares && (
        <FareInfo config={config} legs={itinerary.legs} fares={fares} isMobile={isMobile} />
      )}
      {showStartNavi && <StartNavi startNavigation={startNavigation} />}
      {showEmissions && <EmissionsInfo itinerary={itinerary} isMobile={isMobile} />}
      <div className={cx('momentum-scroll itinerary-tabs__scroll', { multirow: isMultiRow })}>
        <div className={cx('itinerary-main', { 'bp-large': breakpoint === 'large' })}>
          {liveData && (
            <ItineraryDisclaimers
              legs={itinerary.legs}
              compressedLegs={compressedLegs}
              fares={fares}
            />
          )}
          <Legs
            fares={fares}
            itinerary={itinerary}
            focusToPoint={focusToPoint}
            focusToLeg={focusToLeg}
            changeHash={changeHash}
            tabIndex={tabIndex}
            openSettings={openSettings}
            viaPoints={viaPoints}
            destinationName={destinationName}
            showBikeBoardingInformation={showBikeBoardingInformation}
            showCarBoardingInformation={showCarBoardingInformation}
          />
        </div>
        {showEmissions && (
          <Emissions
            config={config}
            itinerary={itinerary}
            carEmissions={carEmissions}
            emissionsInfolink={config.URL.EMISSIONS_INFO?.[locale]}
          />
        )}
        <ItineraryActions renderShareAction={renderShareAction} />
        {shouldShowDisclaimer && (
          <div className="itinerary-disclaimer">
            <FormattedMessage id="disclaimer" />
          </div>
        )}
        {shouldShowFeedback && (
          <div className="itinerary-disclaimer">
            <Divider />
            <Spacer size="xs" fixed />
            <Feedback recommended={recommended} feedback={feedback} giveFeedback={giveFeedback} />
          </div>
        )}
        <Spacer size="xs" fixed />
      </div>
    </>
  );
}

ItineraryDetailsPresentation.propTypes = {
  itinerary: itineraryShape.isRequired,
  renderShareAction: PropTypes.func,
  afterSummary: PropTypes.node,
  focusToPoint: PropTypes.func.isRequired,
  focusToLeg: PropTypes.func.isRequired,
  isMobile: PropTypes.bool.isRequired,
  tabIndex: PropTypes.number.isRequired,
  itineraryIndex: PropTypes.number.isRequired,
  destinationName: PropTypes.string,
  shouldShowDisclaimer: PropTypes.bool.isRequired,
  hideTitle: PropTypes.bool,
  carEmissions: PropTypes.number,
  changeHash: PropTypes.func,
  openSettings: PropTypes.func.isRequired,
  startNavigation: PropTypes.func,
  viaPoints: PropTypes.arrayOf(locationShape),
  bikePublicItineraryCount: PropTypes.number,
  carPublicItineraryCount: PropTypes.number,
  recommended: PropTypes.bool,
  feedback: PropTypes.bool,
  giveFeedback: PropTypes.func,
  shouldShowFeedback: PropTypes.bool,
};
