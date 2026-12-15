/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_MAP_TILES_URL?: string;
  readonly VITE_MAP_GLYPHS_URL?: string;
  readonly VITE_USE_MOCK_STATS?: string;
  readonly VITE_REGISTRATION_OPEN?: string;
  readonly VITE_MOCK_API?: string;
  readonly VITE_MAX_UPLOAD_MB?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
