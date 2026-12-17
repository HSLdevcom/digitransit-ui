import { act, screen, waitFor } from '@testing-library/react';
import SharedItineraryTicketInformation from '../../../../../src/client/component/itinerary/SharedItineraryTicketInformation';
import useSharedItineraryFares from '../../../../../src/client/component/itinerary/useSharedItineraryFares';
import { relayMock } from '../../../helpers/mock-relay';
import { createTestConfig } from '../../../helpers/mock-context';
import { renderWithProviders } from '../../../helpers/mock-providers';
import createSnapshot from '../../../helpers/sharedItineraryFixture';

const FARE_PRODUCTS = [{ id: 'fare-product', product: { id: 'HSL:AB', price: { amount: 3.1 } } }];
function createTransitSnapshot() {
  const snapshot = createSnapshot();
  const [leg] = snapshot.itinerary.legs;
  snapshot.itinerary.legs = [
    {
      ...leg,
      legId: 'shared-transit-leg',
      mode: 'BUS',
      transitLeg: true,
      fareProducts: FARE_PRODUCTS,
      trip: { gtfsId: 'HSL:trip' },
      from: { ...leg.from, stop: { gtfsId: 'HSL:1' } },
      to: { ...leg.to, stop: { gtfsId: 'HSL:2' } },
      route: {
        gtfsId: 'HSL:42',
        type: 3,
        mode: 'BUS',
        shortName: '42',
        agency: { gtfsId: 'HSL:HSL', name: 'HSL' },
      },
    },
  ];
  return snapshot;
}

function renderJourney(snapshot, overrides = {}, isMobile = true) {
  function TicketInformation() {
    const result = useSharedItineraryFares(snapshot, true);
    return Date.parse(snapshot.itinerary.end) > Date.now() ? (
      <SharedItineraryTicketInformation
        itinerary={snapshot.itinerary}
        isMobile={isMobile}
        result={result}
      />
    ) : null;
  }
  return renderWithProviders(<TicketInformation />, {
    config: createTestConfig({
      showTicketInformation: true,
      showTicketLinkOnlyWhenTesting: false,
      hideUnknownFares: false,
      feedIds: ['HSL'],
      availableTickets: {
        HSL: {
          'HSL:AB': { zones: ['A', 'B'], price: 3.1 },
          'HSL:BC': { zones: ['B', 'C'], price: 3.1 },
        },
      },
      fareMapping: fareId => fareId.split(':')[1],
      ticketPurchaseLink: fare => `https://tickets.example/${fare.ticketName}`,
      ticketLinkOperatorCode: 'HSL',
      ticketButtonTextId: 'ticket-information',
      ticketLink: { en: 'https://tickets.example/info' },
      ...overrides,
    }),
  });
}

function planResponse(leg) {
  return { plan: { edges: [{ node: { legs: [leg] } }] } };
}

function waitForFares() {
  return waitFor(() =>
    expect(screen.queryByText('Checking current ticket information...')).toBeNull(),
  );
}

