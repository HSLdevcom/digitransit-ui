import { fireEvent } from '@testing-library/react';
import { renderWithProviders } from '../../../helpers/mock-providers';
import { createTestConfig } from '../../../helpers/mock-context';
import AirportLeg from '../../../../../src/client/component/itinerary/AirportLeg';

const baseConfig = createTestConfig();

describe('<AirportLeg />', () => {
  const baseProps = {
    index: 0,
    time: { scheduledTime: new Date().toISOString() },
    leg: {
      from: { name: 'Gate A', stop: { gtfsId: 'HSL:1234' } },
      to: { name: 'Gate B', stop: { gtfsId: 'HSL:5678' } },
    },
  };

  it('renders the check-in instructions for the departure gate', () => {
    const { container } = renderWithProviders(
      <AirportLeg {...baseProps} focusAction={() => {}} />,
      { config: baseConfig },
    );
    expect(container.textContent).toContain('Gate A');
    expect(container.textContent).toContain('Check-in');
    expect(container.textContent).not.toContain('Collect your luggage');
  });

  it('renders the luggage collection instructions for the arrival gate', () => {
    const { container } = renderWithProviders(
      <AirportLeg {...baseProps} arrival focusAction={() => {}} />,
      { config: baseConfig },
    );
    expect(container.textContent).toContain('Gate B');
    expect(container.textContent).toContain('Collect your luggage');
    expect(container.textContent).not.toContain('Check-in');
  });

  it('applies the configured primary color to the stop icon', () => {
    const { container } = renderWithProviders(
      <AirportLeg {...baseProps} focusAction={() => {}} />,
      { config: baseConfig },
    );
    expect(container.querySelector('.itinerary-arrow-icon')?.style.fill).toBe(
      baseConfig.colors.primary,
    );
  });

  it('renders the stop code passed as children', () => {
    const { container } = renderWithProviders(
      <AirportLeg {...baseProps} focusAction={() => {}}>
        <span>M1</span>
      </AirportLeg>,
      { config: baseConfig },
    );
    expect(container.querySelector('.stop-code-container').textContent).toBe('M1');
  });

  it('renders an empty stop code container when no children are given', () => {
    const { container } = renderWithProviders(
      <AirportLeg {...baseProps} focusAction={() => {}} />,
      { config: baseConfig },
    );
    expect(container.querySelector('.stop-code-container').textContent).toBe('');
  });

  it('calls focusAction when the show on map button is clicked', () => {
    const focusAction = vi.fn();
    const { container } = renderWithProviders(
      <AirportLeg {...baseProps} focusAction={focusAction} />,
      { config: baseConfig },
    );
    fireEvent.click(container.querySelector('.itinerary-map-action'));
    expect(focusAction).toHaveBeenCalledTimes(1);
  });
});
