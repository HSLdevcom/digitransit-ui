import { ReactRelayContext } from 'react-relay';
import { renderWithProviders } from '../../../helpers/mock-providers';
import { createTestConfig } from '../../../helpers/mock-context';
import createSnapshot from '../../../helpers/sharedItineraryFixture';
import Legs from '../../../../../src/client/component/itinerary/Legs';
import { ItineraryLiveDataProvider } from '../../../../../src/client/component/itinerary/ItineraryLiveDataContext';
import { validateSharedItinerarySnapshot } from '../../../../../src/shared/utils/sharedItinerary';

describe('<Legs />', () => {
  it('renders a serialized walking and transit journey without a Relay environment', () => {
    const snapshot = createSnapshot();
    const walk = snapshot.itinerary.legs[0];
    const start = '2026-01-01T10:00:00+02:00';
    const board = '2026-01-01T10:05:00+02:00';
    const middle = '2026-01-01T10:10:00+02:00';
    const alight = '2026-01-01T10:15:00+02:00';
    const end = '2026-01-01T10:20:00+02:00';
    const stop = (id, name, lat) => ({
      __typename: 'Stop',
      gtfsId: `HSL:${id}`,
      name,
      lat,
      lon: 24.94,
      zoneId: 'A',
    });
    const boardingStop = stop('1', 'Boarding stop', 60.17);
    const middleStop = stop('2', 'Intermediate stop', 60.175);
    const alightingStop = stop('3', 'Alighting stop', 60.18);
    const place = s => ({
      lat: s.lat,
      lon: s.lon,
      name: s.name,
      stop: { gtfsId: s.gtfsId, name: s.name, zoneId: s.zoneId },
    });
    const call = (s, time) => ({
      stopLocation: s,
      schedule: { time: { __typename: 'ArrivalDepartureTime', arrival: time } },
    });
    const firstWalk = {
      ...walk,
      from: { ...walk.from, name: 'Origin' },
      to: place(boardingStop),
      distance: 300,
      duration: 300,
      start: { scheduledTime: start },
      end: { scheduledTime: board },
      legGeometry: { points: '??' },
    };
    const transit = {
      ...walk,
      mode: 'BUS',
      transitLeg: true,
      from: place(boardingStop),
      to: place(alightingStop),
      start: { scheduledTime: board },
      end: { scheduledTime: alight },
      duration: 600,
      distance: 2000,
      legGeometry: { points: '??' },
      serviceDate: '20260101',
      route: { gtfsId: 'HSL:42', shortName: '42', mode: 'BUS' },
      trip: {
        gtfsId: 'HSL:trip',
        isReplacement: false,
        pattern: { code: 'HSL:pattern' },
        tripHeadsign: 'Destination',
      },
      agency: { name: 'Test agency' },
      stopCalls: [call(boardingStop, board), call(middleStop, middle), call(alightingStop, alight)],
    };
    const lastWalk = {
      ...walk,
      from: place(alightingStop),
      to: { ...walk.to, name: 'Destination' },
      start: { scheduledTime: alight },
      end: { scheduledTime: end },
      duration: 300,
      distance: 300,
      legGeometry: { points: '??' },
    };
    snapshot.itinerary = {
      ...snapshot.itinerary,
      start,
      end,
      duration: 1200,
      legs: [firstWalk, transit, lastWalk],
    };
    snapshot.via = [
      {
        lat: middleStop.lat,
        lon: middleStop.lon,
        name: middleStop.name,
        gtfsId: middleStop.gtfsId,
      },
    ];
    const stored = JSON.parse(JSON.stringify(snapshot));
    expect(validateSharedItinerarySnapshot(stored, { timeZone: 'Europe/Helsinki' }).ok).toBe(true);

    const { container } = renderWithProviders(
      <ReactRelayContext.Provider value={null}>
        <ItineraryLiveDataProvider live={false}>
          <Legs
            itinerary={stored.itinerary}
            focusToPoint={() => {}}
            focusToLeg={() => {}}
            openSettings={() => {}}
            viaPoints={stored.via}
          />
        </ItineraryLiveDataProvider>
      </ReactRelayContext.Provider>,
      { config: createTestConfig({ agency: { show: true } }) },
    );

    expect(container.textContent).toContain('Origin');
    expect(container.textContent).toContain('42');
    expect(container.textContent).toContain('Intermediate stop');
    expect(container.textContent).toContain('Destination');
    expect(container.textContent).toContain('Test agency');
    expect(container.querySelector('.itinerary-mapmarker-icon')).not.toBeNull();
  });

  it("should not fail to render even if the itinerary's legs array is empty", () => {
    const props = {
      itinerary: { endTime: 1542814001000, legs: [] },
      toggleCanceledLegsBanner: () => {},
      waitThreshold: 180,
      focusToPoint: () => {},
      focusToLeg: () => {},
      openSettings: () => {},
    };
    const { container } = renderWithProviders(<Legs {...props} />, {
      config: { CONFIG: 'default', URL: {}, itinerary: { waitThreshold: 5 } },
    });
    expect(container.innerHTML).toBe('');
  });
});
