import path from 'node:path';
import { buildSchema, parse } from 'graphql';
import generatedFields from '../../../src/shared/utils/__generated__/itineraryFields.json' with { type: 'json' };
import {
  collectSharedFragments,
  compileSharedItineraryFields,
  getSharedItineraryFields,
  watchItineraryFields,
} from '../../../scripts/build/generateItineraryFields.js';

const schema = buildSchema(`
  scalar OffsetDateTime
  scalar Unsupported
  enum Mode { WALK BUS }
  interface Place { name: String }
  type Stop implements Place { name: String code: ID }
  type Coordinate implements Place { name: String lat: Float }
  type Leg {
    mode: Mode!
    realTime: Boolean
    start: OffsetDateTime
    from: Place
    time: Int
    unsupported: Unsupported
  }
  type Itinerary { duration: Float legs: [Leg!]! time: String }
  type Query { itinerary: Itinerary }
`);

function compile(source) {
  return compileSharedItineraryFields(schema, parse(source), 'Shared');
}

describe('shared itinerary field generation', () => {
  it('covers the fields selected by the shared itinerary fragments', () => {
    expect(generatedFields).toEqual(getSharedItineraryFields());
  });

  describe('shared itinerary field watcher', () => {
    const rootFile = '/virtual/client/queries/Shared.js';
    const primaryFile = '/virtual/client/queries/Primary.js';
    const secondaryFile = '/virtual/client/fragments/Secondary.jsx';
    const addedFile = '/virtual/client/added/Added.js';
    const schemaFile = '/virtual/schema/schema.graphql';
    const sources = new Map([
      ['Shared', rootFile],
      ['Primary', primaryFile],
      ['Secondary', secondaryFile],
      ['Added', addedFile],
    ]);
    const original = `
      fragment Shared on Itinerary { legs { ...Primary } }
      fragment Primary on Leg { mode ...Secondary }
      fragment Secondary on Leg { time }
    `;
    let source;
    let build;
    let write;
    let onError;
    let onRebuild;
    let watchers;
    let stop;

    function emit(file, event = 'change') {
      watchers.get(path.dirname(file)).callback(event, path.basename(file));
    }

    beforeEach(() => {
      vi.useFakeTimers();
      source = original;
      let previous;
      write = vi.fn();
      onError = vi.fn();
      onRebuild = vi.fn();
      watchers = new Map();
      build = vi.fn(() => {
        const document = parse(source);
        const fragments = collectSharedFragments(document, 'Shared');
        const serialized = JSON.stringify(compileSharedItineraryFields(schema, document, 'Shared'));
        if (serialized !== previous) {
          write(serialized);
          previous = serialized;
        }
        return [...fragments.keys()].map(name => sources.get(name));
      });
      const watch = vi.fn((directory, callback) => {
        const watcher = { callback, close: vi.fn(() => watchers.delete(directory)) };
        watchers.set(directory, watcher);
        return watcher;
      });
      stop = watchItineraryFields({ build, watch, schema: schemaFile, onError, onRebuild });
    });

    afterEach(() => {
      stop();
      vi.useRealTimers();
    });

    it('ignores unrelated files before rebuilding or scanning', () => {
      [
        '/virtual/client/queries/styles.scss',
        '/virtual/client/queries/fi.js',
        '/virtual/client/queries/Other.jsx',
        '/virtual/client/queries/PlannerQuery.js',
        '/virtual/client/queries/__generated__/Shared.graphql.js',
        '/virtual/schema/other.graphql',
      ].forEach(file => {
        watchers
          .get(path.dirname(rootFile))
          .callback('change', path.relative(path.dirname(rootFile), file));
      });
      watchers.get(path.dirname(schemaFile)).callback('change', 'other.graphql');
      vi.runAllTimers();

      expect(watchers.has('/virtual/client/styles')).toBe(false);
      expect(build).toHaveBeenCalledOnce();
      expect(write).toHaveBeenCalledOnce();
      expect(onRebuild).not.toHaveBeenCalled();
      expect(onError).not.toHaveBeenCalled();
    });

    it('debounces selected files and observes repeated rename saves', () => {
      emit(rootFile);
      emit(secondaryFile);
      emit(schemaFile);
      vi.advanceTimersByTime(100);
      expect(build).toHaveBeenCalledTimes(2);
      expect(write).toHaveBeenCalledOnce();

      emit(primaryFile, 'rename');
      vi.advanceTimersByTime(100);
      emit(primaryFile);
      vi.advanceTimersByTime(100);
      expect(build).toHaveBeenCalledTimes(4);
      expect(onRebuild).toHaveBeenCalledTimes(3);
      expect(write).toHaveBeenCalledOnce();
    });

    it('updates watched files and closes obsolete directories when spreads change', () => {
      source = original.replace('mode ...Secondary', 'mode ...Secondary ...Added');
      source += '\nfragment Added on Leg { start }';
      emit(rootFile);
      vi.advanceTimersByTime(100);
      expect(watchers.has(path.dirname(addedFile))).toBe(true);

      emit(addedFile);
      vi.advanceTimersByTime(100);
      expect(build).toHaveBeenCalledTimes(3);

      const addedWatcher = watchers.get(path.dirname(addedFile));
      source = original;
      emit(rootFile);
      vi.advanceTimersByTime(100);
      expect(addedWatcher.close).toHaveBeenCalledOnce();
      expect(watchers.has(path.dirname(addedFile))).toBe(false);
      expect(onError).not.toHaveBeenCalled();
    });

    it('reports a missing selected fragment and recovers on restoration', () => {
      source = original.replace('fragment Secondary on Leg { time }', '');
      emit(secondaryFile, 'rename');
      vi.advanceTimersByTime(100);
      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Missing fragment: Secondary' }),
      );
      expect(write).toHaveBeenCalledOnce();

      source = original;
      emit(secondaryFile, 'rename');
      vi.advanceTimersByTime(100);
      expect(build).toHaveBeenCalledTimes(3);
      expect(onRebuild).toHaveBeenCalledOnce();
      expect(write).toHaveBeenCalledOnce();
    });

    it('reports missing filenames and clears pending work on shutdown', () => {
      watchers.get(path.dirname(rootFile)).callback('change', null);
      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({ message: expect.stringContaining('did not provide a filename') }),
      );
      emit(rootFile);
      const activeWatchers = [...watchers.values()];
      stop();
      vi.runAllTimers();
      expect(build).toHaveBeenCalledOnce();
      activeWatchers.forEach(watcher => expect(watcher.close).toHaveBeenCalledOnce());
    });
  });

  it('resolves spreads, aliases, lists, enums and inline fragments', () => {
    expect(
      compile(`
        fragment Shared on Itinerary {
          time
          duration
          legs {
            mode
            realTime
            departure: start
            time
            ...Places
            from { name }
          }
        }
        fragment Places on Leg {
          from {
            ... on Stop { code }
            ... on Coordinate { lat }
          }
        }
      `),
    ).toEqual({
      type: 'object',
      nullable: false,
      fields: {
        time: { type: 'string', nullable: true },
        duration: { type: 'number', nullable: true },
        legs: {
          type: 'array',
          nullable: false,
          items: {
            type: 'object',
            nullable: false,
            fields: {
              mode: { type: 'string', nullable: false },
              departure: { type: 'string', nullable: true },
              time: { type: 'number', nullable: true },
              from: {
                type: 'object',
                nullable: true,
                fields: {
                  __typename: { type: 'string', nullable: false },
                  code: { type: 'string', nullable: true, types: ['Stop'] },
                  lat: { type: 'number', nullable: true, types: ['Coordinate'] },
                  name: { type: 'string', nullable: true },
                },
                possibleTypes: ['Stop', 'Coordinate'],
              },
            },
          },
        },
      },
    });
  });

  it('excludes live fields even when aliased', () => {
    const descriptor = compile(`
      fragment Shared on Itinerary {
        legs { mode live: realTime realTime: time }
      }
    `);
    expect(descriptor.fields.legs.items.fields).toEqual({
      mode: { type: 'string', nullable: false },
    });
  });

  it('ignores unrelated fragments', () => {
    expect(
      compile(`
        fragment Shared on Itinerary { duration }
        fragment Unrelated on Leg { unsupported }
      `),
    ).toEqual({
      type: 'object',
      nullable: false,
      fields: { duration: { type: 'number', nullable: true } },
    });
  });

  it.each([
    ['unknown field', 'fragment Shared on Itinerary { missing }', /missing/],
    ['missing spread', 'fragment Shared on Itinerary { ...Missing }', /Missing fragment: Missing/],
    ['cyclic spread', 'fragment Shared on Itinerary { ...Shared }', /Cannot spread fragment/],
    [
      'unmapped scalar',
      'fragment Shared on Itinerary { legs { unsupported } }',
      /Unsupported shared itinerary scalar: Unsupported/,
    ],
  ])('fails explicitly for an %s', (_name, source, error) => {
    expect(() => compile(source)).toThrow(error);
  });
});
