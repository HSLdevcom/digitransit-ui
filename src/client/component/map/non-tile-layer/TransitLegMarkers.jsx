import PropTypes from 'prop-types';
import { useEffect, useReducer } from 'react';
import { useIntl } from 'react-intl';
import { useLeaflet } from 'react-leaflet/es/context';
import { legTimeShape } from '../../../utils/shapes';
import { isLocalCallAgency, legTime } from '../../../utils/legUtils';
import { getMiddleOf } from '../../../../shared/utils/geo-utils';
import LegMarker from './LegMarker';
import SpeechBubble from '../SpeechBubble';
import { durationToString } from '../../../utils/timeUtils';
import { useConfigContext } from '../../../hooks/ConfigContext';

const offsetNormal = { x: 22.5, y: 0 };
const offsetArrow = { x: 55, y: 15 };
const offsetSpeechBubble = { x: 15, y: 40 };
const minDistanceToShow = 64;

const markerStopShape = PropTypes.shape({
  code: PropTypes.string,
  gtfsId: PropTypes.string.isRequired,
});
const markerCoordinateFields = {
  lat: PropTypes.number.isRequired,
  lon: PropTypes.number.isRequired,
};
const markerCoordinatesShape = PropTypes.shape(markerCoordinateFields);
const markerLocationShape = PropTypes.shape({
  ...markerCoordinateFields,
  stop: markerStopShape.isRequired,
});
const markerRouteShape = PropTypes.shape({
  agency: PropTypes.shape({ gtfsId: PropTypes.string }),
  color: PropTypes.string,
  shortName: PropTypes.string,
  type: PropTypes.number,
});
const transitLegMarkerShape = PropTypes.shape({
  allowTransfer: PropTypes.bool.isRequired,
  end: legTimeShape.isRequired,
  from: markerLocationShape.isRequired,
  geometryPoints: PropTypes.arrayOf(PropTypes.arrayOf(PropTypes.number.isRequired).isRequired)
    .isRequired,
  index: PropTypes.number.isRequired,
  interliningWithRoute: PropTypes.string,
  legName: PropTypes.string.isRequired,
  mode: PropTypes.string.isRequired,
  nextLeg: PropTypes.shape({
    interlineWithPreviousLeg: PropTypes.bool,
    to: markerCoordinatesShape,
  }),
  nextLegIndex: PropTypes.number.isRequired,
  route: markerRouteShape.isRequired,
  start: legTimeShape.isRequired,
  to: markerLocationShape.isRequired,
  zIndexOffset: PropTypes.number.isRequired,
});

// The functions below operate purely on plain pixel-position objects and
// contain no Leaflet-specific logic, so they are exported for unit testing
// and can be reused as-is if the underlying map engine changes.
export const doMarkersOverlap = (proposedPosition, existingPositions) => {
  const l1 = proposedPosition.topLeft;
  const r1 = proposedPosition.bottomRight;
  for (let i = 0; i < existingPositions.length; i++) {
    const markerPosition = existingPositions[i];
    const l2 = markerPosition.topLeft;
    const r2 = markerPosition.bottomRight;
    // On the left
    if (l1.x > r2.x || l2.x > r1.x) {
      // eslint-disable-next-line no-continue
      continue;
    }
    // Above
    if (r1.y < l2.y || r2.y < l1.y) {
      // eslint-disable-next-line no-continue
      continue;
    }
    return true;
  }
  return false;
};

export const getArrowMarkerStyle = (leg, pixelPositions) => {
  // Initial style is bottomLeft, try that
  const proposedPosition = {
    topLeft: leg.topLeft,
    bottomRight: leg.bottomRight,
    width: leg.width,
    height: leg.height,
  };
  // The area used to calculate overlaps excludes the arrow part for simplicity. This offset x and y are caused by the area that the arrow takes
  const arrowOffset = { x: 10, y: 12 };
  if (pixelPositions.length === 0) {
    return { style: 'bottomLeft', pixelPosition: proposedPosition };
  }
  let overlap = doMarkersOverlap(proposedPosition, pixelPositions);
  if (!overlap) {
    return { style: 'bottomLeft', pixelPosition: proposedPosition };
  }
  proposedPosition.topLeft.x =
    proposedPosition.topLeft.x + proposedPosition.width + 2 * arrowOffset.x;
  proposedPosition.bottomRight.x =
    proposedPosition.bottomRight.x + proposedPosition.width + 2 * arrowOffset.x;
  overlap = doMarkersOverlap(proposedPosition, pixelPositions);
  if (!overlap) {
    return { style: 'bottomRight', pixelPosition: proposedPosition };
  }
  proposedPosition.topLeft.y =
    proposedPosition.topLeft.y - proposedPosition.height - 2 * arrowOffset.y;
  proposedPosition.bottomRight.y =
    proposedPosition.bottomRight.y - proposedPosition.height - 2 * arrowOffset.y;
  overlap = doMarkersOverlap(proposedPosition, pixelPositions);
  if (!overlap) {
    return { style: 'topRight', pixelPosition: proposedPosition };
  }
  proposedPosition.topLeft.x =
    proposedPosition.topLeft.x - proposedPosition.width - 2 * arrowOffset.x;
  proposedPosition.bottomRight.x =
    proposedPosition.bottomRight.x - proposedPosition.width - 2 * arrowOffset.x;
  // If at this point an overlap happens, we just have to settle
  return { style: 'topLeft', pixelPosition: proposedPosition };
};

