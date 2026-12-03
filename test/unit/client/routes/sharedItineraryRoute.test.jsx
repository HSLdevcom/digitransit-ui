import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RouterContext } from 'found';
import Matcher from 'found/Matcher';
import makeRouteConfig from 'found/makeRouteConfig';
import { IntlProvider } from 'react-intl';
import * as MapModule from '../../../../src/client/component/map/MapWithTracking';
import routes from '../../../../src/client/routes/routes';
import * as sharedItineraryApi from '../../../../src/client/data/sharedItineraryApi';
import * as positionService from '../../../../src/client/data/PositionService';
import * as analyticsUtils from '../../../../src/shared/utils/analyticsUtils';
import {
  getLatestNavigatorItinerary,
  setLatestNavigatorItinerary,
} from '../../../../src/client/utils/localStorage';
import TopLevel from '../../../../src/client/component/TopLevel';
import { ConfigProvider } from '../../../../src/client/hooks/ConfigContext';
import { ItineraryLocationProvider } from '../../../../src/client/hooks/ItineraryLocationContext';
import { usePosition } from '../../../../src/client/hooks/PositionContext';
import translations from '../../../../src/client/translations/en';
import { createTestConfig, mockContext } from '../../helpers/mock-context';
import TestProviders from '../../helpers/mock-providers';
import createSnapshot from '../../helpers/sharedItineraryFixture';

const firstId = '123e4567-e89b-42d3-a456-426614174000';
const secondId = '123e4567-e89b-42d3-a456-426614174001';
const config = createTestConfig({ CONFIG: 'hsl', timeZone: 'Europe/Helsinki', indexPath: '' });
const MapStub = () => <div data-testid="shared-map" />;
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

function withLocation(Component, search, router = mockContext.router, breakpoint = 'large') {
  const match = {
    ...mockContext.match,
    location: { ...mockContext.match.location, pathname: '/share', search },
  };
  return (
    <TestProviders config={config} match={match} router={router} breakpoint={breakpoint}>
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
      expect(screen.getByRole('alert')).not.toBeNull();
      expect(getShare).not.toHaveBeenCalled();
    },
  );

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
