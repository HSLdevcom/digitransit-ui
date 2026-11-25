/* eslint-disable react/prop-types */
import { ReactRelayContext } from 'react-relay';
import * as MapModule from '../../../../../src/client/component/map/Map';
import SharedItineraryPresentation from '../../../../../src/client/component/itinerary/SharedItineraryPresentation';
import { renderWithProviders } from '../../../helpers/mock-providers';
import createSnapshot from '../../../helpers/sharedItineraryFixture';

const MapStub = ({ bottomPadding, mapLayers, showPositionMarker }) => (
  <div
    data-testid="map"
    data-bottom-padding={bottomPadding}
    data-vehicles={String(mapLayers.vehicles)}
    data-position-marker={String(showPositionMarker)}
  />
);

describe('<SharedItineraryPresentation />', () => {
  let mapSpy;

  beforeEach(() => {
    mapSpy = vi.spyOn(MapModule, 'default', 'get').mockReturnValue(MapStub);
  });

  afterEach(() => {
    mapSpy.mockRestore();
  });

  it.each(['large', 'small'])(
    'renders a JSON snapshot at the %s breakpoint without Relay',
    breakpoint => {
      const snapshot = JSON.parse(JSON.stringify(createSnapshot()));
      const { container, getByTestId } = renderWithProviders(
        <ReactRelayContext.Provider value={null}>
          <SharedItineraryPresentation
            snapshot={snapshot}
            breakpoint={breakpoint}
            itineraryIndex={3}
            focusToPoint={() => {}}
            focusToLeg={() => {}}
          />
        </ReactRelayContext.Provider>,
        { breakpoint },
      );

      expect(
        container.querySelector(`.${breakpoint === 'large' ? 'desktop' : 'mobile'}`),
      ).not.toBeNull();
      expect(container.querySelectorAll('.itinerary-tab')).toHaveLength(1);
      expect(container.querySelector('h2')?.textContent).toContain('3');
      expect(container.textContent).toContain('Origin');
      expect(container.textContent).toContain('Destination');
      expect(getByTestId('map').getAttribute('data-vehicles')).toBe('false');
      expect(getByTestId('map').getAttribute('data-position-marker')).toBe('false');
    },
  );
});
