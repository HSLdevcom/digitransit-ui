/* eslint-disable react/prop-types */
import { ReactRelayContext } from 'react-relay';
import Link from 'found/Link';
import * as MapModule from '../../../../../src/client/component/map/MapWithTracking';
import SharedItineraryPresentation from '../../../../../src/client/component/itinerary/SharedItineraryPresentation';
import { useItineraryLiveData } from '../../../../../src/client/component/itinerary/ItineraryLiveDataContext';
import { ItineraryLocationProvider } from '../../../../../src/client/hooks/ItineraryLocationContext';
import { renderWithProviders } from '../../../helpers/mock-providers';
import { createTestConfig } from '../../../helpers/mock-context';
import createSnapshot from '../../../helpers/sharedItineraryFixture';
import { validateSharedItinerarySnapshot } from '../../../../../src/shared/utils/sharedItinerary';

const MapStub = ({ mapLayers, locationPopup }) => {
  const liveData = useItineraryLiveData();
  return (
    <div
      data-testid="map"
      data-vehicles={String(mapLayers.vehicles)}
      data-location-popup={locationPopup}
      data-live={String(liveData)}
    />
  );
};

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
      const { container, getByTestId, getByRole } = renderWithProviders(
        <ItineraryLocationProvider>
          <ReactRelayContext.Provider value={null}>
            <SharedItineraryPresentation
              snapshot={snapshot}
              shareUrl="https://example.com/en/share?journey=123e4567-e89b-42d3-a456-426614174000"
              breakpoint={breakpoint}
              focusToPoint={() => {}}
              focusToLeg={() => {}}
            />
          </ReactRelayContext.Provider>
        </ItineraryLocationProvider>,
        { breakpoint, config: createTestConfig({ itinerarySharingEnabled: true }) },
      );

      expect(
        container.querySelector(`.${breakpoint === 'large' ? 'desktop' : 'mobile'}`),
      ).not.toBeNull();
      expect(container.querySelectorAll('.itinerary-tab')).toHaveLength(1);
      expect(container.querySelector('h2')?.textContent).toContain('1');
      expect(container.textContent).toContain('Origin');
      expect(container.textContent).toContain('Destination');
      expect(container.textContent).toContain(
        'Current information for this journey is unavailable.',
      );
      expect(container.querySelector('.itinerary-ticket-information')).toBeNull();
      expect(getByRole('button', { name: 'Share journey' })).not.toBeNull();
      expect(getByTestId('map').getAttribute('data-vehicles')).toBe('false');
      expect(getByTestId('map').getAttribute('data-location-popup')).toBe('none');
      expect(getByTestId('map').getAttribute('data-live')).toBe('false');
    },
  );

  it.each(['42', null])('renders transit snapshots without a trip (route name: %s)', shortName => {
    const snapshot = createSnapshot();
    const leg = snapshot.itinerary.legs[0];
    snapshot.itinerary.legs = [
      {
        ...leg,
        mode: 'BUS',
        transitLeg: true,
        from: {
          ...leg.from,
          name: 'Boarding stop',
          stop: { gtfsId: 'HSL:1', name: 'Boarding stop', zoneId: 'A' },
        },
        to: {
          ...leg.to,
          name: 'Alighting stop',
          stop: { gtfsId: 'HSL:2', name: 'Alighting stop', zoneId: 'A' },
        },
        route: { gtfsId: 'HSL:42', type: 3, shortName },
        trip: null,
        legGeometry: null,
      },
    ];
    expect(validateSharedItinerarySnapshot(snapshot, { timeZone: 'Europe/Helsinki' }).ok).toBe(
      true,
    );

    const { container } = renderWithProviders(
      <ItineraryLocationProvider>
        <ReactRelayContext.Provider value={null}>
          <SharedItineraryPresentation
            snapshot={snapshot}
            breakpoint="large"
            focusToPoint={() => {}}
            focusToLeg={() => {}}
          />
        </ReactRelayContext.Provider>
      </ItineraryLocationProvider>,
      { breakpoint: 'large' },
    );

    expect(container.querySelector('.itinerary-summary')).not.toBeNull();
    expect(container.textContent).toContain(
      'Map route geometry is unavailable for some parts of this saved journey.',
    );
  });

  it.each([
    ['Alighting stop', 2, true],
    ['Another destination', 3, false],
    [undefined, 3, false],
  ])('uses the saved destination %s for the final stop row', (destination, rowCount, linked) => {
    vi.spyOn(Link, 'render').mockImplementation(({ to, children, 'aria-label': ariaLabel }) => (
      <a href={to} aria-label={ariaLabel}>
        {children}
      </a>
    ));
    const snapshot = createSnapshot();
    const leg = snapshot.itinerary.legs[0];
    snapshot.to.name = destination;
    snapshot.itinerary.legs = [
      {
        ...leg,
        mode: 'BUS',
        transitLeg: true,
        from: {
          ...leg.from,
          name: 'Boarding stop',
          stop: { gtfsId: 'HSL:1', name: 'Boarding stop', zoneId: 'A' },
        },
        to: {
          ...leg.to,
          name: 'Alighting stop',
          stop: { gtfsId: 'HSL:2', name: 'Alighting stop', zoneId: 'A' },
        },
        route: { gtfsId: 'HSL:42', type: 3, shortName: '42' },
        trip: null,
        intermediatePlaces: [],
      },
    ];

    const { container } = renderWithProviders(
      <ItineraryLocationProvider>
        <ReactRelayContext.Provider value={null}>
          <SharedItineraryPresentation
            snapshot={snapshot}
            breakpoint="large"
            focusToPoint={() => {}}
            focusToLeg={() => {}}
          />
        </ReactRelayContext.Provider>
      </ItineraryLocationProvider>,
      { breakpoint: 'large' },
    );

    expect(container.querySelectorAll('.itinerary-list-container .itinerary-row')).toHaveLength(
      rowCount,
    );
    const stopLink = container.querySelector('.itinerary-instruction-column.end a');
    expect(stopLink?.getAttribute('href') ?? null).toBe(linked ? '/pysakit/HSL:2' : null);
  });

  it('enables live map data in navigation mode', () => {
    const snapshot = createSnapshot();
    const { getByTestId, rerender } = renderWithProviders(
      <ItineraryLocationProvider>
        <SharedItineraryPresentation
          snapshot={snapshot}
          breakpoint="large"
          focusToPoint={() => {}}
          focusToLeg={() => {}}
          naviMode
          naviContent={<div>Navigation</div>}
        />
      </ItineraryLocationProvider>,
      { breakpoint: 'large' },
    );

    expect(getByTestId('map').getAttribute('data-live')).toBe('true');

    rerender(
      <ItineraryLocationProvider>
        <SharedItineraryPresentation
          snapshot={snapshot}
          breakpoint="large"
          focusToPoint={() => {}}
          focusToLeg={() => {}}
        />
      </ItineraryLocationProvider>,
    );

    expect(getByTestId('map').getAttribute('data-live')).toBe('false');
  });
});
