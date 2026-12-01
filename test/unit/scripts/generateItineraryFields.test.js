import { buildSchema, parse } from 'graphql';
import generatedFields from '../../../src/shared/utils/__generated__/itineraryFields.json' with { type: 'json' };
import {
  compileSharedItineraryFields,
  getSharedItineraryFields,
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
