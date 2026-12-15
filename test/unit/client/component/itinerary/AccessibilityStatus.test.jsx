import { screen } from '@testing-library/react';
import AccessibilityStatus from '../../../../../src/client/component/itinerary/AccessibilityStatus';
import { renderWithProviders } from '../../../helpers/mock-providers';

describe('<AccessibilityStatus />', () => {
  it('shows the text label visibly, but only to screen readers when intermediate', () => {
    const { unmount } = renderWithProviders(<AccessibilityStatus status="PARTIAL" />);
    expect(screen.getByText('Partially accessible').className).not.toContain('sr-only');
    unmount();

    renderWithProviders(<AccessibilityStatus status="PARTIAL" intermediate />);
    expect(screen.getByText('Partially accessible').className).toContain('sr-only');
  });
});
