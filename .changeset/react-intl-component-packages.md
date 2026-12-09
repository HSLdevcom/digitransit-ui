---
'@digitransit-component/digitransit-component-autosuggest': major
'@digitransit-component/digitransit-component-autosuggest-panel': major
'@digitransit-component/digitransit-component-control-panel': major
'@digitransit-component/digitransit-component-datetimepicker': major
'@digitransit-component/digitransit-component-favourite-bar': major
'@digitransit-component/digitransit-component-favourite-editing-modal': major
'@digitransit-component/digitransit-component-favourite-modal': major
'@digitransit-component/digitransit-component-dialog-modal': patch
'@digitransit-component/digitransit-component-icon': patch
'@digitransit-component/digitransit-component-suggestion-item': patch
'@digitransit-search-util/digitransit-search-util-query-utils': patch
'@digitransit-store/digitransit-store-future-route': patch
---

Replace i18next package peers with react-intl. Each component package now provides its own `IntlProvider` with only its own messages, so it still works standalone and keeps its `lang` prop. App-supplied nodes (`embedWhenClosed`, `embedWhenOpen`, `autosuggestComponent`) render inside the package's provider, so a consumer whose nodes use its own React Intl messages must wrap them in `RawIntlProvider`. Messages missing from the requested language are no longer replaced with Finnish. React Intl reports them and shows the message ID. Republish Rollup consumers with the updated externals mapping.
