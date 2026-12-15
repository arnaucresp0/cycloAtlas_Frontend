import './AccountPage.css';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { api, unwrap } from '@/api/client';
import { errorMessage } from '@/api/errors';
import { queryKeys } from '@/api/queryKeys';
import { useAuth } from '@/auth/AuthContext';
import { endLocalSession } from '@/auth/session';
import { formatRelativeTime } from '@/lib/format';
import { describeDevice } from '@/lib/userAgent';

/** Who you're signed in as, and the devices (API sessions) signed in to this account. */
export default function AccountPage() {
  const { state, logoutEverywhere } = useAuth();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const user = state.status === 'authenticated' ? state.user : null;

  const sessions = useQuery({
    queryKey: queryKeys.sessions(),
    queryFn: () => unwrap(api.GET('/api/v1/auth/sessions')),
  });

  const revoke = useMutation({
    mutationFn: (id: string) =>
      unwrap(
        api.DELETE('/api/v1/auth/sessions/{session_id}', { params: { path: { session_id: id } } }),
      ),
    onSuccess: (_, id) => {
      // Revoking this device's own session signs it out at once.
      if (sessions.data?.find((s) => s.id === id)?.current) endLocalSession();
      else void qc.invalidateQueries({ queryKey: queryKeys.sessions() });
    },
    onError: (err) => setError(errorMessage(err)),
  });

  const everywhere = useMutation({
    mutationFn: logoutEverywhere,
    onError: (err) => setError(errorMessage(err)),
  });

  const list = [...(sessions.data ?? [])].sort(
    (a, b) => Number(b.current) - Number(a.current) || b.last_used_at.localeCompare(a.last_used_at),
  );

  return (
    <div className="page account-page">
      <header className="account-page__header">
        <p className="eyebrow">Account</p>
        <h1>{user?.display_name || 'Your account'}</h1>
        {user && <p className="muted">{user.email}</p>}
      </header>

      {error && (
        <p className="alert alert--error" role="alert">
          {error}
        </p>
      )}

      <section className="card account-devices">
        <h2>Signed-in devices</h2>
        <p className="muted">
          Each device stays signed in for up to 30 days, or until it goes 14 days unused.
        </p>

        {sessions.isPending && <p className="muted">Loading devices…</p>}
        {sessions.isError && (
          <p className="alert alert--error" role="alert">
            {errorMessage(sessions.error)}
          </p>
        )}

        <ul className="device-list">
          {list.map((s) => (
            <li key={s.id} className="device">
              <div>
                <p className="device__name">
                  {describeDevice(s.user_agent)}
                  {s.current && <span className="badge">This device</span>}
                </p>
                <p className="field-hint">
                  Signed in {formatRelativeTime(s.created_at)} · last active{' '}
                  {formatRelativeTime(s.last_used_at)}
                  {s.ip && ` · ${s.ip}`}
                </p>
              </div>
              <button
                type="button"
                className="btn btn--ghost"
                disabled={revoke.isPending}
                onClick={() => revoke.mutate(s.id)}
              >
                {s.current ? 'Sign out' : 'Revoke'}
              </button>
            </li>
          ))}
        </ul>

        <button
          type="button"
          className="btn btn--block"
          disabled={everywhere.isPending}
          onClick={() => everywhere.mutate()}
        >
          {everywhere.isPending ? 'Signing out…' : 'Sign out on every device'}
        </button>
      </section>
    </div>
  );
}
