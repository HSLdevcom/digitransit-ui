import { fireEvent } from '@testing-library/react';
import { renderWithProviders } from '../../../helpers/mock-providers';
import SearchSettings from '../../../../../src/client/component/itinerary/SearchSettings';

describe('<SearchSettings />', () => {
  it('should render time picker', () => {
    const { container } = renderWithProviders(<SearchSettings toggleSettings={() => {}} />);
    expect(container.querySelector('fieldset')).not.toBeNull();
  });

  it.each(['small', 'medium'])(
    'uses the mobile picker at the %s breakpoint with a desktop user agent',
    breakpoint => {
      vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/118.0 Safari/537.36',
      );
      const { container, baseElement } = renderWithProviders(
        <SearchSettings toggleSettings={() => {}} />,
        { breakpoint },
      );
      fireEvent.click(container.querySelector('button[aria-label$="Open the picker"]'));
      expect(baseElement.querySelector('[role="dialog"]')).not.toBeNull();
    },
  );

  it('uses the desktop picker at the large breakpoint with a mobile user agent', () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
    );
    const { container, baseElement } = renderWithProviders(
      <SearchSettings toggleSettings={() => {}} />,
      { breakpoint: 'large' },
    );
    fireEvent.click(container.querySelector('button[aria-label$="Open the picker"]'));
    expect(baseElement.querySelector('[role="dialog"]')).toBeNull();
    expect(container.querySelector('input[id$="-time-input"]')).not.toBeNull();
  });

  it('renders the settings button text from the app messages inside the picker', () => {
    const { container } = renderWithProviders(<SearchSettings toggleSettings={() => {}} />);
    expect(container.querySelector('.settings-button-text').textContent).toBe('Settings');
  });
});