export const getSpeechBubbleStyle = (position, pixelPositions) => {
  const proposedPosition = { ...position };
  let overlap = doMarkersOverlap(proposedPosition, pixelPositions);
  // The area used to calculate overlaps excludes the arrow part for simplicity. This offset x and y are caused by the area that the arrow takes
  const arrowOffset = { x: 13, y: 10 };
  if (!overlap) {
    return { style: 'topRight', position: proposedPosition };
  }
  proposedPosition.topLeft.x =
    proposedPosition.topLeft.x - proposedPosition.width - 2 * arrowOffset.x;
  proposedPosition.bottomRight.x =
    proposedPosition.bottomRight.x - proposedPosition.width - 2 * arrowOffset.x;
  overlap = doMarkersOverlap(proposedPosition, pixelPositions);
  if (!overlap) {
    return { style: 'topLeft', position: proposedPosition };
  }
  proposedPosition.topLeft.y =
    proposedPosition.topLeft.y + proposedPosition.height + 2 * arrowOffset.y;
  proposedPosition.bottomRight.y =
    proposedPosition.bottomRight.y + proposedPosition.height + 2 * arrowOffset.y;
  overlap = doMarkersOverlap(proposedPosition, pixelPositions);
  if (!overlap) {
    return { style: 'bottomLeft', position: proposedPosition };
  }
  proposedPosition.topLeft.x =
    proposedPosition.topLeft.x + proposedPosition.width + 2 * arrowOffset.x;
  proposedPosition.bottomRight.x =
    proposedPosition.bottomRight.x + proposedPosition.width + 2 * arrowOffset.x;
  // Settle for this even if overlap happens
  return { style: 'bottomRight', position: proposedPosition };
};

