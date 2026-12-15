import createClient, { type Middleware } from 'openapi-fetch';

import { getFreshAccessToken, refreshSession } from '@/auth/session';
import { config } from '@/config/env';

import { ApiError, messageFromBody } from './errors';
import type { components, paths } from './schema';

/** Response/request models generated from the API's OpenAPI schema (`npm run gen:api`). */
export type Schemas = components['schemas'];

const RETRYABLE = new Set(['GET', 'HEAD']);

const authMiddleware: Middleware = {
  async onRequest({ request }) {
    const token = await getFreshAccessToken();
    if (token) request.headers.set('Authorization', `Bearer ${token}`);
    return request;
  },
  async onResponse({ request, response }) {
    // A 401 on an authenticated call means the access token was rejected (revoked session,
    // server restart with a new key…). Refresh once: if the session is gone this signs us
    // out; if it worked, replay requests that have no body.
    if (response.status !== 401 || !request.headers.has('Authorization')) return response;
    const refreshed = await refreshSession().catch(() => false);
    const token = await getFreshAccessToken();
    if (!refreshed || !token || !RETRYABLE.has(request.method)) return response;
    const retry = new Request(request);
    retry.headers.set('Authorization', `Bearer ${token}`);
    return fetch(retry);
  },
};

/** Typed client for cycling-atlas-api. Paths are the schema's, including `/api/v1`. */
export const api = createClient<paths>({ baseUrl: config.apiBaseUrl, credentials: 'include' });
api.use(authMiddleware);

interface FetchResult<T> {
  data?: T;
  error?: unknown;
  response: Response;
}

/**
 * Awaits an openapi-fetch call and returns its data, or throws an ApiError carrying the
 * server's message. Use it inside TanStack Query functions so errors surface uniformly.
 */
export async function unwrap<T>(call: Promise<FetchResult<T>>): Promise<T> {
  let result: FetchResult<T>;
  try {
    result = await call;
  } catch (err) {
    throw new ApiError(0, "Can't reach the Cycling Atlas server. Check your connection.", err);
  }
  const { data, error, response } = result;
  if (!response.ok) {
    throw new ApiError(
      response.status,
      messageFromBody(error, `Request failed (${response.status} ${response.statusText}).`),
      error,
    );
  }
  return data as T;
}
