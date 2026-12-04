# @digitransit-component/digitransit-component-datetimepicker

## 10.0.0

### Major Changes

- c027495: Replace i18next package peers with react-intl. Each component package now provides its own `IntlProvider` with only its own messages, so it still works standalone and keeps its `lang` prop. App-supplied nodes (`embedWhenClosed`, `embedWhenOpen`, `autosuggestComponent`) render inside the package's provider, so a consumer whose nodes use its own React Intl messages must wrap them in `RawIntlProvider`. Messages missing from the requested language are no longer replaced with Finnish. React Intl reports them and shows the message ID. Republish Rollup consumers with the updated externals mapping.

### Patch Changes

- bcd6ddb: Rename the stylesheets to `*.module.scss`. The generated class names now start with `styles-module_` instead of `styles_`.

## 9.1.17

### Patch Changes

- f0a52f0: Use a 1px frame for the highlighted option in the select lists, like autosuggest.

## 9.1.16

### Patch Changes

- 21a538d: Build the list of time choices faster.

## 9.1.15

### Patch Changes

- 313c90a: Outline the focused option of the date and time select lists, because the pale background alone does not have enough contrast.

  Style the select lists like the route pattern select, and show focus on the departure/arrival tabs with a thicker inner border in all browsers.
