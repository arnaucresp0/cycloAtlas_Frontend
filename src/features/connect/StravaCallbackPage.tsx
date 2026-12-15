import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { errorMessage } from '@/api/errors';
import { FullPageSpinner } from '@/components/FullPageSpinner';

import { useStravaExchange, useStravaSync } from './api';
import type { ConnectPageState } from './ConnectRidesPage';

/**
 * Strava redirects here (the API's STRAVA_REDIRECT_URI) with `code` and `state`.
 * We exchange them, queue a first sync and continue to the Connect page showing progress.
 */
export default function StravaCallbackPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const exchange = useStravaExchange();
  const sync = useStravaSync();
  const started = useRef(false); // the code is single-use: never post it twice
  const [failure, setFailure] = useState<string | null>(null);

  const code = params.get('code');
  const state = params.get('state');
  const denied = params.get('error');
  const scope = params.get('scope') ?? '';
  const missingActivityScope = code !== null && !scope.includes('activity:read');

  useEffect(() => {
    if (started.current || denied || !code || !state) return;
    started.current = true;
    void (async () => {
      try {
        await exchange.mutateAsync({ code, state });
        const job = await sync.mutateAsync();
        void navigate('/connect', {
          replace: true,
          state: { batch: { label: 'Strava sync', jobIds: [job.id] } } satisfies ConnectPageState,
        });
      } catch (err) {
        setFailure(errorMessage(err));
      }
    })();
  }, [code, state, denied, exchange, sync, navigate]);

  const problem = denied
    ? 'You cancelled the Strava authorisation, so nothing was connected.'
    : !code || !state
      ? 'This page expects to be opened by Strava after you authorise Cycling Atlas.'
      : failure;

  if (!problem) return <FullPageSpinner label="Connecting Strava" />;

  return (
    <div className="center-screen">
      <div className="card" role="alert" style={{ maxWidth: '30rem' }}>
        <h1>Strava not connected</h1>
        <p className="muted">{problem}</p>
        {missingActivityScope && (
          <p className="field-hint">
            Tip: keep “View data about your activities” ticked on Strava’s consent screen, or rides
            can’t be imported.
          </p>
        )}
        <Link to="/connect" className="btn">
          Back to Connect your rides
        </Link>
      </div>
    </div>
  );
}
