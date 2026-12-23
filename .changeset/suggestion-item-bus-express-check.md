---
'@digitransit-component/digitransit-component-suggestion-item': patch
---

Fix the bus-express mode check, which compared against a boolean instead of the mode list, so the bus-express icon was never chosen for stops with a `BUS-EXPRESS` mode among several.
