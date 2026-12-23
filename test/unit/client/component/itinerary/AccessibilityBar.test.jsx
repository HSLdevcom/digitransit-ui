import { fireEvent, screen } from '@testing-library/react';
import AccessibilityBar from '../../../../../src/client/component/itinerary/AccessibilityBar';
import { idMessages, renderWithProviders } from '../../../helpers/mock-providers';
import { mockContext } from '../../../helpers/mock-context';

const itinerary = {
  legs: [
    {
      transitLeg: true,
      trip: { wheelchairAccessible: 'POSSIBLE' },
      from: { stop: { wheelchairBoarding: 'POSSIBLE' } },
      to: { stop: { wheelchairBoarding: 'NOT_POSSIBLE' } },
      steps: [],
    },
  ],
};

describe('<AccessibilityBar />', () => {
  it('shows the itinerary status and opens a modal describing it', async () => {
    const config = {
      ...mockContext.config,
      URL: { ...mockContext.config.URL, ACCESSIBILITY_INFO: { en: 'https://example.com/a11y' } },
    };
    renderWithProviders(<AccessibilityBar itinerary={itinerary} />, {
      config,
      messages: idMessages,
    });

    fireEvent.click(screen.getByRole('button', { name: 'accessibility-route.not-accessible' }));

    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'accessibility-route.not-accessible' }),
    ).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: 'accessibility-levels-modal-read-more' })
        .getAttribute('href'),
    ).toBe('https://example.com/a11y');
    await expect(document.body).toHaveNoA11yViolations();
  });
});
