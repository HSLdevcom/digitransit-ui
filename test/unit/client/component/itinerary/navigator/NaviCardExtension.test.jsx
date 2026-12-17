import { renderWithProviders } from '../../../../helpers/mock-providers';
import { createTestConfig } from '../../../../helpers/mock-context';
import NaviCardExtension from '../../../../../../src/client/component/itinerary/navigator/NaviCardExtension';
import { LEGTYPE } from '../../../../../../src/client/component/itinerary/navigator/NaviUtils';
import { NaviCardType } from '../../../../../../src/shared/utils/constants';
import { config, tram2, tram3, interlineTime } from './fixtures/interlineLegs';

const baseConfig = createTestConfig();

const transitLeg = {
  legId: 'leg1',
  mode: 'BUS',
  route: { type: 3, mode: 'BUS', color: '#000000', shortName: '55' },
  trip: { tripHeadsign: 'Keskusta' },
  headsign: 'Keskusta',
  stopCalls: [{}, {}, {}],
  to: { name: 'Stop A', stop: { parentStation: null, name: 'Stop A', vehicleMode: 'BUS' } },
  from: {},
};

const extensionBaseProps = {
  focusToPoint: () => {},
  legType: LEGTYPE.TRANSIT,
  time: 0,
  setCurrentCard: () => {},
  currentCard: NaviCardType.Default,
  leg: transitLeg,
  nextLeg: null,
};

describe('<NaviCardExtension />', () => {
  it('shows how many stops remain for a transit leg', () => {
    const { container } = renderWithProviders(<NaviCardExtension {...extensionBaseProps} />, {
      config: baseConfig,
    });
    expect(container.textContent).toContain('1');
    expect(container.textContent).toContain('intermediate stop');
  });

  it('applies the configured color for the transit mode icon', () => {
    const { container } = renderWithProviders(<NaviCardExtension {...extensionBaseProps} />, {
      config: baseConfig,
    });
    expect(container.querySelector('.stop-count svg')?.style.fill).toBe(baseConfig.colors.bus);
  });

  it('uses the route long name when the trip and leg headsign are missing', () => {
    const leg = {
      ...transitLeg,
      headsign: undefined,
      trip: null,
      route: { ...transitLeg.route, gtfsId: 'HSL:55', longName: 'Downtown' },
    };
    const { container } = renderWithProviders(
      <NaviCardExtension {...extensionBaseProps} leg={leg} />,
    );
    expect(container.querySelector('.headsign').textContent).toBe('Downtown');
  });

  it('renders a transit leg when the destination stop has no vehicle mode', () => {
    const leg = {
      ...transitLeg,
      to: { name: 'Stop A', stop: { gtfsId: 'HSL:1', name: 'Stop A' } },
    };
    const { container } = renderWithProviders(
      <NaviCardExtension {...extensionBaseProps} leg={leg} />,
    );
    expect(container.querySelector('.headsign').textContent).toBe('Keskusta');
    expect(container.querySelector('.stop-count svg').style.fill).toBe(baseConfig.colors.bus);
  });

  it.each([
    ['Downtown', 'Downtown'],
    [undefined, ''],
  ])('renders sparse transit metadata with route destination %s', (longName, expected) => {
    const leg = {
      ...transitLeg,
      transitLeg: true,
      headsign: undefined,
      trip: null,
      route: { gtfsId: 'HSL:55', type: 3, shortName: '55', longName },
      from: { name: 'Boarding stop', stop: { gtfsId: 'HSL:1', name: 'Boarding stop' } },
      to: { name: 'Stop A', stop: { gtfsId: 'HSL:2', name: 'Stop A' } },
    };
    const { container } = renderWithProviders(
      <NaviCardExtension {...extensionBaseProps} leg={leg} />,
    );
    expect(container.querySelector('.headsign').textContent).toBe(expected);
    expect(container.querySelector('.extension-routenumber').textContent).toContain('55');
    expect(container.querySelector('.stop-count svg').style.fill).toBe(baseConfig.colors.bus);
    expect(container.textContent).not.toContain('undefined');
  });

  it('prefers the leg headsign over the trip and route destination', () => {
    const leg = {
      ...transitLeg,
      headsign: 'Leg destination',
      trip: { tripHeadsign: 'Trip destination' },
      route: { ...transitLeg.route, longName: 'Route destination' },
    };
    const { container } = renderWithProviders(
      <NaviCardExtension {...extensionBaseProps} leg={leg} />,
    );
    expect(container.querySelector('.headsign').textContent).toBe('Leg destination');
  });

  it.each([
    [{ isReplacement: true }, 3, 'replacement-bus'],
    [null, 702, 'bus-express'],
  ])('preserves transit mode rules without a route mode', (trip, type, mode) => {
    const leg = {
      ...transitLeg,
      trip,
      route: { gtfsId: 'HSL:55', type, shortName: '55' },
    };
    const { container } = renderWithProviders(
      <NaviCardExtension {...extensionBaseProps} leg={leg} />,
      { config: createTestConfig({ useExtendedRouteTypes: true }) },
    );
    expect(container.querySelector(`.extension-routenumber .line.${mode}`)).not.toBeNull();
  });

  it.each([
    [undefined, 'bus'],
    ['TRAM', 'tram'],
  ])('uses the boarding stop mode %s or the next transit leg', (vehicleMode, expectedMode) => {
    const stop = { gtfsId: 'HSL:1', name: 'Boarding stop', vehicleMode, platformCode: '1' };
    const leg = { mode: 'WALK', transitLeg: false, from: {}, to: { name: stop.name, stop } };
    const nextLeg = {
      ...transitLeg,
      transitLeg: true,
      headsign: undefined,
      trip: null,
      route: { gtfsId: 'HSL:55', type: 3, shortName: '55', longName: 'Downtown' },
      start: { scheduledTime: '2024-05-01T12:05:00Z' },
      from: { name: stop.name, stop },
    };
    const { container } = renderWithProviders(
      <NaviCardExtension
        {...extensionBaseProps}
        legType={LEGTYPE.MOVE}
        leg={leg}
        nextLeg={nextLeg}
      />,
    );
    expect(container.querySelector(`.destination-icon.${expectedMode}`)).not.toBeNull();
    expect(container.querySelector('.destination').textContent).toContain('Boarding stop');
    expect(container.querySelector('.boarding .headsign').textContent).toBe('Downtown');
  });

  it('uses a plain place marker when no transit mode is known', () => {
    const stop = { gtfsId: 'HSL:1', name: 'Stop A' };
    const leg = { mode: 'WALK', transitLeg: false, from: {}, to: { name: stop.name, stop } };
    const { container } = renderWithProviders(
      <NaviCardExtension {...extensionBaseProps} legType={LEGTYPE.MOVE} leg={leg} />,
    );
    expect(container.querySelector('.destination-icon.place')).not.toBeNull();
    expect(container.querySelector('.destination').textContent).toContain('Stop A');
  });
});

