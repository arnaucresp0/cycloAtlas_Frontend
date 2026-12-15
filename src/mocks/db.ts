/**
 * State of the in-browser fake API (`npm run dev:mock`). Kept in localStorage so a reload
 * behaves like the real server: you stay signed in, and connections and jobs persist.
 * Reset it with `localStorage.removeItem('cycling-atlas.mock-db')`, or by signing out
 * everywhere from the Account page.
 */
import type { components } from '@/api/schema';

type Schemas = components['schemas'];
export type Job = Schemas['IngestionJobRead'];
type Connection = Schemas['ConnectionRead'];
type User = Schemas['UserRead'];

/** A job's timeline, so status advances on its own while the UI polls. */
export interface MockJob {
  job: Omit<Job, 'status' | 'outcome' | 'started_at' | 'finished_at' | 'attempts'>;
  /** Hidden until then (children of a sync appear when the sync "finds" them). */
  visibleAt: number;
  startsAt: number;
  finishesAt: number;
  final: { status: 'succeeded' | 'failed'; outcome: Job['outcome']; error: string | null };
}

interface MockSession {
  id: string;
  createdAt: number;
  lastUsedAt: number;
  userAgent: string;
}

interface DbState {
  user: User | null;
  /** The session the fake "refresh cookie" points at. */
  currentSessionId: string | null;
  sessions: MockSession[];
  connections: Connection[];
  jobs: MockJob[];
}

const KEY = 'cycling-atlas.mock-db';
const DAY = 86_400_000;

const otherDevice = (now: number): MockSession => ({
  id: crypto.randomUUID(),
  createdAt: now - 6 * DAY,
  lastUsedAt: now - 2 * DAY,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) Mobile/15E148 Safari/604.1',
});

function initial(): DbState {
  return { user: null, currentSessionId: null, sessions: [], connections: [], jobs: [] };
}

function load(): DbState {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...initial(), ...(JSON.parse(raw) as DbState) } : initial();
  } catch {
    return initial();
  }
}

export const db: DbState = load();

export function save(): void {
  localStorage.setItem(KEY, JSON.stringify(db));
}

export function reset(): void {
  Object.assign(db, initial());
  save();
}

export function signIn(email: string, displayName: string | null = null): MockSession {
  const now = Date.now();
  if (!db.user || db.user.email !== email.trim().toLowerCase()) {
    db.user = {
      id: crypto.randomUUID(),
      email: email.trim().toLowerCase(),
      display_name: displayName ?? 'Demo rider',
      created_at: new Date(now - 40 * DAY).toISOString(),
    };
    db.sessions = [otherDevice(now)];
    db.connections = [];
    db.jobs = seedHistory(now);
  }
  const session: MockSession = {
    id: crypto.randomUUID(),
    createdAt: now,
    lastUsedAt: now,
    userAgent: navigator.userAgent,
  };
  db.sessions.push(session);
  db.currentSessionId = session.id;
  save();
  return session;
}

export function currentSession(): MockSession | undefined {
  return db.sessions.find((s) => s.id === db.currentSessionId);
}

export function sessionView(s: MockSession): Schemas['SessionRead'] {
  return {
    id: s.id,
    created_at: new Date(s.createdAt).toISOString(),
    last_used_at: new Date(s.lastUsedAt).toISOString(),
    expires_at: new Date(Math.min(s.lastUsedAt + 14 * DAY, s.createdAt + 30 * DAY)).toISOString(),
    user_agent: s.userAgent,
    ip: s.id === db.currentSessionId ? '127.0.0.1' : '83.44.12.7',
    current: s.id === db.currentSessionId,
  };
}

// ----------------------------------------------------------------------------- jobs

function jobBase(kind: Job['kind'], source: string, createdAt: number, externalId: string | null) {
  return {
    id: crypto.randomUUID(),
    kind,
    source,
    external_id: externalId,
    activity_id: null,
    result: null,
    error: null,
    created_at: new Date(createdAt).toISOString(),
  };
}

/** A few finished imports so the "Recent imports" list isn't empty on first sign-in. */
function seedHistory(now: number): MockJob[] {
  const done = (
    at: number,
    kind: Job['kind'],
    source: string,
    outcome: Job['outcome'],
    ext: string | null = null,
  ): MockJob => ({
    job: jobBase(kind, source, at, ext),
    visibleAt: at,
    startsAt: at + 400,
    finishesAt: at + 2_000,
    final: { status: 'succeeded', outcome, error: null },
  });
  return [
    done(now - 3 * DAY, 'file_upload', 'upload', 'created'),
    done(now - 3 * DAY + 10, 'file_upload', 'upload', 'created'),
    done(now - 3 * DAY + 20, 'file_upload', 'upload', 'duplicate'),
    done(now - 9 * DAY, 'file_upload', 'upload', 'skipped'),
  ];
}

