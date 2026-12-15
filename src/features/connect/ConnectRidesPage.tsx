import './connect.css';

import { useState } from 'react';
import { useLocation } from 'react-router';

import { useConnections } from './api';
import { FileDropzone } from './FileDropzone';
import { GarminCard } from './GarminCard';
import { type Batch, ImportProgress } from './ImportProgress';
import { RecentJobs } from './RecentJobs';
import { StravaCard } from './StravaCard';

/** Route state set by the Strava callback after it queues the first sync. */
export interface ConnectPageState {
  batch?: Batch;
}

export default function ConnectRidesPage() {
  const location = useLocation();
  const [batch, setBatch] = useState<Batch | null>(
    (location.state as ConnectPageState | null)?.batch ?? null,
  );
  const connections = useConnections();
  const strava = connections.data?.find((c) => c.provider === 'strava');

  return (
    <div className="page connect-page">
      <header className="connect-page__header">
        <p className="eyebrow">Import</p>
        <h1>Connect your rides</h1>
        <p className="muted">
          Bring in your history from files, Strava or Garmin. Duplicates across sources are detected
          and dropped automatically.
        </p>
      </header>

      {batch && <ImportProgress batch={batch} onDismiss={() => setBatch(null)} />}

      <div className="connect-grid">
        <FileDropzone onUploaded={(jobIds, label) => setBatch({ jobIds, label })} />
        <StravaCard
          connection={strava}
          loading={connections.isPending}
          onSyncQueued={(id) => setBatch({ jobIds: [id], label: 'Strava sync' })}
        />
        <GarminCard />
      </div>

      <RecentJobs />
    </div>
  );
}
