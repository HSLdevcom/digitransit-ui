import Link from 'found/Link';
import { fireEvent } from '@testing-library/react';
import { renderWithProviders } from '../../../helpers/mock-providers';
import SkippedStops from '../../../../../src/client/component/routepage/SkippedStops';
import { AlertSeverityLevelType } from '../../../../../src/shared/utils/constants';

describe('<SkippedStops />', () => {
  it('links a skipped stop with an active alert to the route alert', () => {
    vi.spyOn(Link, 'render').mockImplementation(({ to, children }) =>
      to.includes('alertId') ? <a href={to}>{children}</a> : children,
    );
    const stops = [
      {
        gtfsId: 'HSL:1',
        name: 'Stop',
        alerts: [
          {
            id: 'alert:1',
            alertSeverityLevel: AlertSeverityLevelType.Warning,
            effectiveStartDate: 1471515600,
          },
        ],
      },
    ];
    const { getByRole, getByText } = renderWithProviders(
      <SkippedStops stops={stops} currentTime={1471515614} pattern="HSL:1:0:01" route="HSL:1" />,
    );
    fireEvent.click(getByRole('button'));
    expect(getByText('Show notice').closest('a').getAttribute('href')).toContain(
      '?alertId=alert%3A1',
    );
  });
});
