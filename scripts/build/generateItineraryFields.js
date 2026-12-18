import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSync, traverse } from '@babel/core';
import {
  buildSchema,
  extendSchema,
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
const output = path.join(root, 'src/shared/utils/__generated__/itineraryFields.json');
const schemaPath = path.join(root, 'packages/private/schema/schema.graphql');
const rootFragment = 'SharedItineraryFragment';
const watchDebounceMs = 100;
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

const excludedFields = new Set([
  'alerts',
  'availableSpaces',
  'availableVehicles',
  'bookingUrl',
  'estimated',
  'fareUrl',
  'infoUrl',
  'link',
  'nextLegs',
  'occupancy',
  'pickupBookingInfo',
  'realTime',
  'realtimeState',
  'rentalUris',
  'uri',
  'url',
]);

function mergeFields(left, right) {
  if (left === undefined) {
    return right;
  }
  if (left.type !== right.type || left.nullable !== right.nullable) {
    throw new Error('Conflicting shared itinerary field definitions');
  }
  const types =
    left.types && right.types ? [...new Set([...left.types, ...right.types])].sort() : undefined;
  const merged = { ...left };
  if (types) {
    merged.types = types;
  } else {
    delete merged.types;
  }
  if (left.type === 'object') {
    const fields = { ...left.fields };
    Object.entries(right.fields).forEach(([key, value]) => {
      fields[key] = mergeFields(fields[key], value);
    });
    return { ...merged, fields };
  }
  if (left.type === 'array') {
    return { ...merged, items: mergeFields(left.items, right.items) };
  }
  return merged;
}

/** Collect a fragment and its transitive spreads. */
export function collectSharedFragments(document, fragmentName) {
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
  return selectedFragments;
}

function compileFields(schema, fragments, fragmentName) {
  const validationSchema = schema.getDirective('relay')
    ? schema
    : extendSchema(
        schema,
        parse(
          'directive @relay(mask: Boolean, plural: Boolean) on FRAGMENT_DEFINITION | FRAGMENT_SPREAD',
        ),
      );
  const errors = validate(
    validationSchema,
    { kind: Kind.DOCUMENT, definitions: [...fragments.values()] },
    specifiedRules.filter(rule => rule !== NoUnusedFragmentsRule),
  );
  if (errors.length) {
    throw new Error(errors.map(error => error.message).join('\n'));
  }

  function compileSelections(type, selectionSet) {
    // Relay exposes this discriminator for abstract selections.
    const fields = isAbstractType(type) ? { __typename: { type: 'string', nullable: false } } : {};
    selectionSet.selections.forEach(selection => {
      if (selection.kind === Kind.FIELD) {
        const name = selection.name.value;
        const key = selection.alias?.value || name;
        if (excludedFields.has(name) || excludedFields.has(key)) {
          return;
        }
        const descriptor =
          name === '__typename'
            ? { type: 'string', nullable: false }
            : // eslint-disable-next-line no-use-before-define
              compileType(type.getFields()[name].type, selection.selectionSet);
        fields[key] = mergeFields(fields[key], descriptor);
      } else {
        const fragment =
          selection.kind === Kind.FRAGMENT_SPREAD ? fragments.get(selection.name.value) : selection;
        const fragmentType = fragment.typeCondition
          ? schema.getType(fragment.typeCondition.name.value)
          : type;
        const fragmentFields = compileSelections(fragmentType, fragment.selectionSet);
        const applicableTypes =
          isAbstractType(type) && fragmentType !== type
            ? (isAbstractType(fragmentType)
                ? schema.getPossibleTypes(fragmentType)
                : [fragmentType]
              )
                .filter(possibleType => schema.isSubType(type, possibleType))
                .map(possibleType => possibleType.name)
            : null;
        Object.entries(fragmentFields.fields).forEach(([key, descriptor]) => {
          const conditionalDescriptor = applicableTypes
            ? {
                ...descriptor,
                types: descriptor.types
                  ? descriptor.types.filter(name => applicableTypes.includes(name))
                  : applicableTypes,
              }
            : descriptor;
          fields[key] = mergeFields(fields[key], conditionalDescriptor);
        });
      }
    });
    return {
      type: 'object',
      nullable: false,
      fields,
      ...(isAbstractType(type)
        ? { possibleTypes: schema.getPossibleTypes(type).map(possibleType => possibleType.name) }
        : {}),
    };
  }

  function compileType(type, selectionSet) {
    const nullable = !isNonNullType(type);
    const unwrapped = nullable ? type : type.ofType;
    if (isListType(unwrapped)) {
      return { type: 'array', nullable, items: compileType(unwrapped.ofType, selectionSet) };
    }
    if (isCompositeType(unwrapped)) {
      return { ...compileSelections(unwrapped, selectionSet), nullable };
    }
    if (isEnumType(unwrapped)) {
      return { type: 'string', nullable };
    }
    const scalar = scalarTypes[unwrapped.name];
    if (!scalar) {
      throw new Error(`Unsupported shared itinerary scalar: ${unwrapped.name}`);
    }
    return { type: scalar, nullable };
  }

  const fragment = fragments.get(fragmentName);
  return compileSelections(
    schema.getType(fragment.typeCondition.name.value),
    fragment.selectionSet,
  );
}

/** Compile a fragment into a descriptor retaining GraphQL nullability. */
export function compileSharedItineraryFields(schema, document, fragmentName) {
  return compileFields(schema, collectSharedFragments(document, fragmentName), fragmentName);
}

function readFragments() {
  const definitions = [];
  const sources = new Map();
  const files = [...fs.globSync('src/client/**/*.{js,jsx}', { cwd: root })].sort();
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
          if (sources.has(name)) {
            throw new Error(`Duplicate fragment: ${name}`);
          }
          sources.set(name, path.join(root, file));
          definitions.push(definition);
        });
      },
    });
  });
  return { document: { kind: Kind.DOCUMENT, definitions }, sources };
}

