import { render, screen } from '@testing-library/react';
import StopAccessibility from '../../../../../src/client/component/itinerary/StopAccessibility';
import { renderWithProviders } from '../../../helpers/mock-providers';

describe('<StopAccessibility />', () => {
  it('renders nothing for a missing stop', () => {
    const { container } = render(<StopAccessibility stop={null} />);

    expect(container.innerHTML).toBe('');
  });

  it('shows the stop status as text', () => {
    renderWithProviders(<StopAccessibility stop={{ wheelchairBoarding: 'NOT_POSSIBLE' }} />);

    expect(screen.getByText('Not accessible')).toBeTruthy();
  });

  it('exposes the status of an intermediate stop to screen readers', () => {
    renderWithProviders(
      <StopAccessibility stop={{ wheelchairBoarding: 'POSSIBLE' }} intermediate />,
    );

    expect(screen.getByText('Accessible').className).toContain('sr-only');
  });
});
