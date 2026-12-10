import { fireEvent, screen } from '@testing-library/react';
import * as found from 'found';
import { relayMock } from '../../../helpers/mock-relay';
import { createTestConfig } from '../../../helpers/mock-context';
import { renderWithProviders } from '../../../helpers/mock-providers';
import CanceledTripCard from '../../../../../src/client/component/trafficnow/CanceledTripCard';
import * as FiltersContext from '../../../../../src/client/component/trafficnow/filters/FiltersContext';
import CanceledTripsForRouteQuery from '../../../../../src/client/component/trafficnow/queries/CanceledTripsForRouteQuery';

const makeRouteSummary = ({
  shortName = '21B',
  gtfsId = 'HSL:21B',
  id = 'route-21B',
  cancellationCount = 2,
  patterns = [
    {
      cancellationCount: 2,
      pattern: {
        code: 'pattern-21B',
        headsign: 'Kamppi',
        stops: [{ name: 'Eira' }, { name: 'Kamppi' }],
        canceledTrips: [
          {
            serviceDate: '2026-01-01',
            trip: { gtfsId: 'trip-21B-1', stoptimes: [{ scheduledDeparture: 28800 }] },
          },
        ],
      },
    },
  ],
} = {}) => ({ cancellationCount, route: { shortName, gtfsId, id, mode: 'BUS' }, patterns });

const makeRoutes = amount =>
  new Array(amount)
    .fill(null)
    .map((_, i) =>
      makeRouteSummary({ shortName: `${20 + i}`, gtfsId: `HSL:${20 + i}`, id: `route-${20 + i}` }),
    );

const makeCanceledTrips = ({
  amount,
  serviceDate = '2026-01-01',
  startTime = 8 * 60 * 60,
  gtfsIdPrefix = 'trip-21B',
}) =>
  new Array(amount)
    .fill(null)
    .map((_, i) => ({
      serviceDate,
      trip: {
        gtfsId: `${gtfsIdPrefix}-${i}`,
        stoptimes: [{ scheduledDeparture: startTime + i * 60 }],
      },
    }));

const baseProps = {
  mode: 'bus',
  routes: [makeRouteSummary()],
  dateTime: '2026-01-01T00:00:00.000Z',
};

const baseConfig = createTestConfig({
  colors: { primary: '#007ac9' },
  trafficNowMaxRoutesPerCard: 5,
});

