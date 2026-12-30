# @digitransit-component/digitransit-component-autosuggest-panel

## 16.0.0

### Major Changes

- fcce237: Require `react-intl` ^13.0.0 as a peer dependency. Host applications must upgrade from react-intl 12.

### Patch Changes

- a519fe0: Update the `downshift` peer dependency to ^9.6.0 and `@dnd-kit/react` to ^0.5.4.
- 6736750: Remove unused CSS classes from the component stylesheets.
- Updated dependencies [7fad55a]
- Updated dependencies [a519fe0]
- Updated dependencies [fcce237]
- Updated dependencies [6736750]
  - @digitransit-component/digitransit-component-autosuggest@13.0.0

## 15.0.1

No changes in this release.

## 15.0.0

### Major Changes

- c027495: Replace i18next package peers with react-intl. Each component package now provides its own `IntlProvider` with only its own messages, so it still works standalone and keeps its `lang` prop. App-supplied nodes (`embedWhenClosed`, `embedWhenOpen`, `autosuggestComponent`) render inside the package's provider, so a consumer whose nodes use its own React Intl messages must wrap them in `RawIntlProvider`. Messages missing from the requested language are no longer replaced with Finnish. React Intl reports them and shows the message ID. Republish Rollup consumers with the updated externals mapping.
- 045b0e6: Build with Vite instead of Rollup. The packages are now ESM-only: the CommonJS and UMD builds and the `index.cjs` entry points are gone, so `require()` no longer works. Styles ship as `lib/index.css`, which `lib/index.js` imports and which is also exported as `<package>/index.css`.

### Patch Changes

- 657fc30: Draw the keyboard focus ring of the swap and add via point buttons inside the button, so it is not clipped.
- 28113f3: Render the swap, add via point and remove via point controls as real `<button>` elements instead of `div`s with key handlers. The native button chrome is reset in the component's own styles.
- e110088: Do not render the drag handle and the grey row background when there is only one via point. The empty handle was focusable and read by screen readers.
- b207141: Take the media query breakpoints from `@hsl-fi/design-tokens`, a new peer dependency. The output is unchanged.
- 244c3eb: Show a black focus ring on the search input, the datetimepicker selects, the via point slack select and the favourite name input only for keyboard focus. Mouse focus keeps the themed shadow border. The components read the keyboard state from a `data-input-modality="keyboard"` attribute on the root element, which the app sets.
- 9be4b95: Use the `git+https` repository URL and add `repository.directory` to package.json so that the Repository link on npm opens the package folder, where the changelog is.
- bcd6ddb: Rename the stylesheets to `*.module.scss`. The generated class names now start with `styles-module_` instead of `styles_`.
- cdc53fd: Drop the `@hsl-fi/sass` peer dependency. The styles use plain media queries instead of its mixins, with unchanged output.
- 83bd063: Use the Sass module system (`sass:list`, `@use`) instead of global functions and `@import`. The output is unchanged.
- 65156fb: Update the peer dependency ranges of `react-intl` and `downshift`, and the `axios` dependency, to the latest minor versions.
- Updated dependencies [465ae91]
- Updated dependencies [c027495]
- Updated dependencies [28113f3]
- Updated dependencies [8451d8b]
- Updated dependencies [5b1620d]
- Updated dependencies [b207141]
- Updated dependencies [244c3eb]
- Updated dependencies [27378cf]
- Updated dependencies [9be4b95]
- Updated dependencies [bcd6ddb]
- Updated dependencies [c027495]
- Updated dependencies [cdc53fd]
- Updated dependencies [6a1304c]
- Updated dependencies [42bc24d]
- Updated dependencies [83bd063]
- Updated dependencies [65156fb]
- Updated dependencies [045b0e6]
  - @digitransit-component/digitransit-component-autosuggest@12.0.0
  - @digitransit-component/digitransit-component-icon@6.0.0

## 14.1.1

No changes in this release.

## 14.1.0

### Minor Changes

- 63227b1: Add the `extraDescription` and `movesFocusOnSelect` props to autosuggest. The panel adds a translated description that the search starts automatically to a field only when the other field is set (not in the embedded search), and the origin field no longer claims that focus moves to the destination when the destination is set or on mobile.

## 14.0.17

No changes in this release.
