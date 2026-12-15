import { fireEvent, screen } from '@testing-library/react';
import { relayMock } from '../../../helpers/mock-relay';
import { renderWithProviders } from '../../../helpers/mock-providers';
import CanceledTrips from '../../../../../src/client/component/trafficnow/CanceledTrips';
import CanceledTripsForRouteQuery from '../../../../../src/client/component/trafficnow/queries/CanceledTripsForRouteQuery';

const dateTime = '2026-01-01T00:00:00.000Z';

const routes = Array.from({ length: 9 }, (_, index) => ({
  route: { gtfsId: `HSL:route-${index}`, shortName: `${index + 1}` },
  patterns: [{ pattern: { code: `HSL:route-${index}:0:0` } }],
}));

describe('<CanceledTrips />', () => {
  it('loads cancellation details only for revealed routes', () => {
    const queriedRoutes = new Set();
    relayMock.query(CanceledTripsForRouteQuery, variables => {
      queriedRoutes.add(variables.patternIds.join(','));
      expect(variables.runningTimeRanges).toEqual([{ start: dateTime, end: null }]);
      return {
        patterns: variables.patternIds.map(code => ({
          code,
          headsign: 'Destination',
          stops: [{ name: 'Origin' }],
          canceledTrips: [],
        })),
      };
    });

    const { container } = renderWithProviders(
      <CanceledTrips canceledRoutes={routes} mode="bus" dateTime={dateTime} />,
    );

    const initiallyVisibleRoutes = container.querySelectorAll('.canceled-trips__card').length;
    expect(initiallyVisibleRoutes).toBeLessThan(routes.length);
    expect(queriedRoutes.size).toBe(initiallyVisibleRoutes);

    fireEvent.click(screen.getByRole('button', { name: 'Show more' }));

    expect(queriedRoutes.size).toBeGreaterThan(initiallyVisibleRoutes);
  });

  it('shows a placeholder per card while its details load', () => {
    relayMock.query(CanceledTripsForRouteQuery, relayMock.pending);

    const { container } = renderWithProviders(
      <CanceledTrips canceledRoutes={routes.slice(0, 2)} mode="bus" dateTime={dateTime} />,
    );

    expect(container.querySelectorAll('.canceled-trips__placeholder')).toHaveLength(2);
    expect(container.querySelector('.canceled-trips__footer')).not.toBeNull();
  });
});
