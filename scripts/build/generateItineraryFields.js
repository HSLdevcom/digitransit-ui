import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSync, traverse } from '@babel/core';
import {
  buildSchema,
  isAbstractType,
  isCompositeType,
  isEnumType,
  isListType,
  isNonNullType,
  Kind,
  NoUnusedFragmentsRule,
  parse,
  specifiedRules,
  validate,
} from 'graphql';

const root = path.resolve(import.meta.dirname, '../..');
const output = path.join(
  root,
  'utils/client/__generated__/itineraryFields.json',
);
const scalarTypes = {
  Boolean: 'boolean',
  Float: 'number',
  Int: 'number',
  ID: 'string',
  String: 'string',
  CoordinateValue: 'number',
  Grams: 'number',
  Long: 'number',
  Duration: 'string',
  LocalDate: 'string',
  OffsetDateTime: 'string',
  Polyline: 'string',
};

function mergeFields(left, right) {
  if (left === undefined) {
    return right;
  }
  if (Array.isArray(left) && Array.isArray(right)) {
    return [mergeFields(left[0], right[0])];
  }
  if (
    left !== null &&
    right !== null &&
    typeof left === 'object' &&
    typeof right === 'object' &&
    !Array.isArray(left) &&
    !Array.isArray(right)
  ) {
    const merged = { ...left };
    Object.entries(right).forEach(([key, value]) => {
      merged[key] = mergeFields(merged[key], value);
    });
    return merged;
  }
  if (left !== right) {
    throw new Error('Conflicting shared itinerary field definitions');
  }
  return left;
}

/** Compile a fragment into nullable primitive, list and object descriptors. */
export function compileSharedItineraryFields(schema, document, fragmentName) {
  const fragments = new Map(
    document.definitions
      .filter(definition => definition.kind === Kind.FRAGMENT_DEFINITION)
      .map(fragment => [fragment.name.value, fragment]),
  );
  const selectedFragments = new Map();
  function collect(name) {
    if (selectedFragments.has(name)) {
      return;
    }
    const fragment = fragments.get(name);
    if (!fragment) {
      throw new Error(`Missing fragment: ${name}`);
    }
    selectedFragments.set(name, fragment);
    function visitSelections(selectionSet) {
      selectionSet.selections.forEach(selection => {
        if (selection.kind === Kind.FRAGMENT_SPREAD) {
          collect(selection.name.value);
        } else if (selection.selectionSet) {
          visitSelections(selection.selectionSet);
        }
      });
    }
    visitSelections(fragment.selectionSet);
  }
  collect(fragmentName);
  const errors = validate(
    schema,
    {
      kind: Kind.DOCUMENT,
      definitions: [...selectedFragments.values()],
    },
    specifiedRules.filter(rule => rule !== NoUnusedFragmentsRule),
  );
  if (errors.length) {
    throw new Error(errors.map(error => error.message).join('\n'));
  }

  function compileSelections(type, selectionSet) {
    // Relay exposes this discriminator for abstract selections.
    let fields = isAbstractType(type) ? { __typename: 'string' } : {};
    selectionSet.selections.forEach(selection => {
      if (selection.kind === Kind.FIELD) {
        const name = selection.name.value;
        const key = selection.alias?.value || name;
        const descriptor =
          name === '__typename'
            ? 'string'
            : // eslint-disable-next-line no-use-before-define
              compileType(type.getFields()[name].type, selection.selectionSet);
        fields = mergeFields(fields, { [key]: descriptor });
      } else {
        const fragment =
          selection.kind === Kind.FRAGMENT_SPREAD
            ? fragments.get(selection.name.value)
            : selection;
        const fragmentType = fragment.typeCondition
          ? schema.getType(fragment.typeCondition.name.value)
          : type;
        fields = mergeFields(
          fields,
          compileSelections(fragmentType, fragment.selectionSet),
        );
      }
    });
    return fields;
  }

  function compileType(type, selectionSet) {
    if (isNonNullType(type)) {
      return compileType(type.ofType, selectionSet);
    }
    if (isListType(type)) {
      return [compileType(type.ofType, selectionSet)];
    }
    if (isCompositeType(type)) {
      return compileSelections(type, selectionSet);
    }
    if (isEnumType(type)) {
      return 'string';
    }
    const scalar = scalarTypes[type.name];
    if (!scalar) {
      throw new Error(`Unsupported shared itinerary scalar: ${type.name}`);
    }
    return scalar;
  }

  const fragment = fragments.get(fragmentName);
  return compileSelections(
    schema.getType(fragment.typeCondition.name.value),
    fragment.selectionSet,
  );
}

function readFragments() {
  const definitions = [];
  const names = new Set();
  const files = [...fs.globSync('app/**/*.{js,jsx}', { cwd: root })].sort();
  files.forEach(file => {
    if (file.includes('/__generated__/')) {
      return;
    }
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    if (!/\bgraphql\s*`/.test(source)) {
      return;
    }
    const ast = parseSync(source, {
      filename: file,
      babelrc: false,
      configFile: false,
      parserOpts: { plugins: ['jsx'] },
    });
    traverse(ast, {
      TaggedTemplateExpression({ node }) {
        if (node.tag.type !== 'Identifier' || node.tag.name !== 'graphql') {
          return;
        }
        if (node.quasi.expressions.length) {
          throw new Error(`Interpolated GraphQL template in ${file}`);
        }
        const document = parse(node.quasi.quasis[0].value.cooked);
        document.definitions.forEach(definition => {
          if (definition.kind !== Kind.FRAGMENT_DEFINITION) {
            return;
          }
          const name = definition.name.value;
          if (names.has(name)) {
            throw new Error(`Duplicate fragment: ${name}`);
          }
          names.add(name);
          definitions.push(definition);
        });
      },
    });
  });
  return { kind: Kind.DOCUMENT, definitions };
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const schema = buildSchema(
    fs.readFileSync(
      path.join(root, 'packages/private/schema/schema.graphql'),
      'utf8',
    ),
  );
  const fields = compileSharedItineraryFields(
    schema,
    readFragments(),
    'ItineraryDetailsFragment',
  );
  const serialized = `${JSON.stringify(fields, null, 2)}\n`;
  fs.mkdirSync(path.dirname(output), { recursive: true });
  if (
    !fs.existsSync(output) ||
    fs.readFileSync(output, 'utf8') !== serialized
  ) {
    fs.writeFileSync(output, serialized);
  }
}
