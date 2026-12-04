# @digitransit-component/digitransit-component-autosuggest

## 12.0.0

### Major Changes

- c027495: Replace i18next package peers with react-intl. Each component package now provides its own `IntlProvider` with only its own messages, so it still works standalone and keeps its `lang` prop. App-supplied nodes (`embedWhenClosed`, `embedWhenOpen`, `autosuggestComponent`) render inside the package's provider, so a consumer whose nodes use its own React Intl messages must wrap them in `RawIntlProvider`. Messages missing from the requested language are no longer replaced with Finnish. React Intl reports them and shows the message ID. Republish Rollup consumers with the updated externals mapping.

### Patch Changes

- c027495: Stop reading the input id aloud in the mobile search view when `externalLabelId` is used. The visible label already names the input.
- 5b1620d: Import `useScrollLock` by name from `@hsl-fi/hooks`, which has no default export.
- bcd6ddb: Rename the stylesheets to `*.module.scss`. The generated class names now start with `styles-module_` instead of `styles_`.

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