describe('<CanceledTripCard />', () => {
  let router;

  beforeEach(() => {
    router = { push: vi.fn(), createHref: ({ pathname }) => pathname };
    vi.spyOn(found, 'useRouter').mockReturnValue({ router });
    // sinon can't stub this repo's own ESM exports (the binding read by
    // FiltersContext's real importers stays live/un-replaced); vi.spyOn can,
    // and is auto-restored by the `restoreMocks: true` Vitest config option.
    vi.spyOn(FiltersContext, 'useFilterContext').mockReturnValue({ selectedFilters: {} });
  });

  const renderCanceledTripCard = (props, config = baseConfig) => {
    const routes = props?.routes || baseProps.routes;
    relayMock.query(CanceledTripsForRouteQuery, variables => ({
      patterns: routes[0].patterns
        .map(({ pattern }) => pattern)
        .filter(pattern => variables.patternIds.includes(pattern.code)),
    }));
    const { container } = renderWithProviders(<CanceledTripCard {...baseProps} {...props} />, {
      config,
    });
    return container;
  };

  const routeBadgeNames = container =>
    Array.from(
      container.querySelectorAll(
        '.badges__headsign-group > .badge-container:not(.more-routes) a, .badges__headsign-group > .badges__headsign-group--route > .badge-container:not(.more-routes) a',
      ),
    ).map(a => a.textContent.trim());

  const routeBadgeHrefs = container =>
    Array.from(
      container.querySelectorAll(
        '.badges__headsign-group > .badge-container:not(.more-routes) a, .badges__headsign-group > .badges__headsign-group--route > .badge-container:not(.more-routes) a',
      ),
    ).map(a => a.getAttribute('href'));

  it('names the arrow button by the mode and cancellation count', () => {
    renderCanceledTripCard({
      routes: [
        makeRouteSummary(),
        makeRouteSummary({ shortName: '22', gtfsId: 'HSL:22', id: 'route-22' }),
      ],
    });
    expect(screen.getByRole('button', { name: 'Bus: 4 cancellations, View details' })).toBeTruthy();
  });

  it('does not load departure details for a card with multiple routes', () => {
    const query = vi.fn(() => ({ patterns: [] }));
    relayMock.query(CanceledTripsForRouteQuery, query);

    renderWithProviders(
      <CanceledTripCard
        {...baseProps}
        routes={[
          makeRouteSummary(),
          makeRouteSummary({ shortName: '22', gtfsId: 'HSL:22', id: 'route-22' }),
        ]}
      />,
      { config: baseConfig },
    );

    expect(query).not.toHaveBeenCalled();
  });

  describe('RouteBadgeGroup props', () => {
    it('maps canceled route summaries to route badges', () => {
      const container = renderCanceledTripCard();

      expect(routeBadgeNames(container)).toEqual(['21B']);
      expect(routeBadgeHrefs(container)).toEqual(['/linjat/HSL%3A21B']);
    });

    it('limits the amount of route badges', () => {
      const container = renderCanceledTripCard(
        { routes: makeRoutes(6) },
        { ...baseConfig, trafficNowMaxRoutesPerCard: 3 },
      );

      expect(routeBadgeNames(container)).toEqual(['20', '21', '22']);
    });

    it('renders the count of hidden routes when there are more than allowed', () => {
      const container = renderCanceledTripCard(
        { routes: makeRoutes(6) },
        { ...baseConfig, trafficNowMaxRoutesPerCard: 3 },
      );
      const moreRoutes = container.querySelector('.more-routes');

      expect(moreRoutes).not.toBeNull();
      expect(moreRoutes.textContent.trim()).toBe('+3');
    });

    it('does not render the three-dots icon when all routes are visible', () => {
      const container = renderCanceledTripCard({ routes: makeRoutes(5) });

      expect(container.querySelector('.more-routes')).toBeNull();
    });

    it('renders the departure time when there is only a single route', () => {
      const container = renderCanceledTripCard();
      const departureTimes = Array.from(
        container.querySelectorAll(
          '.badges__headsign-group--route .badges__departure-time [class*="routes-s-narrow"]',
        ),
      ).map(node => node.textContent.trim());

      expect(departureTimes).toEqual(['08:00']);
    });

    it('renders cancellations from all patterns when there is only a single route', () => {
      const container = renderCanceledTripCard({
        routes: [
          makeRouteSummary({
            patterns: [
              {
                cancellationCount: 1,
                pattern: {
                  code: 'pattern-21B-1',
                  headsign: 'Kamppi',
                  stops: [{ name: 'Eira' }, { name: 'Kamppi' }],
                  canceledTrips: [
                    {
                      serviceDate: '2026-01-01',
                      trip: { gtfsId: 'trip-21B-1', stoptimes: [{ scheduledDeparture: 28800 }] },
                    },
                  ],
                },
              },
              {
                cancellationCount: 1,
                pattern: {
                  code: 'pattern-21B-2',
                  headsign: 'Rautatientori',
                  stops: [{ name: 'Eira' }, { name: 'Kamppi' }],
                  canceledTrips: [
                    {
                      serviceDate: '2026-01-01',
                      trip: { gtfsId: 'trip-21B-2', stoptimes: [{ scheduledDeparture: 29100 }] },
                    },
                  ],
                },
              },
            ],
          }),
        ],
      });
      const departureTimes = Array.from(
        container.querySelectorAll(
          '.badges__headsign-group--route .badges__departure-time [class*="routes-s-narrow"]',
        ),
      ).map(node => node.textContent.trim());

      expect(departureTimes).toEqual(['08:00', '08:05']);
    });

    it('limits inline departures per pattern', () => {
      const container = renderCanceledTripCard({
        routes: [
          makeRouteSummary({
            patterns: [
              {
                cancellationCount: 6,
                pattern: {
                  code: 'pattern-21B-1',
                  headsign: 'Kamppi',
                  stops: [{ name: 'Eira' }, { name: 'Kamppi' }],
                  canceledTrips: makeCanceledTrips({ amount: 6, gtfsIdPrefix: 'trip-21B-1' }),
                },
              },
              {
                cancellationCount: 6,
                pattern: {
                  code: 'pattern-21B-2',
                  headsign: 'Rautatientori',
                  stops: [{ name: 'Eira' }, { name: 'Kamppi' }],
                  canceledTrips: makeCanceledTrips({
                    amount: 6,
                    startTime: 9 * 60 * 60,
                    gtfsIdPrefix: 'trip-21B-2',
                  }),
                },
              },
            ],
          }),
        ],
      });

      expect(
        container.querySelectorAll(
          '.badges__departure-time:not(.badges__departure-time--show-more)',
        ),
      ).toHaveLength(10);
    });

    it('renders inline hidden departure count per pattern', () => {
      const container = renderCanceledTripCard({
        routes: [
          makeRouteSummary({
            patterns: [
              {
                cancellationCount: 7,
                pattern: {
                  code: 'pattern-21B-1',
                  headsign: 'Kamppi',
                  stops: [{ name: 'Eira' }, { name: 'Kamppi' }],
                  canceledTrips: makeCanceledTrips({ amount: 7, gtfsIdPrefix: 'trip-21B-1' }),
                },
              },
              {
                cancellationCount: 8,
                pattern: {
                  code: 'pattern-21B-2',
                  headsign: 'Rautatientori',
                  stops: [{ name: 'Eira' }, { name: 'Kamppi' }],
                  canceledTrips: makeCanceledTrips({
                    amount: 8,
                    startTime: 9 * 60 * 60,
                    gtfsIdPrefix: 'trip-21B-2',
                  }),
                },
              },
            ],
          }),
        ],
      });
      const hiddenCounts = Array.from(
        container.querySelectorAll('.badges__departure-time--show-more'),
      ).map(node => node.textContent.trim());

      expect(hiddenCounts).toEqual(['+2', '+3']);
    });
  });

  describe('isMobile layout', () => {
    it('renders separator and DisruptionStatus in the header when isMobile=false', () => {
      const container = renderCanceledTripCard({ isMobile: false });

      expect(container.querySelectorAll('.separator.vertical')).toHaveLength(1);
      expect(container.querySelector('header .disruption-status')).not.toBeNull();
    });

    it('hides the header separator and moves DisruptionStatus below badges when isMobile=true', () => {
      const container = renderCanceledTripCard({ isMobile: true });

      expect(container.querySelectorAll('.separator.vertical')).toHaveLength(0);
      expect(container.querySelector('header .disruption-status')).toBeNull();
      expect(container.querySelector('.disruption-status')).not.toBeNull();
    });
  });

  describe('Navigation', () => {
    it('navigates to the canceled trips detail view for the mode when the card is clicked', () => {
      const container = renderCanceledTripCard();

      fireEvent.click(container.querySelector('.card'));

      expect(router.push.mock.calls.some(call => call[0] === '/liikenne/peruutukset/bus')).toBe(
        true,
      );
    });
  });
});
