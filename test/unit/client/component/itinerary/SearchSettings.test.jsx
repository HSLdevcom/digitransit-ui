import { renderWithProviders } from '../../../helpers/mock-providers';
import SearchSettings from '../../../../../src/client/component/itinerary/SearchSettings';

describe('<SearchSettings />', () => {
  it('should render time picker', () => {
    const { container } = renderWithProviders(<SearchSettings toggleSettings={() => {}} />);
    expect(container.querySelector('fieldset')).not.toBeNull();
  });

  it('renders the settings button text from the app messages inside the picker', () => {
    const { container } = renderWithProviders(<SearchSettings toggleSettings={() => {}} />);
    expect(container.querySelector('.settings-button-text').textContent).toBe('Settings');
  });
});
