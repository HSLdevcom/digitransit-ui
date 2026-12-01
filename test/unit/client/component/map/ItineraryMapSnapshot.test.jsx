/* eslint-disable react/prop-types */
import Leaflet from 'leaflet';
import LeafletMap from 'react-leaflet/es/Map';
import * as MapModule from '../../../../../src/client/component/map/Map';
import ItineraryMapPresentation from '../../../../../src/client/component/map/ItineraryMapPresentation';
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

describe('<ItineraryMapPresentation snapshot />', () => {
  let mapSpy;
  let boundsSpy;

  const transitLeg = (leg, shortName, points, interlineWithPreviousLeg = false) => {
    const stop = (gtfsId, name) => ({
      gtfsId,
      name,
      code: gtfsId,
      zoneId: 'A',
    });
    return {
      ...leg,
      mode: 'BUS',
      transitLeg: true,
      interlineWithPreviousLeg,
      legGeometry: points == null ? null : { points },
      route: { gtfsId: `HSL:${shortName}`, mode: 'BUS', type: 3, shortName },
      from: {
        ...leg.from,
        name: 'Boarding stop',
        stop: stop('HSL:from', 'Boarding stop'),
      },
      to: {
        ...leg.to,
        name: 'Alighting stop',
        stop: stop('HSL:to', 'Alighting stop'),
      },
      trip: { gtfsId: `HSL:trip-${shortName}`, isReplacement: false },
      intermediatePlaces: [],
    };
  };

  const renderMap = snapshot =>
    renderWithProviders(
      <ItineraryMapPresentation
        itinerary={snapshot.itinerary}
        from={snapshot.from}
        to={snapshot.to}
        viaPoints={snapshot.via}
        breakpoint="large"
      />,
    );

  beforeEach(() => {
    boundsSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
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

  it('keeps endpoint markers and reports missing geometry without drawing a transit line', () => {
    const snapshot = createSnapshot();
    snapshot.itinerary.legs = [transitLeg(snapshot.itinerary.legs[0], '10', null)];

    const { container, getByRole } = renderMap(snapshot);

    expect(getByRole('status')).not.toBeNull();
    expect(container.querySelectorAll('.leaflet-overlay-pane path.map-line')).toHaveLength(0);
    expect(container.querySelectorAll('.leaflet-marker-icon.legmarker')).toHaveLength(0);
    expect(container.querySelectorAll('.leaflet-marker-icon.from')).toHaveLength(1);
    expect(container.querySelectorAll('.leaflet-marker-icon.to')).toHaveLength(1);
  });
});
