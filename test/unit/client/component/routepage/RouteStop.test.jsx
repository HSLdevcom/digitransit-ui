import Link from 'found/Link';
import { renderWithProviders } from '../../../helpers/mock-providers';
import { mockContext } from '../../../helpers/mock-context';
import RouteStop from '../../../../../src/client/component/routepage/RouteStop';
import { AlertSeverityLevelType } from '../../../../../src/shared/utils/constants';

const ids = { pattern: 'HSL:1:0:01', route: 'HSL:1' };

describe('<RouteStop />', () => {
  it('should not render a service alert icon for the stop', () => {
    const props = { ...ids, currentTime: 1471515614, color: '', stop: { alerts: [] } };
    const { container } = renderWithProviders(<RouteStop {...props} />, {
      config: { ...mockContext.config, minutesToDepartureLimit: 0, zones: { stops: true } },
    });
    expect(container.querySelector('.caution')).toBeNull();
  });

  it('should render a service alert icon for the stop', () => {
    const props = {
      ...ids,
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
      ...ids,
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
      ...ids,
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
    const props = {
      ...ids,
      currentTime: 1471515614,
      color: '',
      stop: { alerts: [], firstDeparture: [] },
    };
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

  it('links an active stop alert to the route disruption details', () => {
    vi.spyOn(Link, 'render').mockImplementation(({ to, children }) =>
      to.includes('alertId') ? <a href={to}>{children}</a> : children,
    );
    const props = {
      ...ids,
      currentTime: 1471515614,
      color: '',
      stop: {
        alerts: [
          {
            id: 'alert:1',
            alertSeverityLevel: AlertSeverityLevelType.Info,
            effectiveStartDate: 1471515600,
          },
        ],
      },
    };
    const { getByText } = renderWithProviders(<RouteStop {...props} />, {
      config: { ...mockContext.config, minutesToDepartureLimit: 0, zones: { stops: true } },
    });

    expect(getByText('Show notice').closest('a').getAttribute('href')).toContain(
      '/linjat/HSL%3A1/hairiot/HSL%3A1%3A0%3A01?alertId=alert%3A1',
    );
  });
});
