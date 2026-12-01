import PropTypes from 'prop-types';
import DesktopView from '../DesktopView';
import MobileView from '../MobileView';
import ErrorBoundary from '../ErrorBoundary';
import ItineraryMapPresentation from '../map/ItineraryMapPresentation';
import { BreakpointContext } from '../../hooks/BreakpointContext';
import ItineraryDetailsPresentation from './ItineraryDetailsPresentation';
import { itineraryShape, locationShape } from '../../utils/shapes';

const noop = () => {};

/**
 * Renders one validated snapshot. The caller supplies config, intl, map-layer and realtime
 * contexts and Found RouterContext. Via points are supplied explicitly, so planner query values
 * are not used. This component uses no Relay or position context.
 */
export default function SharedItineraryPresentation({
  snapshot,
  breakpoint,
  itineraryIndex = 1,
  shouldShowDisclaimer = true,
  focusToPoint,
  focusToLeg,
  mapRef,
  header,
  renderError,
  feedback,
  giveFeedback,
  recommended = false,
  onMobileViewReady,
}) {
  const viaPoints = snapshot.via;
  const content = (
    <div className="itinerary-tab">
      <ItineraryDetailsPresentation
        itinerary={snapshot.itinerary}
        focusToPoint={focusToPoint}
        focusToLeg={focusToLeg}
        isMobile={breakpoint !== 'large'}
        tabIndex={0}
        itineraryIndex={itineraryIndex}
        shouldShowDisclaimer={shouldShowDisclaimer}
        hideTitle
        openSettings={noop}
        changeHash={noop}
        viaPoints={viaPoints}
        snapshot
        snapshotFrom={snapshot.from}
        snapshotTo={snapshot.to}
        feedback={feedback}
        giveFeedback={giveFeedback}
        recommended={recommended}
      />
    </div>
  );
  const map = (
    <ItineraryMapPresentation
      itinerary={snapshot.itinerary}
      from={snapshot.from}
      to={snapshot.to}
      viaPoints={viaPoints}
      breakpoint={breakpoint}
      mapRef={mapRef}
    />
  );
  const safeContent = renderError ? (
    <ErrorBoundary fallback={renderError}>{content}</ErrorBoundary>
  ) : (
    content
  );
  const safeMap = renderError ? <ErrorBoundary fallback={renderError}>{map}</ErrorBoundary> : map;

  return (
    <BreakpointContext.Provider value={breakpoint}>
      {breakpoint === 'large' ? (
        <DesktopView
          header={header}
          content={safeContent}
          map={safeMap}
          scrollable
          bckBtnVisible={false}
        />
      ) : (
        <MobileView ref={onMobileViewReady} header={header} content={safeContent} map={safeMap} />
      )}
    </BreakpointContext.Provider>
  );
}

SharedItineraryPresentation.propTypes = {
  snapshot: PropTypes.shape({
    from: locationShape.isRequired,
    to: locationShape.isRequired,
    via: PropTypes.arrayOf(locationShape).isRequired,
    itinerary: itineraryShape.isRequired,
  }).isRequired,
  breakpoint: PropTypes.oneOf(['small', 'medium', 'large']).isRequired,
  itineraryIndex: PropTypes.number,
  shouldShowDisclaimer: PropTypes.bool,
  focusToPoint: PropTypes.func.isRequired,
  focusToLeg: PropTypes.func.isRequired,
  mapRef: PropTypes.func,
  header: PropTypes.node,
  renderError: PropTypes.node,
  feedback: PropTypes.bool,
  giveFeedback: PropTypes.func,
  recommended: PropTypes.bool,
  onMobileViewReady: PropTypes.func,
};
