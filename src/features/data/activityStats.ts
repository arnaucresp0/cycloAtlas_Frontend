import type { components } from '@/api/schema';

export type Activity = components['schemas']['ActivitySummary'];

export interface MonthBucket {
  /** `YYYY-MM`, local time. */
  key: string;
  /** First day of the month, local time. */
  start: Date;
  distanceKm: number;
  rides: number;
}

export interface RideSummary {
  rides: number;
  distanceKm: number;
  /** Sum of elapsed times that are known, in seconds. */
  elapsedS: number;
  longest: Activity | null;
  averageKm: number;
  /** Oldest to newest, always `months` entries ending with the current month. */
  monthly: MonthBucket[];
  bySource: Record<string, number>;
}

const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

/** Totals, the longest ride and per-month distance over the last `months` months. */
export function summarizeRides(activities: Activity[], now = new Date(), months = 12): RideSummary {
  const monthly: MonthBucket[] = Array.from({ length: months }, (_, i) => {
    const start = new Date(now.getFullYear(), now.getMonth() - (months - 1 - i), 1);
    return { key: monthKey(start), start, distanceKm: 0, rides: 0 };
  });
  const byKey = new Map(monthly.map((m) => [m.key, m]));

  let distanceKm = 0;
  let elapsedS = 0;
  let longest: Activity | null = null;
  const bySource: Record<string, number> = {};

  for (const a of activities) {
    const km = a.distance_m / 1000;
    distanceKm += km;
    elapsedS += a.elapsed_time_s ?? 0;
    if (!longest || a.distance_m > longest.distance_m) longest = a;
    bySource[a.source] = (bySource[a.source] ?? 0) + 1;
    const bucket = byKey.get(monthKey(new Date(a.start_time)));
    if (bucket) {
      bucket.distanceKm += km;
      bucket.rides += 1;
    }
  }

  return {
    rides: activities.length,
    distanceKm,
    elapsedS,
    longest,
    averageKm: activities.length ? distanceKm / activities.length : 0,
    monthly,
    bySource,
  };
}

/** "3 h 05 min", "45 min". */
export function formatDuration(seconds: number): string {
  const totalMin = Math.round(seconds / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`;
}
