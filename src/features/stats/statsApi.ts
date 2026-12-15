import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';

import { config } from '@/config/env';

import { mockCoverage } from '../map/mockCoverage';

import type { CoverageStats } from './types';

/**
 * Stats and coverage data access.
 *
 * cycling-atlas-api does not expose stats or coverage yet (its Phase 1: area, distance and
 * country jobs). Until it does, VITE_USE_MOCK_STATS=true serves sample data. When the
 * endpoints ship: run `npm run gen:api:live`, then replace the `fetch*FromApi` bodies with
 * typed `api.GET(...)` calls mapped onto these frontend types. Components don't change.
 */

export type CoverageGeoJSON = FeatureCollection<Polygon | MultiPolygon>;

const MOCK_STATS: CoverageStats = {
  areaKm2: 5_812,
  distanceKm: 23_457,
  countries: 3, // Spain, France, Andorra: consistent with the mock coverage
  computedAt: null,
  source: 'mock',
};

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class NotAvailableYetError extends Error {
  constructor(what: string) {
    super(`${what} isn't available from the API yet.`);
    this.name = 'NotAvailableYetError';
  }
}

function fetchStatsFromApi(): Promise<CoverageStats> {
  return Promise.reject(new NotAvailableYetError('Coverage statistics'));
}

function fetchCoverageFromApi(): Promise<CoverageGeoJSON> {
  return Promise.reject(new NotAvailableYetError('The coverage map'));
}

export async function fetchStats(): Promise<CoverageStats> {
  if (!config.useMockStats) return fetchStatsFromApi();
  await delay(300);
  return MOCK_STATS;
}

export async function fetchCoverage(): Promise<CoverageGeoJSON> {
  if (!config.useMockStats) return fetchCoverageFromApi();
  await delay(150);
  return mockCoverage;
}
