/* eslint-disable react/prop-types */
import Leaflet from 'leaflet';
import LeafletMap from 'react-leaflet/es/Map';
import * as MapModule from '../../../../../src/client/component/map/MapWithTracking';
import * as VehicleMarkerModule from '../../../../../src/client/component/map/non-tile-layer/VehicleMarker';
import * as StopMarkerModule from '../../../../../src/client/component/map/non-tile-layer/StopMarker';
import ItineraryLine from '../../../../../src/client/component/map/ItineraryLine';
import ItineraryPageMap from '../../../../../src/client/component/map/ItineraryPageMap';
import ParkingAreaMarker from '../../../../../src/client/component/map/non-tile-layer/ParkingAreaMarker';
import { ItineraryLiveDataProvider } from '../../../../../src/client/component/itinerary/ItineraryLiveDataContext';
import { ItineraryLocationProvider } from '../../../../../src/client/hooks/ItineraryLocationContext';
import { renderWithProviders } from '../../../helpers/mock-providers';
import createSnapshot from '../../../helpers/sharedItineraryFixture';

const MapWithoutTiles = ({ leafletObjs, zoom = 12 }) => {
  const renderer = new Leaflet.SVG();
  return (
    <LeafletMap
      center={[60.17, 24.94]}
      zoom={zoom}
      renderer={renderer}
      style={{ width: 640, height: 480 }}
    >
      {leafletObjs}
    </LeafletMap>
  );
};

