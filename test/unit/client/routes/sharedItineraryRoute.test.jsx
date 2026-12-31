/* eslint-disable react/prop-types */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import polyline from 'polyline-encoded';
import { RouterContext } from 'found';
import Link from 'found/Link';
import Matcher from 'found/Matcher';
import makeRouteConfig from 'found/makeRouteConfig';
import { IntlProvider } from 'react-intl';
import * as MapModule from '../../../../src/client/component/map/MapWithTracking';
import * as ItineraryMapModule from '../../../../src/client/component/map/ItineraryPageMap';
import routes from '../../../../src/client/routes/routes';
import * as sharedItineraryApi from '../../../../src/client/data/sharedItineraryApi';
import * as positionService from '../../../../src/client/data/PositionService';
import * as analyticsUtils from '../../../../src/shared/utils/analyticsUtils';
import * as sharedItinerary from '../../../../src/shared/utils/sharedItinerary';
import { validateSharedItinerarySnapshot } from '../../../../src/shared/utils/sharedItinerary';
import * as IntroModule from '../../../../src/client/component/itinerary/navigator/navigatorintro/NavigatorIntroModal';
import * as NaviModule from '../../../../src/client/component/itinerary/navigator/NaviContainer';
import * as TicketInformationModule from '../../../../src/client/component/itinerary/SharedItineraryTicketInformation';
import * as positionContext from '../../../../src/client/hooks/PositionContext';
import * as itineraryPageUtils from '../../../../src/client/component/itinerary/ItineraryPageUtils';
import * as itineraryGeometry from '../../../../src/client/utils/itineraryGeometry';
import { useItineraryLiveData } from '../../../../src/client/component/itinerary/ItineraryLiveDataContext';
import {
  getLatestNavigatorItinerary,
  setDialogState,
  setLatestNavigatorItinerary,
} from '../../../../src/client/utils/localStorage';
import TopLevel from '../../../../src/client/component/TopLevel';
import { ConfigProvider } from '../../../../src/client/hooks/ConfigContext';
import { ItineraryLocationProvider } from '../../../../src/client/hooks/ItineraryLocationContext';
import { usePosition } from '../../../../src/client/hooks/PositionContext';
import translations from '../../../../src/client/translations/en';
import { createTestConfig, mockContext } from '../../helpers/mock-context';
import TestProviders from '../../helpers/mock-providers';
import { relayMock } from '../../helpers/mock-relay';
import createSnapshot from '../../helpers/sharedItineraryFixture';

const firstId = '123e4567-e89b-42d3-a456-426614174000';
const secondId = '123e4567-e89b-42d3-a456-426614174001';
const config = createTestConfig({ CONFIG: 'hsl', timeZone: 'Europe/Helsinki', indexPath: '' });
const MapStub = () => <div data-testid="shared-map" />;
const NavigationMapStub = () => {
  const live = useItineraryLiveData();
  return <div data-testid="shared-map" data-live={String(live)} />;
};
const PositionProbe = () => <span>{usePosition().status}</span>;
const snapshot = createSnapshot();
const envelope = { id: firstId, createdAt: Date.parse('2026-01-01T08:00:00Z'), snapshot };

function getRoute(path) {
  return routes(config)
    .props.children.flat(Infinity)
    .find(route => route?.props?.path === path);
}

