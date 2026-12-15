import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api, type Schemas, unwrap } from '@/api/client';
import { queryKeys } from '@/api/queryKeys';

export type IngestionJob = Schemas['IngestionJobRead'];
export type Connection = Schemas['ConnectionRead'];
export type JobStatus = Schemas['JobStatus'];
export type JobOutcome = Schemas['JobOutcome'];

const POLL_MS = 2_000;

export const isActive = (job: Pick<IngestionJob, 'status'>) =>
  job.status === 'queued' || job.status === 'running';

/** Recent ingestion jobs, newest first. Polls while any of them is still queued/running. */
export function useIngestionJobs(limit = 20) {
  return useQuery({
    queryKey: queryKeys.ingestionJobs(limit),
    queryFn: () => unwrap(api.GET('/api/v1/ingestion-jobs', { params: { query: { limit } } })),
    refetchInterval: (query) => (query.state.data?.items.some(isActive) ? POLL_MS : false),
  });
}

export function useConnections() {
  return useQuery({
    queryKey: queryKeys.connections(),
    queryFn: () => unwrap(api.GET('/api/v1/integrations')),
  });
}

/** POST /activities/uploads: one ingestion job per file. */
export function useUploadFiles() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (files: File[]) =>
      unwrap(
        api.POST('/api/v1/activities/uploads', {
          // The generated type models binary parts as strings; the serializer sends Files.
          body: { files: [] },
          bodySerializer: () => {
            const form = new FormData();
            files.forEach((f) => form.append('files', f, f.name));
            return form;
          },
        }),
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.ingestionJobsAll() }),
  });
}

/** Step 1 of Strava OAuth: fetch the consent URL and send the browser there. */
export function useStartStravaConnect() {
  return useMutation({
    mutationFn: () => unwrap(api.GET('/api/v1/integrations/strava/authorize-url')),
    onSuccess: ({ url }) => window.location.assign(url),
  });
}

/** Step 2 (on the callback route): hand `code` + `state` to the API. */
export function useStravaExchange() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { code: string; state: string }) =>
      unwrap(api.POST('/api/v1/integrations/strava/exchange', { body })),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.connections() }),
  });
}

export function useStravaSync() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.POST('/api/v1/integrations/strava/sync', { body: null })),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.ingestionJobsAll() }),
  });
}

export function useStravaDisconnect() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.DELETE('/api/v1/integrations/strava')),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.connections() }),
  });
}
