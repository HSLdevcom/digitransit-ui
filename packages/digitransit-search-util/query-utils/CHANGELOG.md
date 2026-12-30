# @digitransit-search-util/digitransit-search-util-query-utils

## 7.0.0

### Major Changes

- ca5a0a9: Require `react-relay` ^21.0.1 as a peer dependency. Host applications must upgrade from Relay 16.

## 6.0.0

### Major Changes

- 045b0e6: Build with Vite instead of Rollup. The packages are now ESM-only: the CommonJS and UMD builds and the `index.cjs` entry points are gone, so `require()` no longer works. Styles ship as `lib/index.css`, which `lib/index.js` imports and which is also exported as `<package>/index.css`.

### Patch Changes

- 9be4b95: Use the `git+https` repository URL and add `repository.directory` to package.json so that the Repository link on npm opens the package folder, where the changelog is.
- c027495: Replace i18next package peers with react-intl. Each component package now provides its own `IntlProvider` with only its own messages, so it still works standalone and keeps its `lang` prop. App-supplied nodes (`embedWhenClosed`, `embedWhenOpen`, `autosuggestComponent`) render inside the package's provider, so a consumer whose nodes use its own React Intl messages must wrap them in `RawIntlProvider`. Messages missing from the requested language are no longer replaced with Finnish. React Intl reports them and shows the message ID. Republish Rollup consumers with the updated externals mapping.
- 6a1304c: Rebuild with the updated shared rollup config, which resolves bare package imports in SCSS.
- 42bc24d: Rebuild with the updated shared rollup config, which detects CSS modules by the `.module.scss` file name.
- Updated dependencies [9be4b95]
  - @digitransit-search-util/digitransit-search-util-filter-matching-to-input@1.0.10
  - @digitransit-search-util/digitransit-search-util-helpers@2.3.14
  - @digitransit-search-util/digitransit-search-util-route-name-compare@0.0.11

## 5.0.0

### Major Changes

- 101637e: Breaking: `import` now resolves to the ESM build (`lib/index.js`), which only bundlers can load. Node's own ESM loader can't, so use `require()` there, which still gets the UMD build (`lib/index.cjs`).