describe('<ItineraryPageMap />', () => {
  let mapSpy;
  let boundsSpy;

  const transitLeg = (leg, shortName, points, interlineWithPreviousLeg = false) => {
    const stop = (gtfsId, name) => ({ gtfsId, name, code: gtfsId, zoneId: 'A' });
    return {
      ...leg,
      mode: 'BUS',
      transitLeg: true,
      interlineWithPreviousLeg,
      legGeometry: points == null ? null : { points },
      route: { gtfsId: `HSL:${shortName}`, mode: 'BUS', type: 3, shortName },
      from: { ...leg.from, name: 'Boarding stop', stop: stop('HSL:from', 'Boarding stop') },
      to: { ...leg.to, name: 'Alighting stop', stop: stop('HSL:to', 'Alighting stop') },
      trip: { gtfsId: `HSL:trip-${shortName}`, isReplacement: false },
      intermediatePlaces: [],
    };
  };

  const renderMap = (
    snapshot,
    live = false,
    useExplicitItinerary = false,
    showDurationBubble = false,
    mapZoom = 12,
    realtimeTransfers = false,
    options = {},
  ) => {
    const {
      planEdges = [{ node: snapshot.itinerary }],
      active = 0,
      showActiveOnly = true,
      itinerary = useExplicitItinerary ? snapshot.itinerary : undefined,
    } = options;

    return renderWithProviders(
      <ItineraryLocationProvider>
        <ItineraryLiveDataProvider live={live}>
          <ItineraryPageMap
            planEdges={planEdges}
            active={active}
            showActiveOnly={showActiveOnly}
            itinerary={itinerary}
            from={snapshot.from}
            to={snapshot.to}
            viaPoints={snapshot.via}
            breakpoint="large"
            showDurationBubble={showDurationBubble}
            showViaPointPopups={false}
            zoom={mapZoom}
            realtimeTransfers={realtimeTransfers}
          />
        </ItineraryLiveDataProvider>
      </ItineraryLocationProvider>,
    );
  };

  const captureMapObjects = (
    snapshot,
    options,
    showDurationBubble = false,
    realtimeTransfers = false,
  ) => {
    const MapCapture = vi.fn(() => null);
    mapSpy.mockReturnValue(MapCapture);
    renderMap(snapshot, false, false, showDurationBubble, 12, realtimeTransfers, options);
    return MapCapture.mock.calls[0][0].leafletObjs;
  };

  beforeEach(() => {
    boundsSpy = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({
        x: 0,
        y: 0,
        left: 0,
        top: 0,
        right: 640,
        bottom: 480,
        width: 640,
        height: 480,
        toJSON: () => ({}),
      });
    mapSpy = vi.spyOn(MapModule, 'default', 'get').mockReturnValue(MapWithoutTiles);
  });

  afterEach(() => {
    boundsSpy.mockRestore();
    mapSpy.mockRestore();
  });

  it.each([false, true])(
    'selects the active plan-edge line and applies active-line props, showActiveOnly=%s',
    showActiveOnly => {
      const snapshot = createSnapshot();
      const baseLeg = snapshot.itinerary.legs[0];
      const itineraries = ['10', '20', '30'].map(shortName => ({
        ...snapshot.itinerary,
        legs: [transitLeg(baseLeg, shortName, null)],
      }));
      const planEdges = itineraries.map(node => ({ node }));
      const objects = captureMapObjects(
        snapshot,
        { planEdges, active: 1, showActiveOnly },
        true,
        true,
      );
      const lines = objects.filter(object => object.type === ItineraryLine);

      expect(lines.map(line => line.props.legs)).toEqual(
        showActiveOnly
          ? [itineraries[1].legs]
          : [itineraries[0].legs, itineraries[2].legs, itineraries[1].legs],
      );
      expect(lines.map(line => Boolean(line.props.passive))).toEqual(
        showActiveOnly ? [false] : [true, true, false],
      );
      expect(lines[lines.length - 1].key).toBe('line_1');
      expect(lines[lines.length - 1].props).toMatchObject({
        hash: 1,
        showIntermediateStops: true,
        showDurationBubble: true,
        realtimeTransfers: true,
      });
    },
  );

  it.each([false, true])(
    'keeps only eligible passive alternatives when there is no active plan edge, showActiveOnly=%s',
    showActiveOnly => {
      const snapshot = createSnapshot();
      const baseLeg = snapshot.itinerary.legs[0];
      const planEdges = ['10', '20'].map(shortName => ({
        node: { ...snapshot.itinerary, legs: [transitLeg(baseLeg, shortName, null)] },
      }));
      const objects = captureMapObjects(snapshot, { planEdges, active: 2, showActiveOnly });
      const lines = objects.filter(object => object.type === ItineraryLine);

      expect(lines.map(line => Boolean(line.props.passive))).toEqual(
        showActiveOnly ? [] : [true, true],
      );
      expect(objects.filter(object => object.type === ParkingAreaMarker)).toHaveLength(0);
    },
  );

  it('prefers explicit itinerary legs and omits plan-edge alternatives and parking', () => {
    const snapshot = createSnapshot();
    const baseLeg = snapshot.itinerary.legs[0];
    const explicit = { ...snapshot.itinerary, legs: [transitLeg(baseLeg, 'explicit', null)] };
    const planEdge = {
      ...snapshot.itinerary,
      legs: [
        transitLeg(baseLeg, 'plan-edge', null),
        {
          ...baseLeg,
          mode: 'BICYCLE',
          to: { ...baseLeg.to, vehicleParking: { vehicleParkingId: 'plan-edge-bike-park' } },
        },
      ],
    };
    const objects = captureMapObjects(snapshot, {
      planEdges: [{ node: planEdge }],
      active: 0,
      showActiveOnly: false,
      itinerary: explicit,
    });
    const lines = objects.filter(object => object.type === ItineraryLine);

    expect(lines).toHaveLength(1);
    expect(lines[0].props.legs).toBe(explicit.legs);
    expect(lines[0].props.passive).toBeUndefined();
    expect(objects.filter(object => object.type === ParkingAreaMarker)).toHaveLength(0);
  });

  it('does not fall back to plan-edge legs when an explicit itinerary is empty', () => {
    const snapshot = createSnapshot();
    const baseLeg = snapshot.itinerary.legs[0];
    const emptyItinerary = { ...snapshot.itinerary, legs: [] };
    const planEdge = { ...snapshot.itinerary, legs: [transitLeg(baseLeg, 'plan-edge', null)] };
    const objects = captureMapObjects(snapshot, {
      planEdges: [{ node: planEdge }],
      active: 0,
      showActiveOnly: false,
      itinerary: emptyItinerary,
    });
    const lines = objects.filter(object => object.type === ItineraryLine);

    expect(lines).toHaveLength(1);
    expect(lines[0].props.legs).toBe(emptyItinerary.legs);
    expect(lines[0].props.passive).toBeUndefined();
  });

  it('keeps parking markers tied to the active plan edge and skips missing identifiers', () => {
    const snapshot = createSnapshot();
    const baseLeg = snapshot.itinerary.legs[0];
    const parkingLeg = (mode, vehicleParkingId, offset) => ({
      ...baseLeg,
      mode,
      to: {
        ...baseLeg.to,
        lat: baseLeg.to.lat + offset,
        vehicleParking: vehicleParkingId ? { vehicleParkingId } : {},
      },
    });
    const alternatives = {
      ...snapshot.itinerary,
      legs: [parkingLeg('BICYCLE', 'alternative-bike-park', 0.01)],
    };
    const active = {
      ...snapshot.itinerary,
      legs: [
        parkingLeg('BICYCLE', 'active-bike-park', 0.02),
        parkingLeg('CAR', 'active-car-park', 0.03),
        parkingLeg('BICYCLE', undefined, 0.04),
      ],
    };
    const objects = captureMapObjects(snapshot, {
      planEdges: [{ node: alternatives }, { node: active }],
      active: 1,
      showActiveOnly: true,
    });
    const lineIndex = objects.findIndex(object => object.type === ItineraryLine);
    const parking = objects.filter(object => object.type === ParkingAreaMarker);

    expect(parking.map(marker => [marker.props.type, marker.props.liipiId])).toEqual([
      ['bike', 'active-bike-park'],
      ['car', 'active-car-park'],
    ]);
    expect(lineIndex).toBeLessThan(objects.findIndex(object => object.type === ParkingAreaMarker));
  });

  it.each([true, false])('renders interlined transit legs and via points, live=%s', live => {
    const snapshot = createSnapshot();
    const leg = snapshot.itinerary.legs[0];
    snapshot.itinerary.legs = [
      transitLeg(leg, '10', '_p~iF~ps|U_ulLnnqC_mqNvxq`@'),
      transitLeg(leg, '11', '_p~iF~ps|U_ulLnnqC_mqNvxq`@', true),
    ];
    snapshot.via = [{ lat: 60.175, lon: 24.945, name: 'Via', gtfsId: 'HSL:via' }];

    const { container } = renderMap(snapshot, live);

    expect(container.querySelectorAll('.leaflet-overlay-pane path.map-line')).toHaveLength(4);
    expect(container.querySelectorAll('.leaflet-marker-icon.legmarker')).toHaveLength(1);
    expect(container.querySelectorAll('.leaflet-marker-icon.from')).toHaveLength(1);
    expect(container.querySelectorAll('.leaflet-marker-icon.to')).toHaveLength(1);
    expect(container.querySelectorAll('.leaflet-marker-icon.via')).toHaveLength(1);
  });

  it('uses the same transit marker position for plan-edge and explicit-itinerary paths', () => {
    const snapshot = createSnapshot();
    snapshot.itinerary.legs = [
      transitLeg(snapshot.itinerary.legs[0], '10', '_p~iF~ps|U_ulLnnqC_mqNvxq`@'),
    ];

    const planEdgeRender = renderMap(snapshot);
    const planEdgeMarker = planEdgeRender.container.querySelector('.leaflet-marker-icon.legmarker');
    const explicitItineraryRender = renderMap(snapshot, false, true);
    const explicitItineraryMarker = explicitItineraryRender.container.querySelector(
      '.leaflet-marker-icon.legmarker',
    );

    expect(planEdgeMarker).not.toBeNull();
    expect(explicitItineraryMarker).not.toBeNull();
    expect(explicitItineraryMarker.style.transform).toBe(planEdgeMarker.style.transform);
  });

  it('keeps an interlined name marker at the base geometry midpoint and combines route names', () => {
    const snapshot = createSnapshot();
    const leg = snapshot.itinerary.legs[0];
    snapshot.itinerary.legs = [transitLeg(leg, '10', '_p~iF~ps|U_ulLnnqC_mqNvxq`@')];
    const baseOnlyRender = renderMap(snapshot);
    const baseOnlyMarker = baseOnlyRender.container.querySelector('.leaflet-marker-icon.legmarker');
    expect(baseOnlyMarker).not.toBeNull();
    const baseOnlyPosition = baseOnlyMarker.style.transform;

    snapshot.itinerary.legs = [
      transitLeg(leg, '10', '_p~iF~ps|U_ulLnnqC_mqNvxq`@'),
      transitLeg(leg, '11', '??', true),
    ];
    const interlinedRender = renderMap(snapshot);
    const markers = interlinedRender.container.querySelectorAll('.leaflet-marker-icon.legmarker');

    expect(markers).toHaveLength(1);
    expect(markers[0].textContent).toContain('10 / 11');
    expect(markers[0].style.transform).toBe(baseOnlyPosition);
  });

  it('keeps interlined geometry when a following route is missing', () => {
    const snapshot = createSnapshot();
    const leg = snapshot.itinerary.legs[0];
    snapshot.itinerary.legs = [
      transitLeg(leg, '10', '_p~iF~ps|U_ulLnnqC_mqNvxq`@'),
      { ...transitLeg(leg, '11', '_p~iF~ps|U_ulLnnqC_mqNvxq`@', true), route: null },
    ];

    const { container } = renderMap(snapshot);
    expect(container.querySelectorAll('.leaflet-overlay-pane path.map-line')).toHaveLength(4);
    const marker = container.querySelector('.leaflet-marker-icon.legmarker');
    expect(marker.textContent).toContain('10');
    expect(marker.textContent).not.toContain('undefined');
    expect(container.querySelectorAll('.leaflet-marker-icon.from')).toHaveLength(1);
    expect(container.querySelectorAll('.leaflet-marker-icon.to')).toHaveLength(1);
  });

  it('shows a valid interlined route after a route-less first leg', () => {
    const snapshot = createSnapshot();
    const leg = snapshot.itinerary.legs[0];
    snapshot.itinerary.legs = [
      { ...transitLeg(leg, '10', '_p~iF~ps|U_ulLnnqC_mqNvxq`@'), route: null },
      transitLeg(leg, '11', '_p~iF~ps|U_ulLnnqC_mqNvxq`@', true),
    ];

    const { container } = renderMap(snapshot);
    const markers = container.querySelectorAll('.leaflet-marker-icon.legmarker');
    expect(markers).toHaveLength(1);
    expect(markers[0].textContent).toContain('11');
  });

  it('retains a valid interlined route without a transfer at a missing final stop', () => {
    const snapshot = createSnapshot();
    const leg = snapshot.itinerary.legs[0];
    const incomplete = transitLeg(leg, '11', '_p~iF~ps|U_ulLnnqC_mqNvxq`@', true);
    snapshot.itinerary.legs = [
      transitLeg(leg, '10', '_p~iF~ps|U_ulLnnqC_mqNvxq`@'),
      { ...incomplete, to: { ...incomplete.to, stop: null } },
      transitLeg(leg, '12', '_p~iF~ps|U_ulLnnqC_mqNvxq`@'),
    ];

    const { container } = renderMap(snapshot);
    const markers = container.querySelectorAll('.leaflet-marker-icon.legmarker');
    expect(markers).toHaveLength(2);
    expect(markers[0].textContent).toContain('10');
    expect(markers[1].textContent).toContain('12');
    expect(
      container.querySelectorAll('.leaflet-marker-icon[class*="speech-bubble-"]'),
    ).toHaveLength(0);
  });

  it.each([false, true])(
    'applies realtime transfer styling from the caller, enabled=%s',
    realtimeTransfers => {
      const snapshot = createSnapshot();
      const leg = snapshot.itinerary.legs[0];
      snapshot.itinerary.legs = [
        transitLeg(leg, '10', '_p~iF~ps|U_ulLnnqC_mqNvxq`@'),
        transitLeg(leg, '11', '_p~iF~ps|U_ulLnnqC_mqNvxq`@'),
      ];

      const { container } = renderMap(snapshot, false, false, false, 12, realtimeTransfers);
      const transferBubble = container.querySelector(
        '.leaflet-marker-icon[class*="speech-bubble-"]',
      );

      expect(transferBubble).not.toBeNull();
      expect(transferBubble.querySelector('span span').getAttribute('style')).toBe(
        realtimeTransfers ? 'color:#3b7f00' : '',
      );
    },
  );

  it('does not pair transit markers across a leg with missing geometry', () => {
    const snapshot = createSnapshot();
    const leg = snapshot.itinerary.legs[0];
    snapshot.itinerary.legs = [
      transitLeg(leg, '10', '_p~iF~ps|U_ulLnnqC_mqNvxq`@'),
      transitLeg(leg, '11', null),
      transitLeg(leg, '12', '_p~iF~ps|U_ulLnnqC_mqNvxq`@'),
    ];

    const { container } = renderMap(snapshot);

    expect(container.querySelectorAll('.leaflet-marker-icon.legmarker')).toHaveLength(2);
    expect(
      container.querySelectorAll('.leaflet-marker-icon[class*="speech-bubble-"]'),
    ).toHaveLength(0);
  });

  it('does not create a transfer marker across a leg without a route', () => {
    const snapshot = createSnapshot();
    const leg = snapshot.itinerary.legs[0];
    snapshot.itinerary.legs = [
      transitLeg(leg, '10', '_p~iF~ps|U_ulLnnqC_mqNvxq`@'),
      { ...transitLeg(leg, '11', '_p~iF~ps|U_ulLnnqC_mqNvxq`@'), route: null },
      transitLeg(leg, '12', '_p~iF~ps|U_ulLnnqC_mqNvxq`@'),
    ];

    const { container } = renderMap(snapshot);
    expect(container.querySelectorAll('.leaflet-overlay-pane path.map-line')).toHaveLength(6);
    expect(container.querySelectorAll('.leaflet-marker-icon.legmarker')).toHaveLength(2);
    expect(
      container.querySelectorAll('.leaflet-marker-icon[class*="speech-bubble-"]'),
    ).toHaveLength(0);
  });

  it('splits valid indoor geometry at its entrance and renders entrance markers', () => {
    const snapshot = createSnapshot();
    const leg = snapshot.itinerary.legs[0];
    snapshot.itinerary.legs = [
      {
        ...leg,
        mode: 'WALK',
        legGeometry: { points: '_p~iF~ps|U_ulLnnqC_mqNvxq`@' },
        steps: [{ lat: 38.5, lon: -120.2, feature: { __typename: 'Entrance', publicCode: 'A' } }],
      },
      { ...transitLeg(leg, '10', null), mode: 'SUBWAY' },
    ];

    const { container } = renderMap(snapshot, false, false, false, 14);

    expect(container.querySelectorAll('.leaflet-overlay-pane path.map-line.walk')).toHaveLength(2);
    expect(
      container.querySelectorAll('.leaflet-overlay-pane path.map-line.walk-inside'),
    ).toHaveLength(2);
    expect(
      container.querySelectorAll('.leaflet-marker-icon.map-subway-entrance-info-icon-metro'),
    ).toHaveLength(2);
  });

  it('does not process an indoor entrance against missing geometry', () => {
    const snapshot = createSnapshot();
    const leg = snapshot.itinerary.legs[0];
    snapshot.itinerary.legs = [
      {
        ...leg,
        mode: 'WALK',
        legGeometry: null,
        steps: [{ lat: 38.5, lon: -120.2, feature: { __typename: 'Entrance', publicCode: 'A' } }],
      },
      { ...transitLeg(leg, '10', null), mode: 'SUBWAY' },
    ];

    const { container } = renderMap(snapshot);

    expect(container.querySelectorAll('.leaflet-overlay-pane path.map-line')).toHaveLength(0);
    expect(container.querySelectorAll('.leaflet-marker-icon.from')).toHaveLength(1);
    expect(container.querySelectorAll('.leaflet-marker-icon.to')).toHaveLength(1);
  });

  it.each([
    { mapPath: 'plan-edge', useExplicitItinerary: false, geometry: 'null' },
    { mapPath: 'plan-edge', useExplicitItinerary: false, geometry: 'absent' },
    { mapPath: 'plan-edge', useExplicitItinerary: false, geometry: 'empty' },
    { mapPath: 'explicit-itinerary', useExplicitItinerary: true, geometry: 'null' },
    { mapPath: 'explicit-itinerary', useExplicitItinerary: true, geometry: 'absent' },
    { mapPath: 'explicit-itinerary', useExplicitItinerary: true, geometry: 'empty' },
  ])(
    'keeps endpoint markers without geometry-derived markers for $geometry geometry on $mapPath',
    ({ useExplicitItinerary, geometry }) => {
      const snapshot = createSnapshot();
      const leg = transitLeg(snapshot.itinerary.legs[0], '10', '_p~iF~ps|U_ulLnnqC_mqNvxq`@');
      const legGeometry = { null: null, absent: undefined, empty: { points: '' } }[geometry];
      snapshot.itinerary.legs = [{ ...leg, legGeometry }];
      const StopMarkerStub = vi.fn(() => null);
      const stopMarker = vi
        .spyOn(StopMarkerModule, 'default', 'get')
        .mockReturnValue(StopMarkerStub);

      const { container } = renderMap(snapshot, false, useExplicitItinerary, true);

      expect(container.querySelectorAll('.leaflet-overlay-pane path.map-line')).toHaveLength(0);
      expect(container.querySelectorAll('.leaflet-marker-icon.legmarker')).toHaveLength(0);
      expect(
        container.querySelectorAll('.leaflet-marker-icon.speech-bubble-topRight'),
      ).toHaveLength(0);
      expect(StopMarkerStub).toHaveBeenCalledTimes(2);
      expect(container.querySelectorAll('.leaflet-marker-icon.from')).toHaveLength(1);
      expect(container.querySelectorAll('.leaflet-marker-icon.to')).toHaveLength(1);
      stopMarker.mockRestore();
    },
  );

  it('renders available geometry and its duration bubble when an interlined segment is missing', () => {
    const snapshot = createSnapshot();
    const leg = snapshot.itinerary.legs[0];
    snapshot.itinerary.legs = [
      transitLeg(leg, '10', '_p~iF~ps|U_ulLnnqC_mqNvxq`@'),
      transitLeg(leg, '11', null, true),
    ];

    const { container } = renderMap(snapshot, false, false, true);

    expect(container.querySelectorAll('.leaflet-overlay-pane path.map-line')).toHaveLength(2);
    expect(container.querySelectorAll('.leaflet-marker-icon.speech-bubble-topRight')).toHaveLength(
      1,
    );
  });

  it('uses a later interlined geometry when the base geometry is missing', () => {
    const snapshot = createSnapshot();
    const leg = snapshot.itinerary.legs[0];
    snapshot.itinerary.legs = [
      transitLeg(leg, '10', null),
      transitLeg(leg, '11', '_p~iF~ps|U_ulLnnqC_mqNvxq`@', true),
    ];

    const { container } = renderMap(snapshot, false, false, true);

    expect(container.querySelectorAll('.leaflet-overlay-pane path.map-line')).toHaveLength(2);
    expect(
      container.querySelectorAll('.leaflet-marker-icon.speech-bubble-topRight').length,
    ).toBeGreaterThan(0);
  });

  it.each([false, true])(
    'does not render a duration bubble when all interlined geometries are missing, explicit itinerary=%s',
    useExplicitItinerary => {
      const snapshot = createSnapshot();
      const leg = snapshot.itinerary.legs[0];
      snapshot.itinerary.legs = [transitLeg(leg, '10', null), transitLeg(leg, '11', '', true)];

      const { container } = renderMap(snapshot, false, useExplicitItinerary, true);

      expect(container.querySelectorAll('.leaflet-overlay-pane path.map-line')).toHaveLength(0);
      expect(
        container.querySelectorAll('.leaflet-marker-icon.speech-bubble-topRight'),
      ).toHaveLength(0);
    },
  );

  it.each([
    { stopSide: 'from', geometry: 'valid', points: '_p~iF~ps|U_ulLnnqC_mqNvxq`@' },
    { stopSide: 'from', geometry: 'missing', points: null },
    { stopSide: 'to', geometry: 'valid', points: '_p~iF~ps|U_ulLnnqC_mqNvxq`@' },
    { stopSide: 'to', geometry: 'missing', points: null },
  ])(
    'keeps only independent endpoints when the $stopSide stop is missing and geometry is $geometry on both map paths',
    ({ points, stopSide }) => {
      [false, true].forEach(useExplicitItinerary => {
        const snapshot = createSnapshot();
        const leg = transitLeg(snapshot.itinerary.legs[0], '10', points);
        snapshot.itinerary.legs = [{ ...leg, [stopSide]: { ...leg[stopSide], stop: null } }];

        const { container } = renderMap(snapshot, false, useExplicitItinerary);

        expect(container.querySelectorAll('.leaflet-overlay-pane path.map-line')).toHaveLength(
          points ? 2 : 0,
        );
        expect(container.querySelectorAll('.leaflet-marker-icon.legmarker')).toHaveLength(0);
        expect(container.querySelectorAll('.leaflet-marker-icon.bus')).toHaveLength(0);
        expect(container.querySelectorAll('.leaflet-marker-icon.from')).toHaveLength(1);
        expect(container.querySelectorAll('.leaflet-marker-icon.to')).toHaveLength(1);
      });
    },
  );

  it.each([
    ['coordinates', leg => ({ ...leg, from: { ...leg.from, lat: Number.NaN } })],
    [
      'stop identifier',
      leg => ({ ...leg, from: { ...leg.from, stop: { ...leg.from.stop, gtfsId: undefined } } }),
    ],
  ])('does not render transit markers when %s is missing on either map path', (field, update) => {
    [false, true].forEach(useExplicitItinerary => {
      const snapshot = createSnapshot();
      const leg = transitLeg(snapshot.itinerary.legs[0], '10', '_p~iF~ps|U_ulLnnqC_mqNvxq`@');
      snapshot.itinerary.legs = [update(leg)];

      const { container } = renderMap(snapshot, false, useExplicitItinerary);

      expect(container.querySelectorAll('.leaflet-overlay-pane path.map-line')).toHaveLength(2);
      expect(container.querySelectorAll('.leaflet-marker-icon.legmarker')).toHaveLength(0);
      expect(container.querySelectorAll('.leaflet-marker-icon.bus')).toHaveLength(0);
    });
  });

  it.each([false, true])(
    'keeps geometry and stop markers without a route, explicit itinerary=%s',
    useExplicitItinerary => {
      const snapshot = createSnapshot();
      const leg = transitLeg(snapshot.itinerary.legs[0], '10', '_p~iF~ps|U_ulLnnqC_mqNvxq`@');
      snapshot.itinerary.legs = [{ ...leg, route: null }];

      const { container } = renderMap(snapshot, false, useExplicitItinerary);
      expect(container.querySelectorAll('.leaflet-overlay-pane path.map-line')).toHaveLength(2);
      expect(container.querySelectorAll('.leaflet-marker-icon.legmarker')).toHaveLength(0);
      expect(container.querySelectorAll('.leaflet-marker-icon.bus')).toHaveLength(2);
      expect(container.querySelectorAll('.leaflet-marker-icon.from')).toHaveLength(1);
      expect(container.querySelectorAll('.leaflet-marker-icon.to')).toHaveLength(1);
    },
  );

  it('keeps stop markers at zero coordinates', () => {
    const snapshot = createSnapshot();
    const leg = transitLeg(snapshot.itinerary.legs[0], '10', null);
    snapshot.itinerary.legs = [
      { ...leg, from: { ...leg.from, lat: 0, lon: 0 }, to: { ...leg.to, lat: 0, lon: 0 } },
    ];

    const { container } = renderMap(snapshot);

    expect(container.querySelectorAll('.leaflet-marker-icon.bus')).toHaveLength(2);
  });

  it.each([false, true])(
    'renders paired stop markers without geometry, explicit itinerary=%s',
    useExplicitItinerary => {
      const snapshot = createSnapshot();
      const leg = transitLeg(snapshot.itinerary.legs[0], '10', null);
      snapshot.itinerary.legs = [leg];

      const { container } = renderMap(snapshot, false, useExplicitItinerary);

      expect(container.querySelectorAll('.leaflet-overlay-pane path.map-line')).toHaveLength(0);
      expect(container.querySelectorAll('.leaflet-marker-icon.legmarker')).toHaveLength(0);
      expect(container.querySelectorAll('.leaflet-marker-icon.bus')).toHaveLength(2);
    },
  );

  it.each(['BICYCLE', 'CAR'])('renders a %s leg with null parking', mode => {
    const snapshot = createSnapshot();
    const leg = snapshot.itinerary.legs[0];
    snapshot.itinerary.legs = [{ ...leg, mode, to: { ...leg.to, vehicleParking: null } }];

    const { container } = renderMap(snapshot);

    expect(container.querySelectorAll('.leaflet-marker-icon.from')).toHaveLength(1);
    expect(container.querySelectorAll('.leaflet-marker-icon.to')).toHaveLength(1);
  });

  it.each([true, false])('uses live=%s for rental availability', live => {
    const snapshot = createSnapshot();
    snapshot.itinerary.legs[0] = {
      ...snapshot.itinerary.legs[0],
      mode: 'BICYCLE',
      from: {
        ...snapshot.itinerary.legs[0].from,
        vehicleRentalStation: {
          stationId: 'station',
          rentalNetwork: { networkId: 'network' },
          availableVehicles: { total: 3 },
        },
      },
    };
    const MarkerStub = vi.fn(() => null);
    const marker = vi.spyOn(VehicleMarkerModule, 'default', 'get').mockReturnValue(MarkerStub);
    renderMap(snapshot, live);
    expect(MarkerStub.mock.calls[0][0].showBikeAvailability).toBe(live);
    expect(MarkerStub.mock.calls[0][0].rental.availableVehicles).toEqual(
      live ? { total: 3 } : undefined,
    );
    marker.mockRestore();
  });
});
