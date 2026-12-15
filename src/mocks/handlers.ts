/**
 * A fake cycling-atlas-api that runs in the browser (Mock Service Worker), so the whole UI
 * can be clicked through without the backend: `npm run dev:mock`.
 *
 * It follows the real API's contract (paths, status codes, payloads from the OpenAPI schema)
 * but not its rules in depth: any email and password signs in.
 */
import { delay } from 'msw';
import { http, HttpResponse } from 'msw/http';

import type { components } from '@/api/schema';
import { config } from '@/config/env';

import * as mock from './db';

type Schemas = components['schemas'];

const API = '*/api/v1';
const ACCESS_TTL_S = 5 * 60; // shorter than the real 15 min, so rotation shows up while testing
const LATENCY_MS = 250;

const problem = (status: number, detail: string) => HttpResponse.json({ detail }, { status });

function issueTokens(sessionId: string): Schemas['TokenResponse'] {
  const exp = Date.now() + ACCESS_TTL_S * 1000;
  return {
    access_token: `mock.${sessionId}.${exp}`,
    token_type: 'bearer',
    expires_in: ACCESS_TTL_S,
    refresh_token: null,
    refresh_expires_at: new Date(Date.now() + 14 * 86_400_000).toISOString(),
  };
}

/** The signed-in user if the bearer token is valid, else null. */
function authorized(request: Request) {
  const [, sessionId, exp] = (request.headers.get('Authorization') ?? '').split('.');
  const session = mock.db.sessions.find((s) => s.id === sessionId);
  if (!session || !mock.db.user || Number(exp) < Date.now()) return null;
  session.lastUsedAt = Date.now();
  return mock.db.user;
}

const unauthorized = () => problem(401, 'Not authenticated');

