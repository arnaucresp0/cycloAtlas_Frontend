import { useIngestionJobs } from './api';
import { OUTCOME_LABEL, summarizeBatch } from './jobLabels';

export interface Batch {
  label: string;
  jobIds: string[];
}

interface ImportProgressProps {
  batch: Batch;
  onDismiss: () => void;
}

/** Progress of the import the user just started (an upload batch or a Strava sync). */
export function ImportProgress({ batch, onDismiss }: ImportProgressProps) {
  // Jobs list newest-first, so the batch is at the top. One request polls the whole batch.
  const limit = Math.min(Math.max(batch.jobIds.length, 20), 200);
  const { data } = useIngestionJobs(limit);
  const ids = new Set(batch.jobIds);
  const jobs = data?.items.filter((j) => ids.has(j.id)) ?? [];
  const s = summarizeBatch(jobs, batch.jobIds.length);
  const finished = s.done === s.total;
  const pct = s.total ? Math.round((s.done / s.total) * 100) : 0;
  const syncResult = jobs.find((j) => j.kind === 'provider_sync' && j.result)?.result;

  return (
    <section className="import-progress card" aria-live="polite">
      <div className="import-progress__head">
        <div>
          <p className="eyebrow">{finished ? 'Import finished' : 'Importing'}</p>
          <h2>{batch.label}</h2>
        </div>
        {finished && (
          <button type="button" className="btn btn--ghost" onClick={onDismiss}>
            Dismiss
          </button>
        )}
      </div>
      <div
        className="progress"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={s.total}
        aria-valuenow={s.done}
        aria-label="Import progress"
      >
        <div className="progress__bar" style={{ width: `${pct}%` }} />
      </div>
      <p className="muted import-progress__counts">
        {s.done} of {s.total} processed
        {(Object.entries(s.byOutcome) as [keyof typeof OUTCOME_LABEL, number][]).map(([k, n]) => (
          <span key={k}>
            {' · '}
            {n} {OUTCOME_LABEL[k].toLowerCase()}
          </span>
        ))}
        {s.failed > 0 && <span> · {s.failed} failed</span>}
      </p>
      {syncResult && (
        <p className="field-hint">
          New rides found by the sync are imported as separate jobs below.
        </p>
      )}
    </section>
  );
}
