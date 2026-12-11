---
'@digitransit-component/digitransit-component-datetimepicker': minor
---

Simplify the internal picker components: move date and time formatting to `utils.js` and set the luxon locale and time zone once in the entry component.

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
