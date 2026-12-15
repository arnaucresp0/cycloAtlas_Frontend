/** Every TanStack Query key in one place, so invalidation stays consistent. */
export const queryKeys = {
  me: () => ['me'] as const,
  sessions: () => ['auth-sessions'] as const,
  stats: () => ['stats'] as const,
  coverage: () => ['coverage'] as const,
  connections: () => ['integrations'] as const,
  ingestionJobs: (limit: number) => ['ingestion-jobs', { limit }] as const,
  ingestionJobsAll: () => ['ingestion-jobs'] as const,
  activities: () => ['activities'] as const,
};
