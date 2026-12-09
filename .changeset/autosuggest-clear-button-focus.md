---
'@digitransit-component/digitransit-component-autosuggest': patch
---

Show a visible focus outline on the clear button in Firefox. The outline used a `-webkit-` only value that Firefox ignores. It is now shown only for keyboard focus. The same outline is added to the mobile search back arrow and "clear search history" button. In the mobile search the clear button is vertically centered in the field, and "clear search history" keeps its height when the list is long.
