/* eslint-disable react/prop-types */
import { ReactRelayContext } from 'react-relay';
import { fireEvent } from '@testing-library/react';
import Link from 'found/Link';
import * as MapModule from '../../../../../src/client/component/map/MapWithTracking';
import SharedItineraryPresentation from '../../../../../src/client/component/itinerary/SharedItineraryPresentation';
import LegInfo from '../../../../../src/client/component/itinerary/LegInfo';
import { useItineraryLiveData } from '../../../../../src/client/component/itinerary/ItineraryLiveDataContext';
import { ItineraryLocationProvider } from '../../../../../src/client/hooks/ItineraryLocationContext';
import { renderWithProviders } from '../../../helpers/mock-providers';
import { createTestConfig } from '../../../helpers/mock-context';
import { mockMatch } from '../../../helpers/mock-router';
import createSnapshot from '../../../helpers/sharedItineraryFixture';
import {
  prepareSharedItinerarySnapshot,
  validateSharedItinerarySnapshot,
} from '../../../../../src/shared/utils/sharedItinerary';

const MapStub = ({ mapLayers, locationPopup, leafletObjs }) => {
  const liveData = useItineraryLiveData();
  const viaMarkers = leafletObjs.filter(item => item.key?.startsWith('via_'));
  return (
    <div
      data-testid="map"
      data-vehicles={String(mapLayers.vehicles)}
      data-location-popup={locationPopup}
      data-live={String(liveData)}
      data-via-markers={JSON.stringify(
        viaMarkers.map(marker => ({
          position: marker.props.position,
          showPopup: marker.props.showPopup,
        })),
      )}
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
      expect(container.querySelector('.itinerary-ticket-information')).toBeNull();
      expect(getByRole('button', { name: 'Share journey' })).not.toBeNull();
      expect(getByTestId('map').getAttribute('data-vehicles')).toBe('false');
      expect(getByTestId('map').getAttribute('data-location-popup')).toBe('none');
      expect(getByTestId('map').getAttribute('data-live')).toBe('false');
    },
  );

  it.each([
    [
      'named',
      [{ lat: 60.175, lon: 24.945, name: 'Library entrance', gtfsId: 'HSL:via' }],
      'Library entrance',
    ],
    ['unnamed', [{ lat: 60.175, lon: 24.945 }], 'Street corner'],
    ['empty', [], 'Street corner'],
  ])('uses the %s saved via point for walking instructions', (_case, via, expectedName) => {
    const snapshot = createSnapshot();
    const base = snapshot.itinerary.legs[0];
    const viaPlace = { lat: 60.175, lon: 24.945, name: 'Street corner' };
    const midpoint = '2026-01-01T10:05:00+02:00';
    snapshot.via = via;
    snapshot.itinerary.legs = [
      { ...base, distance: 500, duration: 300, to: viaPlace, end: { scheduledTime: midpoint } },
      {
        ...base,
        distance: 500,
        duration: 300,
        from: { ...viaPlace, viaLocationType: 'VISIT' },
        start: { scheduledTime: midpoint },
      },
    ];
    const original = JSON.parse(JSON.stringify(snapshot));
    expect(validateSharedItinerarySnapshot(snapshot, { timeZone: 'Europe/Helsinki' }).ok).toBe(
      true,
    );
    const match = {
      ...mockMatch,
      location: {
        ...mockMatch.location,
        query: { intermediatePlaces: 'Recipient place::60.175,24.945' },
      },
    };
    const { container, getByTestId } = renderWithProviders(
      <ItineraryLocationProvider>
        <SharedItineraryPresentation
          snapshot={snapshot}
          breakpoint="large"
          focusToPoint={() => {}}
          focusToLeg={() => {}}
        />
      </ItineraryLocationProvider>,
      { match },
    );

    const walkRows = [...container.querySelectorAll('.itinerary-instruction-column.walk')].map(
      column => column.closest('.itinerary-row'),
    );
    expect(walkRows).toHaveLength(2);
    expect(
      walkRows[1].querySelector('.itinerary-leg-first-row span[aria-hidden="true"]').textContent,
    ).toBe(expectedName);
    walkRows.forEach(row => {
      const instruction = row.querySelector(':scope > .sr-only').textContent;
      expect(instruction).toContain(expectedName);
      expect(instruction).not.toContain('Recipient place');
      if (expectedName !== 'Street corner') {
        expect(instruction).not.toContain('Street corner');
      }
    });
    const markers = JSON.parse(getByTestId('map').getAttribute('data-via-markers'));
    expect(markers.map(marker => [marker.position.lat, marker.position.lon])).toEqual(
      via.map(point => [point.lat, point.lon]),
    );
    expect(markers.every(marker => marker.showPopup === false)).toBe(true);
    expect(snapshot).toEqual(original);
  });

  it.each([
    ['Test taxi', { gtfsId: 'taxi:operator', name: 'Test taxi' }],
    ['Taxi', null],
  ])('renders a saved taxi as %s without booking actions', (label, agency) => {
    const source = createSnapshot();
    source.itinerary.legs = [
      {
        ...source.itinerary.legs[0],
        mode: 'TAXI',
        transitLeg: false,
        distance: 2000,
        duration: 600,
        route: { gtfsId: 'taxi:1', agency },
        pickupBookingInfo: {
          contactInfo: { bookingUrl: 'https://example.com/book', infoUrl: 'https://example.com' },
        },
      },
    ];
    const result = prepareSharedItinerarySnapshot(source);
    expect(result.ok).toBe(true);
    expect(validateSharedItinerarySnapshot(result.value, { timeZone: 'Europe/Helsinki' }).ok).toBe(
      true,
    );
    expect(result.value.itinerary.legs[0]).not.toHaveProperty('pickupBookingInfo');
    const focusToPoint = vi.fn();
    const focusToLeg = vi.fn();
    const { container, queryByRole, queryByText } = renderWithProviders(
      <ItineraryLocationProvider>
        <ReactRelayContext.Provider value={null}>
          <SharedItineraryPresentation
            snapshot={result.value}
            breakpoint="large"
            focusToPoint={focusToPoint}
            focusToLeg={focusToLeg}
          />
        </ReactRelayContext.Provider>
      </ItineraryLocationProvider>,
      { breakpoint: 'large' },
    );

    const taxi = container
      .querySelector('.itinerary-instruction-column.taxi .leg-header')
      .closest('.itinerary-instruction-column');
    expect(taxi.querySelector('.leg-header').textContent).toBe(label);
    expect(taxi.textContent).toContain('Travel');
    expect(taxi.textContent).toContain('10');
    expect(taxi.textContent).toContain('2');
    expect(
      taxi.closest('.itinerary-row').querySelector('.itinerary-time-column-time').textContent,
    ).toMatch(/\d/);
    expect(taxi.querySelector('a')).toBeNull();
    expect(taxi.querySelector('.link-to-e-scooter-operator')).toBeNull();
    expect(container.querySelector('.leg-before.taxi-external')).not.toBeNull();
    expect(container.textContent).toContain('Origin');
    expect(container.textContent).toContain('Destination');
    expect(container.textContent).toContain('travel by taxi');
    expect(queryByText('Use taxis via the app')).toBeNull();
    expect(queryByRole('alert')).toBeNull();
    const buttons = taxi.querySelectorAll('button.itinerary-map-action');
    expect(buttons).toHaveLength(2);
    fireEvent.click(buttons[0]);
    fireEvent.click(buttons[1]);
    expect(focusToPoint).toHaveBeenCalled();
    expect(focusToLeg).toHaveBeenCalled();
  });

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

  it('keeps complete neighbors around an incomplete interlined transit leg', () => {
    const snapshot = createSnapshot();
    const base = snapshot.itinerary.legs[0];
    const stop = (id, name) => ({ gtfsId: `HSL:${id}`, name, zoneId: 'A' });
    const place = (id, name, lat) => ({ name, lat, lon: 24.94, stop: stop(id, name) });
    const places = [
      place('1', 'Origin', 60.17),
      place('2', 'Transfer A', 60.173),
      place('3', 'Transfer B', 60.176),
      place('4', 'Destination', 60.18),
    ];
    const times = ['10:00', '10:03', '10:06', '10:10'];
    snapshot.itinerary.legs = [0, 1, 2].map(index => ({
      ...base,
      mode: 'BUS',
      transitLeg: true,
      interlineWithPreviousLeg: index > 0,
      from: places[index],
      to: places[index + 1],
      start: { scheduledTime: `2026-01-01T${times[index]}:00+02:00` },
      end: { scheduledTime: `2026-01-01T${times[index + 1]}:00+02:00` },
      duration: index === 2 ? 240 : 180,
      route: index === 1 ? null : { gtfsId: `HSL:${index}`, type: 3, shortName: `${index + 10}` },
      trip: null,
    }));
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

    const details = container.querySelector('.itinerary-list-container');
    expect(details.textContent).toContain('10');
    expect(details.textContent).toContain('Transfer A');
    expect(details.textContent).toContain('Transfer B');
    expect(details.textContent).toContain('12');
    expect(details.textContent).toContain('Destination');
    expect(details.querySelectorAll('.incomplete-transit-leg')).toHaveLength(1);
  });

  it('does not show a transfer wait when the next boarding stop is missing', () => {
    const snapshot = createSnapshot();
    const base = snapshot.itinerary.legs[0];
    const transfer = {
      name: 'Transfer',
      lat: 60.175,
      lon: 24.94,
      stop: { gtfsId: 'HSL:2', name: 'Transfer', zoneId: 'A' },
    };
    const route = { gtfsId: 'HSL:42', type: 3, shortName: '42' };
    snapshot.itinerary.legs = [
      {
        ...base,
        mode: 'BUS',
        transitLeg: true,
        from: { ...base.from, stop: { gtfsId: 'HSL:1', name: 'Origin' } },
        to: transfer,
        end: { scheduledTime: '2026-01-01T10:02:00+02:00' },
        duration: 120,
        route,
        trip: null,
      },
      {
        ...base,
        mode: 'BUS',
        transitLeg: true,
        from: { ...transfer, stop: null },
        to: { ...base.to, stop: { gtfsId: 'HSL:3', name: 'Destination' } },
        start: { scheduledTime: '2026-01-01T10:08:00+02:00' },
        duration: 120,
        route,
        trip: null,
      },
    ];
    expect(validateSharedItinerarySnapshot(snapshot, { timeZone: 'Europe/Helsinki' }).ok).toBe(
      true,
    );
    const { container } = renderWithProviders(
      <ItineraryLocationProvider>
        <SharedItineraryPresentation
          snapshot={snapshot}
          breakpoint="large"
          focusToPoint={() => {}}
          focusToLeg={() => {}}
        />
      </ItineraryLocationProvider>,
    );

    expect(container.querySelector('.itinerary-instruction-column.wait')).toBeNull();
    expect(container.querySelector('.incomplete-transit-leg').textContent).toContain('Transfer');
    expect(container.querySelector('.itinerary-list-container').textContent).toContain(
      'Destination',
    );
  });

  it.each([
    ['Alighting stop', 2, 'HSL:2', '/pysakit/HSL%3A2'],
    ['Alighting stop', 2, '../other?query=1', '/pysakit/..%2Fother%3Fquery%3D1'],
    ['Alighting stop', 2, '.', null],
    ['Alighting stop', 2, '..', null],
    ['Another destination', 3, 'HSL:2', null],
    [undefined, 3, 'HSL:2', null],
  ])('uses the saved destination %s for the final stop row', (destination, rowCount, id, href) => {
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
          stop: { gtfsId: id, name: 'Alighting stop', zoneId: 'A' },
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
    expect(stopLink?.getAttribute('href') ?? null).toBe(href);
    if (id === '.' || id === '..') {
      expect(container.querySelector('.itinerary-instruction-column.end').textContent).toContain(
        'Alighting stop',
      );
    }
  });

  it.each([
    ['.', null],
    ['..', null],
    ['HSL:42', { pattern: { code: '.' }, gtfsId: 'HSL:trip' }],
    ['HSL:42', { pattern: { code: 'HSL:pattern' }, gtfsId: '..' }],
  ])('renders route information without a link for dot-only identifiers', (routeId, trip) => {
    const link = vi.spyOn(Link, 'render');
    const leg = {
      ...createSnapshot().itinerary.legs[0],
      mode: 'BUS',
      transitLeg: true,
      route: { gtfsId: routeId, type: 3, shortName: '42' },
      trip,
    };

    const { container } = renderWithProviders(
      <LegInfo leg={leg} headsign="Destination" isAlternativeLeg={false} />,
    );

    expect(container.textContent).toContain('42');
    expect(link).not.toHaveBeenCalled();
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
