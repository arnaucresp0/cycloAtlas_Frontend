import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/api/queryKeys';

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
