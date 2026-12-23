import { screen } from '@testing-library/react';
import { idMessages, renderWithProviders } from '../../../helpers/mock-providers';
import { mockContext } from '../../../helpers/mock-context';
import RouteStop from '../../../../../src/client/component/routepage/RouteStop';
import { AlertSeverityLevelType } from '../../../../../src/shared/utils/constants';

describe('<RouteStop />', () => {
  it('should not render a service alert icon for the stop', () => {
    const props = { currentTime: 1471515614, color: '', stop: { alerts: [] } };
    const { container } = renderWithProviders(<RouteStop {...props} />, {
      config: { ...mockContext.config, minutesToDepartureLimit: 0, zones: { stops: true } },
    });
    expect(container.querySelector('.caution')).toBeNull();
  });

  it('should render a service alert icon for the stop', () => {
    const props = {
      currentTime: 1471515614,
      color: '',
      stop: { alerts: [{ alertSeverityLevel: AlertSeverityLevelType.Warning }] },
    };
    const { container } = renderWithProviders(<RouteStop {...props} />, {
      config: { ...mockContext.config, minutesToDepartureLimit: 0, zones: { stops: true } },
    });
    expect(container.querySelector('.caution')).not.toBeNull();
  });

  it('should not render a service alert icon for the stop if the alert is not active', () => {
    const props = {
      currentTime: 1471515614,
      color: '',
      shortName: '',
      mode: 'BUS',
      stop: {
        alerts: [
          { alertSeverityLevel: AlertSeverityLevelType.Warning, effectiveStartDate: 1471515615 },
        ],
      },
    };
    const { container } = renderWithProviders(<RouteStop {...props} />, {
      config: { ...mockContext.config, minutesToDepartureLimit: 0, zones: { stops: true } },
    });
    expect(container.querySelector('.caution')).toBeNull();
  });

  it('should not render a service alert icon when showStopStatusMarkers is enabled', () => {
    const props = {
      currentTime: 1471515614,
      color: '',
      stop: {
        alerts: [
          { alertSeverityLevel: AlertSeverityLevelType.Warning, effectiveStartDate: 1471515600 },
        ],
      },
    };
    const { container } = renderWithProviders(<RouteStop {...props} />, {
      config: {
        ...mockContext.config,
        minutesToDepartureLimit: 0,
        zones: { stops: true },
        showStopStatusMarkers: true,
      },
    });
    expect(container.querySelector('.caution')).toBeNull();
  });

  it('should render the status badge icon instead of the SVG circle when the stop has no service', () => {
    const props = { currentTime: 1471515614, color: '', stop: { alerts: [], firstDeparture: [] } };
    const { container } = renderWithProviders(<RouteStop {...props} />, {
      config: {
        ...mockContext.config,
        minutesToDepartureLimit: 0,
        zones: { stops: true },
        showStopStatusMarkers: true,
      },
    });
    expect(container.querySelector('.route-stop-status-badge')).not.toBeNull();
    expect(container.querySelector('.route-stop-now_circleline circle')).toBeNull();
  });

  it('should show the stop accessibility only when it is known', () => {
    const config = { ...mockContext.config, minutesToDepartureLimit: 0, zones: { stops: true } };
    const props = { currentTime: 1471515614, color: '' };
    const { unmount } = renderWithProviders(
      <RouteStop {...props} stop={{ alerts: [], wheelchairBoarding: 'POSSIBLE' }} />,
      { config, messages: idMessages },
    );
    expect(screen.getByText('accessibility-level.accessible')).toBeTruthy();
    unmount();

    renderWithProviders(<RouteStop {...props} stop={{ alerts: [] }} />, {
      config,
      messages: idMessages,
    });
    expect(screen.queryByText('accessibility-level.accessible')).toBeNull();
  });
});
