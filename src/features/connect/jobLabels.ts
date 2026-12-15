import type { IngestionJob, JobOutcome } from './api';

export const OUTCOME_LABEL: Record<JobOutcome, string> = {
  created: 'Imported',
  duplicate: 'Duplicate of an existing ride',
  already_imported: 'Already imported',
  skipped: 'Skipped (indoor, not a ride, or no GPS)',
  synced: 'Sync finished',
};

export function jobStatusLabel(job: IngestionJob): string {
  switch (job.status) {
    case 'queued':
      return 'Waiting';
    case 'running':
      return job.attempts > 1 ? `Retrying (attempt ${job.attempts})` : 'Processing';
    case 'failed':
      return job.error ?? 'Failed';
    case 'succeeded':
      return job.outcome ? OUTCOME_LABEL[job.outcome] : 'Done';
  }
}

export function jobTitle(job: IngestionJob): string {
  if (job.kind === 'provider_sync') return `${capitalize(job.source)} sync`;
  if (job.kind === 'provider_activity')
    return `${capitalize(job.source)} activity ${job.external_id ?? ''}`.trim();
  return 'File upload';
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export interface BatchSummary {
  total: number;
  done: number;
  failed: number;
  byOutcome: Partial<Record<JobOutcome, number>>;
}

export function summarizeBatch(jobs: IngestionJob[], total: number): BatchSummary {
  const summary: BatchSummary = { total, done: 0, failed: 0, byOutcome: {} };
  for (const job of jobs) {
    if (job.status === 'failed') {
      summary.failed++;
      summary.done++;
    } else if (job.status === 'succeeded') {
      summary.done++;
      if (job.outcome) summary.byOutcome[job.outcome] = (summary.byOutcome[job.outcome] ?? 0) + 1;
    }
  }
  return summary;
}
