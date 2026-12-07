---
'@digitransit-component/digitransit-component-autosuggest': patch
'@digitransit-component/digitransit-component-autosuggest-panel': patch
'@digitransit-component/digitransit-component-control-panel': patch
'@digitransit-component/digitransit-component-datetimepicker': patch
'@digitransit-component/digitransit-component-favourite-bar': patch
'@digitransit-component/digitransit-component-suggestion-item': patch
---

Drop the `@hsl-fi/sass` peer dependency. The styles use plain media queries instead of its mixins, with unchanged output.
