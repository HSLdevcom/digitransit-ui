import { describe, it, expect } from 'vitest';
import { DateTime } from 'luxon';
import enrichPatterns from './index';

const DATE_FORMAT = 'yyyyLLdd';

describe('Testing @digitransit-util/digitransit-util-enrich-patterns module', () => {
  const nextFridaysAndSaturdays = [];
  nextFridaysAndSaturdays.push(
    JSON.parse(`{ "day": ["${DateTime.now().set({ weekday: 5 }).toFormat(DATE_FORMAT)}"] }`),
  );
  nextFridaysAndSaturdays.push(
    JSON.parse(`{ "day": ["${DateTime.now().set({ weekday: 6 }).toFormat(DATE_FORMAT)}"] }`),
  );
  nextFridaysAndSaturdays.push(
    JSON.parse(
      `{ "day": ["${DateTime.now()
        .set({ weekday: 5 + 7 })
        .toFormat(DATE_FORMAT)}"] }`,
    ),
  );
  nextFridaysAndSaturdays.push(
    JSON.parse(
      `{ "day": ["${DateTime.now()
        .set({ weekday: 6 + 7 })
        .toFormat(DATE_FORMAT)}"] }`,
    ),
  );
  nextFridaysAndSaturdays.push(
    JSON.parse(
      `{ "day": ["${DateTime.now()
        .set({ weekday: 5 + 14 })
        .toFormat(DATE_FORMAT)}"] }`,
    ),
  );
  nextFridaysAndSaturdays.push(
    JSON.parse(
      `{ "day": ["${DateTime.now()
        .set({ weekday: 6 + 14 })
        .toFormat(DATE_FORMAT)}"] }`,
    ),
  );

  const patterns = [
    {
      code: 'HSL:3002U:0:02',
      headsign: 'Kirkkonummi',
      stops: [{ name: 'Helsinki' }, { name: 'Kirkkonummi' }],
      tripsForDate: [],
      activeDates: nextFridaysAndSaturdays,
    },
  ];
  const retValue = enrichPatterns(patterns, true, 3);

  it('All added keys (rangeFollowingDays, dayDiff, dayString, allowedDiff, fromDate and untilDate) exists', () => {
    expect(retValue[0]).toBeTypeOf('object');
    expect(Object.keys(retValue[0])).toEqual(
      expect.arrayContaining([
        'activeDates',
        'allowedDiff',
        'code',
        'currentDate',
        'dayDiff',
        'dayString',
        'fromDate',
        'headsign',
        'lastRangeDate',
        'rangeFollowingDays',
        'stops',
        'tripsForDate',
        'untilDate',
      ]),
    );
  });

  it("Pattern`s dayString is 'pe-la'", () => {
    expect(retValue[0].dayString).toBe('pe-la');
  });

  it('sorts patterns by trip count', () => {
    const futureDates = Array.from({ length: 6 }, (_, index) => ({
      day: [DateTime.now().plus({ weeks: 1, days: index }).toFormat(DATE_FORMAT)],
    }));
    const sparse = { code: 'HSL:3002U:0:01', tripsForDate: [], activeDates: [futureDates[0]] };
    const frequent = { code: 'HSL:3002U:1:01', tripsForDate: [], activeDates: futureDates };

    const result = enrichPatterns([sparse, frequent], false, 30);

    expect(result.map(pattern => pattern.code)).toEqual([frequent.code, sparse.code]);
    expect(result.map(pattern => pattern.countTrips)).toEqual([6, 1]);
  });

  it('sorts current patterns by trips today before total trip count', () => {
    const today = DateTime.now().toFormat(DATE_FORMAT);
    const makeCurrentPattern = (code, tripCount, totalCount) => ({
      code,
      tripsForDate: Array.from({ length: tripCount }, () => ({ stoptimes: [{}] })),
      activeDates: Array.from({ length: totalCount }, () => ({ day: [today] })),
    });

    const result = enrichPatterns(
      [makeCurrentPattern('HSL:1:0:01', 2, 8), makeCurrentPattern('HSL:1:1:01', 4, 4)],
      false,
      30,
    );

    expect(result.map(pattern => pattern.code)).toEqual(['HSL:1:1:01', 'HSL:1:0:01']);
  });

  it('puts the two most frequent future directions before other variants', () => {
    const makeFuturePattern = (code, directionId, tripCount) =>
      JSON.parse(
        JSON.stringify({
          code,
          directionId,
          tripsForDate: [],
          activeDates: Array.from({ length: tripCount }, (_, index) => ({
            day: [DateTime.now().plus({ weeks: 1, days: index }).toFormat(DATE_FORMAT)],
          })),
        }),
      );

    const result = enrichPatterns(
      [
        makeFuturePattern('HSL:1:0:01', 0, 4),
        makeFuturePattern('HSL:1:0:02', 0, 3),
        makeFuturePattern('HSL:1:1:01', 1, 2),
      ],
      false,
      30,
    );

    expect(result.slice(0, 2).map(pattern => pattern.code)).toEqual(['HSL:1:0:01', 'HSL:1:1:01']);
  });

  it.each([[], null, undefined])('returns an empty array for missing patterns', value => {
    expect(enrichPatterns(value, false, 30)).toEqual([]);
  });
});
