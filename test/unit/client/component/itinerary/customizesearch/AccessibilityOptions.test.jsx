import { fireEvent, screen } from '@testing-library/react';
import AccessibilityOptions from '../../../../../../src/client/component/itinerary/customizesearch/AccessibilityOptions';
import { idMessages, renderWithProviders } from '../../../../helpers/mock-providers';
import { mockContext } from '../../../../helpers/mock-context';

const enabledSettings = { accessibilityOption: true, onlyConsiderAccessible: false };

describe('<AccessibilityOptions />', () => {
  it('defaults to partially accessible routes and exposes the strict choice', () => {
    const updateSettings = vi.fn();
    renderWithProviders(
      <AccessibilityOptions settings={enabledSettings} updateSettings={updateSettings} />,
      { messages: idMessages },
    );

    const fullRoutes = screen.getByRole('radio', { name: 'accessibility-full-routes' });
    const partialRoutes = screen.getByRole('radio', { name: 'accessibility-partial-routes' });

    expect(fullRoutes.checked).toBe(false);
    expect(partialRoutes.checked).toBe(true);

    fireEvent.click(fullRoutes);
    expect(updateSettings).toHaveBeenCalledWith({ onlyConsiderAccessible: true });
  });

  it('hides accessibility levels while accessibility routing is disabled', () => {
    renderWithProviders(
      <AccessibilityOptions
        settings={{ ...enabledSettings, accessibilityOption: false }}
        updateSettings={vi.fn()}
      />,
      { messages: idMessages },
    );

    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('opens the accessibility information modal', async () => {
    const config = {
      ...mockContext.config,
      URL: { ...mockContext.config.URL, ACCESSIBILITY_INFO: { en: 'https://example.com/a11y' } },
    };
    renderWithProviders(
      <AccessibilityOptions settings={enabledSettings} updateSettings={vi.fn()} />,
      { config, messages: idMessages },
    );

    fireEvent.click(screen.getByRole('button', { name: 'accessibility-levels-info' }));

    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: 'accessibility-levels-modal-read-more' })
        .getAttribute('href'),
    ).toBe('https://example.com/a11y');
    await expect(document.body).toHaveNoA11yViolations();
  });
});
