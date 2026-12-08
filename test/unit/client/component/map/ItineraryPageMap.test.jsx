/* eslint-disable react/prop-types */
import Leaflet from 'leaflet';
import LeafletMap from 'react-leaflet/es/Map';
import * as MapModule from '../../../../../src/client/component/map/MapWithTracking';
import * as VehicleMarkerModule from '../../../../../src/client/component/map/non-tile-layer/VehicleMarker';
import * as StopMarkerModule from '../../../../../src/client/component/map/non-tile-layer/StopMarker';
import ItineraryPageMap from '../../../../../src/client/component/map/ItineraryPageMap';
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
  ) =>
    renderWithProviders(
      <ItineraryLocationProvider>
        <ItineraryLiveDataProvider live={live}>
          <ItineraryPageMap
            planEdges={[{ node: snapshot.itinerary }]}
            active={0}
            showActiveOnly
            itinerary={useExplicitItinerary ? snapshot.itinerary : undefined}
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
