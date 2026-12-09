import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../../helpers/mock-providers';
import { createTestConfig } from '../../../helpers/mock-context';
import AlternativeLegsInfo from '../../../../../src/client/component/itinerary/AlternativeLegsInfo';

const config = createTestConfig();

const leg = (shortName, scheduledTime, realTime = false) => ({
  route: { shortName },
  start: { scheduledTime },
  realTime,
});

const legs = [
  leg('55', '2019-03-29T10:03:00.000+02:00', true),
  leg('56', '2019-03-29T10:13:00.000+02:00'),
];

const renderInfo = props =>
  renderWithProviders(
    <AlternativeLegsInfo legs={legs} showAlternativeLegs={false} toggle={() => {}} {...props} />,
    { config },
  );

describe('<AlternativeLegsInfo />', () => {
  it('is a button that calls toggle when clicked', () => {
    const toggle = vi.fn();
    renderInfo({ toggle });
    fireEvent.click(screen.getByRole('button'));
    expect(toggle).toHaveBeenCalledTimes(1);
  });

  it('tells whether the alternative legs are shown', () => {
    const { rerender } = renderInfo();
    expect(screen.getByRole('button').getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByRole('button').textContent).toContain('55');
    expect(screen.getByRole('button').textContent).toContain('56');

    rerender(<AlternativeLegsInfo legs={legs} showAlternativeLegs toggle={() => {}} />);
    expect(screen.getByRole('button').getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('button').textContent).toContain('Hide');
  });
});
