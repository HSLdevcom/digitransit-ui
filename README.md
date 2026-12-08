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

Do you have a deployment using this project? See [CONTRIBUTING.md](CONTRIBUTING.md#do-you-have-a-deployment-using-this-project) if you are interested in adding it to the list of deployments.

## Testing

Digitransit-ui is tested to work on the latest and the second latest major versions of Firefox, Chromium and Safari.

- Continuous Integration: [https://github.com/HSLdevcom/digitransit-ui/actions](https://github.com/HSLdevcom/digitransit-ui/actions)

Unit and component tests (including axe accessibility checks) are run with Vitest.

More information about [testing](docs/Tests.md).


## Package scripts

Root-level commands covering all `digitransit-*` packages at once
(see [Packages](docs/Packages.md) for detail):

- `yarn packages-build` — build every package
- `yarn packages-test` — run every package's tests
- `yarn packages-watch` — build, then rebuild on change
- `yarn packages-clean` — remove build output + `node_modules`
- `yarn packages-docs` — regenerate every package's README
- `yarn packages-publish` — publish changed packages to npm (interactive)
- `yarn packages-publish-ci` — same, non-interactive (used by CI)
- `yarn packages-changeset` — add a changeset (packages, bump types and a note) to a PR that changes packages; never edit package versions by hand
- `yarn packages-changeset-check` — verify that every package a PR changes has a changeset (CI runs this on PRs)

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
