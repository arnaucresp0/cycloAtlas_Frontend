/**
 * Runtime configuration, read once from Vite env vars (see .env.example).
 * Everything the app needs to know about its environment goes through here.
 */

function flag(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
}

function positiveNumber(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

const env = import.meta.env;

export const config = {
  /** Origin of cycling-atlas-api, without trailing slash. Empty = same origin (dev proxy). */
  apiBaseUrl: (env.VITE_API_BASE_URL ?? '').replace(/\/+$/, ''),
  map: {
    tilesUrl: env.VITE_MAP_TILES_URL || 'https://tiles.openfreemap.org/planet',
    glyphsUrl:
      env.VITE_MAP_GLYPHS_URL || 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  },
  /** Mirrors the API's REGISTRATION_OPEN. When false, the operator creates accounts. */
  registrationOpen: flag(env.VITE_REGISTRATION_OPEN, false),
  /** Dev only: answer every API call from the in-browser fake in src/mocks. */
  mockApi: env.DEV && flag(env.VITE_MOCK_API, false),
  /** Serve stats and coverage from local mocks until the API's Phase 1 endpoints exist. */
  useMockStats: flag(env.VITE_USE_MOCK_STATS, true),
  maxUploadBytes: positiveNumber(env.VITE_MAX_UPLOAD_MB, 50) * 1024 * 1024,
  /** Mirrors MAX_FILES_PER_REQUEST in the API's upload endpoint. */
  maxFilesPerUpload: 100,
} as const;
