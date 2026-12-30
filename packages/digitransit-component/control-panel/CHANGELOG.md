# @digitransit-component/digitransit-component-control-panel

## 13.0.0

### Major Changes

- fcce237: Require `react-intl` ^13.0.0 as a peer dependency. Host applications must upgrade from react-intl 12.

### Patch Changes

- 967ed3d: Control panel: fill in the missing Polish translations and remove the unused `sulje` message. Favourite bar: remove the unused `add-favourite` message.
- 6736750: Remove unused CSS classes from the component stylesheets.

## 12.1.0

### Minor Changes

- 81f9e3f: Replace `@hsl-fi/shimmer` with `Skeleton` from `@hsl-fi/loading-indicators` for the loading state. `@hsl-fi/shimmer` is no longer a peer dependency; install `@hsl-fi/loading-indicators` (`^2.0.0`) instead.

## 12.0.0

### Major Changes

- c027495: Replace i18next package peers with react-intl. Each component package now provides its own `IntlProvider` with only its own messages, so it still works standalone and keeps its `lang` prop. App-supplied nodes (`embedWhenClosed`, `embedWhenOpen`, `autosuggestComponent`) render inside the package's provider, so a consumer whose nodes use its own React Intl messages must wrap them in `RawIntlProvider`. Messages missing from the requested language are no longer replaced with Finnish. React Intl reports them and shows the message ID. Republish Rollup consumers with the updated externals mapping.
- 045b0e6: Build with Vite instead of Rollup. The packages are now ESM-only: the CommonJS and UMD builds and the `index.cjs` entry points are gone, so `require()` no longer works. Styles ship as `lib/index.css`, which `lib/index.js` imports and which is also exported as `<package>/index.css`.

### Patch Changes

- 2c7b945: Use a black keyboard-only focus ring on the transport mode buttons, which Firefox showed with a dotted border.
- b207141: Take the media query breakpoints from `@hsl-fi/design-tokens`, a new peer dependency. The output is unchanged.
- 9be4b95: Use the `git+https` repository URL and add `repository.directory` to package.json so that the Repository link on npm opens the package folder, where the changelog is.
- bcd6ddb: Rename the stylesheets to `*.module.scss`. The generated class names now start with `styles-module_` instead of `styles_`.
- cdc53fd: Drop the `@hsl-fi/sass` peer dependency. The styles use plain media queries instead of its mixins, with unchanged output.
- bc0b592: Update `@hsl-fi/dialog`, `@hsl-fi/form` and `@hsl-fi/layout-primitives` to their latest patch versions.
- 65156fb: Update the peer dependency ranges of `react-intl` and `downshift`, and the `axios` dependency, to the latest minor versions.
- Updated dependencies [27378cf]
- Updated dependencies [9be4b95]
- Updated dependencies [c027495]
- Updated dependencies [6a1304c]
- Updated dependencies [42bc24d]
- Updated dependencies [045b0e6]
  - @digitransit-component/digitransit-component-icon@6.0.0
