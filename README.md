# Cycling Atlas: web

The web client for Cycling Atlas, a private cycling app that shows you your personal
coverage map and statistics. It's a Vite + React + TypeScript PWA. All data comes from
[`cycling-atlas-api`](../cycloAtlas_Backend) (FastAPI + PostGIS, versioned at `/api/v1`).
This repo contains no backend code.

It's multi-user from the start: real sign-in, a per-user session, and every cached query
is dropped when the session changes. Running it single-user is a backend setting
(`REGISTRATION_OPEN=false`), not a different frontend.

## Quick start

Prerequisites: Node 22.12+ (see `.nvmrc`) and a running API (see the backend README;
`docker compose up` there serves it on `localhost:8000`).

```bash
npm install
cp .env.example .env.local   # defaults work against a local API
npm run dev                  # http://localhost:5173
```

In dev the Vite server proxies `/api` to `VITE_DEV_PROXY_TARGET` (default
`http://localhost:8000`), so the browser makes same-origin requests. The first account you
register on a fresh API is allowed even when registration is closed.

To check the production build and the PWA locally:

```bash
npm run build && npm run preview   # http://localhost:4173
```

## Scripts

| Script                   | What it does                                                  |
| ------------------------ | ------------------------------------------------------------- |
| `npm run dev`            | Dev server with HMR and the `/api` proxy                      |
| `npm run build`          | Type-check, then a production build with the service worker   |
| `npm run preview`        | Serve `dist/` the way production does                         |
| `npm run typecheck`      | `tsc -b` only                                                 |
| `npm run lint`           | ESLint (type-aware typescript-eslint, React hooks rules)      |
| `npm run format`         | Prettier, writing changes (`format:check` only checks)        |
| `npm test`               | Vitest unit tests                                             |
| `npm run gen:api`        | Regenerate `src/api/schema.d.ts` from `openapi/openapi.json`  |
| `npm run gen:api:live`   | Fetch the schema from a running API first (`OPENAPI_URL=...`) |
| `npm run gen:pwa-assets` | Regenerate the PWA icons from `public/favicon.svg`            |

## Configuration

Everything environment-specific lives in `VITE_*` variables (see `.env.example`), and the
app reads them only through `src/config/env.ts`. They end up in the browser bundle, so
never put secrets in them.

| Variable                | Default                     | Purpose                                                                 |
| ----------------------- | --------------------------- | ----------------------------------------------------------------------- |
| `VITE_API_BASE_URL`     | empty (same origin)         | API origin in production, e.g. `https://api.example.com`                |
| `VITE_DEV_PROXY_TARGET` | `http://localhost:8000`     | Dev server only: where `/api` is proxied                                |
| `VITE_MAP_TILES_URL`    | OpenFreeMap planet TileJSON | Any vector tile source using the OpenMapTiles schema                    |
| `VITE_MAP_GLYPHS_URL`   | OpenFreeMap fonts           | Glyphs for map labels                                                   |
| `VITE_USE_MOCK_STATS`   | `true`                      | Serve sample stats and coverage (see below)                             |
| `VITE_MAX_UPLOAD_MB`    | `50`                        | Client-side upload limit. Keep it equal to the API's `MAX_UPLOAD_BYTES` |

When the API runs on a different origin, add the web origin to the API's `CORS_ORIGINS`.

## What's in Phase 0

- **App shell:** routing (React Router), a grayscale theme with the UCI rainbow reserved for
  "your" territory, a top bar on desktop and a bottom tab bar on phones, and an installable
  PWA with an update prompt.
- **Auth:** login and register screens. A bearer JWT from `POST /auth/login` is checked
  with `/users/me`. Guarded routes return you to the page you asked for after sign-in.
- **Globe hero:** a MapLibre globe projection on a custom grayscale style. It spins from
  space, flies in to frame the conquered area (filled, with a UCI rainbow edge), holds,
  then pulls back out. With `prefers-reduced-motion` it only frames the area once.
  `/map` uses the same globe as an interactive coverage map.
- **Dashboard:** a black-and-white box docked under the hero, with area (km²), total
  distance (km) and countries.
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
    tokenStore.ts       session storage, expiry timer, sync across tabs
    AuthProvider.tsx    session state, login/register/logout, cache reset per user
    guards.tsx          <RequireAuth> / <PublicOnly> route wrappers
  app/                  router, layout shell, query client defaults
  features/
    map/                GlobeMap, grayscale style, coverage layers, hero choreography
    stats/              stats types, metric registry, dashboard, data hooks (mock for now)
    connect/            upload, Strava, Garmin, ingestion-job progress, OAuth callback
  pages/                home, map, login, register, 404
```

### Typed API client

`openapi/openapi.json` is a committed snapshot of the API schema. It was exported from
the backend's FastAPI app. `npm run gen:api` turns it into `src/api/schema.d.ts`, and
`openapi-fetch` checks every path, parameter and response against it. When the API
changes, run `npm run gen:api:live` with the API running. `tsc` then shows every call
site that broke.

### Auth and sessions

- The API issues only a short-lived access token (60 min by default) and no refresh token
  yet. The token is kept in `localStorage`, so an installed PWA stays signed in across
  launches until the token expires. Then you sign in again.
- Any 401 outside `/auth/*` ends the session. A sign-out in one tab signs out every tab.
- Signing out, switching user or expiry clears the whole TanStack Query cache. The
  service worker never caches API responses. Together these keep one user's data from
  reaching another user on a shared device.
- Before a public launch: when the API adds refresh tokens, or moves to an httpOnly
  cookie, only `tokenStore.ts` and `AuthProvider.tsx` need to change. A token in
  `localStorage` is readable by any script that runs on the page. The CSP and the
  dependency hygiene matter.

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
| Garmin                     | Adapter stub only; no `/integrations/garmin` routes | Disabled button that explains why and suggests uploading FIT files    |

When an endpoint ships: run `npm run gen:api:live`, implement the matching `fetch*FromApi`
in `features/stats/statsApi.ts` (or mirror `StravaCard` for Garmin), and set
`VITE_USE_MOCK_STATS=false`. Components stay the same.

## Toolchain notes

- **TypeScript is pinned to 5.9.** TypeScript 7 is out, but `openapi-typescript` and
  `typescript-eslint` don't support it yet. Bump it when they do.
- **MapLibre 6** finds its web worker through a URL computed at runtime, so the bundler
  can't see it. `GlobeMap.tsx` imports the worker with `?url` and calls `setWorkerUrl`.
  Without that the production map is blank. The PWA precache includes `*.mjs` so the
  worker also works offline.
- The basemap defaults to [OpenFreeMap](https://openfreemap.org) (free, no API key).
  OpenStreetMap attribution must stay visible. For production traffic, consider
  self-hosting the tiles or using a paid provider.