export const handlers = [
  http.all(`${API}/*`, () => delay(LATENCY_MS)),

  http.get(`${API}/health`, () => HttpResponse.json({ status: 'ok', database: 'ok' })),

  // ------------------------------------------------------------------------- auth
  http.post(`${API}/auth/login`, async ({ request }) => {
    const body = (await request.json()) as Schemas['LoginRequest'];
    if (!body.email || !body.password) return problem(401, 'Invalid email or password');
    const session = mock.signIn(body.email);
    return HttpResponse.json(issueTokens(session.id));
  }),

  http.post(`${API}/auth/register`, async ({ request }) => {
    if (!config.registrationOpen) return problem(403, 'Registration is closed');
    const body = (await request.json()) as Schemas['RegisterRequest'];
    const user = mock.signIn(body.email, body.display_name ?? null);
    mock.db.currentSessionId = null; // register doesn't sign in; the client logs in next
    mock.save();
    return HttpResponse.json(mock.db.user ?? user, { status: 201 });
  }),

  http.post(`${API}/auth/refresh`, () => {
    const session = mock.currentSession();
    if (!session) return problem(401, 'No refresh token');
    session.lastUsedAt = Date.now();
    mock.save();
    return HttpResponse.json(issueTokens(session.id));
  }),

  http.post(`${API}/auth/logout`, () => {
    mock.db.sessions = mock.db.sessions.filter((s) => s.id !== mock.db.currentSessionId);
    mock.db.currentSessionId = null;
    mock.save();
    return new HttpResponse(null, { status: 204 });
  }),

  http.post(`${API}/auth/logout-all`, ({ request }) => {
    if (!authorized(request)) return unauthorized();
    mock.reset(); // also the way to start the demo over
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(`${API}/auth/sessions`, ({ request }) => {
    if (!authorized(request)) return unauthorized();
    return HttpResponse.json(mock.db.sessions.map(mock.sessionView));
  }),

  http.delete(`${API}/auth/sessions/:id`, ({ request, params }) => {
    if (!authorized(request)) return unauthorized();
    const before = mock.db.sessions.length;
    mock.db.sessions = mock.db.sessions.filter((s) => s.id !== params.id);
    if (mock.db.sessions.length === before) return problem(404, 'Session not found');
    if (params.id === mock.db.currentSessionId) mock.db.currentSessionId = null;
    mock.save();
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(`${API}/users/me`, ({ request }) => {
    const user = authorized(request);
    return user ? HttpResponse.json(user) : unauthorized();
  }),

  // ------------------------------------------------------------------------- ingestion
  http.post(`${API}/activities/uploads`, async ({ request }) => {
    if (!authorized(request)) return unauthorized();
    const form = await request.formData();
    const names = form.getAll('files').map((f) => (f instanceof File ? f.name : 'file'));
    if (names.length === 0) return problem(422, 'No files');
    return HttpResponse.json({ jobs: mock.queueUploads(names) }, { status: 202 });
  }),

  http.get(`${API}/ingestion-jobs`, ({ request }) => {
    if (!authorized(request)) return unauthorized();
    const limit = Number(new URL(request.url).searchParams.get('limit') ?? 20);
    const page: Schemas['IngestionJobPage'] = {
      items: mock.visibleJobs().slice(0, limit),
      next_cursor: null,
    };
    return HttpResponse.json(page);
  }),

  http.get(`${API}/ingestion-jobs/:id`, ({ request, params }) => {
    if (!authorized(request)) return unauthorized();
    const job = mock.visibleJobs().find((j) => j.id === params.id);
    return job ? HttpResponse.json(job) : problem(404, 'Job not found');
  }),

  // ------------------------------------------------------------------------- activities
  http.get(`${API}/activities`, ({ request }) => {
    if (!authorized(request)) return unauthorized();
    const params = new URL(request.url).searchParams;
    const limit = Number(params.get('limit') ?? 50);
    const offset = Number(params.get('cursor') ?? 0); // the real cursor is opaque
    const all = mock.mockActivities();
    const items = all.slice(offset, offset + limit);
    const next = offset + limit < all.length ? String(offset + limit) : null;
    return HttpResponse.json({ items, next_cursor: next } satisfies Schemas['ActivityPage']);
  }),

  // ------------------------------------------------------------------------- strava
  http.get(`${API}/integrations`, ({ request }) => {
    if (!authorized(request)) return unauthorized();
    return HttpResponse.json(mock.db.connections);
  }),

  http.get(`${API}/integrations/strava/authorize-url`, ({ request }) => {
    if (!authorized(request)) return unauthorized();
    // Skips Strava's consent screen and comes straight back to our callback route.
    const url = new URL('/integrations/strava/callback', window.location.origin);
    url.search = new URLSearchParams({
      code: 'mock-code',
      state: 'mock-state',
      scope: 'read,activity:read_all',
    }).toString();
    return HttpResponse.json({ url: url.toString() });
  }),

  http.post(`${API}/integrations/strava/exchange`, ({ request }) => {
    if (!authorized(request)) return unauthorized();
    const connection: Schemas['ConnectionRead'] = {
      provider: 'strava',
      provider_account_id: '48151623',
      connected_at: new Date().toISOString(),
      last_synced_at: null,
    };
    mock.db.connections = [
      ...mock.db.connections.filter((c) => c.provider !== 'strava'),
      connection,
    ];
    mock.save();
    return HttpResponse.json(connection);
  }),

  http.post(`${API}/integrations/strava/sync`, ({ request }) => {
    if (!authorized(request)) return unauthorized();
    if (!mock.db.connections.some((c) => c.provider === 'strava')) {
      return problem(409, 'Strava is not connected');
    }
    return HttpResponse.json(mock.queueStravaSync(), { status: 202 });
  }),

  http.delete(`${API}/integrations/strava`, ({ request }) => {
    if (!authorized(request)) return unauthorized();
    mock.db.connections = mock.db.connections.filter((c) => c.provider !== 'strava');
    mock.save();
    return new HttpResponse(null, { status: 204 });
  }),
];
