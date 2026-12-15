import type { MetricDefinition } from './metrics';

interface MetricCardProps {
  metric: MetricDefinition;
  value: number | undefined;
  loading?: boolean;
}

export function MetricCard({ metric, value, loading }: MetricCardProps) {
  const display = value === undefined ? '—' : metric.format(value);
  return (
    <div className="metric-card" aria-busy={loading || undefined}>
      <dt className="metric-card__label">{metric.label}</dt>
      <dd className="metric-card__value">
        {loading ? (
          <span className="metric-card__skeleton" aria-label="Loading" />
        ) : (
          <>
            <span className="metric-card__number">{display}</span>
            {metric.unit && value !== undefined && (
              <span className="metric-card__unit">{metric.unit}</span>
            )}
          </>
        )}
      </dd>
    </div>
  );
}
