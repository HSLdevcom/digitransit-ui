# @digitransit-search-util/digitransit-search-util-query-utils

## 5.0.1

### Patch Changes

- c027495: Replace i18next package peers with react-intl. Each component package now provides its own `IntlProvider` with only its own messages, so it still works standalone and keeps its `lang` prop. App-supplied nodes (`embedWhenClosed`, `embedWhenOpen`, `autosuggestComponent`) render inside the package's provider, so a consumer whose nodes use its own React Intl messages must wrap them in `RawIntlProvider`. Messages missing from the requested language are no longer replaced with Finnish. React Intl reports them and shows the message ID. Republish Rollup consumers with the updated externals mapping.
- 42bc24d: Rebuild with the updated shared rollup config, which detects CSS modules by the `.module.scss` file name.

## 5.0.0

### Major Changes

- 101637e: Breaking: `import` now resolves to the ESM build (`lib/index.js`), which only bundlers can load. Node's own ESM loader can't, so use `require()` there, which still gets the UMD build (`lib/index.cjs`).
