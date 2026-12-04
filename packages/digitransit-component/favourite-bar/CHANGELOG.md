# @digitransit-component/digitransit-component-favourite-bar

## 10.0.0

### Major Changes

- c027495: Replace i18next package peers with react-intl. Each component package now provides its own `IntlProvider` with only its own messages, so it still works standalone and keeps its `lang` prop. App-supplied nodes (`embedWhenClosed`, `embedWhenOpen`, `autosuggestComponent`) render inside the package's provider, so a consumer whose nodes use its own React Intl messages must wrap them in `RawIntlProvider`. Messages missing from the requested language are no longer replaced with Finnish. React Intl reports them and shows the message ID. Republish Rollup consumers with the updated externals mapping.

### Patch Changes

- bcd6ddb: Rename the stylesheets to `*.module.scss`. The generated class names now start with `styles-module_` instead of `styles_`.

## 9.0.13

### Patch Changes

- 3b4689e: Add a 1px frame to the highlighted option of the favourites list, like autosuggest.

## 9.0.12

### Patch Changes

- b71135d: Add the `onCloseAutoFocus` prop to return focus to the opener when the modals close, and draw the favourite suggestion focus outline inside the item.
- Updated dependencies [7c22776]
  - @digitransit-search-util/digitransit-search-util-uniq-by-label@2.1.12
