import { DateTime } from 'luxon';
import { fireEvent } from '@testing-library/react';
import { renderWithProviders } from '../../../helpers/mock-providers';
import { mockMatch, mockRouter } from '../../../helpers/mock-router';
import { createTestConfig } from '../../../helpers/mock-context';
import RoutePatternSelectContainer from '../../../../../src/client/component/routepage/RoutePatternSelectContainer';
import { routePagePath, PREFIX_STOPS } from '../../../../../src/shared/utils/path';

const serviceDay = Math.floor(new Date().getTime() / 1000);
const today = DateTime.now().toFormat('yyyyLLdd');

function makeActiveDates() {
  return [{ serviceId: 'service1', day: [today] }];
}

function makePattern(code, directionId, headsign, tripsForDate = []) {
  return {
    code,
    directionId,
    headsign,
    stops: [{ name: 'Origin' }, { name: 'Destination' }],
    tripsForDate,
    activeDates: tripsForDate.length > 0 ? makeActiveDates() : [],
  };
}

function makeTripForDate() {
  return {
    stoptimes: [
      { scheduledDeparture: 600, serviceDay },
      { scheduledDeparture: 720, serviceDay },
    ],
  };
}

const baseConfig = createTestConfig({
  timeZone: 'Europe/Helsinki',
  colors: { primary: '#3fa', accessiblePrimary: '#333' },
  itinerary: { serviceTimeRange: 30 },
  showSimilarRoutesOnRouteDropDown: false,
});

const baseMatch = { ...mockMatch, params: { patternId: 'ROUTE:1:0:01' } };

const baseProps = { className: 'bp-large', onSelectChange: () => {}, gtfsId: 'ROUTE:1' };

function makeTwoDirectionRoute() {
  return {
    shortName: '1',
    mode: 'BUS',
    gtfsId: 'ROUTE:1',
    patterns: [
      makePattern('ROUTE:1:0:01', 0, 'Destination', [makeTripForDate()]),
      makePattern('ROUTE:1:1:01', 1, 'Origin', [makeTripForDate()]),
    ],
  };
}

