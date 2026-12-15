/**
 * Holds the API access token (bearer JWT from POST /auth/login).
 *
 * Persisted in localStorage so an installed PWA stays signed in across launches, until the
 * token expires. The API issues no refresh token yet; when it does (or moves to an httpOnly
 * cookie), only this module and AuthProvider need to change.
 */

export interface Session {
  accessToken: string;
  /** Epoch milliseconds. */
  expiresAt: number;
}

const STORAGE_KEY = 'cycling-atlas.session';
/** Treat the token as expired slightly early so requests don't race the server's clock. */
const EXPIRY_SKEW_MS = 30_000;

type Listener = () => void;
const listeners = new Set<Listener>();
let current: Session | null = load();
let expiryTimer: ReturnType<typeof setTimeout> | undefined;

function isValid(s: unknown): s is Session {
  return (
    typeof s === 'object' &&
    s !== null &&
    typeof (s as Session).accessToken === 'string' &&
    typeof (s as Session).expiresAt === 'number'
  );
}

function load(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return isValid(parsed) && parsed.expiresAt - EXPIRY_SKEW_MS > Date.now() ? parsed : null;
  } catch {
    return null;
  }
}

function emit(): void {
  scheduleExpiry();
  listeners.forEach((l) => l());
}

function scheduleExpiry(): void {
  clearTimeout(expiryTimer);
  if (!current) return;
  // setTimeout overflows above ~24.8 days; tokens live far shorter, but stay safe.
  const ms = Math.min(current.expiresAt - EXPIRY_SKEW_MS - Date.now(), 2 ** 31 - 1);
  expiryTimer = setTimeout(() => tokenStore.clear(), Math.max(ms, 0));
}

export const tokenStore = {
  /** Stable snapshot for useSyncExternalStore: same object until the session changes. */
  getSnapshot: (): Session | null => current,

  /** The bearer token, or null if signed out or expired. */
  getAccessToken: (): string | null => {
    if (current && current.expiresAt - EXPIRY_SKEW_MS <= Date.now()) {
      tokenStore.clear();
    }
    return current?.accessToken ?? null;
  },

  set: (accessToken: string, expiresInSeconds: number): void => {
    current = { accessToken, expiresAt: Date.now() + expiresInSeconds * 1000 };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch {
      // Private mode / quota: keep the in-memory session for this tab.
    }
    emit();
  },

  clear: (): void => {
    if (current === null) return;
    current = null;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    emit();
  },

  subscribe: (listener: Listener): (() => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

// Sign-in / sign-out in another tab applies here too.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY) return;
    current = load();
    emit();
  });
  scheduleExpiry();
}
