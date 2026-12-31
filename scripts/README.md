# Scripts

## Formatting changed files

`yarn format` runs the full formatting chain as before. To format only files with
uncommitted changes, use:

```sh
yarn format --changed
```

This includes staged changes, unstaged changes, and untracked files that Git does not
ignore. It formats whole files, not just changed lines, and does not stage the results.
Deleted files are skipped. Each formatter keeps its existing file scope: ESLint for
JavaScript, Prettier and Stylelint for app and component SCSS, and Prettier for app icons.
Only changed translation catalogs are sorted. When no applicable files have changed,
no formatters run. Git or formatter failures stop the chain with a nonzero exit status.

## Using `sort-translations.js`

This script sorts all React Intl catalogs in place: the translation files in the
[`src/client/translations`](/src/client/translations) directory (one locale per file) and the
`digitransit-component` packages' own bundles (`src/{helpers,utils}/translations.js`, all locales in one
file). Each file is regenerated as `export default { <locale>: { <key>: <message> } }` with sorted
locales and keys. See the `sort-translations` and `format` scripts in [`package.json`](/package.json).
Optional file arguments restrict sorting to those catalogs, for example
`yarn sort-translations src/client/translations/fi.js`.

## `dev.sh` API options

`scripts/dev.sh` (run via `yarn run dev`) reads env vars to pick which API/config to run against.
See the `themeMap` in `src/server/configs/default.js` for `CONFIG` options.

- `CONFIG` — deployment config to use, e.g. `hsl`, `matka` (default: `default`).
- `API_TYPE` — `development` (default, `dev-api.digitransit.fi`), `production`
  (`api.digitransit.fi`), or `local` (OTP at `http://localhost:9080/otp/`).
- `API_SUBSCRIPTION_TOKEN` — subscription key for map tiles/geocoding/etc.

### Usage examples

Using the UI with the development API:
```
CONFIG=hsl API_TYPE=development API_SUBSCRIPTION_TOKEN=<your_subscription_key> yarn run dev
```
Using the UI with the production API:
```
CONFIG=hsl API_TYPE=production API_SUBSCRIPTION_TOKEN=<your_subscription_key> yarn run dev
```
Using the UI with a local instance of OTP on port `9080` (still needs a dev subscription key for
map tiles and similar features):
```
CONFIG=matka API_TYPE=local API_SUBSCRIPTION_TOKEN=<your_subscription_key> yarn run dev
```

## Using `build/contextHelper.js`

A pure build helper, imported directly (not run standalone):
[`contextHelper.js`](/scripts/build/contextHelper.js) is used by
[`webpack.config.js`](/webpack.config.js) to compute webpack theme entries
and favicon plugins for every configured deployment (or just `$CONFIG` if set).

## Using `build/copyStatic.js`

Populates the served `_static/` directory from `static/`, run via `yarn static` (which both
`prebuild` and `dev.sh` invoke):

```
yarn static
```

It copies every config's assets regardless of `$CONFIG` (a deployment with no `$CONFIG` set
picks its config per request from the `Host` header, and `ASSEMBLE_GEOJSON` deployments
reference every region's zone layer), minifies `.geojson` files and writes precompressed
`.gz`/`.br` siblings for them. Deliberately kept outside webpack so it survives a bundler
migration; note that `_static` is populated once at startup, so `static/` edits during
`yarn dev` need a re-run. See [`docs/Webpack.md`](/docs/Webpack.md).

## Using `build/buildSprites.js`

Builds the SVG sprite sheets `_static/assets/svg-sprite.<theme>.svg` from the per-icon files in
[`src/client/assets/icons/`](/src/client/assets/icons), run via `yarn sprites` (which both `prebuild` and
`dev.sh` invoke):

```
yarn sprites
yarn sprites --watch
```

