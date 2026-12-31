# @digitransit-component/digitransit-component-icon

## 6.0.0

### Major Changes

- 045b0e6: Build with Vite instead of Rollup. The packages are now ESM-only: the CommonJS and UMD builds and the `index.cjs` entry points are gone, so `require()` no longer works. Styles ship as `lib/index.css`, which `lib/index.js` imports and which is also exported as `<package>/index.css`.

### Patch Changes

- 27378cf: Change the default subway color to the HSL metro color `#ca4000`, so sites that don't pass a `subway` color no longer show orange.
- 9be4b95: Use the `git+https` repository URL and add `repository.directory` to package.json so that the Repository link on npm opens the package folder, where the changelog is.
- c027495: Replace i18next package peers with react-intl. Each component package now provides its own `IntlProvider` with only its own messages, so it still works standalone and keeps its `lang` prop. App-supplied nodes (`embedWhenClosed`, `embedWhenOpen`, `autosuggestComponent`) render inside the package's provider, so a consumer whose nodes use its own React Intl messages must wrap them in `RawIntlProvider`. Messages missing from the requested language are no longer replaced with Finnish. React Intl reports them and shows the message ID. Republish Rollup consumers with the updated externals mapping.
- 6a1304c: Rebuild with the updated shared rollup config, which resolves bare package imports in SCSS.
- 42bc24d: Rebuild with the updated shared rollup config, which detects CSS modules by the `.module.scss` file name.