describe('<RoutePatternSelectContainer />', () => {
  it('should render a swap button for opposite-direction patterns', () => {
    const { container } = renderWithProviders(
      <RoutePatternSelectContainer {...baseProps} route={makeTwoDirectionRoute()} />,
      { config: baseConfig, match: baseMatch },
    );
    expect(container.querySelector('.route-pattern-swap-button')).not.toBeNull();
    expect(container.querySelector('.route-pattern-location-name').textContent).toBe('Origin');
  });

  it('should swap to a future pattern in the opposite direction', () => {
    const futureDate = DateTime.now().plus({ days: 8 }).toFormat('yyyyLLdd');
    let selectedCode;
    const { container } = renderWithProviders(
      <RoutePatternSelectContainer
        {...baseProps}
        onSelectChange={code => {
          selectedCode = code;
        }}
        route={{
          shortName: '1',
          mode: 'BUS',
          gtfsId: 'ROUTE:1',
          patterns: [
            makePattern('ROUTE:1:0:01', 0, 'Destination', [makeTripForDate()]),
            {
              ...makePattern('ROUTE:1:1:01', 1, 'Origin'),
              activeDates: [{ serviceId: 'future-service', day: [futureDate] }],
            },
          ],
        }}
      />,
      { config: baseConfig, match: baseMatch },
    );
    fireEvent.click(container.querySelector('.route-pattern-swap-button'));
    expect(selectedCode).toBe('ROUTE:1:1:01');
  });

  it('should prefer a current pattern when the selected pattern is current', () => {
    const futureDate = DateTime.now().plus({ days: 8 }).toFormat('yyyyLLdd');
    let selectedCode;
    const { container } = renderWithProviders(
      <RoutePatternSelectContainer
        {...baseProps}
        onSelectChange={code => {
          selectedCode = code;
        }}
        route={{
          shortName: '1',
          mode: 'BUS',
          gtfsId: 'ROUTE:1',
          patterns: [
            makePattern('ROUTE:1:0:01', 0, 'Destination', [makeTripForDate()]),
            makePattern('ROUTE:1:1:02', 1, 'Current', [makeTripForDate()]),
            {
              ...makePattern('ROUTE:1:1:01', 1, 'Future'),
              activeDates: [{ serviceId: 'future-service', day: [futureDate] }],
            },
          ],
        }}
      />,
      { config: baseConfig, match: baseMatch },
    );
    fireEvent.click(container.querySelector('.route-pattern-swap-button'));
    expect(selectedCode).toBe('ROUTE:1:1:02');
  });

  it('should not swap to a special route', () => {
    let selectedCode;
    const { container } = renderWithProviders(
      <RoutePatternSelectContainer
        {...baseProps}
        onSelectChange={code => {
          selectedCode = code;
        }}
        route={{
          shortName: '1',
          mode: 'BUS',
          gtfsId: 'ROUTE:1',
          patterns: [
            makePattern('ROUTE:1:0:01', 0, 'Destination', [makeTripForDate()]),
            makePattern('ROUTE:1:1:01', 1, 'Origin', [makeTripForDate()]),
            makePattern('ROUTE:1:1:02', 1, 'Special', [makeTripForDate()]),
          ],
        }}
      />,
      { config: baseConfig, match: baseMatch },
    );
    fireEvent.click(container.querySelector('.route-pattern-swap-button'));
    expect(selectedCode).toBe('ROUTE:1:1:01');
  });

  it('should find the opposite future direction after same-direction patterns', () => {
    const futureDate = DateTime.now().plus({ days: 8 }).toFormat('yyyyLLdd');
    const future = (code, directionId) => ({
      ...makePattern(code, directionId, 'Future'),
      activeDates: [{ serviceId: 'future-service', day: [futureDate] }],
    });
    let selectedCode;
    const { container } = renderWithProviders(
      <RoutePatternSelectContainer
        {...baseProps}
        onSelectChange={code => {
          selectedCode = code;
        }}
        route={{
          shortName: '1',
          mode: 'BUS',
          gtfsId: 'ROUTE:1',
          patterns: [
            makePattern('ROUTE:1:0:01', 0, 'Destination', [makeTripForDate()]),
            future('ROUTE:1:0:02', 0),
            future('ROUTE:1:0:03', 0),
            future('ROUTE:1:1:01', 1),
          ],
        }}
      />,
      { config: baseConfig, match: baseMatch },
    );
    fireEvent.click(container.querySelector('.route-pattern-swap-button'));
    expect(selectedCode).toBe('ROUTE:1:1:01');
  });

  it('should swap when both directions are future patterns', () => {
    const futureDate = DateTime.now().plus({ days: 8 }).toFormat('yyyyLLdd');
    const future = (code, dir) => ({
      ...makePattern(code, dir, 'Future'),
      activeDates: [{ serviceId: 'future-service', day: [futureDate] }],
    });
    const { container } = renderWithProviders(
      <RoutePatternSelectContainer
        {...baseProps}
        route={{
          shortName: '1',
          mode: 'BUS',
          gtfsId: 'ROUTE:1',
          patterns: [future('ROUTE:1:0:01', 0), future('ROUTE:1:1:01', 1)],
        }}
      />,
      { config: baseConfig, match: baseMatch },
    );
    expect(container.querySelector('.route-pattern-swap-button')).not.toBeNull();
  });

  it('should prefer a future pattern when the selected pattern is future', () => {
    const futureDate = DateTime.now().plus({ days: 8 }).toFormat('yyyyLLdd');
    let selectedCode;
    const { container } = renderWithProviders(
      <RoutePatternSelectContainer
        {...baseProps}
        onSelectChange={code => {
          selectedCode = code;
        }}
        route={{
          shortName: '1',
          mode: 'BUS',
          gtfsId: 'ROUTE:1',
          patterns: [
            makePattern('ROUTE:1:1:01', 1, 'Current', [makeTripForDate()]),
            {
              ...makePattern('ROUTE:1:0:01', 0, 'Selected future'),
              activeDates: [{ serviceId: 'future-service', day: [futureDate] }],
            },
            {
              ...makePattern('ROUTE:1:1:02', 1, 'Future'),
              activeDates: [{ serviceId: 'future-service', day: [futureDate] }],
            },
          ],
        }}
      />,
      { config: baseConfig, match: baseMatch },
    );
    fireEvent.click(container.querySelector('.route-pattern-swap-button'));
    expect(selectedCode).toBe('ROUTE:1:1:02');
  });

  it('should select the other pattern when the swap button is clicked', () => {
    let selectedCode;
    const { container } = renderWithProviders(
      <RoutePatternSelectContainer
        {...baseProps}
        onSelectChange={code => {
          selectedCode = code;
        }}
        route={makeTwoDirectionRoute()}
      />,
      { config: baseConfig, match: baseMatch },
    );
    fireEvent.click(container.querySelector('.route-pattern-swap-button'));
    expect(selectedCode).toBe('ROUTE:1:1:01');
  });

  it('should render no content when there are no patterns', () => {
    const { container } = renderWithProviders(
      <RoutePatternSelectContainer
        {...baseProps}
        route={{ shortName: '1', mode: 'BUS', gtfsId: 'ROUTE:1', patterns: [] }}
      />,
      { config: baseConfig, match: baseMatch },
    );
    expect(container.innerHTML).toBe('');
  });

  it('should redirect when the URL pattern is not available', () => {
    let replacedUrl;
    const match = {
      ...mockMatch,
      params: { patternId: 'ROUTE:1:missing' },
      router: {
        ...mockRouter,
        replace: url => {
          replacedUrl = url;
        },
      },
    };
    renderWithProviders(
      <RoutePatternSelectContainer {...baseProps} route={makeTwoDirectionRoute()} />,
      { config: baseConfig, match, router: match.router },
    );
    expect(replacedUrl).toBe(routePagePath('ROUTE:1', PREFIX_STOPS, 'ROUTE:1:0:01'));
  });

  it('should not redirect when the URL pattern is valid', () => {
    let replacedUrl;
    const match = {
      ...mockMatch,
      params: { patternId: 'ROUTE:1:0:01' },
      router: {
        ...mockRouter,
        replace: url => {
          replacedUrl = url;
        },
      },
    };
    renderWithProviders(
      <RoutePatternSelectContainer {...baseProps} route={makeTwoDirectionRoute()} />,
      { config: baseConfig, match, router: match.router },
    );
    expect(replacedUrl).toBeUndefined();
  });

  it('should render a toggle button for single pattern without swap', () => {
    const { container } = renderWithProviders(
      <RoutePatternSelectContainer
        {...baseProps}
        route={{
          shortName: '1',
          mode: 'BUS',
          gtfsId: 'ROUTE:1',
          patterns: [makePattern('ROUTE:1:0:01', 0, 'Destination', [makeTripForDate()])],
        }}
      />,
      { config: baseConfig, match: baseMatch },
    );
    expect(container.innerHTML).not.toBe('');
    expect(container.querySelector('.route-pattern-swap-button')).toBeNull();
  });

  it('should not swap when directions are unknown', () => {
    const { container } = renderWithProviders(
      <RoutePatternSelectContainer
        {...baseProps}
        route={{
          shortName: '1',
          mode: 'BUS',
          gtfsId: 'ROUTE:1',
          patterns: [
            makePattern('ROUTE:1:0:01', null, 'Destination', [makeTripForDate()]),
            makePattern('ROUTE:1:1:01', 1, 'Origin', [makeTripForDate()]),
          ],
        }}
      />,
      { config: baseConfig, match: baseMatch },
    );
    expect(container.querySelector('.route-pattern-swap-button')).toBeNull();
  });

  it('should not call onSelectChange for single pattern', () => {
    let callCount = 0;
    renderWithProviders(
      <RoutePatternSelectContainer
        {...baseProps}
        onSelectChange={() => {
          callCount += 1;
        }}
        route={{
          shortName: '1',
          mode: 'BUS',
          gtfsId: 'ROUTE:1',
          patterns: [makePattern('ROUTE:1:0:01', 0, 'Destination', [makeTripForDate()])],
        }}
      />,
      { config: baseConfig, match: baseMatch },
    );
    expect(callCount).toBe(0);
  });

  it('should render without swap button when there are three patterns', () => {
    const { container } = renderWithProviders(
      <RoutePatternSelectContainer
        {...baseProps}
        route={{
          shortName: '1',
          mode: 'BUS',
          gtfsId: 'ROUTE:1',
          patterns: [
            makePattern('ROUTE:1:0:01', 0, 'Destination', [makeTripForDate()]),
            makePattern('ROUTE:1:0:02', 0, 'Via Downtown', [makeTripForDate()]),
            makePattern('ROUTE:1:0:03', 0, 'Via Parks', [makeTripForDate()]),
          ],
        }}
      />,
      { config: baseConfig, match: baseMatch },
    );
    expect(container.innerHTML).not.toBe('');
    expect(container.querySelector('.route-pattern-swap-button')).toBeNull();
  });

  it.each([-1, 0])(
    'should group patterns with directionId %s into one main and one special route',
    directionId => {
      const patterns = [
        makePattern('ROUTE:1:0:01', directionId, 'Destination', [makeTripForDate()]),
        makePattern('ROUTE:1:0:02', directionId, 'Variant', [makeTripForDate()]),
      ];
      const { container } = renderWithProviders(
        <RoutePatternSelectContainer
          {...baseProps}
          route={{ shortName: '1', mode: 'BUS', gtfsId: 'ROUTE:1', patterns }}
        />,
        { config: baseConfig, match: baseMatch },
      );
      const sections = Array.from(container.querySelectorAll('.section-container'));

      expect(sections).toHaveLength(2);
      expect(sections[0].querySelector('.section-title').textContent).toBe('Directions');
      expect(sections[0].querySelectorAll('.suggestion')).toHaveLength(1);
      expect(sections[1].querySelector('.section-title').textContent).toBe('Other routes');
      expect(sections[1].querySelectorAll('.suggestion')).toHaveLength(1);
      expect(container.querySelector('.route-pattern-swap-button')).toBeNull();
    },
  );
});
