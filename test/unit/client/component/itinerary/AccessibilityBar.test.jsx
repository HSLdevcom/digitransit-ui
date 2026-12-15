import { fireEvent, screen } from '@testing-library/react';
import AccessibilityBar from '../../../../../src/client/component/itinerary/AccessibilityBar';
import { renderWithProviders } from '../../../helpers/mock-providers';
import { mockContext } from '../../../helpers/mock-context';

const createItinerary = toBoarding => ({
  legs: [
    {
      transitLeg: true,
      trip: { wheelchairAccessible: 'POSSIBLE' },
      from: { stop: { wheelchairBoarding: 'POSSIBLE' } },
      to: { stop: { wheelchairBoarding: toBoarding } },
      steps: [],
    },
  ],
});

const partialItinerary = createItinerary('NO_INFORMATION');
const notAccessibleItinerary = createItinerary('NOT_POSSIBLE');

describe('<AccessibilityBar />', () => {
  it('shows the itinerary status and opens a modal describing it', async () => {
    const config = {
      ...mockContext.config,
      URL: { ...mockContext.config.URL, ACCESSIBILITY_INFO: { en: 'https://example.com/a11y' } },
    };
    renderWithProviders(<AccessibilityBar itinerary={partialItinerary} />, { config });

    fireEvent.click(screen.getByRole('button', { name: 'Partially accessible journey' }));

    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Partially accessible journey' })).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Read more about accessibility' }).getAttribute('href'),
    ).toBe('https://example.com/a11y');
    await expect(document.body).toHaveNoA11yViolations();
  });

  it('is not shown for an itinerary that is not accessible', () => {
    renderWithProviders(<AccessibilityBar itinerary={notAccessibleItinerary} />);

    expect(screen.queryByRole('button')).toBeNull();
  });
});
