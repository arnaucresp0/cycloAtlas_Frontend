/**
 * The browser side of the API's session model (cycling-atlas-api, app/auth/router.py):
 *
 * - a short-lived access JWT, kept **in memory only** and sent as `Authorization: Bearer`;
 * - a rotating, single-use refresh token that the API sets as an httpOnly cookie scoped to
 *   /api/v1/auth. JavaScript never sees it, so an XSS can't steal a long-lived credential.
 *
 * On page load we call POST /auth/refresh: if the cookie is valid we're signed in again,
 * which is how an installed PWA stays signed in across launches.
 *
 * Refresh tokens work once, and presenting a used one revokes the whole session. So refreshes
 * are serialised: one in-flight promise per tab, plus a Web Lock across tabs (each tab then
 * rotates in turn with the cookie the previous one received).
 */
import { ApiError, messageFromBody } from '@/api/errors';
import type { components } from '@/api/schema';
import { config } from '@/config/env';

type TokenResponse = components['schemas']['TokenResponse'];

export interface Session {
  accessToken: string;
  /** Epoch milliseconds. */
  expiresAt: number;
}

export type SessionSnapshot =
  | { phase: 'booting'; session: null }
  | { phase: 'signed-out'; session: null }
  /** The API couldn't be reached to restore the session (offline, 5xx). */
  | { phase: 'unreachable'; session: null; error: unknown }
  | { phase: 'signed-in'; session: Session };

/** Refresh slightly early so requests don't race the server's clock. */
const EXPIRY_SKEW_MS = 30_000;
const LOCK_NAME = 'cycling-atlas.auth-refresh';
const CHANNEL_NAME = 'cycling-atlas.auth';
type Broadcast = 'signed-in' | 'signed-out';

let snapshot: SessionSnapshot = { phase: 'booting', session: null };
const listeners = new Set<() => void>();
let inflight: Promise<boolean> | null = null;

const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL_NAME);

function setSnapshot(next: SessionSnapshot): void {
  snapshot = next;
  listeners.forEach((l) => l());
}

function adopt(tokens: TokenResponse): void {
  setSnapshot({
    phase: 'signed-in',
    session: {
      accessToken: tokens.access_token,
      expiresAt: Date.now() + tokens.expires_in * 1000,
    },
  });
}

function announce(message: Broadcast): void {
  channel?.postMessage(message);
}

async function postAuth(path: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(`${config.apiBaseUrl}/api/v1/auth/${path}`, {
      method: 'POST',
      credentials: 'include', // the refresh cookie, also when the API is on another origin
      ...init,
    });
  } catch (err) {
    throw new ApiError(0, "Can't reach the Cycling Atlas server. Check your connection.", err);
  }
}

async function failure(res: Response, fallback: string): Promise<ApiError> {
  const body: unknown = await res.json().catch(() => null);
  return new ApiError(res.status, messageFromBody(body, `${fallback} (${res.status}).`), body);
}

async function withCrossTabLock<T>(fn: () => Promise<T>): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  return locks ? await locks.request(LOCK_NAME, fn) : fn();
}

async function rotate(): Promise<boolean> {
  const res = await postAuth('refresh');
  if (res.ok) {
    adopt((await res.json()) as TokenResponse);
    return true;
  }
  if (res.status === 401) {
    // No cookie, or it expired, was revoked or was reused: the session is over.
    endLocalSession();
    return false;
  }
  throw await failure(res, "Couldn't restore your session");
}

/**
 * Trade the refresh cookie for a new access token. Resolves to false when there is no live
 * session (we're then signed out); rejects with ApiError on network or server errors.
 */
export function refreshSession(): Promise<boolean> {
  inflight ??= withCrossTabLock(rotate).finally(() => {
    inflight = null;
  });
  return inflight;
}

/** Restore the session from the refresh cookie. Call once at startup (and to retry). */
export async function bootstrapSession(): Promise<void> {
  setSnapshot({ phase: 'booting', session: null });
  try {
    await refreshSession();
  } catch (error) {
    setSnapshot({ phase: 'unreachable', session: null, error });
  }
}

export async function login(email: string, password: string): Promise<void> {
  const res = await postAuth('login', {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, refresh_token_transport: 'cookie' }),
  });
  if (!res.ok) throw await failure(res, 'Sign-in failed');
  adopt((await res.json()) as TokenResponse);
  announce('signed-in');
}

/** End this device's session on the server and here. Never throws. */
export async function logout(): Promise<void> {
  const token = snapshot.session?.accessToken;
  try {
    await postAuth('logout', token ? { headers: { Authorization: `Bearer ${token}` } } : {});
  } catch {
    // Offline: sign out here anyway. The server session ends when it idles out.
  }
  endLocalSession();
  announce('signed-out');
}

/** Forget the session in this tab only (the server already ended it, or will). */
export function endLocalSession(): void {
  if (snapshot.phase === 'signed-out') return;
  setSnapshot({ phase: 'signed-out', session: null });
}

/** After the server ended every session (logout-all): sign out this tab and the others. */
export function endSessionEverywhere(): void {
  endLocalSession();
  announce('signed-out');
}

const currentToken = (): string | null => snapshot.session?.accessToken ?? null;

/**
 * The bearer token for the next request, refreshed first if it's about to expire.
 * Null when signed out.
 */
export async function getFreshAccessToken(): Promise<string | null> {
  const session = snapshot.session;
  if (!session) return null;
  if (session.expiresAt - EXPIRY_SKEW_MS > Date.now()) return session.accessToken;
  try {
    await refreshSession();
  } catch {
    // Network/server trouble: send what we have and let the request report the error.
  }
  return currentToken();
}

export const sessionStore = {
  /** Stable snapshot for useSyncExternalStore: same object until the session changes. */
  getSnapshot: (): SessionSnapshot => snapshot,
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

// Sign-in / sign-out in another tab applies here too.
channel?.addEventListener('message', (e: MessageEvent<Broadcast>) => {
  if (e.data === 'signed-out') endLocalSession();
  else if (e.data === 'signed-in' && snapshot.phase !== 'signed-in') {
    refreshSession().catch(() => undefined);
  }
});
