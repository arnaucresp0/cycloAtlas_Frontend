import { errorMessage } from '@/api/errors';
import { formatRelativeTime } from '@/lib/format';

import { isActive, useIngestionJobs } from './api';
import { jobStatusLabel, jobTitle } from './jobLabels';

export function RecentJobs() {
  const { data, isPending, isError, error } = useIngestionJobs(20);

  return (
    <section className="recent-jobs" aria-labelledby="recent-jobs-heading">
      <h2 id="recent-jobs-heading" className="eyebrow">
        Recent imports
      </h2>
      {isPending && <div className="spinner" role="status" aria-label="Loading imports" />}
      {isError && <p className="alert alert--error">{errorMessage(error)}</p>}
      {data && data.items.length === 0 && (
        <p className="muted">Nothing imported yet. Your rides will show up here.</p>
      )}
      {data && data.items.length > 0 && (
        <ul className="job-list">
          {data.items.map((job) => (
            <li key={job.id} className={`job job--${job.status}`}>
              <span className="job__dot" aria-hidden />
              <span className="job__title">{jobTitle(job)}</span>
              <span className="job__status">
                {isActive(job) && <span className="spinner spinner--sm" aria-hidden />}
                {jobStatusLabel(job)}
              </span>
              <time className="job__time" dateTime={job.created_at}>
                {formatRelativeTime(job.created_at)}
              </time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
