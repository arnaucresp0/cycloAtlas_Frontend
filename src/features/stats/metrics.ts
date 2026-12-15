import { formatNumber } from '@/lib/format';

import type { CoverageStats, MetricKey } from './types';

export interface MetricDefinition {
  key: MetricKey;
  label: string;
  unit?: string;
  format: (value: number) => string;
}

/** Display order of the dashboard. v2 metrics only render once the API returns them. */
export const METRICS: readonly MetricDefinition[] = [
  { key: 'areaKm2', label: 'Area covered', unit: 'km²', format: (v) => formatNumber(v, 0) },
  { key: 'distanceKm', label: 'Total distance', unit: 'km', format: (v) => formatNumber(v, 0) },
  { key: 'countries', label: 'Countries discovered', format: (v) => formatNumber(v, 0) },
  { key: 'cities', label: 'Cities', format: (v) => formatNumber(v, 0) },
  { key: 'roads', label: 'Roads', format: (v) => formatNumber(v, 0) },
  { key: 'cols', label: 'Cols & ports', format: (v) => formatNumber(v, 0) },
];

/** The metrics that have a value in `stats`, in display order. */
export function visibleMetrics(stats: CoverageStats): MetricDefinition[] {
  return METRICS.filter((m) => typeof stats[m.key] === 'number');
}

/** Phase 0 metrics, used to render placeholders while loading. */
export const CORE_METRICS = METRICS.slice(0, 3);