export default function TransitLegMarkers({ transitLegs, realtimeTransfers = false }) {
  const leaflet = useLeaflet();
  const config = useConfigContext();
  const intl = useIntl();
  // Used only to force a re-render on zoomend, mirroring the previous
  // onMapZoom -> this.forceUpdate().
  const [, forceUpdate] = useReducer(count => count + 1, 0);

  useEffect(() => {
    const { map } = leaflet;
    map.on('zoomend', forceUpdate);
    return () => map.off('zoomend', forceUpdate);
  }, [leaflet]);

  const { map } = leaflet;

  function getLegMarkerPixelPosition(leg) {
    const p1 = map.latLngToLayerPoint(leg.from);
    const p2 = map.latLngToLayerPoint(leg.to);
    const middle = getMiddleOf(leg.geometryPoints);
    const leafletPixelPosition = {
      ...map.latLngToLayerPoint({ lat: middle.lat, lon: middle.lon }),
      width: 45,
      height: 15,
    };
    let offset;
    let type;
    if (p1.distanceTo(p2) < minDistanceToShow) {
      offset = offsetArrow;
      type = 'arrow';
    } else {
      offset = offsetNormal;
      type = 'regular';
    }
    const truePixelPosition = {
      topLeft: { x: leafletPixelPosition.x - offset.x, y: leafletPixelPosition.y + offset.y },
      bottomRight: {
        x: leafletPixelPosition.x - offset.x + leafletPixelPosition.width,
        y: leafletPixelPosition.y + offset.y + leafletPixelPosition.height,
      },
      type,
      middle,
      width: leafletPixelPosition.width,
      height: leafletPixelPosition.height,
    };
    return truePixelPosition;
  }

  function getSpeechbubblePixelPosition({ lat, lon }) {
    const leafletPixelPosition = {
      ...map.latLngToLayerPoint({ lat, lon }),
      width: 105,
      height: 30,
    }; // Offset 15 x 10
    const truePixelPosition = {
      topLeft: {
        x: leafletPixelPosition.x + offsetSpeechBubble.x,
        y: leafletPixelPosition.y - offsetSpeechBubble.y,
      },
      bottomRight: {
        x: leafletPixelPosition.x + offsetSpeechBubble.x + leafletPixelPosition.width,
        y: leafletPixelPosition.y - offsetSpeechBubble.y + leafletPixelPosition.height,
      },
      width: leafletPixelPosition.width,
      height: leafletPixelPosition.height,
    };
    return truePixelPosition;
  }

  function getSpeechBubbleText(leg, nextLeg, realtime) {
    const duration = durationToString(intl, legTime(nextLeg.start) - legTime(leg.end));
    const style = realtime ? 'color:#3b7f00' : '';

    return `<span>
        ${intl.formatMessage({ id: 'transfer' })}:
        <span style="${style}">${duration}</span>
      </span>`;
  }

  const objs = [];
  const pixelPositions = [];
  const legsWithPositions = transitLegs
    .filter(leg => leg.geometryPoints.length > 0)
    .map(leg => ({ ...leg, ...getLegMarkerPixelPosition(leg) }));

  // Draw regular legmarkers first, no tweaking needed
  const legsRegular = legsWithPositions.filter(leg => leg.type === 'regular');
  legsRegular.forEach(leg => {
    objs.push(
      <LegMarker
        key={`${leg.index},${leg.mode}legmarker`}
        disableModeIcons
        renderName
        wide={
          leg.nextLeg?.interlineWithPreviousLeg && leg.interliningWithRoute !== leg.route.shortName
        }
        color={leg.route && leg.route.color ? `#${leg.route.color}` : undefined}
        leg={{
          from: leg.from,
          to: leg.nextLeg?.interlineWithPreviousLeg ? leg.nextLeg.to : leg.to,
          lat: leg.middle.lat,
          lon: leg.middle.lon,
          name: leg.legName,
          gtfsId: leg.from.stop.gtfsId,
          code: leg.from.stop.code,
        }}
        mode={leg.mode}
        zIndexOffset={leg.zIndexOffset} // Make sure the LegMarker always stays above the StopMarkers
        appendClass={isLocalCallAgency(leg, config) ? 'call-local' : ''}
      />,
    );
    pixelPositions.push({ topLeft: leg.topLeft, bottomRight: leg.bottomRight });
  });

  // Then, draw leg markers with arrows
  const arrowLegs = legsWithPositions.filter(leg => leg.type === 'arrow');
  arrowLegs.forEach(leg => {
    // Find style that doesn't cause the marker to overlap with anything
    const styleAndPosition = getArrowMarkerStyle(leg, pixelPositions);
    objs.push(
      <LegMarker
        key={`${leg.index},${leg.mode}legmarker`}
        disableModeIcons
        renderName
        style={styleAndPosition.style}
        wide={
          leg.nextLeg?.interlineWithPreviousLeg && leg.interliningWithRoute !== leg.route.shortName
        }
        color={leg.route && leg.route.color ? `#${leg.route.color}` : undefined}
        leg={{
          from: leg.from,
          to: leg.nextLeg?.interlineWithPreviousLeg ? leg.nextLeg.to : leg.to,
          lat: leg.middle.lat,
          lon: leg.middle.lon,
          name: leg.legName,
          gtfsId: leg.from.stop.gtfsId,
          code: leg.from.stop.code,
        }}
        mode={leg.mode}
        zIndexOffset={leg.zIndexOffset} // Make sure the LegMarker always stays above the StopMarkers
        appendClass={isLocalCallAgency(leg, config) ? 'call-local' : ''}
      />,
    );
    pixelPositions.push(styleAndPosition.pixelPosition);
  });

  // Finally, draw transfer stop speechbubbles
  transitLegs.slice(0, -1).forEach((leg, index) => {
    const nextLeg = transitLegs[index + 1];
    if (
      !leg.allowTransfer ||
      leg.nextLegIndex !== nextLeg.index ||
      leg.geometryPoints.length === 0 ||
      nextLeg.geometryPoints.length === 0
    ) {
      return;
    }

    const speechBubblePixelPosition = getSpeechbubblePixelPosition(leg.to);
    const styleAndPosition = getSpeechBubbleStyle(speechBubblePixelPosition, pixelPositions);
    const text = getSpeechBubbleText(leg, nextLeg, realtimeTransfers);
    objs.push(
      <SpeechBubble
        key={`speech_${leg.to.stop.gtfsId}`}
        position={{ lat: leg.to.lat, lon: leg.to.lon }}
        text={text}
        speechBubbleStyle={styleAndPosition.style}
        zIndexOffset={leg.zIndexOffset}
      />,
    );
    pixelPositions.push(styleAndPosition.position);
  });

  return <div>{objs}</div>;
}

TransitLegMarkers.propTypes = {
  transitLegs: PropTypes.arrayOf(transitLegMarkerShape).isRequired,
  realtimeTransfers: PropTypes.bool,
};
