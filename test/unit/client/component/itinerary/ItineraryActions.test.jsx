import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../../helpers/mock-providers';
import ItineraryActions from '../../../../../src/client/component/itinerary/ItineraryActions';
import * as analyticsUtils from '../../../../../src/shared/utils/analyticsUtils';

describe('<ItineraryActions />', () => {
  it('shows only Print when no share action is provided', () => {
    renderWithProviders(<ItineraryActions />);

    expect(screen.getAllByRole('button').map(button => button.textContent)).toEqual(['Print']);
  });

  it('places the share action before Print', () => {
    renderWithProviders(
      <ItineraryActions shareAction={<button type="button">Share journey</button>} />,
    );

    expect(screen.getAllByRole('button').map(button => button.textContent)).toEqual([
      'Share journey',
      'Print',
    ]);
  });

  it('prints the itinerary and records the analytics event', () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    const trackEvent = vi.spyOn(analyticsUtils, 'addAnalyticsEvent').mockImplementation(() => {});
    renderWithProviders(<ItineraryActions />);

    fireEvent.click(screen.getByRole('button', { name: 'Print' }));

    expect(print).toHaveBeenCalledOnce();
    expect(trackEvent).toHaveBeenCalledExactlyOnceWith({
      event: 'sendMatomoEvent',
      category: 'Itinerary',
      action: 'Print',
      name: null,
    });
  });
});