const interlineBaseProps = {
  focusToPoint: () => {},
  legType: LEGTYPE.WAIT_IN_VEHICLE,
  leg: undefined,
  time: interlineTime,
  currentCard: NaviCardType.Default,
  setCurrentCard: () => {},
  previousLeg: tram2,
};

function renderWaitInVehicleCard(nextLeg) {
  return renderWithProviders(<NaviCardExtension {...interlineBaseProps} nextLeg={nextLeg} />, {
    config,
  });
}

describe('<NaviCardExtension /> interline wait-in-vehicle messaging', () => {
  it('names both the route number and destination when the interlined route differs', () => {
    const { container } = renderWaitInVehicleCard(tram3);
    expect(container.textContent).toContain('3');
    expect(container.textContent).toContain('Kauppatori');
  });

  it('only names the destination when the interlined route stays the same', () => {
    const sameRouteNext = { ...tram3, route: tram2.route };
    const { container } = renderWaitInVehicleCard(sameRouteNext);
    // same-route wording never mentions the (unchanged) route number.
    expect(container.textContent).not.toContain('route number');
    expect(container.textContent).toContain('Kauppatori');
  });

  it.each([false, true])('renders an interline without a trip (same route: %s)', sameRoute => {
    const nextLeg = {
      ...tram3,
      trip: null,
      route: { ...(sameRoute ? tram2.route : tram3.route), longName: 'Harbour' },
    };
    const { container } = renderWaitInVehicleCard(nextLeg);
    expect(container.querySelector('.wait-in-vehicle').textContent).toContain('Harbour');
    expect(container.querySelector('.wait-in-vehicle').textContent.includes('route number')).toBe(
      !sameRoute,
    );
    expect(container.textContent).toContain('Olympiaterminaali');
  });
});
