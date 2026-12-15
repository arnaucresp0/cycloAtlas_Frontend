import { useQuery } from '@tanstack/react-query';

import { api, type Schemas, unwrap } from '@/api/client';
import { queryKeys } from '@/api/queryKeys';

import type { Activity } from './activityStats';

const PAGE_SIZE = 200; // the API's maximum
/** Safety cap: ~25 pages. Lifetime histories beyond this need a server-side summary. */
const MAX_ACTIVITIES = 5_000;

/** Every activity of the user (newest first), following the API's cursor pagination. */
export function useAllActivities() {
  return useQuery({
    queryKey: queryKeys.activities(),
    queryFn: async () => {
      const all: Activity[] = [];
      let cursor: string | null = null;
      do {
        const page: Schemas['ActivityPage'] = await unwrap(
          api.GET('/api/v1/activities', { params: { query: { limit: PAGE_SIZE, cursor } } }),
        );
        all.push(...page.items);
        cursor = page.next_cursor;
      } while (cursor && all.length < MAX_ACTIVITIES);
      return { items: all, truncated: cursor !== null };
    },
    staleTime: 60_000,
  });
}
