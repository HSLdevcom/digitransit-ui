import { screen } from '@testing-library/react';
import { idMessages, renderWithProviders } from '../../../helpers/mock-providers';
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
      messages: idMessages,
    });
    expect(container.querySelector('.caution')).toBeNull();
  });

  it('should render the status badge icon instead of the SVG circle when the stop has no service', () => {
    const stop = { alerts: [], firstDeparture: [] };
    const { container } = renderWithProviders(<TripRouteStop {...statusProps} stop={stop} />, {
      config: statusConfig,
      messages: idMessages,
    });
    expect(container.querySelector('.route-stop-status-badge')).not.toBeNull();
    expect(container.querySelector('.route-stop-now_circleline circle')).toBeNull();
  });

  it('should show the stop accessibility only when it is known', () => {
    const { unmount } = renderWithProviders(
      <TripRouteStop {...statusProps} stop={{ alerts: [], wheelchairBoarding: 'POSSIBLE' }} />,
      { config: statusConfig, messages: idMessages },
    );
    expect(screen.getByText('accessibility-level.accessible')).toBeTruthy();
    unmount();

    renderWithProviders(<TripRouteStop {...statusProps} stop={{ alerts: [] }} />, {
      config: statusConfig,
      messages: idMessages,
    });
    expect(screen.queryByText('accessibility-level.accessible')).toBeNull();
  });
});
