import {
  filterAndSortAlerts,
  filterCanceledModes,
  filterCanceledRoutes,
} from '../../../../../../src/client/component/trafficnow/filters/filterUtils';

const NOW_MS = 1_000_000;

const makeAlert = (overrides = {}) => ({
  __typename: 'Alert',
  alertEffect: 'DELAY',
  entities: [{ gtfsId: 'HSL:1', vehicleMode: 'BUS' }],
  effectiveStartDate: 500, // seconds — before now (1000 s)
  effectiveEndDate: 2000, // seconds — after now (1000 s)
  ...overrides,
});

// Base filters: no filtering beyond the mandatory pastFilter/noEffectFilter.
const defaultFilters = {
  now: NOW_MS,
  noEffect: 'NO_EFFECT',
  validityPeriod: undefined,
  vehicleModes: [],
};

describe('filterAndSortAlerts', () => {
  beforeEach(() => {
    vi.spyOn(Date, 'now').mockReturnValue(NOW_MS);
  });

  describe('pastFilter — removes alerts whose end time has passed', () => {
    it('includes an alert when selectedFilters.now < effectiveEndDate * 1000', () => {
      const alert = makeAlert({ effectiveEndDate: 2000 }); // 2_000_000 ms
      const result = filterAndSortAlerts([alert], { ...defaultFilters, now: 1_000_000 });
      expect(result).toEqual(expect.arrayContaining([alert]));
    });

    it('excludes an alert when selectedFilters.now >= effectiveEndDate * 1000', () => {
      const alert = makeAlert({ effectiveEndDate: 500 }); // 500_000 ms
      const result = filterAndSortAlerts([alert], { ...defaultFilters, now: 1_000_000 });
      expect(result).toEqual(expect.not.arrayContaining([alert]));
    });
  });

  describe('canceled route filters', () => {
    const routes = [
      { route: { gtfsId: 'HSL:1' } },
      { route: { gtfsId: 'HSL:2' } },
      { route: { gtfsId: 'MATKA:3' } },
    ];

    it('keeps only the route selected by the entity filter', () => {
      expect(filterCanceledRoutes(routes, { entity: { gtfsId: 'HSL:2' } })).toEqual([routes[1]]);
    });

    it('keeps only favourite routes', () => {
      expect(filterCanceledRoutes(routes, { favourites: new Set(['HSL:2']) })).toEqual([routes[1]]);
    });

    it('applies configured and selected feed filters', () => {
      expect(filterCanceledRoutes(routes, { selectedFeeds: ['MATKA'] }, ['HSL', 'MATKA'])).toEqual([
        routes[2],
      ]);
      expect(filterCanceledRoutes(routes, {}, ['HSL'])).toEqual(routes.slice(0, 2));
    });

    it('removes unmatched routes from modes while retaining matching modes', () => {
      expect(
        filterCanceledModes(
          [
            { key: 'bus', routes },
            { key: 'tram', routes: [routes[0]] },
          ],
          { entity: { gtfsId: 'HSL:2' } },
        ),
      ).toEqual([{ key: 'bus', routes: [routes[1]] }]);
    });

    it('requires a route to match every active filter', () => {
      expect(
        filterCanceledRoutes(
          routes,
          {
            entity: { gtfsId: 'HSL:2' },
            favourites: new Set(['HSL:1', 'HSL:2']),
            selectedFeeds: ['HSL'],
          },
          ['HSL'],
        ),
      ).toEqual([routes[1]]);
    });
  });

  describe('noEffectFilter — removes alerts with the designated no-effect alertEffect', () => {
    it('excludes an alert whose alertEffect equals noEffect', () => {
      const alert = makeAlert({ alertEffect: 'NO_EFFECT' });
      const result = filterAndSortAlerts([alert], defaultFilters);
      expect(result).toHaveLength(0);
    });

    it('includes an alert whose alertEffect differs from noEffect', () => {
      const alert = makeAlert({ alertEffect: 'DELAY' });
      const result = filterAndSortAlerts([alert], defaultFilters);
      expect(result).toEqual(expect.arrayContaining([alert]));
    });
  });

  describe('validityPeriodFilter', () => {
    it('includes all alerts when validityPeriod is unset', () => {
      const alert = makeAlert({ effectiveStartDate: 500, effectiveEndDate: 2000 });
      const result = filterAndSortAlerts([alert], { ...defaultFilters, validityPeriod: undefined });
      expect(result).toEqual(expect.arrayContaining([alert]));
    });

    it('includes an active alert when validityPeriod is VALID', () => {
      const alert = makeAlert({ effectiveStartDate: 500, effectiveEndDate: 2000 });
      const result = filterAndSortAlerts([alert], { ...defaultFilters, validityPeriod: 'VALID' });
      expect(result).toEqual(expect.arrayContaining([alert]));
    });

    it('includes an alert starting exactly now when validityPeriod is VALID', () => {
      const alert = makeAlert({ effectiveStartDate: 1000, effectiveEndDate: 2000 });
      const result = filterAndSortAlerts([alert], { ...defaultFilters, validityPeriod: 'VALID' });
      expect(result).toEqual(expect.arrayContaining([alert]));
    });

    it('excludes a future alert when validityPeriod is VALID', () => {
      const alert = makeAlert({ effectiveStartDate: 2000, effectiveEndDate: 5000 });
      const result = filterAndSortAlerts([alert], { ...defaultFilters, validityPeriod: 'VALID' });
      expect(result).toHaveLength(0);
    });

    it('excludes an already-ended alert when validityPeriod is VALID', () => {
      const alert = makeAlert({ effectiveStartDate: 100, effectiveEndDate: 500 });
      const result = filterAndSortAlerts([alert], {
        ...defaultFilters,
        now: 100,
        validityPeriod: 'VALID',
      });
      expect(result).toHaveLength(0);
    });

    it('includes a future alert when validityPeriod is UPCOMING', () => {
      const alert = makeAlert({ effectiveStartDate: 2000, effectiveEndDate: 5000 });
      const result = filterAndSortAlerts([alert], {
        ...defaultFilters,
        validityPeriod: 'UPCOMING',
      });
      expect(result).toEqual(expect.arrayContaining([alert]));
    });

    it('excludes an active alert when validityPeriod is UPCOMING', () => {
      const alert = makeAlert({ effectiveStartDate: 500, effectiveEndDate: 2000 });
      const result = filterAndSortAlerts([alert], {
        ...defaultFilters,
        validityPeriod: 'UPCOMING',
      });
      expect(result).toHaveLength(0);
    });

    it('excludes an alert with no effectiveStartDate when validityPeriod is UPCOMING', () => {
      const alert = makeAlert({ effectiveStartDate: 0 });
      const result = filterAndSortAlerts([alert], {
        ...defaultFilters,
        validityPeriod: 'UPCOMING',
      });
      expect(result).toHaveLength(0);
    });
  });

  describe('vehicleModesFilter', () => {
    it('includes all alerts when vehicleModes is empty', () => {
      const alert = makeAlert({ entities: [{ vehicleMode: 'BUS' }] });
      const result = filterAndSortAlerts([alert], { ...defaultFilters, vehicleModes: [] });
      expect(result).toEqual(expect.arrayContaining([alert]));
    });

    it('includes an alert when a Stop entity vehicleMode matches a selected mode', () => {
      const alert = makeAlert({ entities: [{ vehicleMode: 'BUS' }] });
      const result = filterAndSortAlerts([alert], { ...defaultFilters, vehicleModes: ['BUS'] });
      expect(result).toEqual(expect.arrayContaining([alert]));
    });

    it('includes an alert when a Route entity mode matches a selected mode', () => {
      const alert = makeAlert({ entities: [{ mode: 'TRAM' }] });
      const result = filterAndSortAlerts([alert], { ...defaultFilters, vehicleModes: ['TRAM'] });
      expect(result).toEqual(expect.arrayContaining([alert]));
    });

    it('includes an alert when a StopOnRoute entity route.mode matches a selected mode', () => {
      const alert = makeAlert({ entities: [{ route: { mode: 'RAIL' } }] });
      const result = filterAndSortAlerts([alert], { ...defaultFilters, vehicleModes: ['RAIL'] });
      expect(result).toEqual(expect.arrayContaining([alert]));
    });

    it('excludes an alert when no entity matches any of the selected modes', () => {
      const alert = makeAlert({ entities: [{ vehicleMode: 'BUS' }] });
      const result = filterAndSortAlerts([alert], { ...defaultFilters, vehicleModes: ['TRAM'] });
      expect(result).toHaveLength(0);
    });

    it.each([
      ['bus', 'BUS'],
      ['BUS', 'bus'],
    ])('is case-insensitive when comparing modes (%s vs %s)', (entityMode, selectedMode) => {
      const alert = makeAlert({ entities: [{ vehicleMode: entityMode }] });
      const result = filterAndSortAlerts([alert], {
        ...defaultFilters,
        vehicleModes: [selectedMode],
      });
      expect(result).toEqual(expect.arrayContaining([alert]));
    });
  });

  describe('entityFilter', () => {
    it('includes all alerts when no entity filter is set', () => {
      const alert = makeAlert({ entities: [{ gtfsId: 'HSL:1' }] });
      const result = filterAndSortAlerts([alert], defaultFilters);
      expect(result).toEqual(expect.arrayContaining([alert]));
    });

    it('includes an alert when one of its entities matches the filter entity gtfsId', () => {
      const alert = makeAlert({ entities: [{ gtfsId: 'HSL:2' }, { gtfsId: 'HSL:1' }] });
      const result = filterAndSortAlerts([alert], {
        ...defaultFilters,
        entity: { gtfsId: 'HSL:1' },
      });
      expect(result).toEqual(expect.arrayContaining([alert]));
    });

    it('excludes an alert when none of its entities match the filter entity gtfsId', () => {
      const alert = makeAlert({ entities: [{ gtfsId: 'HSL:2' }] });
      const result = filterAndSortAlerts([alert], {
        ...defaultFilters,
        entity: { gtfsId: 'HSL:1' },
      });
      expect(result).toHaveLength(0);
    });
  });

  describe('favouriteFilter', () => {
    it('includes all alerts when no favourites filter is set', () => {
      const alert = makeAlert({ entities: [{ gtfsId: 'HSL:1' }] });
      const result = filterAndSortAlerts([alert], defaultFilters);
      expect(result).toEqual(expect.arrayContaining([alert]));
    });

    it('includes an alert when an entity gtfsId is in the favourites Set', () => {
      const alert = makeAlert({ entities: [{ gtfsId: 'HSL:1' }, { gtfsId: 'HSL:2' }] });
      const result = filterAndSortAlerts([alert], {
        ...defaultFilters,
        favourites: new Set(['HSL:2', 'HSL:3']),
      });
      expect(result).toEqual(expect.arrayContaining([alert]));
    });

    it('excludes an alert when no entity gtfsId is in the favourites Set', () => {
      const alert = makeAlert({ entities: [{ gtfsId: 'HSL:2' }] });
      const result = filterAndSortAlerts([alert], {
        ...defaultFilters,
        favourites: new Set(['HSL:1']),
      });
      expect(result).toHaveLength(0);
    });
  });

  describe('cancellationsFilter', () => {
    it('includes non-Alert items when the cancellations filter is set', () => {
      const item = makeAlert({ __typename: 'CanceledTrip' });
      const result = filterAndSortAlerts([item], { ...defaultFilters, cancellations: true });
      expect(result).toEqual(expect.arrayContaining([item]));
    });

    it('excludes Alert type items when the cancellations filter is set', () => {
      const alert = makeAlert({ __typename: 'Alert' });
      const result = filterAndSortAlerts([alert], { ...defaultFilters, cancellations: true });
      expect(result).toHaveLength(0);
    });

    it('includes Alert type items when the cancellations filter is not set', () => {
      const alert = makeAlert({ __typename: 'Alert' });
      const result = filterAndSortAlerts([alert], defaultFilters);
      expect(result).toEqual(expect.arrayContaining([alert]));
    });
  });

  describe('Sorting', () => {
    it('groups Active by severity, newest first within each group', () => {
      const alerts = [
        makeAlert({ effectiveStartDate: 100, alertSeverityLevel: 'INFO' }),
        makeAlert({ effectiveStartDate: 200, alertSeverityLevel: 'SEVERE' }),
        makeAlert({ effectiveStartDate: 300, alertSeverityLevel: 'WARNING' }),
        makeAlert({ effectiveStartDate: 400, alertSeverityLevel: 'INFO' }),
        makeAlert({ effectiveStartDate: 50, alertSeverityLevel: 'SEVERE' }),
      ];
      const result = filterAndSortAlerts(alerts, { ...defaultFilters, validityPeriod: 'VALID' });
      expect(result.map(a => a.effectiveStartDate)).toEqual([200, 50, 300, 400, 100]);
    });

    it('sorts Upcoming by soonest start first ignoring severity', () => {
      const alerts = [
        makeAlert({ effectiveStartDate: 1100, effectiveEndDate: 3000, alertSeverityLevel: 'INFO' }),
        makeAlert({
          effectiveStartDate: 1300,
          effectiveEndDate: 3000,
          alertSeverityLevel: 'SEVERE',
        }),
        makeAlert({
          effectiveStartDate: 1500,
          effectiveEndDate: 3000,
          alertSeverityLevel: 'WARNING',
        }),
      ];
      const result = filterAndSortAlerts(alerts, { ...defaultFilters, validityPeriod: 'UPCOMING' });
      expect(result.map(a => a.effectiveStartDate)).toEqual([1100, 1300, 1500]);
    });
  });
});
