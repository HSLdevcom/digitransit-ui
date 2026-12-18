import { useRouter } from 'found';
import PropTypes from 'prop-types';
import { useFragment } from 'react-relay';
import { parseLocation } from '../../../shared/utils/path';
import { getIntermediatePlaces } from '../../../shared/utils/otpStrings';
import { itineraryShape, locationShape } from '../../utils/shapes';
import { useConfigContext } from '../../hooks/ConfigContext';
import { getItineraryDisplayFlags, getSettings } from '../../utils/planParamUtil';
import ShareItineraryButton from './ShareItineraryButton';
import ItineraryDetailsPresentation from './ItineraryDetailsPresentation';
import { ItineraryDetailsFragment } from './queries/ItineraryDetailsFragment';

export default function ItineraryDetails({
  itinerary: itineraryRef,
  plan,
  viaPoints,
  isSelected = true,
  ...presentationProps
}) {
  const itinerary = useFragment(ItineraryDetailsFragment, itineraryRef);
  const { match } = useRouter();
  const config = useConfigContext();

  if (!itinerary?.legs[0]) {
    return null;
  }

  const { shouldShowDisclaimer, shouldShowFeedback } = getItineraryDisplayFlags({
    config,
    legs: itinerary.legs,
    hash: match.params.hash,
    settings: getSettings(config),
  });

  return (
    <div className="itinerary-tab">
      <ItineraryDetailsPresentation
        {...presentationProps}
        itinerary={itinerary}
        itineraryIndex={presentationProps.tabIndex + 1}
        destinationName={parseLocation(match.params?.to).address}
        renderShareAction={
          config.itinerarySharingEnabled && isSelected
            ? onManualCopyLinkChange => (
                <ShareItineraryButton
                  itineraryRef={itineraryRef}
                  plan={plan}
                  onManualCopyLinkChange={onManualCopyLinkChange}
                />
              )
            : null
        }
        shouldShowDisclaimer={!!shouldShowDisclaimer}
        shouldShowFeedback={shouldShowFeedback}
        viaPoints={viaPoints || getIntermediatePlaces(match.location.query)}
      />
    </div>
  );
}

ItineraryDetails.propTypes = {
  itinerary: itineraryShape.isRequired,
  plan: PropTypes.shape({ searchDateTime: PropTypes.string }),
  viaPoints: PropTypes.arrayOf(locationShape),
  isSelected: PropTypes.bool,
  focusToPoint: PropTypes.func.isRequired,
  focusToLeg: PropTypes.func.isRequired,
  isMobile: PropTypes.bool.isRequired,
  tabIndex: PropTypes.number.isRequired,
  hideTitle: PropTypes.bool,
  carEmissions: PropTypes.number,
  changeHash: PropTypes.func,
  openSettings: PropTypes.func.isRequired,
  startNavigation: PropTypes.func,
  bikePublicItineraryCount: PropTypes.number,
  carPublicItineraryCount: PropTypes.number,
  recommended: PropTypes.bool,
  feedback: PropTypes.bool,
  giveFeedback: PropTypes.func,
};
