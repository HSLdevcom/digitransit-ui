# Testing

## Browser automation for AI agents (Playwright MCP)

`.mcp.json` registers a pinned `@playwright/mcp` server (run via `npx`, not a project dependency) that lets AI agents such as Copilot CLI browse the app. It is for interactive exploration, not a test runner.

### Setup

1. Install Google Chrome: `npx -p @playwright/mcp@0.0.84 playwright install chrome` (needs sudo on Linux) or from google.com/chrome.
2. Start `copilot` from the repository root and accept the folder trust prompt (project MCP servers load only in trusted folders). Check with `/mcp`.
   If the server doesn't show up, register it for your user: `copilot mcp add playwright -- npx @playwright/mcp@0.0.84 --browser chrome --headless`.
3. Start the app with `yarn run dev` and let the agent open http://localhost:8080.

Other agents: use their own MCP configuration with the same command and arguments. Bump the pinned version in `.mcp.json` by hand.

## Unit tests

Unit tests can be run locally. This uses the [Vitest](https://vitest.dev/) test
runner (`vitest.config.js`'s `client` project, plus a `server` project that runs
`test/unit/server/**` in a plain Node environment instead of jsdom) with globals
enabled, so `describe`/`it`/`expect`/`vi` are available without imports (imports are still used
throughout the suite for clarity/lint compliance). The pattern being watched
is `'test/unit/**/*.test.{js,jsx}'`. Assertions use Vitest's native `expect` API and
mocking uses `vi.fn()`/`vi.spyOn()` (`vi.mock()` only in the server tests and the client
setup file, see [Shared environment of the client tests](#shared-environment-of-the-client-tests)).
Set environment variables with `vi.stubEnv()`
(undone by `vi.unstubAllEnvs()`) rather than assigning to `process.env`, which can't restore an
originally unset variable.

`test/unit/` mirrors `src/`: the tests of `src/client/component/Foo.jsx` are in
`test/unit/client/component/Foo.test.jsx`. Shared helpers are in `test/unit/helpers/`, and
fixtures used by several files are in `test/unit/test-data/`.

Using yarn

```sh
yarn run test-unit
```

Run only the client or only the server tests (`test/unit/server/**`)

```sh
yarn test-unit-client
yarn test-unit-server
```

Server-only tests generate the shared-itinerary descriptor first; no prior client
test or Relay run is needed.

The shared-itinerary Redis integration test is skipped unless
`SHARED_ITINERARY_REDIS_TEST_PORT` is set. It requires a dedicated, isolated
Redis database on localhost that is empty before the test starts. Never use a
shared or production instance.
Shared-ticket unit tests mock planner responses to exercise matching and fare
fallbacks; use a live OTP smoke test to verify real planner results separately.

Run a single test file (any part of its path) or tests by describe/it name. Use
`test-unit-server` instead for server tests.

```sh
yarn test-unit-client <path-substring>
yarn test-unit-client -t "<name-pattern>"
```

Using the continuous watch mode

```sh
yarn run test-unit -- --watch
```

### Shared environment of the client tests

The `client` project runs with `isolate: false`: the test files of a worker share one
jsdom environment and one module registry instead of recreating them for every
file, which makes the suite several times faster. The other projects keep
Vitest's default isolation. A test must therefore leave nothing behind that a
later file could see. After every test, `test/unit/helpers/vitest.setup.js`
unmounts rendered components, restores spies, stubbed globals, real timers and
the Luxon `Settings` (zone, locale, `now`) to the setup file's values, and clears
`localStorage`/`sessionStorage`. Beyond that:

- Set the Luxon locale/zone/`now` a test depends on in its own `beforeEach`, as
  the default locale is `fi`. Don't "restore" them to other values afterwards.
- Never mutate shared fixtures or helper objects such as `mockContext`; derive
  a copy instead, e.g. `createTestConfig({ ... })`.
- Create stateful objects, such as a `FavouriteData` store, for every test
  instead of using the app-wide singleton.
- Stub `window` properties with `vi.stubGlobal()` rather than assigning to them.
- Undo other changes to shared objects, e.g. remove `fetch-mock` routes and call
  history after each test, and don't leave requests or timers running after a
  test has ended.
- Don't call `vi.mock()` in a test file (enforced by ESLint). A module mock
  applies to one file, while each module is evaluated only once per worker: the
  mock misses modules that an earlier file already imported, and leaks into
  later files through the modules imported while it was active. Instead, stub
  the export with `vi.spyOn()` on the module namespace in `beforeEach`. Modules
  that read the export when they run (render, call) see the stub, which is
  restored after each test; one that captures the export when it loads (e.g. by
  wrapping it in `memo()`) doesn't. Only exports of modules that Vitest
  transforms can be stubbed (Vitest throws for externalized ones):

  ```jsx
  import * as timeUtils from '../../../../src/client/utils/timeUtils';
  import * as DepartureRowModule from '../../../../src/client/component/DepartureRow';

  const DepartureRowStub = () => <tr />;

  beforeEach(() => {
    vi.spyOn(timeUtils, 'unixTime').mockReturnValue(1700000000);
    // a component is replaced through the getter of its export
    vi.spyOn(DepartureRowModule, 'default', 'get').mockReturnValue(
      DepartureRowStub,
    );
  });
  ```

  Relay is the exception to the `vi.spyOn()` rule: `vitest.setup.js` stubs
  `react-relay` and `react-relay/hooks` once, and a test configures the stubs
  through `relayMock` from `test/unit/helpers/mock-relay.js`, never with its own
  mock or spy. `useFragment` returns the data it is given, so pass resolved data
  as the fragment prop. Queries are matched by query node or name, or by `null`
  for all queries; the registrations and recorded calls are cleared after each
  test:

  ```jsx
  import { relayMock } from '../helpers/mock-relay';

  relayMock.query(TripLinkQuery, { trip }); // useLazyLoadQuery result
  relayMock.query(null, relayMock.pending); // suspends every query
  relayMock.fetch(null, response); // fetchQuery(...).toPromise() resolves to it
  relayMock.fetch(null, variables => promise); // the test resolves it itself
  expect(relayMock.fetchCalls).toHaveLength(1); // { query, variables, options }
  ```

  Without a registration `useLazyLoadQuery` returns `{}` and `fetchQuery` never
  resolves. A module mock that every other test file needs also belongs in
  `vitest.setup.js`.

If a test passes alone but fails in the full run, another file has likely left
state behind. This runs all files in one worker in a reproducible random order:

```sh
yarn test-unit-client --maxWorkers=1 --sequence.shuffle.files --sequence.seed=<n>
```

### Accessibility tests

Every test in the client and component package suites is checked with
[axe-core](https://github.com/dequelabs/axe-core): after each test, an automatic
scan runs the WCAG 2.x A/AA and axe best-practice rules on `document.body`
and fails the test on any violation. The checks come from the private
`@digitransit-ui/test-utils` package (`packages/private/test-utils`), whose
setup file is registered for both suites in `vitest.config.js`.

A component rendered on its own, such as a list row, has no parent list, so
the scan ignores list items without their list (the `listitem` rule and the
list item nodes of `aria-required-parent`). It also skips tests that have
already failed and tests that ran `toHaveNoA11yViolations()`.

The `toHaveNoA11yViolations()` matcher runs the full rule set on an element.
Use it for components that render their own lists, and for states a test moves
on from, such as an open menu, since the scan only sees the DOM at the end of
the test. Pass `document.body` to include portals such as modals:

```jsx
it('has no accessibility violations', async () => {
  renderWithProviders(<StopList stops={stops} />);
  await expect(document.body).toHaveNoA11yViolations();
});
```

The matcher must be awaited; a test that doesn't await it fails.

Fix the markup where possible. For a known issue that cannot be fixed yet, pass
an allow entry. The `rule` must be an axe rule id and the `reason` is required.
`selector` limits the entry to nodes inside matching elements (also across
shadow roots), and an entry that matches nothing fails the test so the list
cannot go stale:

```js
await expect(document.body).toHaveNoA11yViolations({
  allow: [{ rule: 'button-name', selector: '.legacy', reason: 'See #1234' }],
});
```

For the automatic scan, `allowA11y()` takes the same entries, in a test or a
`beforeEach`. `skipA11yScan(reason)` skips the scan for a test whose DOM
can't be scanned:

```js
import { allowA11y, skipA11yScan } from '@digitransit-ui/test-utils';

beforeEach(() => {
  allowA11y([{ rule: 'button-name', selector: '.legacy', reason: 'See #1234' }]);
});
```

jsdom has no layout or canvas, so the helper disables the rules that need them
(`color-contrast`, `label-content-name-mismatch`, `target-size`), as well as
`region`, because rendered components are not inside page landmarks. Contrast,
target size, focus order and full-page structure still need manual checks or a
browser-based test. Static JSX checks come from
`eslint-plugin-jsx-a11y` in `yarn lint`.

Components from `packages/digitransit-component` are resolved from their built
`lib/` in client tests, so run `yarn packages-build` after changing them (as
`yarn test-unit` does).

### Troubleshooting: HSL modal app element warning

Opening `@hsl-fi/modal` can fail with:

```text
react-modal: App element is not defined. Please use `Modal.setAppElement(el)` or set `appElement={el}`.
```

The client test setup turns `console.error` into an exception, so this warning
fails the test. With `@hsl-fi/modal` 0.3.2, two details cause this:

- The package can resolve a separate installed copy of `react-modal`. Calling
  `setAppElement` on the app's imported copy does not configure that copy:
  each instance maintains its own app-element state.
- The HSL wrapper consumes its `appElement` prop and calls the underlying
  `setAppElement` in `useEffect`, rather than forwarding the prop. An initially
  open modal mounts its portal before that effect runs. A later test may pass
  because the effect has since initialized the shared instance.

Importing `Modal` from `@hsl-fi/modal` does not expose `setAppElement`: it exports
a wrapper component, not the underlying `react-modal` component or its static
methods. Creating a `#app` element alone therefore does not resolve this issue.

For tests focused on content and callbacks, stub the wrapper as in
[NavigatorIntroModal.test.jsx](../test/unit/client/component/itinerary/navigator/navigatorintro/NavigatorIntroModal.test.jsx):

```jsx
import * as HslModalModule from '@hsl-fi/modal';

// eslint-disable-next-line react/prop-types
const ModalStub = ({ isOpen, children }) => (isOpen ? children : null);

beforeEach(() => {
  vi.spyOn(HslModalModule, 'default', 'get').mockReturnValue(ModalStub);
});
```

This preserves the content under test without exercising third-party portals
or initialization timing. It does not test modal accessibility, focus handling,
or dismissal behavior.

If a test needs the real modal, Node's `createRequire` can load the exact
`react-modal` instance resolved from the HSL package and initialize it before
rendering:

```js
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const requireHslModal = createRequire(require.resolve('@hsl-fi/modal'));
const HslReactModal = requireHslModal('react-modal');

beforeAll(() => {
  HslReactModal.setAppElement(document.querySelector('#app'));
});
```

The `#app` element already exists, as the setup file creates it once per worker.
Resolving from the package avoids hardcoding a nested `node_modules` path and
handles both nested and hoisted installations. This workaround was confirmed to
pass the two navigator intro tests, but was replaced with the focused stub to
avoid coupling shared setup to a dependency's internal dependency. Do not
disable ARIA hiding merely to suppress the warning. The upstream fix is to
supply the app element to the underlying modal before its portal mounts.
