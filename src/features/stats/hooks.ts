import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { queryKeys } from '@/api/queryKeys';
import { useTheme } from '@/theme/theme';

import { toZones, type Zones } from '../map/zones';
import { fetchCoverage, fetchStats, NotAvailableYetError } from './statsApi';

const noRetryIfUnavailable = (count: number, err: unknown) =>
  !(err instanceof NotAvailableYetError) && count < 2;

export function useStats() {
  return useQuery({
    queryKey: queryKeys.stats(),
    queryFn: fetchStats,
    staleTime: 5 * 60_000,
    retry: noRetryIfUnavailable,
  });
}

export function useCoverage() {
  return useQuery({
    queryKey: queryKeys.coverage(),
    queryFn: fetchCoverage,
    staleTime: 5 * 60_000,
    retry: noRetryIfUnavailable,
  });
}

const NO_ZONES: Zones = { type: 'FeatureCollection', features: [] };

/**
 * Coverage split into named, coloured zones. `undefined` while loading; empty when the
 * coverage can't be loaded, so the map still works without it.
 */
export function useZones() {
  const coverage = useCoverage();
  const { data, isError } = coverage;
  // Zone colours come from the theme's CSS variables, so rebuild them when it changes.
  const [theme] = useTheme();
  const zones = useMemo(
    () => (data ? toZones(data) : isError ? NO_ZONES : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- theme is read via CSS vars
    [data, isError, theme],
  );
  return { zones, coverage };
}
