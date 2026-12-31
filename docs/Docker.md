# Docker

The `Dockerfile` has two stages:
- **builder** installs the dependencies and builds the packages and the app.
- **runtime** contains the built app and its production dependencies only.

The image serves on port 8080 and has a health check on `/`.

## Run a published image

```sh
docker run -p 8080:8080 hsldevcom/digitransit-ui:v3
```

Then open http://localhost:8080.

- Without `CONFIG`, the server picks the config by the request's host name (`themeMap` in
  `src/server/configs/default.js`), so `localhost` gets the white-label `default` config.
- Add `-e CONFIG=hsl` to serve one region's config regardless of the host.

Tags, pushed by CI:
- **Branch tags:** `v3`, `next` and `hotfix` point to the latest build of that branch.
- **Single builds:** each build also gets a permanent `<branch>-<timestamp>-<commit>` tag.
- **Releases:** `v3-prod` (plus a timestamped variant) points to the image of the latest release.

## Build an image

```sh
docker build -t digitransit-ui .
```

This needs BuildKit, which is the default in Docker 23 and later. Build arguments:
- **`--build-arg CONFIG=<name>`** builds assets for that config only. The build is faster, but the
  image then serves only that config.
- **`--build-arg WEBPACK_DEVTOOL=<devtool>`** sets webpack's source map type (default `source-map`);
  `false` builds no source maps.

`.dockerignore` is an allow-list. If the build needs a new file or directory, add a `!path` line for it.

## Environment variables

Set these with `-e NAME=value` when running the image.

| Variable | Use |
| --- | --- |
| `CONFIG` | Config to serve. Empty: chosen by host name. |
| `BASE_CONFIG` | Config to merge the served config onto, instead of `default`. Also served when `CONFIG` is empty and no host matches. |
| `RUN_ENV` | `development` makes the server use development backends. Anything else, or empty, means production. |
| `ITINERARY_SHARING` | `true` enables itinerary sharing controls, the sharing API and its Redis client. Before enabling it in a deployment, verify Redis isolation and the Cloudflare rules below. |
| `REDIS_HOST_ITINERARY_SHARE` | Itinerary-sharing Redis host. Defaults to `localhost` when unset or blank; never inherits `REDIS_HOST`. |
| `REDIS_PORT_ITINERARY_SHARE` | Itinerary-sharing Redis port, default `6379`. |
| `REDIS_KEY_ITINERARY_SHARE` | Itinerary-sharing Redis password. When set, enables Redis authentication and TLS; when omitted, the connection is unauthenticated and non-TLS. Each deployment owner must decide its credential policy before rollout. |
| `PORT` | Port the server listens on, default `8080`. |
| `API_URL` | Base URL of the Digitransit APIs, default `https://dev-api.digitransit.fi`. |
| `OTP_URL` | OpenTripPlanner URL, default derived from `API_URL` and the config. |
| `GEOCODING_BASE_URL` | Geocoding API URL, default `${API_URL}/geocoding/v1`. |
| `MAP_URL` | Base URL of the map tiles, default `https://dev-cdn.digitransit.fi`. |
| `ASSET_URL` | URL prefix for the built assets, e.g. a CDN. Empty: served by the app. |
| `STATIC_MESSAGE_URL` | URL of the static messages (`matka` config only). |
| `API_SUBSCRIPTION_TOKEN` | API subscription key sent with API requests. |
| `API_SUBSCRIPTION_HEADER_NAME`, `API_SUBSCRIPTION_QUERY_PARAMETER_NAME` | Header and query parameter names for the key. |
| `NODE_OPTS` | Node.js command-line options, default `--title=digitransit-ui`. |

`src/server/configs/` reads more variables for specific features. Search it for `process.env`.

### Itinerary sharing

The app does not enforce per-IP sharing limits. Before setting `ITINERARY_SHARING=true`,
configure and verify Cloudflare rules for every sharing hostname:

- Limit `POST /api/shared-itineraries` to 50 requests per client IP per hour.
- Limit `GET` and `HEAD /api/shared-itineraries/:id` to 10 requests per client IP per minute.

Cover equivalent path casing and trailing slashes, and ensure the rules apply regardless of
query parameters. Verify the limits and blocked responses in the deployed environment.
The deployment must prevent direct access that bypasses Cloudflare. Do not cache API responses.
The app separately caps active shares across all deployments using the same Redis instance:
100 when `RUN_ENV=development`, otherwise 2,000. Cloudflare rule configuration is external to
the application and is not checked by the feature flag.

Shares contain journey details and are accessible to anyone with the link. A record expires
seven days after creation or the latest identical submission; reading it does not extend its
TTL. Identical submissions can renew it repeatedly. Eviction, data loss or an outage can make
a share unavailable earlier; expiry is not a guarantee of availability. Redis backups and
replicas can retain copies beyond the live record's TTL, so their access and retention must
follow the deployment's privacy policy.

Snapshots may include fare products captured at sharing time. New readers accept
older snapshots without them, but older readers reject snapshots containing fares.
Avoid mixed-version operation when enabling this change; on rollback, older
versions cannot read new fare-bearing records.

Sharing and OIDC sessions use separate Redis instances. Provision and verify independent
instances, including their memory and failure domains; separate clients, key prefixes, logical
databases or endpoint aliases on the same instance are not isolation. The share count limit is
not a memory reservation: snapshots can be up to 64 KiB each, plus envelope, index and Redis
overhead. Monitor memory, evictions, sharing capacity, persistence, backups and retention.
Redis eviction or loss of the non-expiring sharing indexes can also affect capacity accounting;
verify the deployed eviction policy and recovery procedures.

Before rollout, inventory live shares and approve whether to preserve or invalidate them.
Coordinate all replicas on a single cutover so old and new binaries do not write to different
stores. Define a rollback that accounts for links written or renewed after cutover, and retain
the old store and credentials through the approved rollback and retention windows. Do not copy
OIDC session data or delete old sharing records during application startup.

When Redis is unavailable, the API returns 503; reaching the share cap returns 429. Clients
can retry, but a timed-out create may already have succeeded. Sharing API operational logs
identify storage, capacity and configuration failures without including the identifier,
snapshot or exception message.

Eligible shared views make a planner request to refresh fares, using the saved
journey endpoints, via points and planning time. The request does not replace
the saved journey. Monitor the resulting planner traffic and apply the same
privacy controls as for ordinary planning requests.

Before enabling sharing, audit Cloudflare, proxy and application logs to ensure that share
query strings, API identifier paths and request bodies are not recorded. Also verify the
actual analytics tags and their network requests on direct loads and client-side navigation:
third-party scripts may read the browser URL even when the app's own pageview omits the query.
The app's referrer policy and metadata do not prevent those scripts or infrastructure logs
from seeing a share URL.

## CI

`.github/workflows/dev-pipeline.yml` runs on every push to `v3`, `next` or `hotfix`. It:
1. builds the image;
2. runs `.github/workflows/scripts/docker_smoke_test.sh`, which checks that the front page loads and
   that missing assets return 404;
3. pushes the branch and timestamped tags.

Publishing a GitHub release runs `.github/workflows/prod-pipeline.yml`, which re-tags the release
branch's image as `v3-prod`.
