# Cycling Atlas: web

The web client for Cycling Atlas, a private cycling app that shows you your personal
coverage map and statistics. It's a Vite + React + TypeScript PWA. All data comes from
[`cycling-atlas-api`](../cycloAtlas_Backend) (FastAPI + PostGIS, versioned at `/api/v1`).
This repo contains no backend code.

It's multi-user from the start: real sign-in, revocable per-device sessions, and every
cached query is dropped when a session ends. Running it single-user is a backend setting
(`REGISTRATION_OPEN=false`, the default), not a different frontend.

## Try the UI without the backend

```bash
npm install
npm run dev:mock             # http://localhost:5173
```

`dev:mock` loads `.env.mock`, which starts an in-browser fake API ([Mock Service
Worker](https://mswjs.io), handlers in `src/mocks/`). It follows the real API's contract,
so every screen works: any email and password signs in, uploads and Strava syncs produce
jobs that progress on their own, and the Account page lists devices you can revoke. Its
data persists in `localStorage` across reloads; "Sign out on every device" resets it.
Upload a file with `dup`, `indoor` or `broken` in its name to see the duplicate, skipped
and failed outcomes. Add `-- --host` to open it on a phone on the same Wi-Fi.

The mock exists only in the dev server: production builds contain none of it.

## Quick start (with the API)

Prerequisites: Node 22.12+ (see `.nvmrc`) and a running API (see the backend README;
`docker compose up` there serves it on `localhost:8000`).

```bash
npm install
cp .env.example .env.local   # defaults work against a local API
npm run dev                  # http://localhost:5173
```

In dev the Vite server proxies `/api` to `VITE_DEV_PROXY_TARGET` (default
`http://localhost:8000`), so the browser makes same-origin requests, and the API's
refresh cookie is set for `localhost:5173`. Registration is closed by default, so create
your account on the API side:

```bash
# in the backend repo
python -m app.cli create-user --email you@example.com
```

To check the production build and the PWA locally:

```bash
npm run build && npm run preview   # http://localhost:4173
```

## Scripts

| Script                    | What it does                                                  |
| ------------------------- | ------------------------------------------------------------- |
| `npm run dev`             | Dev server with HMR and the `/api` proxy                      |
| `npm run dev:mock`        | Dev server against the in-browser fake API (no backend)       |
| `npm run build`           | Type-check, then a production build with the service worker   |
| `npm run preview`         | Serve `dist/` the way production does                         |
| `npm run typecheck`       | `tsc -b` only                                                 |
| `npm run lint`            | ESLint (type-aware typescript-eslint, React hooks rules)      |
| `npm run format`          | Prettier, writing changes (`format:check` only checks)        |
| `npm test`                | Vitest unit tests                                             |
| `npm run gen:api`         | Regenerate `src/api/schema.d.ts` from `openapi/openapi.json`  |
| `npm run gen:api:backend` | Export the schema from the backend checkout first, no server  |
| `npm run gen:api:live`    | Fetch the schema from a running API first (`OPENAPI_URL=...`) |
| `npm run gen:pwa-assets`  | Regenerate the PWA icons from `public/favicon.svg`            |

## Configuration

Everything environment-specific lives in `VITE_*` variables (see `.env.example`), and the
app reads them only through `src/config/env.ts`. They end up in the browser bundle, so
never put secrets in them.

| Variable                 | Default                     | Purpose                                                                 |
| ------------------------ | --------------------------- | ----------------------------------------------------------------------- |
| `VITE_API_BASE_URL`      | empty (same origin)         | API origin in production, e.g. `https://api.example.com`                |
| `VITE_DEV_PROXY_TARGET`  | `http://localhost:8000`     | Dev server only: where `/api` is proxied                                |
| `VITE_MAP_TILES_URL`     | OpenFreeMap planet TileJSON | Any vector tile source using the OpenMapTiles schema                    |
| `VITE_MAP_GLYPHS_URL`    | OpenFreeMap fonts           | Glyphs for map labels                                                   |
| `VITE_USE_MOCK_STATS`    | `true`                      | Serve sample stats and coverage (see below)                             |
| `VITE_REGISTRATION_OPEN` | `false`                     | Show the sign-up screen. Keep it equal to the API's `REGISTRATION_OPEN` |
| `VITE_MOCK_API`          | `false`                     | Dev only: answer `/api` from `src/mocks` (`npm run dev:mock` sets it)   |
| `VITE_MAX_UPLOAD_MB`     | `50`                        | Client-side upload limit. Keep it equal to the API's `MAX_UPLOAD_BYTES` |

When the API runs on a different origin, add the web origin to the API's `CORS_ORIGINS`
(it's also the allow-list for the auth endpoints' Origin check). The refresh cookie is
`SameSite=Strict`, so in production serve the web app and the API from the same site
(e.g. `atlas.example.com` and `api.atlas.example.com`).

## What's in the app

- **App shell:** routing (React Router), a grayscale theme with the UCI colours reserved
  for "your" territory, a top bar on desktop and a bottom tab bar on phones (Atlas, Data,
  Connect, Account), and an installable PWA with an update prompt.
- **Auth:** sign-in with the API's short-lived access token and rotating refresh cookie,
  a sign-up screen when registration is open, and an Account page listing signed-in
  devices with revoke and sign-out-everywhere. Guarded routes return you to the page you
  asked for after sign-in.
- **Atlas (`/`):** a full-screen MapLibre globe on a custom grayscale style, always
  interactive. A tour (the intro, and the resting animation) spins it from space, flies in
  to frame your zones, holds and pulls back out. The first drag, scroll, pinch or key
  press hands you the camera; after 60 s without input the tour resumes. "Frame my rides"
  and "Play tour" sit top-left. With `prefers-reduced-motion` there's no tour: it frames
  your zones once. Country names are small and fade out by zoom 5, where city names take
  over. The old `/map` URL redirects here.
- **Zones:** each separate polygon of your coverage is a zone, identified by its **name**
  (on the map from zoom 5 and in the Data page), chosen by size:
  - under 1,000 km²: the main town or village, "Figueres (Spain)";
  - under 10,000 km²: the district, "Vallès Oriental (Spain)";
  - larger: the part of the region it covers, "South Catalonia (Spain)".

  Missing names fall back to the next level, then to coordinates; repeated names get a
  number. Zones are painted in the UCI colours blue, red, yellow, green, repeating after
  four (the name, not the colour, tells them apart). Black is left out because the dark
  world would swallow it. On the light map, yellow zones get a darker gold edge, since UCI
  yellow is almost invisible on light land. See `features/map/zones.ts`.

- **Light and dark:** the sun/moon button in the top bar (and on the sign-in screens)
  switches the whole app, map included, between dark (the default) and light. The
  choice is remembered per device and applied before the first paint. The map swaps its
  style in place, so the camera and the tour carry on.
- **Dashboard:** a black-and-white box docked over the bottom of the Atlas, with area
  (km²), total distance (km) and countries, linking to the Data page.
- **Data (`/data`):** coverage figures and a list of zones (colour, number, area, share,
  "Show on map", which opens the Atlas framed on that zone), then your rides from
  `GET /activities`: totals, longest ride, distance per month over the last 12 months
  (bar chart with a table view) and the latest rides.
- **Connect your rides (`/connect`):** drag-and-drop GPX/FIT upload, Connect with Strava
  (the full OAuth round trip) and a Garmin card. After an import you see live progress
  for that batch and a list of recent imports, polled while any job is still running.

## How it fits together

```
src/
  main.tsx              providers: TanStack Query → Auth → Router
  config/env.ts         the only place that reads import.meta.env
  api/
    schema.d.ts         GENERATED from openapi/openapi.json; don't edit by hand
    client.ts           openapi-fetch client + auth middleware + unwrap()
    errors.ts           ApiError and FastAPI error-message flattening
    queryKeys.ts        every query key, for consistent invalidation
  auth/
    session.ts          access token in memory, refresh/rotation, cross-tab lock + sync
    AuthProvider.tsx    session -> React state, /users/me, cache reset when a session ends
    guards.tsx          <RequireAuth> / <PublicOnly> route wrappers
  app/                  router, layout shell, query client defaults
  features/
    map/                GlobeMap, grayscale style, zones + coverage layers, globe tour
    stats/              stats types, metric registry, dashboard, data hooks (mock for now)
    data/               Data page: ride aggregation, monthly chart, activities query
    connect/            upload, Strava, Garmin, ingestion-job progress, OAuth callback
  pages/                Atlas (home), account, login, register, 404
  mocks/                in-browser fake API for `npm run dev:mock` (dev only)
```

### Typed API client

`openapi/openapi.json` is a committed snapshot of the API schema. It was exported from
the backend's FastAPI app. `npm run gen:api` turns it into `src/api/schema.d.ts`, and
`openapi-fetch` checks every path, parameter and response against it. When the API
changes, run `npm run gen:api:backend` (it imports the FastAPI app from
`../cycloAtlas_Backend` with that repo's `.venv`; set `BACKEND_DIR` if it lives
elsewhere) or `npm run gen:api:live` with the API running. `tsc` then shows every call
site that broke.

### Auth and sessions

This follows the API's session model (`app/auth/router.py` in the backend):

- `POST /auth/login` returns a 15-minute access JWT and sets the refresh token as an
  httpOnly cookie scoped to `/api/v1/auth`. The access token lives **only in memory**;
  JavaScript never sees the refresh token, so a script injected into the page can't
  steal a long-lived credential.
- On every page load `session.ts` calls `POST /auth/refresh`. A valid cookie signs you
  straight back in, which is how the installed PWA stays signed in (up to 30 days, or 14
  days unused).
- Before each request the client refreshes an access token that is about to expire. A 401
  on a signed-in request triggers one refresh, and if that worked, `GET` requests are
  replayed. If the session was revoked, the refresh fails and you're signed out.
- Refresh tokens are single-use, and presenting a used one revokes the whole session. So
  refreshes are serialised: one in-flight promise per tab plus a Web Lock across tabs.
- Sign-in and sign-out are broadcast to other tabs (`BroadcastChannel`).
- When a session ends (sign-out, revocation, expiry) the whole TanStack Query cache is
  cleared, and the service worker never caches API responses, so one user's data can't
  reach the next user of a shared device.

### Imports and job progress

All ingestion in the API is asynchronous. Every upload or sync returns ingestion jobs,
and the UI polls `GET /ingestion-jobs` every 2 s while any of them is queued or running.
One list request covers a whole upload batch of up to 100 files.

Strava: **Connect with Strava** → `GET /integrations/strava/authorize-url` → Strava's
consent page → back to `/integrations/strava/callback` (it must match the API's
`STRAVA_REDIRECT_URI`) → `POST /integrations/strava/exchange` → `POST
/integrations/strava/sync` → `/connect`, showing the progress of the sync job. If Strava
isn't configured on the server, the card says so.

### Stats, coverage and v2

`features/stats/types.ts` declares the Phase 0 metrics as required and the v2 metrics
(cities, roads, cols/ports) as optional. The dashboard renders a card for every metric
that has a value, and its grid is `auto-fit`. Adding v2 metrics is therefore a data
change, not a layout change.

## Pending on the API side

These pieces can't be finished in this repo until the backend exposes them:

| Feature                    | API status                                          | Frontend today                                                        |
| -------------------------- | --------------------------------------------------- | --------------------------------------------------------------------- |
| Stats (km², km, countries) | Not yet exposed (backend roadmap, Phase 1)          | `VITE_USE_MOCK_STATS=true` serves sample data, labelled "Sample data" |
| Coverage geometry          | Not yet exposed (Phase 1)                           | Mock polygons in `features/map/mockCoverage.ts`                       |
| Zone names                 | Not yet exposed (with coverage, Phase 1)            | Named sample zones; the contract is below                             |
| Garmin                     | Adapter stub only; no `/integrations/garmin` routes | Disabled button that explains why and suggests uploading FIT files    |

When an endpoint ships: run `npm run gen:api:backend`, implement the matching `fetch*FromApi`
in `features/stats/statsApi.ts` (or mirror `StravaCard` for Garmin), and set
`VITE_USE_MOCK_STATS=false`. Components stay the same.

**Zone names, what the client expects from the coverage endpoint.** One GeoJSON feature per
zone, whose `properties` carry the places it overlaps (`ZoneNaming` in
`features/map/zones.ts`); the client picks which to show by the zone's size:

```json
{
  "place": "Tortosa",
  "district": "Baix Ebre",
  "region": "Catalonia",
  "regionPart": "south",
  "country": "Spain"
}
```

`place` is the main town or village inside the zone. `district` and `region` are the
administrative areas containing most of it (e.g. comarca/county and autonomous community/
state). `regionPart` is where the zone sits in `region` (`north`, `south`, `east`, `west`,
`central`, `northeast`…), and only matters for region-sized zones. The backend has
PostGIS and the geometry, so it's the natural place to compute these, from OSM admin
boundaries and places. Every field is optional.

## Toolchain notes

- **Windows + Git Bash:** Vitest's default pool fails to start from Git Bash on some Windows setups
  ("Cannot read properties of undefined (reading 'config')"). Run `npm test` from
  PowerShell or cmd, where it works.

- **TypeScript is pinned to 5.9.** TypeScript 7 is out, but `openapi-typescript` and
  `typescript-eslint` don't support it yet. Bump it when they do.
- **MapLibre 6** finds its web worker through a URL computed at runtime, so the bundler
  can't see it. `GlobeMap.tsx` imports the worker with `?url` and calls `setWorkerUrl`.
  Without that the production map is blank. The PWA precache includes `*.mjs` so the
  worker also works offline.
- The basemap defaults to [OpenFreeMap](https://openfreemap.org) (free, no API key).
  OpenStreetMap attribution must stay visible. For production traffic, consider
  self-hosting the tiles or using a paid provider.
