import { useRouter } from 'found';
import PropTypes from 'prop-types';
import { useFragment } from 'react-relay';
import { streetHash } from '../../../shared/utils/path';
import { getIntermediatePlaces } from '../../../shared/utils/otpStrings';
import { itineraryShape, locationShape, relayShape } from '../../utils/shapes';
import { useConfigContext } from '../../hooks/ConfigContext';
import DebugShareButton from './DebugShareButton';
import ItineraryDetailsPresentation from './ItineraryDetailsPresentation';
import { ItineraryDetailsFragment } from './queries/ItineraryDetailsFragment';

export default function ItineraryDetails({
  itinerary: itineraryRef,
  relayEnvironment,
  plan,
  viaPoints,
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

  return (
    <div className="itinerary-tab">
      {process.env.NODE_ENV === 'development' && relayEnvironment && (
        <DebugShareButton
          itineraryRef={itineraryRef}
          relayEnvironment={relayEnvironment}
          plan={plan}
        />
      )}
      <ItineraryDetailsPresentation
        {...presentationProps}
        itinerary={itinerary}
        itineraryIndex={itineraryIndex}
        shouldShowDisclaimer={
          !!config.showDisclaimer &&
          match.params.hash !== streetHash.walk &&
          match.params.hash !== streetHash.bike
        }
        viaPoints={viaPoints || getIntermediatePlaces(match.location.query)}
      />
    </div>
  );
}

ItineraryDetails.propTypes = {
  itinerary: itineraryShape.isRequired,
  relayEnvironment: relayShape,
  plan: PropTypes.shape({ searchDateTime: PropTypes.string }),
  viaPoints: PropTypes.arrayOf(locationShape),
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
