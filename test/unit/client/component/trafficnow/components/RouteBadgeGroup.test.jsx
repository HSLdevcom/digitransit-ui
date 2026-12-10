import { render, fireEvent } from '@testing-library/react';
import * as found from 'found';
import RouteBadgeGroup from '../../../../../../src/client/component/trafficnow/components/RouteBadgeGroup';
import EntityBadge from '../../../../../../src/client/component/trafficnow/components/EntityBadge';

const makeRoute = ({ id = 'HSL:1', name = '1', url = '/route/HSL:1', gtfsId = 'HSL:1' } = {}) => ({
  id,
  name,
  url,
  gtfsId,
});

describe('<RouteBadgeGroup />', () => {
  let mockRouter;

  beforeEach(() => {
    mockRouter = { push: vi.fn(), createHref: ({ pathname }) => pathname };
    vi.spyOn(found, 'useRouter').mockReturnValue({ router: mockRouter });
  });

  describe('Mode icon', () => {
    it('renders at normal iconScale (1) when isStop=false', () => {
      const { container } = render(
        <RouteBadgeGroup mode="bus" routes={[makeRoute()]} isStop={false} />,
      );
      const g = container.querySelector('svg.icon g');
      expect(g.style.transform).toBe('scale(1)');
    });

    it('renders at half iconScale (0.5) when isStop=true', () => {
      const { container } = render(<RouteBadgeGroup mode="bus" routes={[makeRoute()]} isStop />);
      const g = container.querySelector('svg.icon g');
      expect(g.style.transform).toBe('scale(0.5)');
    });

    it('renders a background (.icon-circle) when isStop=true', () => {
      const { container } = render(<RouteBadgeGroup mode="bus" routes={[makeRoute()]} isStop />);
      expect(container.querySelector('svg.icon .icon-circle')).not.toBeNull();
    });

    it('renders no background when isStop=false', () => {
      const { container } = render(
        <RouteBadgeGroup mode="bus" routes={[makeRoute()]} isStop={false} />,
      );
      expect(container.querySelector('svg.icon .icon-circle')).toBeNull();
    });
  });

  describe('Route link rendering', () => {
    it('applies the highlight class when gtfsId matches highlightedGtfsId', () => {
      const { container } = render(
        <RouteBadgeGroup
          mode="bus"
          routes={[makeRoute({ gtfsId: 'HSL:1' })]}
          highlightedGtfsId="HSL:1"
        />,
      );
      expect(container.querySelector('a.highlight')).not.toBeNull();
    });

    it('does not apply the highlight class when gtfsId does not match', () => {
      const { container } = render(
        <RouteBadgeGroup
          mode="bus"
          routes={[makeRoute({ gtfsId: 'HSL:1' })]}
          highlightedGtfsId="HSL:99"
        />,
      );
      expect(container.querySelector('a.highlight')).toBeNull();
    });
  });

  describe('Click handler', () => {
    it('calls router.push with the route url when a link is clicked', () => {
      const { container } = render(
        <RouteBadgeGroup mode="bus" routes={[makeRoute({ url: '/route/HSL:1' })]} />,
      );
      fireEvent.click(container.querySelector('a'));
      expect(mockRouter.push.mock.calls.some(call => call[0] === '/route/HSL:1')).toBe(true);
    });

    it('does not let the click bubble to a parent', () => {
      const outerClickSpy = vi.fn();
      const { container } = render(
        // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
        <div onClick={outerClickSpy}>
          <RouteBadgeGroup mode="bus" routes={[makeRoute()]} />
        </div>,
      );
      fireEvent.click(container.querySelector('a'));
      expect(outerClickSpy.mock.calls.length).toBe(0);
    });

    it('lets a non-interactive badge click bubble without navigating', () => {
      const outerClickSpy = vi.fn();
      const { container } = render(
        // eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events
        <div onClick={outerClickSpy}>
          <RouteBadgeGroup
            mode="bus"
            routes={[makeRoute()]}
            renderSuffix={
              <EntityBadge
                className="more-routes"
                entity={{ name: '+1' }}
                mode="bus"
                disableOnClick
              />
            }
          />
        </div>,
      );

      fireEvent.click(container.querySelector('.more-routes a'));
      expect(outerClickSpy).toHaveBeenCalledOnce();
      expect(mockRouter.push).not.toHaveBeenCalled();
    });
  });

  describe('renderRouteSuffix', () => {
    it('renders routes in plain Fragments when renderRouteSuffix is null', () => {
      const { container } = render(
        <RouteBadgeGroup mode="bus" routes={[makeRoute()]} renderRouteSuffix={null} />,
      );
      expect(container.querySelectorAll('.badges__headsign-group--route')).toHaveLength(0);
    });

    it('renders the suffix node returned by renderRouteSuffix for the given route', () => {
      const route = makeRoute({ id: 'r1', name: '21B', url: '/route/r1', gtfsId: 'HSL:r1' });
      const { container } = render(
        <RouteBadgeGroup
          mode="bus"
          routes={[route]}
          renderRouteSuffix={r => <span className={`suffix-${r.id}`} />}
        />,
      );
      expect(container.querySelectorAll('.suffix-r1')).toHaveLength(1);
    });
  });
});
