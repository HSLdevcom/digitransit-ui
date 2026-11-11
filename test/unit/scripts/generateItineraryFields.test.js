import { buildSchema, parse } from 'graphql';
import { compileSharedItineraryFields } from '../../../scripts/build/generateItineraryFields';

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
      time: 'string',
      duration: 'number',
      legs: [
        {
          mode: 'string',
          realTime: 'boolean',
          departure: 'string',
          time: 'number',
          from: {
            __typename: 'string',
            code: 'string',
            lat: 'number',
            name: 'string',
          },
        },
      ],
    });
  });

  it('ignores unrelated fragments', () => {
    expect(
      compile(`
        fragment Shared on Itinerary { duration }
        fragment Unrelated on Leg { unsupported }
      `),
    ).toEqual({ duration: 'number' });
  });

  it.each([
    ['unknown field', 'fragment Shared on Itinerary { missing }', /missing/],
    [
      'missing spread',
      'fragment Shared on Itinerary { ...Missing }',
      /Missing fragment: Missing/,
    ],
    [
      'cyclic spread',
      'fragment Shared on Itinerary { ...Shared }',
      /Cannot spread fragment/,
    ],
    [
      'unmapped scalar',
      'fragment Shared on Itinerary { legs { unsupported } }',
      /Unsupported shared itinerary scalar: Unsupported/,
    ],
  ])('fails explicitly for an %s', (_name, source, error) => {
    expect(() => compile(source)).toThrow(error);
  });
});
