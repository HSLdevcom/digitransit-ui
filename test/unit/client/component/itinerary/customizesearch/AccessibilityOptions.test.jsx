import { fireEvent, screen } from '@testing-library/react';
import AccessibilityOptions from '../../../../../../src/client/component/itinerary/customizesearch/AccessibilityOptions';
import { renderWithProviders } from '../../../../helpers/mock-providers';
import { mockContext } from '../../../../helpers/mock-context';

const enabledSettings = { accessibilityOption: true, onlyConsiderAccessible: false };

describe('<AccessibilityOptions />', () => {
  it('defaults to partially accessible routes and exposes the strict choice', () => {
    const updateSettings = vi.fn();
    renderWithProviders(
      <AccessibilityOptions settings={enabledSettings} updateSettings={updateSettings} />,
    );

    const fullRoutes = screen.getByRole('radio', { name: 'Fully accessible routes' });
    const partialRoutes = screen.getByRole('radio', { name: 'Partially accessible routes' });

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
      { config },
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'More information about accessibility levels' }),
    );

    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Accessibility levels' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Accessible' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Partially accessible' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Not accessible' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Accessibility not confirmed' })).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Read more about accessibility' }).getAttribute('href'),
    ).toBe('https://example.com/a11y');
    await expect(document.body).toHaveNoA11yViolations();
  });
});
