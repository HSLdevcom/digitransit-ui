import { renderWithProviders } from '../../helpers/mock-providers';
import SrMessage from '../../../../src/client/component/SrMessage';

describe('<SrMessage />', () => {
  it('should render a translated message with values for screen readers only', () => {
    const { getByText } = renderWithProviders(
      <SrMessage id="wait-amount-of-time" values={{ duration: '5 min' }} />,
    );
    expect(getByText('Wait 5 min').classList.contains('sr-only')).to.equal(true);
  });

  it('should render children', () => {
    const { getByText } = renderWithProviders(<SrMessage>hello</SrMessage>);
    expect(getByText('hello').classList.contains('sr-only')).to.equal(true);
  });

  it('should set the html id and pass aria attributes to the span', () => {
    const { getByText } = renderWithProviders(
      <SrMessage htmlId="my-id" aria-hidden="true">
        hello
      </SrMessage>,
    );
    const el = getByText('hello');
    expect(el.id).to.equal('my-id');
    expect(el.getAttribute('aria-hidden')).to.equal('true');
  });

  it('should render a span by default and the given element with as', () => {
    const { getByText } = renderWithProviders(
      <>
        <SrMessage>plain</SrMessage>
        <SrMessage as="h2">heading</SrMessage>
      </>,
    );
    expect(getByText('plain').tagName).to.equal('SPAN');
    expect(getByText('heading').tagName).to.equal('H2');
    expect(getByText('heading').classList.contains('sr-only')).to.equal(true);
  });
});
