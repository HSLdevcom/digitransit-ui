import { screen } from '@testing-library/react';
import AccessibilityStatus from '../../../../../src/client/component/itinerary/AccessibilityStatus';
import { idMessages, renderWithProviders } from '../../../helpers/mock-providers';

describe('<AccessibilityStatus />', () => {
  it('shows the text label visibly, but only to screen readers when intermediate', () => {
    const { unmount } = renderWithProviders(<AccessibilityStatus status="PARTIAL" />, {
      messages: idMessages,
    });
    expect(screen.getByText('accessibility-level.partial').className).not.toContain('sr-only');
    unmount();

    renderWithProviders(<AccessibilityStatus status="PARTIAL" intermediate />, {
      messages: idMessages,
    });
    expect(screen.getByText('accessibility-level.partial').className).toContain('sr-only');
  });
});
