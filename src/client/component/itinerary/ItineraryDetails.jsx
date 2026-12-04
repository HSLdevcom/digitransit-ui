import { useRouter } from 'found';
import PropTypes from 'prop-types';
import { useFragment } from 'react-relay';
import { streetHash } from '../../../shared/utils/path';
import { getIntermediatePlaces } from '../../../shared/utils/otpStrings';
import { itineraryShape, locationShape } from '../../utils/shapes';
import { useConfigContext } from '../../hooks/ConfigContext';
import ShareItineraryButton from './ShareItineraryButton';
import ItineraryDetailsPresentation from './ItineraryDetailsPresentation';
import { getSettings } from '../../utils/planParamUtil';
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

  let itineraryIndex = match.params.secondHash
    ? Number(match.params.secondHash)
    : Number(match.params.hash);
  if (Number.isNaN(itineraryIndex)) {
    itineraryIndex = 1;
  } else {
    itineraryIndex += 1;
  }
  const shouldShowFeedback =
    itinerary.legs.some(leg => leg.transitLeg) &&
    config.personalization &&
    getSettings(config).personalization;

  return (
    <div className="itinerary-tab">
      <ItineraryDetailsPresentation
        {...presentationProps}
        itinerary={itinerary}
        itineraryIndex={itineraryIndex}
        shareAction={
          config.itinerarySharingEnabled && isSelected ? (
            <ShareItineraryButton itineraryRef={itineraryRef} plan={plan} />
          ) : null
        }
        shouldShowDisclaimer={
          !!config.showDisclaimer &&
          match.params.hash !== streetHash.walk &&
          match.params.hash !== streetHash.bike
        }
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