describe('<SharedItineraryTicketInformation />', () => {
  beforeEach(() => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-01-01T07:55:00Z'));
  });

  it('only offers a fare-specific purchase link after matching the saved journey', async () => {
    const snapshot = createTransitSnapshot();
    let resolve;
    const request = new Promise(resolveRequest => {
      resolve = resolveRequest;
    });
    relayMock.fetch('PlanConnectionQuery', () => request);
    renderJourney(snapshot);

    expect(screen.getByText('Checking current ticket information...')).not.toBeNull();
    expect(screen.queryByRole('link', { name: 'Ticket information' })).toBeNull();
    expect(relayMock.fetchCalls).toHaveLength(1);
    expect(relayMock.fetchCalls[0]).toMatchObject({
      query: { params: { name: 'PlanConnectionQuery' } },
      options: { force: true },
    });

    await act(async () => {
      resolve(
        planResponse({
          ...snapshot.itinerary.legs[0],
          fareProducts: [{ id: 'current-fare', product: { id: 'HSL:BC', price: { amount: 3.1 } } }],
        }),
      );
    });
    expect(
      (await screen.findByRole('link', { name: 'Ticket information' })).getAttribute('href'),
    ).toBe('https://tickets.example/BC');
  });

  it('uses the saved fare and a general link when the planner returns a different journey', async () => {
    const snapshot = createTransitSnapshot();
    const leg = { ...snapshot.itinerary.legs[0], trip: { gtfsId: 'HSL:other' } };
    relayMock.fetch('PlanConnectionQuery', planResponse(leg));
    renderJourney(snapshot);

    await waitForFares();
    expect(screen.getByText('AB')).not.toBeNull();
    expect(screen.getByRole('link', { name: 'Ticket information' }).getAttribute('href')).toBe(
      'https://tickets.example/info',
    );
    expect(
      document.querySelector('.itinerary-ticket-information-purchase a')?.getAttribute('href'),
    ).toBe('https://tickets.example/info');
  });

  it('does not match a journey with a different access leg', async () => {
    const snapshot = createTransitSnapshot();
    const walk = createSnapshot().itinerary.legs[0];
    snapshot.itinerary.legs.unshift(walk);
    relayMock.fetch('PlanConnectionQuery', {
      plan: {
        edges: [{ node: { legs: [{ ...walk, mode: 'BICYCLE' }, snapshot.itinerary.legs[1]] } }],
      },
    });
    renderJourney(snapshot);

    await waitForFares();
    expect(
      document.querySelector('.itinerary-ticket-information-purchase a')?.getAttribute('href'),
    ).toBe('https://tickets.example/info');
  });

  it('uses the saved fare and a general link when the planner request fails', async () => {
    relayMock.fetch('PlanConnectionQuery', () => Promise.reject(new Error('OTP unavailable')));
    renderJourney(createTransitSnapshot());

    await waitForFares();
    expect(
      document.querySelector('.itinerary-ticket-information-purchase a')?.getAttribute('href'),
    ).toBe('https://tickets.example/info');
  });

  it('uses the generic navigator app link when no ticket information link is configured', async () => {
    relayMock.fetch('PlanConnectionQuery', { plan: { edges: [] } });
    renderJourney(createTransitSnapshot(), {
      ticketLink: undefined,
      navigatorTicketLink: { en: 'https://tickets.example/app' },
      ticketButtonTextId: 'open-app',
    });

    await waitForFares();
    expect(screen.getByRole('link', { name: 'Open the app' }).getAttribute('href')).toBe(
      'https://tickets.example/app',
    );
  });

  it('does not show a generic navigator app link for desktop fares', async () => {
    relayMock.fetch('PlanConnectionQuery', { plan: { edges: [] } });
    renderJourney(
      createTransitSnapshot(),
      {
        ticketLink: undefined,
        navigatorTicketLink: { en: 'https://tickets.example/app' },
        ticketButtonTextId: 'open-app',
      },
      false,
    );

    await waitForFares();
    expect(screen.getByText('AB')).not.toBeNull();
    expect(screen.queryByRole('link', { name: 'Open the app' })).toBeNull();
  });

  it.each([
    ['no products', []],
    ['a missing fare-use ID', [{ product: { id: 'HSL:BC', price: { amount: 3.1 } } }]],
    ['a missing product ID', [{ id: 'current-fare', product: { price: { amount: 3.1 } } }]],
    [
      'a negative price',
      [{ id: 'current-fare', product: { id: 'HSL:BC', price: { amount: -1 } } }],
    ],
  ])('does not verify a current fare with %s', async (_description, fareProducts) => {
    const snapshot = createTransitSnapshot();
    const leg = { ...snapshot.itinerary.legs[0], fareProducts };
    relayMock.fetch('PlanConnectionQuery', planResponse(leg));
    renderJourney(snapshot);

    await waitForFares();
    expect(screen.getByText('AB')).not.toBeNull();
    expect(
      document.querySelector('.itinerary-ticket-information-purchase a')?.getAttribute('href'),
    ).toBe('https://tickets.example/info');
  });

  it('uses the saved fare when two planner journeys match', async () => {
    const snapshot = createTransitSnapshot();
    const leg = {
      ...snapshot.itinerary.legs[0],
      fareProducts: [{ id: 'current-fare', product: { id: 'HSL:BC', price: { amount: 3.1 } } }],
    };
    relayMock.fetch('PlanConnectionQuery', {
      plan: { edges: [{ node: { legs: [leg] } }, { node: { legs: [leg] } }] },
    });
    renderJourney(snapshot);

    await waitForFares();
    expect(screen.getByText('AB')).not.toBeNull();
    expect(
      document.querySelector('.itinerary-ticket-information-purchase a')?.getAttribute('href'),
    ).toBe('https://tickets.example/info');
  });

  it('falls back to general information for an older snapshot without fares', async () => {
    const snapshot = createTransitSnapshot();
    delete snapshot.itinerary.legs[0].fareProducts;
    relayMock.fetch('PlanConnectionQuery', { plan: { edges: [] } });
    renderJourney(snapshot);

    expect(
      await screen.findByText(
        'Current ticket details could not be confirmed. Check current ticket information before travel.',
      ),
    ).not.toBeNull();
    expect(document.querySelector('.itinerary-ticket-information-purchase')).toBeNull();
  });

  it.each([true, false])('hides ticket information after the journey ends, mobile=%s', isMobile => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-01-01T10:10:00+02:00'));
    const { container } = renderJourney(createTransitSnapshot(), {}, isMobile);

    expect(container.querySelector('.itinerary-ticket-information')).toBeNull();
    expect(container.querySelector('.itinerary-ticket-information-purchase')).toBeNull();
    expect(relayMock.fetchCalls).toHaveLength(0);
  });

  it('hides ticket information at the end even without a leg ID', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T08:09:59Z'));
    vi.spyOn(Date, 'now').mockImplementation(() => new Date().getTime());
    try {
      const snapshot = createTransitSnapshot();
      delete snapshot.itinerary.legs[0].legId;
      const { container } = renderJourney(snapshot);

      expect(screen.getByText('AB')).not.toBeNull();
      act(() => vi.advanceTimersByTime(1000));
      expect(container.querySelector('.itinerary-ticket-information')).toBeNull();
      expect(container.querySelector('.itinerary-ticket-information-purchase')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
