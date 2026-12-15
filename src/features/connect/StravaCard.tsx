import { errorMessage, isStatus } from '@/api/errors';
import { formatRelativeTime } from '@/lib/format';

import { type Connection, useStartStravaConnect, useStravaDisconnect, useStravaSync } from './api';

interface StravaCardProps {
  connection: Connection | undefined;
  loading: boolean;
  onSyncQueued: (jobId: string) => void;
}

export function StravaCard({ connection, loading, onSyncQueued }: StravaCardProps) {
  const connect = useStartStravaConnect();
  const sync = useStravaSync();
  const disconnect = useStravaDisconnect();
  const error = connect.error ?? sync.error ?? disconnect.error;

  const onDisconnect = () => {
    if (window.confirm('Disconnect Strava? Rides already imported are kept.')) disconnect.mutate();
  };

  return (
    <div className="connect-card card">
      <h2>Strava</h2>
      {connection ? (
        <>
          <p className="muted">
            Connected (athlete {connection.provider_account_id}).{' '}
            {connection.last_synced_at
              ? `Last synced ${formatRelativeTime(connection.last_synced_at)}.`
              : 'Not synced yet.'}
          </p>
          <div className="connect-card__actions">
            <button
              type="button"
              className="btn"
              disabled={sync.isPending}
              onClick={() => sync.mutate(undefined, { onSuccess: (job) => onSyncQueued(job.id) })}
            >
              {sync.isPending ? 'Queuing…' : 'Sync recent rides'}
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              disabled={disconnect.isPending}
              onClick={onDisconnect}
            >
              Disconnect
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="muted">Import your outdoor rides and keep new ones coming in.</p>
          <button
            type="button"
            className="btn btn--strava"
            disabled={loading || connect.isPending}
            onClick={() => connect.mutate()}
          >
            {connect.isPending ? 'Opening Strava…' : 'Connect with Strava'}
          </button>
        </>
      )}
      {error && (
        <p className="alert alert--error" role="alert">
          {isStatus(error, 503) && !connection
            ? "Strava isn't configured on the server yet (missing STRAVA_CLIENT_ID / SECRET)."
            : errorMessage(error)}
        </p>
      )}
    </div>
  );
}