/** One job per uploaded file. Names hint the outcome so every state can be demoed. */
export function queueUploads(fileNames: string[]): Job[] {
  const now = Date.now();
  const created = fileNames.map((name, i): MockJob => {
    const lower = name.toLowerCase();
    const final: MockJob['final'] = lower.includes('broken')
      ? { status: 'failed', outcome: null, error: 'Could not parse the file: no track points.' }
      : lower.includes('dup')
        ? { status: 'succeeded', outcome: 'duplicate', error: null }
        : lower.includes('indoor')
          ? { status: 'succeeded', outcome: 'skipped', error: null }
          : { status: 'succeeded', outcome: 'created', error: null };
    const startsAt = now + 600 + i * 900;
    return {
      job: jobBase('file_upload', 'upload', now + i, null),
      visibleAt: now,
      startsAt,
      finishesAt: startsAt + 1_500 + Math.round(Math.random() * 1_500),
      final,
    };
  });
  db.jobs.push(...created);
  save();
  return created.map((m) => view(m, now));
}

/** A Strava sync that, once it runs, reveals one job per "new" activity. */
export function queueStravaSync(): Job {
  const now = Date.now();
  const children = 6;
  const sync: MockJob = {
    job: { ...jobBase('provider_sync', 'strava', now, null), result: { new_activities: children } },
    visibleAt: now,
    startsAt: now + 800,
    finishesAt: now + 3_500,
    final: { status: 'succeeded', outcome: 'synced', error: null },
  };
  const outcomes: Job['outcome'][] = [
    'created',
    'created',
    'already_imported',
    'created',
    'skipped',
    'duplicate',
  ];
  const kids = outcomes.slice(0, children).map((outcome, i): MockJob => {
    const startsAt = sync.finishesAt + 500 + i * 1_100;
    return {
      job: jobBase(
        'provider_activity',
        'strava',
        sync.finishesAt + i,
        String(13_000_000_000 + i * 7919),
      ),
      visibleAt: sync.finishesAt,
      startsAt,
      finishesAt: startsAt + 1_200,
      final: { status: 'succeeded', outcome, error: null },
    };
  });
  db.jobs.push(sync, ...kids);
  const strava = db.connections.find((c) => c.provider === 'strava');
  if (strava) strava.last_synced_at = new Date(now).toISOString();
  save();
  return view(sync, now);
}

export function view(m: MockJob, now = Date.now()): Job {
  const started = now >= m.startsAt;
  const finished = now >= m.finishesAt;
  return {
    ...m.job,
    status: finished ? m.final.status : started ? 'running' : 'queued',
    outcome: finished ? m.final.outcome : null,
    error: finished ? m.final.error : null,
    attempts: started ? 1 : 0,
    started_at: started ? new Date(m.startsAt).toISOString() : null,
    finished_at: finished ? new Date(m.finishesAt).toISOString() : null,
  };
}

export function visibleJobs(now = Date.now()): Job[] {
  return db.jobs
    .filter((m) => m.visibleAt <= now)
    .map((m) => view(m, now))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

// ----------------------------------------------------------------------------- activities

type Activity = Schemas['ActivitySummary'];

const RIDE_NAMES = [
  'Morning ride',
  'Lunch loop',
  'Montseny climb',
  'Coast road to Tossa',
  'Gravel in the Gavarres',
  'Recovery spin',
  'Collsacabra',
  'Sunday club ride',
  'Rocacorba repeats',
  'Evening ride',
  'Empordà backroads',
  'Serra de Tramuntana',
];

/**
 * About 14 months of rides, more in summer, generated from a fixed seed so the Data page
 * looks the same on every visit. Newest first, like the API.
 */
export function mockActivities(now = Date.now()): Activity[] {
  let s = 20_261_215;
  const rand = () => {
    s = (s * 1_664_525 + 1_013_904_223) >>> 0;
    return s / 2 ** 32;
  };
  const rides: Activity[] = [];
  for (let daysAgo = 2; daysAgo < 430; daysAgo++) {
    const start = new Date(now - daysAgo * DAY);
    const month = start.getMonth();
    const summer = month >= 4 && month <= 8;
    if (rand() > (summer ? 0.42 : 0.24)) continue;
    start.setHours(7 + Math.floor(rand() * 10), Math.floor(rand() * 60), 0, 0);
    const weekend = start.getDay() === 0 || start.getDay() === 6;
    const km = Math.round((weekend ? 70 + rand() * 110 : 25 + rand() * 45) * 10) / 10;
    const source = rand() < 0.75 ? 'strava' : 'upload';
    rides.push({
      id: `00000000-0000-4000-8000-${String(daysAgo).padStart(12, '0')}`,
      source,
      external_id:
        source === 'strava' ? String(12_000_000_000 + daysAgo * 37) : `ride-${daysAgo}.fit`,
      name: RIDE_NAMES[Math.floor(rand() * RIDE_NAMES.length)]!,
      sport_type: rand() < 0.15 ? 'GravelRide' : 'Ride',
      start_time: start.toISOString(),
      elapsed_time_s: Math.round((km / (22 + rand() * 6)) * 3600),
      distance_m: km * 1000,
      created_at: start.toISOString(),
    });
  }
  return rides;
}
