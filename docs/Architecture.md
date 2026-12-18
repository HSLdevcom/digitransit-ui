Digitransit-ui is a React based web application. The following bullet points describe the architecture on a overview level and provide guidelines on how the code should be.

# Logic (i.e. HTML + JS in traditional web)
 - Front-end is written using modern JavaScript (ES2015)
 - Use Babel to transpile it into ES5
 - We could provide a different bundle for modern browsers using widely-supported ES6 syntax
 - Polyfills are injected at build time by `@babel/preset-env` (`useBuiltIns: 'entry'`, core-js 3) via a single `import 'core-js/stable'` in `src/client/client.jsx` based on the `browserslist` targets
 - React + JSX
 - Airbnb styleguide for ES6 and React

## Additions to Airbnb style guide
 - Use object property spread instead of `Object.assign` when creating new objects: *not* `Object.assign({}, {state}, {a: 1, b: 2})`, but *instead* `{...state, a: 1, b: 2}`
 - Prefer named default function and class declarations (`export default function Component()`) over separate trailing default exports. Keep separate exports when needed for wrappers, singleton instances, or other values.
 - Omit redundant React `displayName` assignments when the function name already provides the same label. Keep names needed for anonymous wrappers and intentional aliases.

## Components
  - Components are function components that fetch data and manage state with hooks
  - Some components are still split into views and `*Container` components wrapped with Relay HOCs (`createFragmentContainer` etc.), but we are moving away from this pattern
  - Components should include unit tests, preferably using React Testing Library

React components can access data in two different ways:
- OpenTripPlanner GraphQL queries with Relay
- Other state with React hooks and context

Basically, division between alternatives is:
- GraphQL is used to fetch data from server
- Non-GraphQL requests may use a focused data helper or React context

Configuration is exposed by `ConfigProvider` and `useConfigContext` in
`src/client/hooks/ConfigContext.jsx`. The provider wraps the other app providers in
`src/client/client.jsx` so they can also access configuration.

Realtime vehicle information is owned by `RealTimeInformationProvider` in
`src/client/hooks/RealTimeInformationContext.jsx`. `useRealTimeInformation` subscribes
to vehicle snapshots, published at most once per second. `useRealTimeActions`
provides stable connection and subscription controls without subscribing to
vehicle updates. The provider closes MQTT clients and cancels pending updates
on unmount; MQTT helpers deliver messages through callbacks rather than
actions.
GeoJSON fetching uses `useGeoJsonObjects` in
`src/client/hooks/useGeoJsonObjects.js`. It loads configured layers from a hook and
shares fetch promises across map and dialog consumers. Layer visibility
settings are in `MapLayerContext` (`src/client/hooks/MapLayerContext.jsx`).
Old-searches history is managed by
named functions in `src/client/data/SearchHistory.js`, which read/write
`localStorage` directly. Unlike favourites, nothing reactively subscribes to
this data, so it has no Context/hook layer.

Search services are exposed through the framework-agnostic singleton in
`src/client/data/SearchServices.js`, initialized before rendering and connected to
`PositionProvider` for current position access. The provider also wraps the shared
itinerary route; mounting it does not request geolocation. Autosuggest adapters import
the singleton directly and pass it through the existing `searchContext` package prop;
it is not part of the React search context value. Each `SearchAutosuggest` or
`SearchAutosuggestPanel` adapter mounts its own `SearchProvider` from
`src/client/hooks/SearchContext.jsx`. The provider owns pending geolocation;
`useSearchContext` exposes selection handling and instance-local map controls.
`SearchSelectionBoundary` replaces the input with the map picker while
keeping its provider mounted. Do not mount a global search provider:
different search instances have independent callbacks and embedded behavior.
Journey endpoints remain in `ItineraryLocationContext`.

Shared itineraries store scheduled data without live information. The viewer
uses the ordinary itinerary details and map. The saved view disables live data
through the shared live-data provider; the navigator map enables it only during
an explicitly started navigation session. The shared page owns the read-only
interaction restrictions and reuses the ordinary map focus and responsive layout.
Snapshots include the fares available when shared. The viewer makes a separate
planner request to look for the same journey; only a unique matching result
provides current fares. The result is kept in memory and never replaces the
snapshot. A failed or unmatched lookup displays the saved fares, which may be
outdated, and uses a general ticket or app link.
After an explicit mobile start, `useNavigatorSession` stores the shared journey in
the ordinary navigator storage with a `sharedItineraryId` resume key. The navigator
refreshes its own legs without modifying the server snapshot. Shared-page vehicle
topics are selected on start and frozen while navigating, like the ordinary
itinerary page; the navigator still selects its relevant topics when its cards
mount. Exiting or unmounting stops the shared-page subscriptions.

Responsive layout state is owned by `BreakpointProvider` in
`src/client/hooks/BreakpointContext.jsx`, mounted in `src/client/client.jsx`.
Functional consumers use `useBreakpoint()` from that module. Breakpoints are
`small` below 400px, `medium` from 400px to below 900px, and `large` from 900px.
`DesktopOrMobile` calls only the selected render callback (`large` uses
`desktop`; both other values use `mobile`). The raw `BreakpointContext.Provider` accepts
an explicit value, for example in tests; it does not observe viewport changes.

![Architecture](https://raw.githubusercontent.com/HSLdevcom/digitransit-ui/master/docs/images/architecture.png)

Links:
* https://react.dev/
* https://github.com/relay-tools/found-relay/
* https://relay.dev/
* https://graphql.org/

# Server resources

[app.js](../src/server/app.js) creates Redis clients through
[services/redisClient.js](../src/server/services/redisClient.js), which owns
`REDIS_HOST`, `REDIS_PORT` and `REDIS_KEY` configuration for OIDC. When
`ITINERARY_SHARING=true`, sharing uses its own
`REDIS_HOST_ITINERARY_SHARE` (default `localhost`),
`REDIS_PORT_ITINERARY_SHARE` (default `6379`) and
`REDIS_KEY_ITINERARY_SHARE`. Its client has the offline queue disabled and can
run without OIDC. Both clients default to `localhost:6379`, so deployments
must configure separate Redis instances to isolate memory and failures.
A sharing key enables authentication and TLS; without one, the
connection is unauthenticated and non-TLS, so each deployment must choose its
credential policy before rollout.
`createApp()` returns the clients alongside the Express app so
[server.js](../src/server/server.js) can close them during graceful shutdown.
Before cutover, deployment owners must inventory live shares, approve migration
or invalidation, coordinate all replicas, and define rollback while preserving
the old store and credentials for the approved window. See [Docker deployment
guidance](Docker.md#itinerary-sharing).

# CSS (or styles in general)
See [Styles](Styles.md) for the current setup. The direction:
  - CSS Modules for new components
    - Prefer flexbox based layouts if it simplifies the layouting process
    - Containers read responsive layout state through `useBreakpoint()`; the client provider observes viewport width changes through a throttled resize listener

 - How to get there
    - Still a uncertain process
