import './StatsDashboard.css';

import { errorMessage } from '@/api/errors';
import { formatRelativeTime } from '@/lib/format';

import { useStats } from './hooks';
import { MetricCard } from './MetricCard';
import { CORE_METRICS, visibleMetrics } from './metrics';

export function StatsDashboard() {
  const { data, isPending, isError, error } = useStats();
  const metrics = data ? visibleMetrics(data) : CORE_METRICS;

  return (
    <section className="stats-dashboard" aria-labelledby="stats-heading">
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
