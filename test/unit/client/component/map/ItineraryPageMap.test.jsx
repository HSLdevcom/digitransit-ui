/* eslint-disable react/prop-types */
import Leaflet from 'leaflet';
import LeafletMap from 'react-leaflet/es/Map';
import * as MapModule from '../../../../../src/client/component/map/MapWithTracking';
import * as VehicleMarkerModule from '../../../../../src/client/component/map/non-tile-layer/VehicleMarker';
import ItineraryPageMap from '../../../../../src/client/component/map/ItineraryPageMap';
import { ItineraryLocationProvider } from '../../../../../src/client/hooks/ItineraryLocationContext';
import { renderWithProviders } from '../../../helpers/mock-providers';
import createSnapshot from '../../../helpers/sharedItineraryFixture';

const MapWithoutTiles = ({ leafletObjs }) => {
  const renderer = new Leaflet.SVG();
  return (
    <LeafletMap
      center={[60.17, 24.94]}
      zoom={12}
      renderer={renderer}
      style={{ width: 640, height: 480 }}
    >
      {leafletObjs}
    </LeafletMap>
  );
};

describe('<ItineraryPageMap snapshot />', () => {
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

  const renderMap = snapshot =>
    renderWithProviders(
      <ItineraryLocationProvider>
        <ItineraryPageMap
          planEdges={[{ node: snapshot.itinerary }]}
          active={0}
          showActiveOnly
          snapshot
          from={snapshot.from}
          to={snapshot.to}
          viaPoints={snapshot.via}
          breakpoint="large"
          showViaPointPopups={false}
        />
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

  it('renders actual Leaflet lines and markers for interlined transit legs and via points', () => {
    const snapshot = createSnapshot();
    const leg = snapshot.itinerary.legs[0];
    snapshot.itinerary.legs = [
      transitLeg(leg, '10', '_p~iF~ps|U_ulLnnqC_mqNvxq`@'),
      transitLeg(leg, '11', '_p~iF~ps|U_ulLnnqC_mqNvxq`@', true),
    ];
    snapshot.via = [{ lat: 60.175, lon: 24.945, name: 'Via', gtfsId: 'HSL:via' }];

    const { container } = renderMap(snapshot);

    expect(container.querySelectorAll('.leaflet-overlay-pane path.map-line')).toHaveLength(4);
    expect(container.querySelectorAll('.leaflet-marker-icon.legmarker')).toHaveLength(1);
    expect(container.querySelectorAll('.leaflet-marker-icon.from')).toHaveLength(1);
    expect(container.querySelectorAll('.leaflet-marker-icon.to')).toHaveLength(1);
    expect(container.querySelectorAll('.leaflet-marker-icon.via')).toHaveLength(1);
  });

  it('keeps endpoint markers without drawing a transit line when geometry is missing', () => {
    const snapshot = createSnapshot();
    snapshot.itinerary.legs = [transitLeg(snapshot.itinerary.legs[0], '10', null)];

    const { container } = renderMap(snapshot);

    expect(container.querySelectorAll('.leaflet-overlay-pane path.map-line')).toHaveLength(0);
    expect(container.querySelectorAll('.leaflet-marker-icon.legmarker')).toHaveLength(0);
    expect(container.querySelectorAll('.leaflet-marker-icon.from')).toHaveLength(1);
    expect(container.querySelectorAll('.leaflet-marker-icon.to')).toHaveLength(1);
  });

  it('shows rental markers without live availability', () => {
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
    renderMap(snapshot);
    expect(MarkerStub.mock.calls[0][0].showBikeAvailability).toBe(false);
    expect(MarkerStub.mock.calls[0][0].rental.availableVehicles).toBeUndefined();
    marker.mockRestore();
  });
});
