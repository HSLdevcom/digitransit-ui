import { render, screen } from '@testing-library/react';
import StopAccessibility from '../../../../../src/client/component/itinerary/StopAccessibility';
import { renderWithProviders } from '../../../helpers/mock-providers';

describe('<StopAccessibility />', () => {
  it('renders nothing for a missing stop', () => {
    const { container } = render(<StopAccessibility stop={null} />);

    expect(container.innerHTML).toBe('');
  });

  it('maps the stop wheelchair boarding to a status', () => {
    renderWithProviders(<StopAccessibility stop={{ wheelchairBoarding: 'NOT_POSSIBLE' }} />);

    expect(screen.getByText('Not accessible')).toBeTruthy();
  });
});
