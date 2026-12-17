import Link from 'found/Link';
import { renderWithProviders } from '../../../helpers/mock-providers';
import LegInfo from '../../../../../src/client/component/itinerary/LegInfo';

const leg = {
  mode: 'TRAM',
  realTime: true,
  distance: 1000,
  start: { scheduledTime: new Date(1540989960000).toISOString() },
  route: { gtfsId: 'HSL:1003', shortName: '3', type: 0 },
  trip: { gtfsId: 'HSL:1003_1', pattern: { code: 'HSL:1003:0:01' } },
};

const config = { CONFIG: 'hsl', itinerary: {}, colors: { primary: 'ffffff' } };

// The global Link mock drops the anchor, see AlertBanner.test.jsx
// eslint-disable-next-line react/prop-types
const AnchorLink = ({ to, children, ...rest }) => (
  <a href={to} {...rest}>
    {children}
  </a>
);
let previousLinkRender;
beforeAll(() => {
  previousLinkRender = Link.render;
  Link.render = AnchorLink;
});
afterAll(() => {
  Link.render = previousLinkRender;
});

describe('<LegInfo />', () => {
  const renderInfo = isAlternativeLeg =>
    renderWithProviders(
      <LegInfo
        leg={leg}
        headsign="Kamppi"
        isAlternativeLeg={isAlternativeLeg}
        displayTime
        isTransitLeg
      />,
      { config, locale: 'fi' },
    );

  it('should put headsign, real-time status and departure time in the link label of an alternative leg', () => {
    const { container } = renderInfo(true);
    const label = container.querySelector('a').getAttribute('aria-label');
    expect(label).to.contain('Kamppi');
    expect(label).to.match(/\d{1,2}[.:]\d{2}$/);
    expect(label.split(',').length).to.equal(4);
  });

  it('should have the headsign but not the time in the link label of the main leg', () => {
    const { container } = renderInfo(false);
    const label = container.querySelector('a').getAttribute('aria-label');
    expect(label).to.contain('Kamppi');
    expect(label.split(',').length).to.equal(2);
  });
});
