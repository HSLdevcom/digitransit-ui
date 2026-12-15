---
'@digitransit-component/digitransit-component-autosuggest': patch
'@digitransit-component/digitransit-component-autosuggest-panel': patch
'@digitransit-component/digitransit-component-datetimepicker': patch
'@digitransit-component/digitransit-component-favourite-modal': patch
---

Show a black focus ring on the search input, the datetimepicker selects, the via point slack select and the favourite name input only for keyboard focus. Mouse focus keeps the themed shadow border. The components read the keyboard state from a `data-input-modality="keyboard"` attribute on the root element, which the app sets.
