import './StatsDashboard.css';

import type { ReactNode } from 'react';

import { errorMessage } from '@/api/errors';
import { formatRelativeTime } from '@/lib/format';

import { useStats } from './hooks';
import { MetricCard } from './MetricCard';
import { CORE_METRICS, visibleMetrics } from './metrics';

interface StatsDashboardProps {
  /** Tighter layout for the box docked over the Atlas map. */
  compact?: boolean;
  /** Shown at the end of the header, e.g. a link to the Data page. */
  action?: ReactNode;
}

export function StatsDashboard({ compact = false, action }: StatsDashboardProps) {
  const { data, isPending, isError, error } = useStats();
  const metrics = data ? visibleMetrics(data) : CORE_METRICS;

  return (
    <section
      className={compact ? 'stats-dashboard stats-dashboard--compact' : 'stats-dashboard'}
      aria-labelledby="stats-heading"
    >
      <header className="stats-dashboard__header">
        <h2 id="stats-heading" className="eyebrow">
          Your atlas
        </h2>
        {data?.source === 'mock' && (
          <span className="badge" title="The API doesn't compute statistics yet">
            Sample data
          </span>
        )}
        {data?.computedAt && (
          <span className="stats-dashboard__updated">
            Updated {formatRelativeTime(data.computedAt)}
          </span>
        )}
        {action}
      </header>
      {isError && <p className="stats-dashboard__error">{errorMessage(error)}</p>}
      <dl className="stats-dashboard__grid">
        {metrics.map((m) => (
          <MetricCard key={m.key} metric={m} value={data?.[m.key]} loading={isPending} />
        ))}
      </dl>
    </section>
  );
}
