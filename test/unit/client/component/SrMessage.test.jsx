import { renderWithProviders } from '../../helpers/mock-providers';
import SrMessage from '../../../../src/client/component/SrMessage';

describe('<SrMessage />', () => {
  it('should render a translated message with values for screen readers only', () => {
    const { getByText } = renderWithProviders(
      <SrMessage id="wait-amount-of-time" values={{ duration: '5 min' }} />,
    );
    expect(getByText('Wait 5 min').classList.contains('sr-only')).to.equal(true);
  });

  it('should render a given value', () => {
    const { getByText } = renderWithProviders(<SrMessage value="hello" />);
    expect(getByText('hello').classList.contains('sr-only')).to.equal(true);
  });
});
