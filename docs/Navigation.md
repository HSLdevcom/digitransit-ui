# Application navigation and hierarchy

Navigation in digitransit-ui should, whenever possible, adhere to the [Material Design guidelines](https://material.io/guidelines/patterns/navigation.html#navigation-up-back-buttons). Read that document first to get an idea of the concept and terminology.

## Itinerary search lifecycle

Changing itinerary search inputs invalidates pending requests from the previous
search. Late results and errors must not update the view or trigger further
query iterations. This also applies to alternative plans and earlier/later
requests, and pending results are ignored when the itinerary page unmounts.

Unmounting the itinerary page always stops its MQTT client, including subscriptions
started by the navigator, regardless of whether itinerary vehicles are displayed.

## Mobile map and bottom sheet

`MobileView` keeps the bottom sheet stationary while `enableBottomScroll` is false
in Navigator. The drawer has no spacer or user scrolling in this mode, and pointer
events above the sheet pass through to the map. Leaving Navigator restores the
ordinary scrollable drawer at its middle position.

`MapBottomsheetContext` supplies the measured overlap between the map's bottom and
the visible `.content-container` top, plus a `setMapElement` ref for `MapContainer`.
Drawer scrolling, resize observation and window resizing update this measurement.
`MapContainer` exposes it as `--bottom-sheet-overlap` for map controls and passes it
to `Map` for bounds padding. Control spacing accounts for the sheet's raised edge;
it must not depend on drawer `scrollTop` or a percentage of the viewport.
The positioning rules apply only to maps with a bottom sheet.

For these maps, `Map` also observes the Leaflet container size and rebuilds bounds
options when its dimensions or requested focus change, using the latest sheet
overlap. This refits the current itinerary or point focus into the visible map area
after resizing, even when the sheet height stays unchanged. Scrolling the sheet
alone moves the controls without recentering the map.

## Shared itinerary viewer

`/share?journey=<uuid>` loads a server-stored snapshot in a read-only viewer
without mounting the planner or saving the recipient's preferences. The position
provider is available but does not request geolocation until the user acts.
Share links use the same language prefixes as other pages. Older links with a
`locale` query parameter redirect to the corresponding language path.
Shares expire 7 days after creation or the latest identical submission. Reads
do not extend expiry, and eviction may make shares unavailable earlier.
Share pages use `noindex` and `no-referrer`
because the UUID grants access to the snapshot.
Invalid links and unavailable or expired shares have distinct messages.
Retrieval and rendering failures offer a return to the configured front page;
retry is available except when the link itself is invalid.
When the saved journey has started, an information note offers a new search at the
current time with the same origin and destination. Journeys that have not yet
started do not show this note unless their snapshot lacks the data needed for
navigation.
The viewer tries to confirm fares by matching a new planner result against the
saved journey. If no unique match with usable fares is found, saved fares are
shown and only a general ticket or app link is provided. Saved fares may be
outdated.
The navigator likewise avoids treating saved fares as current. Ended journeys
do not trigger a fare-refresh request.

On mobile, supported journeys ending in the future and starting less than 24 hours
ahead offer the ordinary navigator when navigation is enabled and transit leg IDs,
geometry and stops are available. Starting it explicitly opens the introduction and
geolocation permission flow. Live leg refreshes and vehicle subscriptions run only
in the navigator; exiting or finishing returns to the saved shared view.
Reloading the same share resumes its session using the stored `sharedItineraryId`.
Opening a different share does not resume or overwrite that session. Desktop does
not offer or resume navigation.

## Language in URLs

The URL path is the only source of the page language; there is no language cookie and no
`Accept-Language` negotiation.

- The default language (`config.defaultLanguage`) is served without a prefix: `/reitti/A/B`.
- Other languages in `config.availableLanguages` keep a `/{lang}/` prefix on every page:
  `/en/reitti/A/B`.
- `/{defaultLanguage}/…` gets a 301 to the same path without the prefix (`/fi/x` → `/x`). With
  `redirectReittiopasParams`, old reittiopas prefixes that aren't available (e.g. `/ru/`) get a 302.
- Paths with repeated slashes or backslashes get a 301 to single slashes (`//sv/x` → `/sv/x`,
  `src/server/middleware/slashMiddleware.js`) before anything else runs.

### Server

`src/server/middleware/languageMiddleware.js` reads the prefix with `getLanguageFromPath`
(`src/shared/utils/languageUtils.js`) and sets `res.locals.language`, which `shell.js` renders as
`<html lang>`. The shell also adds `hreflang` links for every available language, an `x-default`
link (the default language) and a self-referencing `canonical` link. These have no query: our
parameters only change the time, view or tracking of a page, not which page it is.

Automatic SSO login starts on the same pages in every language (`isSsoLoginPage` in
`src/server/passport-openid-connect/openidConnect.js`). The page a user logs in or out from decides
the language of the identity provider and of the page shown after logout.

### Client

`src/client/client.jsx` reads the language from `document.documentElement.lang` and gives the
router a basename of `getLanguagePrefix(config, language)` (farce's basename middleware, see
`createHistoryMiddlewares` in `src/client/routes/routes.jsx`). So routes, links and `router.push()` use
paths without the prefix, and the router adds it to the browser URL.

Which location to use:

- App logic (route matching, analytics context, which page this is): `match.location`, without
  the prefix.
- A real browser URL (login/logout `returnTo`, manifest `start_url`, `og:url`, page view
  analytics): `router.createHref(match.location)`, with the prefix.
- `window.location`: only outside the router, e.g. before it starts in `client.jsx`. ESLint flags
  reads of `window.location`/`document.location` `pathname`, `search` and `href` in client code;
  disable the rule on a line only with a reason.

The language links (`LangSelect`) use `createLanguageHref`, which swaps the prefix of the current
page. They are plain links, so switching language loads the page again with a new basename.

The embedded search (`/haku`) is an exception: its language comes from a `?lang=` query parameter
(the default language when missing), since existing embeds on other sites use it. A
language-prefixed `/{lang}/haku` is redirected to `/haku?lang={lang}`, and the default language
prefix is removed as usual.

## Application view hierarchy

![Hierarchy](https://raw.githubusercontent.com/HSLdevcom/digitransit-ui/master/docs/images/hierarchy.png)

## Up button ![Up Button](https://raw.githubusercontent.com/HSLdevcom/digitransit-ui/master/docs/images/up.png)
The Up button is only present in the mobile layout of the service. The Up button moves the user to the view above it in the hierarchy. It does not move across the crosslinks in the service. The Up button is replaced by the home button in the desktop UI, as there is only a single level of views.

## Back button
The browser's back button should move the user back to the previous view in the browser history. The back button also closes any menus and modals, such as the main menu and search settings, search modals, opened tabs on the front page. It should also minimize any maximized maps on mobile. The back button should not return you to the previous state of the same view, such as when moving between tabs in the route view, when updating settings in the summary view or viewing different itineraries on the desktop version.
