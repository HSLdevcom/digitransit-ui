import { renderWithProviders } from '../../../../helpers/mock-providers';
import { createTestConfig } from '../../../../helpers/mock-context';
import SelectStopRow from '../../../../../../src/client/component/map/tile-layer/SelectStopRow';

const baseConfig = createTestConfig();

const baseProps = { gtfsId: 'HSL:1234', type: 'BUS', name: 'Stop A' };

describe('<SelectStopRow />', () => {
  it('renders the stop name', () => {
    const { container } = renderWithProviders(<SelectStopRow {...baseProps} />, {
      config: baseConfig,
    });
    expect(container.textContent).toContain('Stop A');
  });

  it('shows the no-service-today label for a stop without departures today', () => {
    const { container } = renderWithProviders(
      <SelectStopRow {...baseProps} servicesRunningOnServiceDate={false} servicesRunningInFuture />,
      { config: { ...baseConfig, showStopStatusMarkers: true } },
    );
    expect(container.querySelector('.choose-row-status')).not.toBeNull();
  });

  it('applies the configured color for the mode icon', () => {
    const { container } = renderWithProviders(<SelectStopRow {...baseProps} />, {
      config: baseConfig,
    });
    expect(container.querySelector('svg')?.style.fill).toBe(baseConfig.colors.bus);
  });
});
