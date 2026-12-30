# @digitransit-component/digitransit-component-datetimepicker

## 11.0.0

### Major Changes

- fcce237: Require `react-intl` ^13.0.0 as a peer dependency. Host applications must upgrade from react-intl 12.

### Patch Changes

- a519fe0: Update the `downshift` peer dependency to ^9.6.0 and `@dnd-kit/react` to ^0.5.4.
- 6736750: Remove unused CSS classes from the component stylesheets.

## 10.0.0

### Major Changes

- c027495: Replace i18next package peers with react-intl. Each component package now provides its own `IntlProvider` with only its own messages, so it still works standalone and keeps its `lang` prop. App-supplied nodes (`embedWhenClosed`, `embedWhenOpen`, `autosuggestComponent`) render inside the package's provider, so a consumer whose nodes use its own React Intl messages must wrap them in `RawIntlProvider`. Messages missing from the requested language are no longer replaced with Finnish. React Intl reports them and shows the message ID. Republish Rollup consumers with the updated externals mapping.
- 045b0e6: Build with Vite instead of Rollup. The packages are now ESM-only: the CommonJS and UMD builds and the `index.cjs` entry points are gone, so `require()` no longer works. Styles ship as `lib/index.css`, which `lib/index.js` imports and which is also exported as `<package>/index.css`.

### Minor Changes

- a86a925: Simplify the internal picker components: move date and time formatting to `utils.js` and set the luxon locale and time zone once in the entry component.

  Share the today and tomorrow calculation between the date labels and picker summary.

  Share the date-choice start calculation between mobile and desktop pickers.

  Extract the desktop picker controls and closed picker view into separate components.

  Clarify the desktop time option filtering logic.

  Simplify desktop selection and blur handling while preserving their behavior.

  Select the highlighted desktop time when leaving the list with Tab after arrow-key navigation.

  Restore the selected time when arrow navigation is abandoned without a selection.

  Consolidate screen-reader open and close announcements.

  Simplify the "now" timer and ensure it starts when switching from a fixed current time.

  Add an optional `mobilePicker` prop to select the picker layout independently of user-agent detection. When the desktop picker is used, its time intervals also follow the selected mode.

### Patch Changes

- 42185ef: Use a black keyboard-only focus ring on the buttons, which Firefox showed with a dotted border. The date and time selects get the themed shadow border when focused. Add a hover style to the "Depart now" button, with a darker border and text like the design system secondary button. The shadow and hover colors come from the design token `--color-button-hover`.
- a86a925: Fix a crash when the colon is deleted from the typed time or four digits are pasted. Four typed digits are now formatted as a time, e.g. 1211 becomes 12:11. The desktop time field now consistently ignores characters other than digits and the colon, also when they replace the selected text. Give the mobile time picker dialog an accessible name. Keep the time choices in order when "now" is selected close to midnight. Keep the date and time lists of the desktop picker up to date when the picker is open over midnight, while "now" is selected, or when serviceTimeRange changes.
- b207141: Take the media query breakpoints from `@hsl-fi/design-tokens`, a new peer dependency. The output is unchanged.
- 244c3eb: Show a black focus ring on the search input, the datetimepicker selects, the via point slack select and the favourite name input only for keyboard focus. Mouse focus keeps the themed shadow border. The components read the keyboard state from a `data-input-modality="keyboard"` attribute on the root element, which the app sets.
- 9be4b95: Use the `git+https` repository URL and add `repository.directory` to package.json so that the Repository link on npm opens the package folder, where the changelog is.
- bcd6ddb: Rename the stylesheets to `*.module.scss`. The generated class names now start with `styles-module_` instead of `styles_`.
- cdc53fd: Drop the `@hsl-fi/sass` peer dependency. The styles use plain media queries instead of its mixins, with unchanged output.
- 83bd063: Use the Sass module system (`sass:list`, `@use`) instead of global functions and `@import`. The output is unchanged.
- 65156fb: Update the peer dependency ranges of `react-intl` and `downshift`, and the `axios` dependency, to the latest minor versions.
- Updated dependencies [27378cf]
- Updated dependencies [9be4b95]
- Updated dependencies [c027495]
- Updated dependencies [6a1304c]
- Updated dependencies [42bc24d]
- Updated dependencies [045b0e6]
  - @digitransit-component/digitransit-component-icon@6.0.0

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
