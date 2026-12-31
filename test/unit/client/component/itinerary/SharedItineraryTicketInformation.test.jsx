import { act, renderHook, screen, waitFor } from '@testing-library/react';
import SharedItineraryTicketInformation from '../../../../../src/client/component/itinerary/SharedItineraryTicketInformation';
import useSharedItineraryFares from '../../../../../src/client/component/itinerary/useSharedItineraryFares';
import { relayMock } from '../../../helpers/mock-relay';
import { createTestConfig } from '../../../helpers/mock-context';
import TestProviders, { renderWithProviders } from '../../../helpers/mock-providers';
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
    relayMock.fetch('SharedItineraryFaresQuery', () => request);
    renderJourney(snapshot);

    expect(screen.getByText('Checking current ticket information...')).not.toBeNull();
    expect(screen.queryByRole('link', { name: 'Ticket information' })).toBeNull();
    expect(relayMock.fetchCalls).toHaveLength(1);
    expect(relayMock.fetchCalls[0]).toMatchObject({
      query: { params: { name: 'SharedItineraryFaresQuery' } },
      options: { force: true },
    });
    const { text } = relayMock.fetchCalls[0].query.params;
    expect(text).toContain('planConnection');
    expect(text).not.toMatch(
      /\b(legGeometry|steps|alerts|stopCalls|emissionsPerPerson|pageInfo)\b/,
    );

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
    relayMock.fetch('SharedItineraryFaresQuery', planResponse(leg));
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
    relayMock.fetch('SharedItineraryFaresQuery', {
      plan: {
        edges: [
          {
            node: {
              legs: [
                { ...walk, from: { ...walk.from, lat: walk.from.lat + 0.001 } },
                snapshot.itinerary.legs[1],
              ],
            },
          },
        ],
      },
    });
    renderJourney(snapshot);

    await waitForFares();
    expect(
      document.querySelector('.itinerary-ticket-information-purchase a')?.getAttribute('href'),
    ).toBe('https://tickets.example/info');
  });

  it('uses the saved fare and a general link when the planner request fails', async () => {
    relayMock.fetch('SharedItineraryFaresQuery', () =>
      Promise.reject(new Error('OTP unavailable')),
    );
    renderJourney(createTransitSnapshot());

    await waitForFares();
    expect(
      document.querySelector('.itinerary-ticket-information-purchase a')?.getAttribute('href'),
    ).toBe('https://tickets.example/info');
  });

  it('uses the generic navigator app link when no ticket information link is configured', async () => {
    relayMock.fetch('SharedItineraryFaresQuery', { plan: { edges: [] } });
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
    relayMock.fetch('SharedItineraryFaresQuery', { plan: { edges: [] } });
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
    relayMock.fetch('SharedItineraryFaresQuery', planResponse(leg));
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
    relayMock.fetch('SharedItineraryFaresQuery', {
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
    relayMock.fetch('SharedItineraryFaresQuery', { plan: { edges: [] } });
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

  it('cancels the request at ten seconds without scanning a late result', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-01-01T07:55:00Z'));
      vi.spyOn(Date, 'now').mockImplementation(() => new Date().getTime());
      const snapshot = createTransitSnapshot();
      let resolve;
      relayMock.fetch(
        null,
        () =>
          new Promise(complete => {
            resolve = complete;
          }),
      );
      const { result } = renderHook(() => useSharedItineraryFares(snapshot, true), {
        wrapper: TestProviders,
      });
      const request = relayMock.fetchCalls[0];
      act(() => vi.advanceTimersByTime(9999));
      expect(result.current.status).toBe('loading');
      expect(request.unsubscribe).not.toHaveBeenCalled();
      act(() => vi.advanceTimersByTime(1));
      expect(result.current.status).toBe('unavailable');
      expect(request.unsubscribe).toHaveBeenCalledOnce();

      const edges = vi.fn(() => [{ node: { legs: [snapshot.itinerary.legs[0]] } }]);
      vi.useRealTimers();
      await act(async () =>
        resolve({
          plan: {
            get edges() {
              return edges();
            },
          },
        }),
      );
      expect(edges).not.toHaveBeenCalled();
      expect(result.current.status).toBe('unavailable');
    } finally {
      vi.useRealTimers();
    }
  });

  it('cancels replaced and unmounted lookups without accepting late results', async () => {
    const first = createTransitSnapshot();
    const second = createTransitSnapshot();
    let resolveFirst;
    let resolveSecond;
    relayMock.fetch(
      null,
      () =>
        new Promise(resolve => {
          resolveFirst = resolve;
        }),
    );
    const { result, rerender, unmount } = renderHook(
      ({ snapshot }) => useSharedItineraryFares(snapshot, true),
      { initialProps: { snapshot: first }, wrapper: TestProviders },
    );
    const firstRequest = relayMock.fetchCalls[0];
    relayMock.fetch(
      null,
      () =>
        new Promise(resolve => {
          resolveSecond = resolve;
        }),
    );
    rerender({ snapshot: second });
    expect(firstRequest.unsubscribe).toHaveBeenCalledOnce();

    const refreshedFare = [{ id: 'refreshed', product: { id: 'HSL:BC', price: { amount: 3.1 } } }];
    await act(async () =>
      resolveSecond(
        planResponse({
          ...second.itinerary.legs[0],
          legId: 'planner-leg',
          fareProducts: refreshedFare,
        }),
      ),
    );
    expect(result.current.status).toBe('ready');
    expect(result.current.faresByLegId.get('shared-transit-leg')).toEqual(refreshedFare);
    expect(result.current.faresByLegId.has('planner-leg')).toBe(false);
    await act(async () => resolveFirst(planResponse(first.itinerary.legs[0])));
    expect(result.current.snapshot).toBe(second);
    expect(result.current.status).toBe('ready');

    const third = createTransitSnapshot();
    relayMock.fetch(null, relayMock.pending);
    rerender({ snapshot: third });
    const thirdRequest = relayMock.fetchCalls[2];
    unmount();
    expect(thirdRequest.unsubscribe).toHaveBeenCalledOnce();
  });

  it('keeps synchronous success past the request deadline but expires it at journey end', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-01-01T07:55:00Z'));
      vi.spyOn(Date, 'now').mockImplementation(() => new Date().getTime());
      const snapshot = createTransitSnapshot();
      snapshot.itinerary.end = new Date(Date.now() + 12000).toISOString();
      relayMock.fetch(null, relayMock.synchronous(planResponse(snapshot.itinerary.legs[0])));
      const { result } = renderHook(() => useSharedItineraryFares(snapshot, true), {
        wrapper: TestProviders,
      });
      expect(result.current.status).toBe('ready');
      act(() => vi.advanceTimersByTime(10000));
      expect(result.current.status).toBe('ready');
      act(() => vi.advanceTimersByTime(2000));
      expect(result.current.status).toBe('unavailable');
    } finally {
      vi.useRealTimers();
    }
  });

  it('falls back when a request completes without a value', async () => {
    relayMock.fetch(null, relayMock.empty);
    renderJourney(createTransitSnapshot());
    await waitForFares();
    expect(screen.getByText('AB')).not.toBeNull();
    expect(
      document.querySelector('.itinerary-ticket-information-purchase a')?.getAttribute('href'),
    ).toBe('https://tickets.example/info');
  });

  it.each(['disabled', 'missing ID', 'duplicate IDs'])('does not query for %s', scenario => {
    const snapshot = createTransitSnapshot();
    if (scenario === 'missing ID') {
      delete snapshot.itinerary.legs[0].legId;
    } else if (scenario === 'duplicate IDs') {
      snapshot.itinerary.legs.push({ ...snapshot.itinerary.legs[0] });
    }
    const { result } = renderHook(
      () => useSharedItineraryFares(snapshot, scenario !== 'disabled'),
      { wrapper: TestProviders },
    );
    expect(result.current.status).toBe('unavailable');
    expect(relayMock.fetchCalls).toHaveLength(0);
  });

  it('cancels a pending request when the journey ends', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-01-01T07:55:00Z'));
      vi.spyOn(Date, 'now').mockImplementation(() => new Date().getTime());
      const snapshot = createTransitSnapshot();
      snapshot.itinerary.end = new Date(Date.now() + 1000).toISOString();
      relayMock.fetch(null, relayMock.pending);
      const { result } = renderHook(() => useSharedItineraryFares(snapshot, true), {
        wrapper: TestProviders,
      });
      const request = relayMock.fetchCalls[0];
      act(() => vi.advanceTimersByTime(1000));
      expect(request.unsubscribe).toHaveBeenCalledOnce();
      expect(result.current.status).toBe('unavailable');
    } finally {
      vi.useRealTimers();
    }
  });
});
