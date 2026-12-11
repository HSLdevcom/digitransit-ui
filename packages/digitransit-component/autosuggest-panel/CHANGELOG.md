# @digitransit-component/digitransit-component-autosuggest-panel

## 15.0.0

### Major Changes

- c027495: Replace i18next package peers with react-intl. Each component package now provides its own `IntlProvider` with only its own messages, so it still works standalone and keeps its `lang` prop. App-supplied nodes (`embedWhenClosed`, `embedWhenOpen`, `autosuggestComponent`) render inside the package's provider, so a consumer whose nodes use its own React Intl messages must wrap them in `RawIntlProvider`. Messages missing from the requested language are no longer replaced with Finnish. React Intl reports them and shows the message ID. Republish Rollup consumers with the updated externals mapping.
- 045b0e6: Build with Vite instead of Rollup. The packages are now ESM-only: the CommonJS and UMD builds and the `index.cjs` entry points are gone, so `require()` no longer works. Styles ship as `lib/index.css`, which `lib/index.js` imports and which is also exported as `<package>/index.css`.

### Patch Changes

- 657fc30: Draw the keyboard focus ring of the swap and add via point buttons inside the button, so it is not clipped.
- b207141: Take the media query breakpoints from `@hsl-fi/design-tokens`, a new peer dependency. The output is unchanged.
- 244c3eb: Show a black focus ring on the search input, the datetimepicker selects, the via point slack select and the favourite name input only for keyboard focus. Mouse focus keeps the themed shadow border. The components read the keyboard state from a `data-input-modality="keyboard"` attribute on the root element, which the app sets.
- 9be4b95: Use the `git+https` repository URL and add `repository.directory` to package.json so that the Repository link on npm opens the package folder, where the changelog is.
- bcd6ddb: Rename the stylesheets to `*.module.scss`. The generated class names now start with `styles-module_` instead of `styles_`.
- cdc53fd: Drop the `@hsl-fi/sass` peer dependency. The styles use plain media queries instead of its mixins, with unchanged output.
- 83bd063: Use the Sass module system (`sass:list`, `@use`) instead of global functions and `@import`. The output is unchanged.
- Updated dependencies [465ae91]
- Updated dependencies [c027495]
- Updated dependencies [c248e16]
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