`default/` holds every icon and other theme directories hold only their overrides and additions;
each file's name becomes its symbol id. A malformed icon file fails the build. `--watch` (used by
`dev.sh`) rebuilds on every change under `src/client/assets/icons/` and only logs errors, so a
half-saved file doesn't stop `yarn dev`. See [`docs/Webpack.md`](/docs/Webpack.md).

## Using `theme/add-theme.js`

Scaffolds a new theme: creates `src/styles/themes/<name>`, a config file at
`src/server/configs/<name>.js` (from `theme/template.waltti.js`), and registers the theme
in `default.js`'s host-name mapping. See [`docs/Themes.md`](/docs/Themes.md).

```
yarn add-theme <name> '#RRGGBB' <optional navbar logo>
```

## Using `packages/check-changesets.js`

Fails if a package changed since the merge-base with `origin/$BASE_REF` (default `v3`) isn't
released by a changeset, or if a package's `version` was edited by hand. Changed packages include
their dependents, so a change to a private package such as the schema or `vite-config` needs
changesets for the packages that depend on it. Packages Changesets bumps automatically count as
released. Only committed changes are seen. CI runs it on pull requests (the `check-changesets`
job), except on the "Version packages" PR. See "Publishing" in `docs/Packages.md`.

```
yarn packages-changeset-check
```

## Using `packages/check-dependencies.js`

Checks each package's `dependencies`/`peerDependencies` against the code it publishes
(the module graph reachable from its build entry point, parsed with Babel, so tests don't count;
a relative import that doesn't resolve fails the check). Wired into `yarn lint`; the rules are
documented in `docs/Packages.md` ("Dependency Classification"):

1. Every imported package (JS/JSX, and SCSS `@use`/`@import`s that don't resolve to a local file)
   is declared.
2. Every declared dependency/peer is imported, except peers passed through for a sibling
   `@digitransit-*` dependency's own peers (the bundle packages).
3. Every peer of a sibling `@digitransit-*` dependency is declared too (passed through).
4. Nothing is both a dependency and a peer.
5. Every non-`workspace:` peer is exactly `^<version the root package.json's dependencies
   declare>`.
6. `@hsl-fi/*` packages are peers (`@hsl-fi/hooks` is the one allowed exception).
7. Every reference to another package in this repo (dependencies, peers or devDependencies,
   private packages included) is exactly `workspace:^`.

```
yarn packages-dependencies-check
```

## Using `packages/generate-readmes.js`

Regenerates a package's `README.md` from its JSDoc via
[`documentation.js`](https://documentation.js.org/). Needs no family/package argument: run from
inside a package's directory to regenerate just that one, or from anywhere else (e.g. the
repository root) to regenerate every package in every family. See the `packages-docs`
script in [`package.json`](/package.json). Never hand-edit a generated `README.md` — fix the
source JSDoc and regenerate instead.

```
node scripts/packages/generate-readmes.js
```

## Using `packages/watch.js`

Rebuilds every buildable package (those with a `@digitransit-ui/vite-config` devDependency)
whenever its source changes, with one Vite watcher per package in a single Node process. It
prints one line once all initial builds end and one line per rebuild; build errors are labelled
with the package and don't stop watching. `yarn dev` (`scripts/dev.sh`) starts it; see the
`packages-watch` script in [`package.json`](/package.json).

```
yarn packages-watch
```

## Using `generate-schema.js`

Regenerates `packages/private/schema/schema.graphql` (the GraphQL schema used by relay-compiler and
graphql-eslint) from the OTP repo. `digitransit-search-util-query-utils` references this same
file via a relative path (`../../private/schema/schema.graphql`) rather than keeping its own copy.

```
node scripts/generate-schema.js
```

Use `SCHEMA_SRC=<url-or-local-path>` to fetch/copy from a non-default location, e.g. from a
local OTP clone:
```
SCHEMA_SRC=~/OpenTripPlanner/application/src/main/resources/org/opentripplanner/apis/gtfs/schema.graphqls node scripts/generate-schema.js
```

