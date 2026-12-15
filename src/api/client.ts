import createClient, { type Middleware } from 'openapi-fetch';

import { tokenStore } from '@/auth/tokenStore';
import { config } from '@/config/env';

import { ApiError, messageFromBody } from './errors';
import type { components, paths } from './schema';

/** Response/request models generated from the API's OpenAPI schema (`npm run gen:api`). */
export type Schemas = components['schemas'];

const authMiddleware: Middleware = {
  onRequest({ request }) {
    const token = tokenStore.getAccessToken();
    if (token) request.headers.set('Authorization', `Bearer ${token}`);
    return request;
  },
  onResponse({ response, schemaPath }) {
    // An expired or revoked token anywhere outside /auth ends the session.
    if (response.status === 401 && !schemaPath.startsWith('/api/v1/auth/')) {
      tokenStore.clear();
    }
    return response;
  },
};

/** Typed client for cycling-atlas-api. Paths are the schema's, including `/api/v1`. */
export const api = createClient<paths>({ baseUrl: config.apiBaseUrl });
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