function buildFields() {
  const schema = buildSchema(fs.readFileSync(schemaPath, 'utf8'));
  const { document, sources } = readFragments();
  const fragments = collectSharedFragments(document, rootFragment);
  return {
    fields: compileFields(schema, fragments, rootFragment),
    files: [...fragments.keys()].map(name => sources.get(name)),
  };
}

export function getSharedItineraryFields() {
  return buildFields().fields;
}

function writeFields() {
  const { fields, files } = buildFields();
  const serialized = `${JSON.stringify(fields, null, 2)}\n`;
  fs.mkdirSync(path.dirname(output), { recursive: true });
  if (!fs.existsSync(output) || fs.readFileSync(output, 'utf8') !== serialized) {
    fs.writeFileSync(output, serialized);
  }
  return files;
}

/** Watch only the schema and files containing reachable fragments. */
export function watchItineraryFields({
  build = writeFields,
  watch = fs.watch,
  schema = schemaPath,
  onError = error => console.error(`Shared itinerary field build failed: ${error.message}`),
  onRebuild = () => console.log('Rebuilt shared itinerary fields.'),
} = {}) {
  const watchers = new Map();
  let files = new Set();
  let timer;

  function updateWatchers(fragmentFiles) {
    const nextFiles = new Set([schema, ...fragmentFiles].map(file => path.resolve(file)));
    const directories = new Set([...nextFiles].map(file => path.dirname(file)));
    const added = new Map();
    try {
      directories.forEach(directory => {
        if (!watchers.has(directory)) {
          added.set(
            directory,
            watch(directory, (_event, filename) => {
              if (!filename) {
                onError(new Error(`File watcher did not provide a filename for ${directory}`));
                return;
              }
              if (!files.has(path.resolve(directory, filename.toString()))) {
                return;
              }
              clearTimeout(timer);
              timer = setTimeout(() => {
                try {
                  updateWatchers(build());
                  onRebuild();
                } catch (error) {
                  onError(error);
                }
              }, watchDebounceMs);
            }),
          );
        }
      });
    } catch (error) {
      added.forEach(watcher => watcher.close());
      throw error;
    }
    added.forEach((watcher, directory) => watchers.set(directory, watcher));
    watchers.forEach((watcher, directory) => {
      if (!directories.has(directory)) {
        watcher.close();
        watchers.delete(directory);
      }
    });
    files = nextFiles;
  }

  updateWatchers(build());
  return () => {
    clearTimeout(timer);
    watchers.forEach(watcher => watcher.close());
    watchers.clear();
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--watch')) {
    const stop = watchItineraryFields();
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  } else {
    writeFields();
  }
}
