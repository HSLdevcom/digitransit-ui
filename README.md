# Digitransit UI - Reittiopas

[![Build](https://github.com/HSLdevcom/digitransit-ui/actions/workflows/dev-pipeline.yml/badge.svg?branch=v3)](https://github.com/HSLdevcom/digitransit-ui/actions)

Digitransit UI is a journey planner user interface built to work with OpenTripPlanner and the Digitransit platform.

## Quick start

- `yarn install`
- `yarn run dev`, then open http://localhost:8080

See [Installation](docs/Installation.md) for full requirements and options, and
[`scripts/dev.sh` API options](scripts/README.md#dev-sh-api-options) for running against a
DEV/PROD API subscription key.

## Licensing

The source code of the platform is dual-licensed under the EUPL v1.2 and AGPLv3 licenses.

## Issues

Our main issue tracking is handled in [https://dev.azure.com/digitransit/digitransit](https://dev.azure.com/digitransit/digitransit)
However, we also monitor this repository's issues and import them to Azure Boards. You can create issues in GitHub.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md)

## Deployments

- HSL Reittiopas (Helsinki region) - [https://reittiopas.hsl.fi](https://reittiopas.hsl.fi/)
- National journey planner - [https://matka.fintraffic.fi](https://matka.fintraffic.fi/)
- See [digitransit.fi](https://digitransit.fi/en/) for more regional deployments

Do you have a deployment using this project? If you are interested you can add it to the list on [digitransit.fi](https://digitransit.fi/en/) by sending a pull request to https://github.com/HSLdevcom/digitransit-site.

## Testing

Digitransit-ui is tested to work on the latest and the second latest major versions of Firefox, Chromium and Safari.
Unit and component tests (including axe accessibility checks) are run with Vitest.
More information about [tests](docs/Tests.md).

## Documentation

- [Architecture](docs/Architecture.md)
- [Terms, Positioning & Locations](docs/Position.md)
- [Run in Docker](docs/Docker.md)
- [Installation](docs/Installation.md)
- [Tests](docs/Tests.md)
- [Z-Index Index](docs/ZIndex.md)
- [Navigation](docs/Navigation.md)
- [Themes](docs/Themes.md)
- [Styles](docs/Styles.md)
- [GeoJSON](docs/GeoJson.md)
- [Packages](docs/Packages.md)

## Scripts

| Command | Description |
| --- | --- |
| `yarn setup` | `yarn install` and build every package |
| `yarn static` | Copy `static/` to `_static/` |
| `yarn sprites` | Build the icon sprite sheets |
| `yarn relay` | Compile the Relay queries (generates `__generated__/`) |
| `yarn relay-watch` | Recompile the Relay queries on change |
| `yarn prebuild` | Run `static`, `sprites` and `relay`. Run by `yarn build` |
| `yarn build` | Production webpack bundle |
| `yarn start` | Run the production server (after `yarn build`) |
| `yarn dev` | Run Relay, the dev server and the package watchers until interrupted, see [`scripts/dev.sh` API options](scripts/README.md#dev-sh-api-options) |
| `yarn dev-nowatch` | Run the dev server without the watchers |
| `yarn test-unit` | All unit tests (runs `relay` and `packages-build` first) |
| `yarn test-unit-client` | Client tests only (runs `relay` and `packages-build` first) |
| `yarn test-unit-server` | Server tests only |
| `yarn lint` | ESLint, Prettier (styles, icons), Stylelint and the package dependency check |
| `yarn format` | Sort translations and fix what ESLint, Prettier and Stylelint can fix |
| `yarn sort-translations` | Sort the translation files. Run by `yarn format` |
| `yarn eslint` | Check JavaScript. Run by `yarn lint` |
| `yarn eslint-fix` | Fix JavaScript. Run by `yarn format` |
| `yarn prettier-styles` | Check SCSS formatting. Run by `yarn lint` |
| `yarn prettier-styles-fix` | Fix SCSS formatting. Run by `yarn format` |
| `yarn prettier-icons` | Check SVG icon formatting. Run by `yarn lint` |
| `yarn prettier-icons-fix` | Fix SVG icon formatting. Run by `yarn format` |
| `yarn stylelint` | Check SCSS. Run by `yarn lint` |
| `yarn stylelint-fix` | Fix SCSS. Run by `yarn format` |
| `yarn add-theme <name> '#RRGGBB' [navbar logo]` | Scaffold a new theme, see [Themes](docs/Themes.md). This is an old script that might not work correctly |
| `yarn packages-publish` | Publish changed packages to npm (interactive) |
| `yarn packages-publish-ci` | Same, non-interactive (used by CI) |
| `yarn packages-docs` | Regenerate every package's README |
| `yarn packages-watch` | Build, then rebuild on change |
| `yarn packages-build` | Build every package |
| `yarn packages-test` | Build every package and run its tests |
| `yarn packages-clean` | Remove build output and caches |
| `yarn packages-changeset` | Add a changeset (packages, bump types and a note) to a PR that changes packages |
| `yarn packages-changeset-check` | Verify that every package a PR changes has a changeset (CI runs this on PRs) |
| `yarn packages-dependencies-check` | Verify that every package declares its dependencies correctly. Run by `yarn lint` |
