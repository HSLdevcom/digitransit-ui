# @digitransit-component/digitransit-component-favourite-bar

## 11.0.0

### Major Changes

- fcce237: Require `react-intl` ^13.0.0 as a peer dependency. Host applications must upgrade from react-intl 12.

### Patch Changes

- 967ed3d: Control panel: fill in the missing Polish translations and remove the unused `sulje` message. Favourite bar: remove the unused `add-favourite` message.
- 6736750: Remove unused CSS classes from the component stylesheets.

## 10.1.0

### Minor Changes

- 81f9e3f: Replace `@hsl-fi/shimmer` with `Skeleton` from `@hsl-fi/loading-indicators` for the loading state. `@hsl-fi/shimmer` is no longer a peer dependency; install `@hsl-fi/loading-indicators` (`^2.0.0`) instead.

## 10.0.0

### Major Changes

- c027495: Replace i18next package peers with react-intl. Each component package now provides its own `IntlProvider` with only its own messages, so it still works standalone and keeps its `lang` prop. App-supplied nodes (`embedWhenClosed`, `embedWhenOpen`, `autosuggestComponent`) render inside the package's provider, so a consumer whose nodes use its own React Intl messages must wrap them in `RawIntlProvider`. Messages missing from the requested language are no longer replaced with Finnish. React Intl reports them and shows the message ID. Republish Rollup consumers with the updated externals mapping.
- 045b0e6: Build with Vite instead of Rollup. The packages are now ESM-only: the CommonJS and UMD builds and the `index.cjs` entry points are gone, so `require()` no longer works. Styles ship as `lib/index.css`, which `lib/index.js` imports and which is also exported as `<package>/index.css`.

### Patch Changes

- 19a1e12: Use a black keyboard-only focus ring on the favourite buttons, which Firefox showed with a dotted border.
- 28113f3: Render the favourite items as real `<button>` elements instead of `div`s with key handlers.
- 9be4b95: Use the `git+https` repository URL and add `repository.directory` to package.json so that the Repository link on npm opens the package folder, where the changelog is.
- bcd6ddb: Rename the stylesheets to `*.module.scss`. The generated class names now start with `styles-module_` instead of `styles_`.
- cdc53fd: Drop the `@hsl-fi/sass` peer dependency. The styles use plain media queries instead of its mixins, with unchanged output.
- 83bd063: Use the Sass module system (`sass:list`, `@use`) instead of global functions and `@import`. The output is unchanged.
- 65156fb: Update the peer dependency ranges of `react-intl` and `downshift`, and the `axios` dependency, to the latest minor versions.
- Updated dependencies [b207141]
- Updated dependencies [27378cf]
- Updated dependencies [9be4b95]
- Updated dependencies [bcd6ddb]
- Updated dependencies [c027495]
- Updated dependencies [cdc53fd]
- Updated dependencies [6a1304c]
- Updated dependencies [42bc24d]
- Updated dependencies [045b0e6]
  - @digitransit-component/digitransit-component-suggestion-item@7.0.0
  - @digitransit-component/digitransit-component-icon@6.0.0
  - @digitransit-search-util/digitransit-search-util-uniq-by-label@2.1.13

## 9.0.13

### Patch Changes

- 3b4689e: Add a 1px frame to the highlighted option of the favourites list, like autosuggest.

## 9.0.12

### Patch Changes

- b71135d: Add the `onCloseAutoFocus` prop to return focus to the opener when the modals close, and draw the favourite suggestion focus outline inside the item.
- Updated dependencies [7c22776]
  - @digitransit-search-util/digitransit-search-util-uniq-by-label@2.1.12
