import { describe, expect, it } from 'vitest';

import { visibleMetrics } from './metrics';

describe('visibleMetrics', () => {
  const base = {
    areaKm2: 1,
    distanceKm: 2,
    countries: 3,
    computedAt: null,
    source: 'api',
  } as const;

  it('shows the three Phase 0 metrics', () => {
    expect(visibleMetrics(base).map((m) => m.key)).toEqual(['areaKm2', 'distanceKm', 'countries']);
  });

  it('adds v2 metrics as soon as the data carries them', () => {
    expect(visibleMetrics({ ...base, cities: 12, cols: 4 }).map((m) => m.key)).toEqual([
      'areaKm2',
      'distanceKm',
      'countries',
      'cities',
      'cols',
    ]);
  });
});
