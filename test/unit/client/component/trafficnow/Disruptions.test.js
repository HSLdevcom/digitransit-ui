import {
  buildAlertsFingerprint,
  getCanceledModes,
  paginateResults,
} from '../../../../../src/client/component/trafficnow/Disruptions';

const makeAlert = (id, start, end, severity) => ({
  id,
  effectiveStartDate: start,
  effectiveEndDate: end,
  alertSeverityLevel: severity,
});

const makeRouteSummary = gtfsId => ({
  route: { gtfsId, shortName: gtfsId, id: gtfsId, mode: 'BUS' },
  cancellationCount: 1,
  patterns: [],
});

describe('buildAlertsFingerprint', () => {
  it('returns an empty string for an empty alert list', () => {
    expect(buildAlertsFingerprint([])).toBe('');
  });

  it('produces the same fingerprint regardless of input order', () => {
    const a = makeAlert('a1', 1000, 2000, 'WARNING');
    const b = makeAlert('a2', 1001, 2001, 'SEVERE');
    expect(buildAlertsFingerprint([a, b])).toBe(buildAlertsFingerprint([b, a]));
  });

  it('produces a different fingerprint when an alert is added', () => {
    const a = makeAlert('a1', 1000, 2000, 'WARNING');
    const b = makeAlert('a2', 1001, 2001, 'SEVERE');
    expect(buildAlertsFingerprint([a])).not.toBe(buildAlertsFingerprint([a, b]));
  });

  it('produces a different fingerprint when severity changes', () => {
    const before = makeAlert('a1', 1000, 2000, 'WARNING');
    const after = makeAlert('a1', 1000, 2000, 'SEVERE');
    expect(buildAlertsFingerprint([before])).not.toBe(buildAlertsFingerprint([after]));
  });

  it('produces a different fingerprint when effective dates change', () => {
    const before = makeAlert('a1', 1000, 2000, 'WARNING');
    const after = makeAlert('a1', 1000, 3000, 'WARNING');
    expect(buildAlertsFingerprint([before])).not.toBe(buildAlertsFingerprint([after]));
  });
});

describe('getCanceledModes', () => {
  it('filters canceled trip routes by configured feed ids', () => {
    const canceledModes = getCanceledModes(
      { bus: { routes: [makeRouteSummary('HSL:1001'), makeRouteSummary('MATKA:2001')] } },
      ['HSL'],
    );

    expect(canceledModes).toEqual([{ key: 'bus', routes: [makeRouteSummary('HSL:1001')] }]);
  });

  it('omits cancellation modes when all routes are filtered out', () => {
    const canceledModes = getCanceledModes({ bus: { routes: [makeRouteSummary('MATKA:2001')] } }, [
      'HSL',
    ]);

    expect(canceledModes).toEqual([]);
  });

  it('applies entity filters when creating cancellation modes', () => {
    const canceledModes = getCanceledModes(
      { bus: { routes: [makeRouteSummary('HSL:1001'), makeRouteSummary('HSL:1002')] } },
      ['HSL'],
      { entity: { gtfsId: 'HSL:1002' } },
    );

    expect(canceledModes).toEqual([{ key: 'bus', routes: [makeRouteSummary('HSL:1002')] }]);
  });

  it('keeps modes with matching routes and drops modes without', () => {
    const canceledModes = getCanceledModes(
      {
        bus: { routes: [makeRouteSummary('HSL:1001')] },
        tram: { routes: [makeRouteSummary('MATKA:2001')] },
      },
      ['HSL'],
    );

    expect(canceledModes).toEqual([{ key: 'bus', routes: [makeRouteSummary('HSL:1001')] }]);
  });
});

describe('paginateResults', () => {
  it('counts cancellation modes and disruptions together', () => {
    const canceledModes = [{ key: 'bus' }];
    const disruptionCards = Array.from({ length: 8 }, (_, index) => ({ key: index }));

    const { totalPages, pageCanceledModes, pageDisruptionCards } = paginateResults(
      canceledModes,
      disruptionCards,
      1,
      8,
    );

    expect(totalPages).toBe(2);
    expect(pageCanceledModes).toEqual(canceledModes);
    expect(pageDisruptionCards).toEqual(disruptionCards.slice(0, 7));
  });

  it('continues disruption cards on the page after cancellation modes', () => {
    const canceledModes = [{ key: 'bus' }];
    const disruptionCards = Array.from({ length: 8 }, (_, index) => ({ key: index }));

    const { activePage, pageCanceledModes, pageDisruptionCards } = paginateResults(
      canceledModes,
      disruptionCards,
      2,
      8,
    );

    expect(activePage).toBe(2);
    expect(pageCanceledModes).toEqual([]);
    expect(pageDisruptionCards).toEqual(disruptionCards.slice(7));
  });

  it('paginates when cancellation modes are the only results', () => {
    const canceledModes = Array.from({ length: 9 }, (_, index) => ({ key: index }));

    const { totalPages, pageCanceledModes } = paginateResults(canceledModes, [], 2, 8);

    expect(totalPages).toBe(2);
    expect(pageCanceledModes).toEqual(canceledModes.slice(8));
  });
});
