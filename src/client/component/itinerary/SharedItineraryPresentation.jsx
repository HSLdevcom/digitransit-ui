import PropTypes from 'prop-types';
import { FormattedMessage } from 'react-intl';
import ErrorBoundary from '../ErrorBoundary';
import ItineraryPageMap from '../map/ItineraryPageMap';
import { useConfigContext } from '../../hooks/ConfigContext';
import { useMapLayers } from '../../hooks/MapLayerContext';
import ItineraryDetailsPresentation from './ItineraryDetailsPresentation';
import ShareItineraryButton from './ShareItineraryButton';
import ItineraryPageLayout from './ItineraryPageLayout';
import { itineraryShape, locationShape } from '../../utils/shapes';
import { getLegGeometryPoints } from '../../utils/itineraryGeometry';
import { hasTaxiLegs } from '../../utils/legUtils';
import { DEFAULT_ITINERARY_MAP_LAYER_OPTIONS, getItineraryMapProps } from './ItineraryPageUtils';
import { ItineraryLiveDataProvider } from './ItineraryLiveDataContext';
import { toItineraryLocation } from './SharedItineraryContext';
import styles from './SharedItineraryPage.module.scss';

const noop = () => {};
const EMPTY_MAP_STATE = {};

/**
 * Renders one validated snapshot. The caller supplies config, intl, map-layer and realtime
 * contexts and Found RouterContext. Via points are supplied explicitly, so planner query values
 * are not used.
 */
export default function SharedItineraryPresentation({
  snapshot,
  shareUrl,
  breakpoint,
  shouldShowDisclaimer = true,
  focusToPoint,
  focusToLeg,
  mapState = EMPTY_MAP_STATE,
  setMWTRef,
  header,
  afterSummary,
  renderError,
  onMobileViewReady,
  startNavigation,
  naviMode = false,
  naviContent,
  navigationItinerary,
  mapLayerRef,
  topics,
}) {
  const config = useConfigContext();
  const { mapLayers } = useMapLayers({ notThese: ['stop', 'citybike', 'vehicles', 'scooter'] });
  const viaPoints = snapshot.via;
  const planEdges = [{ node: navigationItinerary || snapshot.itinerary }];
  const mapProps = getItineraryMapProps({
    planEdges,
    activeIndex: 0,
    from: snapshot.from,
    to: snapshot.to,
    viaPoints,
    mapState,
    mapLayers: naviMode ? { ...mapLayers, vehicles: true } : mapLayers,
    defaultMapLayerOptions: DEFAULT_ITINERARY_MAP_LAYER_OPTIONS,
    config,
  });
  const content = naviMode ? (
    naviContent
  ) : (
    <div className="swipe-scroll-container scroll-target">
      <div className="itinerary-tab">
        <ItineraryLiveDataProvider live={false}>
          <ItineraryDetailsPresentation
            itinerary={snapshot.itinerary}
            afterSummary={afterSummary}
            renderShareAction={
              config.itinerarySharingEnabled && shareUrl
                ? onManualCopyLinkChange => (
                    <ShareItineraryButton
                      shareUrl={shareUrl}
                      onManualCopyLinkChange={onManualCopyLinkChange}
                    />
                  )
                : null
            }
            focusToPoint={focusToPoint}
            focusToLeg={focusToLeg}
            isMobile={breakpoint !== 'large'}
            tabIndex={0}
            itineraryIndex={1}
            destinationName={snapshot.to.name}
            shouldShowDisclaimer={shouldShowDisclaimer}
            shouldShowFeedback={false}
            hideTitle
            openSettings={noop}
            startNavigation={breakpoint !== 'large' ? startNavigation : undefined}
            changeHash={noop}
            viaPoints={viaPoints.map(toItineraryLocation)}
          />
        </ItineraryLiveDataProvider>
      </div>
    </div>
  );
  const map = (
    <>
      {snapshot.itinerary.legs.some(leg => getLegGeometryPoints(leg).length === 0) && (
        <div className="itinerary-disclaimer" role="status">
          <FormattedMessage id="itinerary-snapshot-map-geometry-unavailable" />
        </div>
      )}
      <ItineraryLiveDataProvider live={naviMode}>
        <ItineraryPageMap
          {...mapProps}
          planEdges={planEdges}
          active={0}
          showActiveOnly
          from={snapshot.from}
          to={snapshot.to}
          viaPoints={viaPoints}
          breakpoint={breakpoint}
          setMWTRef={setMWTRef}
          mapLayerRef={mapLayerRef}
          itinerary={navigationItinerary}
          realtimeTransfers={naviMode}
          topics={topics}
          showVehicles={naviMode}
          showBackButton={false}
          isLocationPopupEnabled={false}
          showViaPointPopups={false}
          showDurationBubble={
            snapshot.itinerary.legs.length === 1 && !hasTaxiLegs(snapshot.itinerary)
          }
        />
      </ItineraryLiveDataProvider>
    </>
  );
  const safeContent = renderError ? (
    <ErrorBoundary fallback={renderError}>{content}</ErrorBoundary>
  ) : (
    content
  );
  const safeMap = renderError ? <ErrorBoundary fallback={renderError}>{map}</ErrorBoundary> : map;

  return (
    <ItineraryPageLayout
      breakpoint={breakpoint}
      header={breakpoint === 'large' ? <div className={styles.header}>{header}</div> : header}
      content={safeContent}
      map={safeMap}
      bckBtnVisible={false}
      enableBottomScroll={!naviMode}
      ref={onMobileViewReady}
    />
  );
}

SharedItineraryPresentation.propTypes = {
  shareUrl: PropTypes.string,
  snapshot: PropTypes.shape({
    from: locationShape.isRequired,
    to: locationShape.isRequired,
    via: PropTypes.arrayOf(locationShape).isRequired,
    itinerary: itineraryShape.isRequired,
  }).isRequired,
  breakpoint: PropTypes.oneOf(['small', 'medium', 'large']).isRequired,
  shouldShowDisclaimer: PropTypes.bool,
  focusToPoint: PropTypes.func.isRequired,
  focusToLeg: PropTypes.func.isRequired,
  mapState: PropTypes.shape({
    bounds: PropTypes.arrayOf(PropTypes.arrayOf(PropTypes.number)),
    center: locationShape,
    zoom: PropTypes.number,
  }),
  setMWTRef: PropTypes.func,
  header: PropTypes.node,
  afterSummary: PropTypes.node,
  renderError: PropTypes.node,
  onMobileViewReady: PropTypes.func,
  startNavigation: PropTypes.func,
  naviMode: PropTypes.bool,
  naviContent: PropTypes.node,
  navigationItinerary: itineraryShape,
  mapLayerRef: PropTypes.shape({
    current: PropTypes.shape({ getBoundingClientRect: PropTypes.func }),
  }),
  topics: PropTypes.arrayOf(
    PropTypes.shape({
      feedId: PropTypes.string.isRequired,
      mode: PropTypes.string,
      direction: PropTypes.number,
    }),
  ),
};
