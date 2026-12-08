---
'@digitransit-component/digitransit-component-autosuggest-panel': major
'@digitransit-component/digitransit-component-autosuggest': major
'@digitransit-component/digitransit-component-control-panel': major
'@digitransit-component/digitransit-component-datetimepicker': major
'@digitransit-component/digitransit-component-dialog-modal': major
'@digitransit-component/digitransit-component-favourite-bar': major
'@digitransit-component/digitransit-component-favourite-editing-modal': major
'@digitransit-component/digitransit-component-favourite-modal': major
'@digitransit-component/digitransit-component-icon': major
'@digitransit-component/digitransit-component-suggestion-item': major
'@digitransit-search-util/digitransit-search-util-query-utils': major
'@digitransit-store/digitransit-store-future-route': major
---

Build with Vite instead of Rollup. The packages are now ESM-only: the CommonJS and UMD builds and the `index.cjs` entry points are gone, so `require()` no longer works. Styles ship as `lib/index.css`, which `lib/index.js` imports and which is also exported as `<package>/index.css`.
