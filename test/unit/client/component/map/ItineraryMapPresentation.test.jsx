/* eslint-disable react/prop-types */
import * as MapModule from '../../../../../src/client/component/map/Map';
import ItineraryMapPresentation from '../../../../../src/client/component/map/ItineraryMapPresentation';
import { renderWithProviders } from '../../../helpers/mock-providers';
import createSnapshot from '../../../helpers/sharedItineraryFixture';

const MapStub = ({ bounds, mapLayers, showPositionMarker }) => (
  <div
    data-testid="map"
    data-bounds={JSON.stringify(bounds)}
    data-vehicles={String(mapLayers.vehicles)}
    data-position-marker={String(showPositionMarker)}
  />
);

describe('<ItineraryMapPresentation />', () => {
  let mapSpy;

  beforeEach(() => {
    mapSpy = vi.spyOn(MapModule, 'default', 'get').mockReturnValue(MapStub);
  });

  afterEach(() => {
    mapSpy.mockRestore();
  });

  it('renders endpoint bounds without tracking when saved geometry is absent', () => {
    const snapshot = createSnapshot();
    snapshot.itinerary.legs[0].legGeometry = null;
    const { getByRole, getByTestId } = renderWithProviders(
      <ItineraryMapPresentation
        itinerary={snapshot.itinerary}
        from={snapshot.from}
        to={snapshot.to}
        viaPoints={snapshot.via}
        breakpoint="large"
      />,
    );

    expect(getByRole('status')).not.toBeNull();
    expect(getByTestId('map').getAttribute('data-bounds')).not.toBe('undefined');
    expect(getByTestId('map').getAttribute('data-vehicles')).toBe('false');
    expect(getByTestId('map').getAttribute('data-position-marker')).toBe('false');
  });
});
