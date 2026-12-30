# @digitransit-component/digitransit-component-autosuggest

## 13.0.0

### Major Changes

- fcce237: Require `react-intl` ^13.0.0 as a peer dependency. Host applications must upgrade from react-intl 12.

### Patch Changes

- 7fad55a: Add the missing `funicular` translation, which caused a missing message error when a funicular stop was suggested. Add Italian translations. Remove unused messages (`loading`, `search`, `search-button-label`, `search-destination`, `search-destination-results-but-no-search`, `search-no-results`, `search-origin`, `search-position`, `where`, `minute-short`, `add-via-button-label`, `add-via-duration-button-label`, `add-via-duration-button-label-open`, `add-via-duration-button-label-close`).
- a519fe0: Update the `downshift` peer dependency to ^9.6.0 and `@dnd-kit/react` to ^0.5.4.
- 6736750: Remove unused CSS classes from the component stylesheets.

## 12.0.1

No changes in this release.

## 12.0.0

### Major Changes

- c027495: Replace i18next package peers with react-intl. Each component package now provides its own `IntlProvider` with only its own messages, so it still works standalone and keeps its `lang` prop. App-supplied nodes (`embedWhenClosed`, `embedWhenOpen`, `autosuggestComponent`) render inside the package's provider, so a consumer whose nodes use its own React Intl messages must wrap them in `RawIntlProvider`. Messages missing from the requested language are no longer replaced with Finnish. React Intl reports them and shows the message ID. Republish Rollup consumers with the updated externals mapping.
- 045b0e6: Build with Vite instead of Rollup. The packages are now ESM-only: the CommonJS and UMD builds and the `index.cjs` entry points are gone, so `require()` no longer works. Styles ship as `lib/index.css`, which `lib/index.js` imports and which is also exported as `<package>/index.css`.

### Patch Changes

- 465ae91: Show a visible focus outline on the clear button in Firefox. The outline used a `-webkit-` only value that Firefox ignores. It is now shown only for keyboard focus. The same outline is added to the mobile search back arrow and "clear search history" button. In the mobile search the clear button is vertically centered in the field, and "clear search history" keeps its height when the list is long.
- c027495: Stop reading the input id aloud in the mobile search view when `externalLabelId` is used. The visible label already names the input.
- 28113f3: Remove redundant keyboard handlers from the clear button and the mobile search buttons, since native buttons already activate with Enter and Space.
- 8451d8b: Fix tabbing from an input with text to its clear button. The clear button was removed before it got the focus, so the focus was lost to the page.
- 5b1620d: Import `useScrollLock` by name from `@hsl-fi/hooks`, which has no default export.
- b207141: Take the media query breakpoints from `@hsl-fi/design-tokens`, a new peer dependency. The output is unchanged.
- 244c3eb: Show a black focus ring on the search input, the datetimepicker selects, the via point slack select and the favourite name input only for keyboard focus. Mouse focus keeps the themed shadow border. The components read the keyboard state from a `data-input-modality="keyboard"` attribute on the root element, which the app sets.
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
- Updated dependencies [bc0b592]
- Updated dependencies [045b0e6]
  - @digitransit-component/digitransit-component-suggestion-item@7.0.0
  - @digitransit-component/digitransit-component-icon@6.0.0
  - @digitransit-component/digitransit-component-dialog-modal@8.0.0
  - @digitransit-search-util/digitransit-search-util-execute-search-immediate@4.1.7
  - @digitransit-search-util/digitransit-search-util-get-label@1.0.15
  - @digitransit-search-util/digitransit-search-util-helpers@2.3.14
  - @digitransit-search-util/digitransit-search-util-uniq-by-label@2.1.13

## 11.2.1

### Patch Changes

- bfcafa2: Add a 1px frame to the highlighted suggestion in the mobile search view.

## 11.2.0

### Minor Changes

- 63227b1: Add the `extraDescription` and `movesFocusOnSelect` props to autosuggest. The panel adds a translated description that the search starts automatically to a field only when the other field is set (not in the embedded search), and the origin field no longer claims that focus moves to the destination when the destination is set or on mobile.

### Patch Changes

- 32817ff: Make the input's accessible name contain the visible placeholder text so voice control can target the field.

## 11.1.0

### Minor Changes

- 6a65ac6: Give the input and the suggestion list a valid accessible name, add the `externalLabelId` prop for naming them by an existing label, and outline the highlighted suggestion.

### Patch Changes

- 3adf834: Round the highlighted suggestion frame so the top corners are not clipped by the list.
- Updated dependencies [7c22776]
  - @digitransit-search-util/digitransit-search-util-uniq-by-label@2.1.12
  - @digitransit-search-util/digitransit-search-util-get-label@1.0.14
