import { renderWithProviders } from '../../../helpers/mock-providers';
import { mockContext } from '../../../helpers/mock-context';
import TripRouteStop from '../../../../../src/client/component/routepage/TripRouteStop';
import { AlertSeverityLevelType } from '../../../../../src/shared/utils/constants';

describe('<TripRouteStop />', () => {
  it('should not render a service alert icon for the trip route stop if the alert is not active', () => {
    const props = {
      currentTime: 1471515614,
      shortName: '',
      distance: false,
      mode: 'bus',
      pattern: 'HSL:4444T:0:02',
      route: 'HSL:4444T',
      selectedVehicle: {},
      color: '#000000',
      stop: {
        alerts: [
          { alertSeverityLevel: AlertSeverityLevelType.Warning, effectiveStartDate: 1471515615 },
        ],
      },
      stoptime: {},
      stopPassed: false,
      vehicles: [],
      setHumanScrolling: () => {},
    };
    const { container } = renderWithProviders(<TripRouteStop {...props} />, {
      config: { ...mockContext.config, zones: { stops: true } },
    });
    expect(container.querySelector('.caution')).toBeNull();
  });

  const statusProps = {
    currentTime: 1471515614,
    shortName: '',
    distance: false,
    mode: 'bus',
    pattern: 'HSL:4444T:0:02',
    route: 'HSL:4444T',
    selectedVehicle: {},
    color: '#000000',
    stoptime: {},
    stopPassed: false,
    vehicles: [],
    setHumanScrolling: () => {},
  };
  const statusConfig = {
    ...mockContext.config,
    zones: { stops: true },
    showStopStatusMarkers: true,
  };

  it('should not render a service alert icon when showStopStatusMarkers is enabled', () => {
    const stop = {
      alerts: [
        { alertSeverityLevel: AlertSeverityLevelType.Warning, effectiveStartDate: 1471515600 },
      ],
    };
    const { container } = renderWithProviders(<TripRouteStop {...statusProps} stop={stop} />, {
      config: statusConfig,
    });
    expect(container.querySelector('.caution')).toBeNull();
  });

  it('should render the status badge icon instead of the SVG circle when the stop has no service', () => {
    const stop = { alerts: [], firstDeparture: [] };
    const { container } = renderWithProviders(<TripRouteStop {...statusProps} stop={stop} />, {
      config: statusConfig,
    });
    expect(container.querySelector('.route-stop-status-badge')).not.toBeNull();
    expect(container.querySelector('.route-stop-now_circleline circle')).toBeNull();
  });

  it.each([
    ['the stop is canceled', { realtimeState: 'CANCELED' }, false, true],
    ['the next stop is canceled', {}, true, true],
    ['neither is canceled', {}, false, false],
  ])('should draw the line dotted correctly when %s', (_, stoptime, nextCanceled, dotted) => {
    const { container } = renderWithProviders(
      <TripRouteStop
        {...statusProps}
        stop={{ alerts: [] }}
        stoptime={stoptime}
        nextCanceled={nextCanceled}
      />,
      { config: statusConfig },
    );
    const line = container.querySelector('.route-stop-now_line');
    expect(line.classList.contains('canceled')).toBe(dotted);
  });

  it('shows the alert link when a stop is canceled and has a related active alert', () => {
    const { getByText } = renderWithProviders(
      <TripRouteStop
        {...statusProps}
        stop={{
          gtfsId: 'HSL:1',
          alerts: [
            {
              id: 'alert:canceled-stop',
              alertSeverityLevel: AlertSeverityLevelType.Warning,
              effectiveStartDate: 1471515600,
            },
          ],
        }}
        stoptime={{ realtimeState: 'CANCELED' }}
      />,
      { config: statusConfig },
    );

    expect(getByText('Show notice')).not.toBeNull();
  });

  it('does not show an alert link for an inactive stop alert', () => {
    const { queryByText } = renderWithProviders(
      <TripRouteStop
        {...statusProps}
        stop={{
          gtfsId: 'HSL:1',
          alerts: [
            {
              id: 'alert:future',
              alertSeverityLevel: AlertSeverityLevelType.Warning,
              effectiveStartDate: 1471515615,
            },
          ],
        }}
        stoptime={{ realtimeState: 'CANCELED' }}
      />,
      { config: statusConfig },
    );

    expect(queryByText('Show notice')).toBeNull();
  });
});
