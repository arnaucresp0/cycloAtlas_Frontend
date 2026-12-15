/**
 * Coverage statistics shown on the dashboard.
 *
 * Phase 0 metrics are required. v2 metrics are optional: the dashboard renders a card for
 * every metric that has a value, so adding them is a data change, not a layout change.
 */
export interface CoverageStats {
  /** Enclosed area of the union of ridden roads, in km². */
  areaKm2: number;
  /** Sum of ride distances, in km. */
  distanceKm: number;
  /** Countries passed through at least once. */
  countries: number;

  // --- v2
  cities?: number;
  /** Distinct named roads ridden. */
  roads?: number;
  /** Mountain passes (cols / ports) climbed. */
  cols?: number;

  /** When the backend last recomputed these figures (ISO 8601), or null if never. */
  computedAt: string | null;
  /** Where the figures came from, so the UI can label sample data honestly. */
  source: 'mock' | 'api';
}

export type MetricKey = Exclude<keyof CoverageStats, 'computedAt' | 'source'>;