function deferred() {
  let resolve;
  const promise = new Promise(resolvePromise => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

function withLocation(
  Component,
  search,
  router = mockContext.router,
  breakpoint = 'large',
  pageConfig = config,
) {
  const match = {
    ...mockContext.match,
    location: { ...mockContext.match.location, pathname: '/share', search },
  };
  return (
    <TestProviders config={pageConfig} match={match} router={router} breakpoint={breakpoint}>
      <ItineraryLocationProvider>
        <Component />
      </ItineraryLocationProvider>
    </TestProviders>
  );
}

describe('shared itinerary route', () => {
  let getShare;

  beforeEach(() => {
    getShare = vi.spyOn(sharedItineraryApi, 'getSharedItinerary');
    vi.spyOn(MapModule, 'default', 'get').mockReturnValue(MapStub);
  });

  describe('shared itinerary navigation', () => {
    let transitSnapshot;
    let startLocationWatch;
    let updateClient;
    let stopClient;
    let map;
    let scrollIntoViewDescriptor;
    const navigationConfig = { ...config, navigation: true };
    const IntroStub = ({ onClose }) => (
      <button type="button" onClick={onClose}>
        Cancel introduction
      </button>
    );
    const NaviStub = ({ setNavigation, onEnd }) => (
      <>
        <p>Navigation active</p>
        <button type="button" onClick={() => setNavigation(false)}>
          Exit navigation
        </button>
        <button type="button" onClick={onEnd}>
          Finish journey
        </button>
      </>
    );

    beforeEach(() => {
      scrollIntoViewDescriptor = Object.getOwnPropertyDescriptor(
        Element.prototype,
        'scrollIntoView',
      );
      Object.defineProperty(Element.prototype, 'scrollIntoView', {
        configurable: true,
        value: vi.fn(),
      });
      vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-01-01T07:55:00Z'));
      vi.spyOn(MapModule, 'default', 'get').mockReturnValue(MapStub);
      vi.spyOn(IntroModule, 'default', 'get').mockReturnValue(IntroStub);
      vi.spyOn(NaviModule, 'default', 'get').mockReturnValue(NaviStub);
      map = vi.fn(NavigationMapStub);
      vi.spyOn(ItineraryMapModule, 'default', 'get').mockReturnValue(map);
      startLocationWatch = vi.fn();
      vi.spyOn(positionContext, 'usePositionActions').mockReturnValue({ startLocationWatch });
      updateClient = vi.spyOn(itineraryPageUtils, 'updateClient').mockImplementation(() => {});
      stopClient = vi.spyOn(itineraryPageUtils, 'stopClient').mockImplementation(() => {});
      transitSnapshot = createSnapshot();
      const [leg] = transitSnapshot.itinerary.legs;
      transitSnapshot.itinerary.legs = [
        {
          ...leg,
          mode: 'BUS',
          transitLeg: true,
          legId: 'shared-transit-leg',
          route: { gtfsId: 'HSL:42', type: 3, shortName: '42' },
          trip: null,
          from: { ...leg.from, stop: { gtfsId: 'HSL:1', name: 'Boarding stop', zoneId: 'A' } },
          to: { ...leg.to, stop: { gtfsId: 'HSL:2', name: 'Alighting stop', zoneId: 'A' } },
          legGeometry: {
            points: polyline.encode([
              [60.17, 24.94],
              [60.18, 24.95],
            ]),
          },
        },
      ];
      getShare.mockImplementation(async id => ({ ...envelope, id, snapshot: transitSnapshot }));
    });

    afterEach(() => {
      if (scrollIntoViewDescriptor) {
        Object.defineProperty(Element.prototype, 'scrollIntoView', scrollIntoViewDescriptor);
      } else {
        delete Element.prototype.scrollIntoView;
      }
    });

    async function renderJourney(
      breakpoint = 'small',
      pageConfig = navigationConfig,
      router = mockContext.router,
    ) {
      const Component = await getRoute('/share').props.getComponent();
      const view = render(
        withLocation(Component, `?journey=${firstId}`, router, breakpoint, pageConfig),
      );
      await screen.findByText('Shared itinerary loaded');
      return { ...view, Component };
    }

    it('reuses decoded geometry without revalidating and updates for a new journey', async () => {
      const nextSnapshot = {
        ...transitSnapshot,
        itinerary: {
          ...transitSnapshot.itinerary,
          legs: [{ ...transitSnapshot.itinerary.legs[0], legGeometry: { points: '??' } }],
        },
      };
      getShare.mockImplementation(async id => ({
        ...envelope,
        id,
        snapshot: id === secondId ? nextSnapshot : transitSnapshot,
      }));
      const decode = vi.spyOn(polyline, 'decode');
      const validate = vi.spyOn(sharedItinerary, 'validateSharedItinerarySnapshot');
      const { rerender, Component } = await renderJourney();

      expect(screen.getByRole('button', { name: /Let's get you there/ })).not.toBeNull();
      expect(decode).toHaveBeenCalledTimes(1);
      expect(validate).not.toHaveBeenCalled();

      rerender(
        withLocation(
          Component,
          `?journey=${firstId}`,
          mockContext.router,
          'medium',
          navigationConfig,
        ),
      );
      expect(screen.getByRole('button', { name: /Let's get you there/ })).not.toBeNull();
      expect(decode).toHaveBeenCalledTimes(1);
      expect(validate).not.toHaveBeenCalled();

      rerender(
        withLocation(
          Component,
          `?journey=${secondId}`,
          mockContext.router,
          'small',
          navigationConfig,
        ),
      );
      await screen.findByText('Navigation is not available for this shared journey');
      expect(screen.queryByRole('button', { name: /Let's get you there/ })).toBeNull();
      expect(
        screen.queryByText(
          'Map route geometry is unavailable for some parts of this saved journey.',
        ),
      ).toBeNull();
      expect(decode).toHaveBeenCalledTimes(2);
      expect(validate).not.toHaveBeenCalled();
    });

    it('shows the map notice for missing geometry', async () => {
      transitSnapshot.itinerary.legs[0].legGeometry = null;
      await renderJourney();

      expect(
        screen.getByText('Map route geometry is unavailable for some parts of this saved journey.'),
      ).not.toBeNull();
      expect(screen.queryByRole('button', { name: /Let's get you there/ })).toBeNull();
    });

    it.each([
      ['eligible', true, 1],
      ['at end', false, 0],
      ['after end', false, 0],
      ['tickets disabled', false, 0],
      ['no configured feed', false, 0],
      ['walk only', false, 0],
      ['taxi only', false, 0],
      ['no route', false, 0],
      ['missing leg ID', true, 0],
      ['unusable result', true, 1],
    ])('fare eligibility: %s', async (scenario, mounted, requests) => {
      const fareConfig = {
        ...navigationConfig,
        showTicketInformation: true,
        showTicketLinkOnlyWhenTesting: false,
        feedIds: ['HSL'],
        availableTickets: { HSL: { 'HSL:AB': { zones: ['A', 'B'], price: 3.1 } } },
        externalFareRouteIds: [],
      };
      const [leg] = transitSnapshot.itinerary.legs;
      if (scenario === 'at end' || scenario === 'after end') {
        const offset = scenario === 'after end' ? 1000 : 0;
        vi.spyOn(Date, 'now').mockReturnValue(Date.parse(transitSnapshot.itinerary.end) + offset);
      } else if (scenario === 'tickets disabled') {
        fareConfig.showTicketInformation = false;
        vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-01-01T08:05:00Z'));
      } else if (scenario === 'no configured feed') {
        fareConfig.feedIds = ['OTHER'];
      } else if (scenario === 'walk only') {
        leg.mode = 'WALK';
        leg.transitLeg = false;
      } else if (scenario === 'taxi only') {
        leg.mode = 'TAXI';
        leg.transitLeg = true;
      } else if (scenario === 'no route') {
        leg.route = null;
      } else if (scenario === 'missing leg ID') {
        delete leg.legId;
      } else if (scenario === 'unusable result') {
        relayMock.fetch('SharedItineraryFaresQuery', { plan: { edges: [] } });
      }
      vi.spyOn(TicketInformationModule, 'default', 'get').mockReturnValue(({ result }) => (
        <div data-testid="fare-panel" data-status={result.status} />
      ));

      await renderJourney(scenario === 'tickets disabled' ? 'small' : 'large', fareConfig);

      expect(!!screen.queryByTestId('fare-panel')).toBe(mounted);
      expect(
        relayMock.fetchCalls.filter(call => call.query.params.name === 'SharedItineraryFaresQuery'),
      ).toHaveLength(requests);
      if (scenario === 'missing leg ID' || scenario === 'unusable result') {
        await waitFor(() =>
          expect(screen.getByTestId('fare-panel').getAttribute('data-status')).toBe('unavailable'),
        );
      }
      if (scenario === 'tickets disabled') {
        expect(screen.getByRole('button', { name: /Let's get you there/ })).not.toBeNull();
        expect(screen.getByText('Check that the journey is up to date')).not.toBeNull();
      }
    });

    it.each([
      ['small', true],
      ['medium', true],
      ['large', false],
    ])('offers navigation only in MobileView: %s', async (breakpoint, visible) => {
      await renderJourney(breakpoint);
      expect(!!screen.queryByRole('button', { name: /Let's get you there/ })).toBe(visible);
      expect(startLocationWatch).not.toHaveBeenCalled();
      expect(getLatestNavigatorItinerary()).toEqual({});
      expect(updateClient).not.toHaveBeenCalled();
    });

    it.each([
      'disabled',
      'past',
      '24 hours away',
      'walk',
      'bike',
      'car',
      'taxi',
      'scooter',
      'rental',
    ])('does not offer navigation or a legacy note for %s journeys', async scenario => {
      const [leg] = transitSnapshot.itinerary.legs;
      if (scenario === 'past') {
        vi.spyOn(Date, 'now').mockReturnValue(Date.parse(transitSnapshot.itinerary.end));
      } else if (scenario === '24 hours away') {
        vi.spyOn(Date, 'now').mockReturnValue(
          Date.parse(transitSnapshot.itinerary.start) - 24 * 3600 * 1000,
        );
      } else if (scenario === 'rental') {
        leg.mode = 'BICYCLE';
        leg.rentedBike = true;
      } else if (scenario !== 'disabled') {
        leg.mode = { walk: 'WALK', bike: 'BICYCLE', car: 'CAR', taxi: 'CAR', scooter: 'SCOOTER' }[
          scenario
        ];
        leg.transitLeg = false;
        leg.distance = 100;
        if (scenario === 'taxi') {
          leg.hailedCar = true;
        }
      }
      await renderJourney('small', { ...navigationConfig, navigation: scenario !== 'disabled' });
      expect(screen.queryByRole('button', { name: /Let's get you there/ })).toBeNull();
      expect(screen.queryByText('Navigation is not available for this shared journey')).toBeNull();
      expect(startLocationWatch).not.toHaveBeenCalled();
    });

    it('loads a saved taxi journey without offering navigation', async () => {
      const [leg] = transitSnapshot.itinerary.legs;
      leg.mode = 'TAXI';
      leg.transitLeg = false;
      leg.route = { gtfsId: 'taxi:1', agency: { gtfsId: 'taxi:operator', name: 'Test taxi' } };
      expect(
        validateSharedItinerarySnapshot(transitSnapshot, { timeZone: config.timeZone }).ok,
      ).toBe(true);

      const { container } = await renderJourney();

      expect(screen.getByText('Shared itinerary loaded')).not.toBeNull();
      expect(
        container.querySelector('.itinerary-instruction-column.taxi .leg-header').textContent,
      ).toBe('Test taxi');
      expect(screen.queryByRole('button', { name: /Let's get you there/ })).toBeNull();
      expect(screen.queryByRole('alert')).toBeNull();
      expect(startLocationWatch).not.toHaveBeenCalled();
    });

    it.each(['legId', 'legGeometry'])(
      'offers a new search rather than starting with missing %s',
      async missing => {
        const [leg] = transitSnapshot.itinerary.legs;
        leg[missing] = null;
        await renderJourney();
        expect(screen.queryByRole('button', { name: /Let's get you there/ })).toBeNull();
        expect(
          screen.getByText('Navigation is not available for this shared journey'),
        ).not.toBeNull();
        expect(screen.getByRole('button', { name: 'Search route suggestions' })).not.toBeNull();
        expect(startLocationWatch).not.toHaveBeenCalled();
      },
    );

    it.each(['boarding stop', 'alighting stop', 'both stops', 'route'])(
      'keeps the saved journey readable and replannable with no %s',
      async missing => {
        const [leg] = transitSnapshot.itinerary.legs;
        if (missing === 'boarding stop' || missing === 'both stops') {
          leg.from.stop = null;
        }
        if (missing === 'alighting stop' || missing === 'both stops') {
          leg.to.stop = null;
        }
        if (missing === 'route') {
          leg.route = null;
        }
        expect(
          validateSharedItinerarySnapshot(transitSnapshot, { timeZone: config.timeZone }).ok,
        ).toBe(true);
        const router = { ...mockContext.router, push: vi.fn() };
        const { container } = await renderJourney('small', navigationConfig, router);

        const fallback = container.querySelector('.incomplete-transit-leg');
        expect(fallback.textContent).toContain('Origin');
        expect(fallback.textContent).toContain('Destination');
        expect(fallback.textContent).not.toContain('undefined');
        expect(fallback.querySelector('a')).toBeNull();
        if (leg.route) {
          expect(fallback.textContent).toContain('42');
        }
        expect(container.querySelector('.itinerary-summary')).not.toBeNull();
        expect(screen.queryByRole('alert')).toBeNull();
        expect(screen.queryByRole('button', { name: /Let's get you there/ })).toBeNull();
        expect(
          screen.getByText('Navigation is not available for this shared journey'),
        ).not.toBeNull();
        expect(startLocationWatch).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: 'Search route suggestions' }));
        const location = new URL(router.push.mock.calls[0][0], window.location.origin);
        expect(decodeURIComponent(location.pathname)).toBe(
          '/reitti/Origin::60.17,24.94/Destination::60.18,24.95',
        );
        expect(location.search).toBe('');
      },
    );

    it.each([
      ['large', true],
      ['small', false],
    ])(
      'shows incomplete transit without a navigation action on %s',
      async (breakpoint, enabled) => {
        transitSnapshot.itinerary.legs[0].from.stop = null;
        const { container } = await renderJourney(breakpoint, {
          ...navigationConfig,
          navigation: enabled,
        });
        expect(container.querySelector('.incomplete-transit-leg').textContent).toContain('Origin');
        expect(screen.queryByRole('alert')).toBeNull();
        expect(screen.queryByRole('button', { name: /Let's get you there/ })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Search route suggestions' })).toBeNull();
      },
    );

    it.each([
      ['route', '.'],
      ['trip', '..'],
    ])('displays a snapshot without starting navigation for dot-only %s ids', async (field, id) => {
      const [leg] = transitSnapshot.itinerary.legs;
      if (field === 'route') {
        leg.route.gtfsId = id;
      } else {
        leg.trip = {
          gtfsId: id,
          isReplacement: false,
          pattern: { code: 'HSL:pattern' },
          stoptimesForDate: [{ scheduledDeparture: 28800 }],
        };
      }

      expect(
        validateSharedItinerarySnapshot(transitSnapshot, { timeZone: config.timeZone }).ok,
      ).toBe(true);
      await renderJourney();

      expect(screen.queryByRole('button', { name: /Let's get you there/ })).toBeNull();
      expect(
        screen.getByText('Navigation is not available for this shared journey'),
      ).not.toBeNull();
      expect(startLocationWatch).not.toHaveBeenCalled();
      expect(updateClient).not.toHaveBeenCalled();
    });

    it('stores the shared id on explicit start, shows the intro and cancels back to the snapshot', async () => {
      await renderJourney();
      fireEvent.click(screen.getByRole('button', { name: /Let's get you there/ }));
      expect(getLatestNavigatorItinerary().params).toMatchObject({
        sharedItineraryId: firstId,
        from: 'Origin::60.17,24.94',
        to: 'Destination::60.18,24.95',
      });
      expect(startLocationWatch).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Cancel introduction' }));
      expect(screen.getByRole('button', { name: /Let's get you there/ })).not.toBeNull();
      expect(getLatestNavigatorItinerary()).toEqual({});
      expect(updateClient).toHaveBeenCalled();
      expect(stopClient).toHaveBeenCalledTimes(1);
    });

    it.each(['Exit navigation', 'Finish journey'])(
      'resumes the same share and handles %s in place',
      async button => {
        const view = await renderJourney();
        fireEvent.click(screen.getByRole('button', { name: /Let's get you there/ }));
        const saved = getLatestNavigatorItinerary();
        view.unmount();
        setDialogState('navi-intro');

        await renderJourney();
        await screen.findByText('Navigation active');
        expect(getLatestNavigatorItinerary()).toEqual(saved);
        expect(map.mock.lastCall[0]).toMatchObject({
          itinerary: saved.itinerary,
          realtimeTransfers: true,
          showVehicles: true,
        });
        expect(screen.getByTestId('shared-map').getAttribute('data-live')).toBe('true');
        fireEvent.click(screen.getByRole('button', { name: button }));
        expect(getLatestNavigatorItinerary()).toEqual({});
        expect(screen.getByRole('button', { name: /Let's get you there/ })).not.toBeNull();
        expect(map.mock.lastCall[0]).toMatchObject({
          itinerary: undefined,
          realtimeTransfers: false,
          showVehicles: false,
        });
        expect(screen.getByTestId('shared-map').getAttribute('data-live')).toBe('false');
      },
    );

    it('does not resume or clear the session when opening another share', async () => {
      const view = await renderJourney();
      fireEvent.click(screen.getByRole('button', { name: /Let's get you there/ }));
      const saved = getLatestNavigatorItinerary();
      view.unmount();
      setDialogState('navi-intro');
      const Component = await getRoute('/share').props.getComponent();
      render(
        withLocation(
          Component,
          `?journey=${secondId}`,
          mockContext.router,
          'small',
          navigationConfig,
        ),
      );
      await screen.findByText('Shared itinerary loaded');
      expect(screen.queryByText('Navigation active')).toBeNull();
      expect(getLatestNavigatorItinerary()).toEqual(saved);
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reserves /share before the normal planner routes without replacing them', () => {
    const children = routes(config).props.children.flat(Infinity);
    const shareIndex = children.findIndex(route => route?.props?.path === '/share');
    const plannerIndex = children.findIndex(route => route?.props?.path === '/:from');
    expect(shareIndex).toBeGreaterThanOrEqual(0);
    expect(plannerIndex).toBeGreaterThan(shareIndex);
    expect(getRoute('/POS/:to?')).toBeDefined();
    expect(getRoute('/reitti/:from/:to/:hash?/:secondHash?')).toBeDefined();
  });

  it('matches shared and ordinary planner paths independently', () => {
    const matcher = new Matcher(makeRouteConfig(routes(config)));
    const matchPaths = pathname =>
      matcher.getRoutes(matcher.match({ pathname })).map(route => route.path);

    expect(matchPaths('/share')).toContain('/share');
    expect(matchPaths('/share/')).toContain('/share');
    expect(matchPaths('/address')).toContain('/:from');
    expect(matchPaths('/POS/destination')).toContain('/POS/:to?');
    expect(matchPaths('/reitti/origin/destination')).toContain(
      '/reitti/:from/:to/:hash?/:secondHash?',
    );
  });

  it.each(['', '?journey=', '?journey=bad', `?journey=${firstId}&journey=${secondId}`])(
    'reports invalid identifiers without requesting a snapshot: %s',
    async search => {
      const Component = await getRoute('/share').props.getComponent();
      render(withLocation(Component, search));
      expect(screen.getByRole('alert').textContent).toBe('This shared itinerary link is invalid.');
      expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
      expect(getShare).not.toHaveBeenCalled();
    },
  );

  it('reports an unavailable or expired share without claiming which occurred', async () => {
    getShare.mockRejectedValue({ status: 404 });
    const Component = await getRoute('/share').props.getComponent();
    render(withLocation(Component, `?journey=${firstId}`));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'This shared itinerary is unavailable or has expired.',
    );
    expect(screen.getByRole('button', { name: 'Try again' })).not.toBeNull();
  });

  it.each([
    [{ code: 'network' }, 'A network error prevented loading this itinerary.'],
    [
      { status: 429, serverCode: 'rate_limited' },
      'Too many requests. Please wait a moment and try again.',
    ],
    [
      { code: 'invalid_response' },
      'The server returned an invalid or incomplete shared itinerary.',
    ],
    [
      { status: 503, serverCode: 'share_store_unavailable' },
      'The shared itinerary service is temporarily unavailable.',
    ],
  ])('reports retrieval failure %o explicitly', async (error, message) => {
    getShare.mockRejectedValue(error);
    const Component = await getRoute('/share').props.getComponent();
    render(withLocation(Component, `?journey=${firstId}`));

    expect((await screen.findByRole('alert')).textContent).toBe(message);
  });

  it('offers the configured front page for invalid shares', async () => {
    vi.spyOn(Link, 'render').mockImplementation(({ to, children }) => <a href={to}>{children}</a>);
    const Component = await getRoute('/share').props.getComponent();
    const { rerender } = render(withLocation(Component, '?journey=bad'));

    expect(screen.getByRole('link', { name: 'Back to the front page' }).getAttribute('href')).toBe(
      '/',
    );
    const externalConfig = { ...config, URL: { ...config.URL, ROOTLINK: 'https://example.com/' } };
    rerender(withLocation(Component, '?journey=bad', mockContext.router, 'large', externalConfig));
    expect(screen.getByRole('link', { name: 'Back to the front page' }).getAttribute('href')).toBe(
      'https://example.com/',
    );
  });

  it('loads the requested snapshot and exposes a ready outcome', async () => {
    const pending = deferred();
    getShare.mockReturnValue(pending.promise);
    const Component = await getRoute('/share').props.getComponent();
    render(withLocation(Component, `?journey=${firstId}`));

    expect(screen.getByRole('status').textContent).toContain('Loading');
    expect(getShare).toHaveBeenCalledWith(
      firstId,
      expect.objectContaining({
        deployment: 'hsl',
        timeZone: 'Europe/Helsinki',
        signal: expect.any(AbortSignal),
      }),
    );
    await act(async () => pending.resolve(envelope));
    expect(screen.getByText('Shared itinerary loaded')).not.toBeNull();
    expect(screen.getByTestId('shared-map')).not.toBeNull();
    expect(screen.getByText(/Snapshot from .* Delays and alerts are not current/)).not.toBeNull();
  });

  it.each([
    ['large', '2026-01-01T08:00:00Z'],
    ['small', '2026-01-01T08:00:00Z'],
    ['large', '2026-01-01T08:05:00Z'],
    ['small', '2026-01-01T08:05:00Z'],
    ['large', '2026-01-01T08:10:00Z'],
    ['small', '2026-01-01T08:10:00Z'],
  ])('searches current routes after the journey starts on %s', async (breakpoint, now) => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse(now));
    getShare.mockResolvedValue(envelope);
    const router = { ...mockContext.router, push: vi.fn() };
    const Component = await getRoute('/share').props.getComponent();
    render(withLocation(Component, `?journey=${firstId}`, router, breakpoint));

    await screen.findByText('Shared itinerary loaded');
    expect(screen.getByText('Check that the journey is up to date')).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Plan this journey' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Search route suggestions' }));
    const location = new URL(router.push.mock.calls[0][0], window.location.origin);
    expect(decodeURIComponent(location.pathname)).toBe(
      '/reitti/Origin::60.17,24.94/Destination::60.18,24.95',
    );
    expect(location.search).toBe('');
  });

  it.each([
    ['large', '2026-01-01T07:55:00Z'],
    ['small', '2026-01-01T07:55:00Z'],
  ])('does not offer planning before the journey starts on %s', async (breakpoint, now) => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse(now));
    getShare.mockResolvedValue(envelope);
    const Component = await getRoute('/share').props.getComponent();
    render(withLocation(Component, `?journey=${firstId}`, mockContext.router, breakpoint));

    await screen.findByText('Shared itinerary loaded');
    expect(screen.queryByRole('button', { name: 'Plan this journey' })).toBeNull();
    expect(screen.queryByText('Check that the journey is up to date')).toBeNull();
  });

  it.each([
    ['large', true],
    ['medium', false],
    ['small', false],
  ])('shows the itinerary heading only on desktop (%s)', async (breakpoint, visible) => {
    getShare.mockResolvedValue(envelope);
    const Component = await getRoute('/share').props.getComponent();
    render(withLocation(Component, `?journey=${firstId}`, mockContext.router, breakpoint));

    await screen.findByText('Shared itinerary loaded');
    expect(!!screen.queryByRole('heading', { name: 'Itinerary', level: 1 })).toBe(visible);
  });

  it.each([
    ['large', '2025-12-30T22:30:00Z', 'Tomorrow'],
    ['small', '2025-12-30T22:30:00Z', 'Tomorrow'],
    ['large', '2025-12-29T10:00:00Z', '01.01'],
    ['small', '2025-12-29T10:00:00Z', '01.01'],
  ])('shows the future date in the %s summary', async (breakpoint, now, dateLabel) => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse(now));
    getShare.mockResolvedValue(envelope);
    const Component = await getRoute('/share').props.getComponent();
    const { container } = render(
      withLocation(Component, `?journey=${firstId}`, mockContext.router, breakpoint),
    );

    await screen.findByText('Shared itinerary loaded');
    const timeLabel = container.querySelector('.duration--itinerary-summary [data-text]');
    expect(timeLabel?.getAttribute('data-text').startsWith(`${dateLabel} `)).toBe(true);
    expect(screen.queryByRole('button', { name: 'Plan this journey' })).toBeNull();
  });

  it('retries a failed retrieval', async () => {
    getShare.mockRejectedValueOnce({ status: 503 }).mockResolvedValueOnce(envelope);
    const Component = await getRoute('/share').props.getComponent();
    render(withLocation(Component, `?journey=${firstId}`));

    expect((await screen.findByRole('alert')).textContent).toContain(
      'The shared itinerary service is temporarily unavailable.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByText('Shared itinerary loaded');
    expect(getShare).toHaveBeenCalledTimes(2);
  });

  it('recovers when viewer setup fails during rendering', async () => {
    getShare.mockResolvedValue(envelope);
    vi.spyOn(Link, 'render').mockImplementation(({ to, children }) => <a href={to}>{children}</a>);
    const geometry = vi.spyOn(itineraryGeometry, 'getLegGeometryPoints').mockImplementation(() => {
      throw new Error('geometry failure');
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const preventUncaughtError = event => event.preventDefault();
    window.addEventListener('error', preventUncaughtError);
    try {
      const Component = await getRoute('/share').props.getComponent();
      render(withLocation(Component, `?journey=${firstId}`));

      expect((await screen.findByRole('alert')).textContent).toContain(
        'This saved itinerary could not be displayed.',
      );
      expect(screen.getByRole('link', { name: 'Back to the front page' })).not.toBeNull();
      geometry.mockRestore();
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
      await screen.findByText('Shared itinerary loaded');
      expect(getShare).toHaveBeenCalledTimes(2);
    } finally {
      window.removeEventListener('error', preventUncaughtError);
    }
  });

  it('reports retrieval errors and cancels requests when navigation changes', async () => {
    const first = deferred();
    getShare.mockReturnValueOnce(first.promise).mockRejectedValueOnce(new Error('unavailable'));
    const Component = await getRoute('/share').props.getComponent();
    const { rerender, unmount } = render(withLocation(Component, `?journey=${firstId}`));
    const firstSignal = getShare.mock.calls[0][1].signal;

    rerender(withLocation(Component, `?journey=${secondId}`));
    expect(firstSignal.aborted).toBe(true);
    await act(async () => first.resolve({ id: firstId }));
    await waitFor(() => expect(screen.getByRole('alert')).not.toBeNull());
    const secondSignal = getShare.mock.calls[1][1].signal;
    unmount();
    expect(secondSignal.aborted).toBe(true);
  });

  it('does not replace the recipient navigator itinerary', async () => {
    const savedItinerary = { params: { from: 'origin', to: 'destination' } };
    setLatestNavigatorItinerary(savedItinerary);
    getShare.mockResolvedValue(envelope);
    const Component = await getRoute('/share').props.getComponent();
    render(withLocation(Component, `?journey=${firstId}`));

    await screen.findByText('Shared itinerary loaded');
    expect(getLatestNavigatorItinerary()).toEqual(savedItinerary);
  });

  it('updates privacy metadata when entering and leaving a share in the app', () => {
    const analytics = vi.spyOn(analyticsUtils, 'addAnalyticsEvent');
    const router = {
      ...mockContext.router,
      createHref: location => `${location.pathname}${location.search || ''}`,
    };
    const page = (pathname, search = '') => {
      const match = {
        ...mockContext.match,
        routes: [{ topBarOptions: { hidden: true } }],
        location: { ...mockContext.match.location, pathname, search },
      };
      return (
        <IntlProvider locale="en" messages={translations.en}>
          <ConfigProvider value={config}>
            <RouterContext.Provider value={{ match, router }}>
              <TopLevel match={match}>Page</TopLevel>
            </RouterContext.Provider>
          </ConfigProvider>
        </IntlProvider>
      );
    };
    const { rerender } = render(page('/'));
    rerender(page('/share', `?journey=${firstId}`));

    expect(document.querySelector('meta[name="referrer"]').content).toBe('no-referrer');
    expect(document.querySelector('meta[name="robots"]').content).toBe('noindex,nofollow');
    expect(document.querySelector('meta[property="og:url"]').content).not.toContain(firstId);
    expect(analytics).toHaveBeenCalledWith({ event: 'Pageview', url: '/share' });
    expect(JSON.stringify(analytics.mock.calls)).not.toContain(firstId);

    rerender(page('/'));
    expect(document.querySelector('meta[name="referrer"]').content).toBe('origin');
    expect(document.querySelector('meta[name="robots"]')).toBeNull();
  });

  it('provides position context without requesting geolocation on the shared route', () => {
    const createPositionService = vi.spyOn(positionService, 'createPositionService');
    const getCurrentPosition = vi.fn();
    const watchPosition = vi.fn();
    vi.stubGlobal('navigator', {
      geolocation: { getCurrentPosition, watchPosition, clearWatch: vi.fn() },
    });
    const match = {
      ...mockContext.match,
      routes: [{ topBarOptions: { hidden: true } }],
      location: { ...mockContext.match.location, pathname: '/share', search: '' },
    };
    render(
      <IntlProvider locale="en" messages={translations.en}>
        <ConfigProvider value={config}>
          <RouterContext.Provider value={{ match, router: mockContext.router }}>
            <TopLevel match={match}>
              <PositionProbe />
            </TopLevel>
          </RouterContext.Provider>
        </ConfigProvider>
      </IntlProvider>,
    );
    expect(screen.getByText('no-location')).not.toBeNull();
    expect(createPositionService).toHaveBeenCalledTimes(1);
    expect(getCurrentPosition).not.toHaveBeenCalled();
    expect(watchPosition).not.toHaveBeenCalled();
  });
});
