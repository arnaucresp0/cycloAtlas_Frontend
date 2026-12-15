import { describe, expect, it } from 'vitest';

import { type Activity, formatDuration, summarizeRides } from './activityStats';

const ride = (
  start: string,
  km: number,
  source = 'strava',
  elapsed: number | null = 3600,
): Activity => ({
  id: crypto.randomUUID(),
  source,
  external_id: 'x',
  name: null,
  sport_type: 'Ride',
  start_time: start,
  elapsed_time_s: elapsed,
  distance_m: km * 1000,
  created_at: start,
});

describe('summarizeRides', () => {
  const now = new Date(2026, 11, 15); // 15 Dec 2026, local time
  const rides = [
    ride('2026-12-02T08:00:00', 80),
    ride('2026-12-10T08:00:00', 40, 'upload', null),
    ride('2026-06-05T08:00:00', 120),
    ride('2025-11-20T08:00:00', 60), // outside the 12-month window
  ];

  it('totals every ride, known durations only', () => {
    const s = summarizeRides(rides, now);
    expect(s.rides).toBe(4);
    expect(s.distanceKm).toBe(300);
    expect(s.elapsedS).toBe(3 * 3600);
    expect(s.averageKm).toBe(75);
    expect(s.longest?.distance_m).toBe(120_000);
    expect(s.bySource).toEqual({ strava: 3, upload: 1 });
  });

  it('buckets the last 12 months, oldest first, ending this month', () => {
    const { monthly } = summarizeRides(rides, now);
    expect(monthly).toHaveLength(12);
    expect(monthly[0]!.key).toBe('2026-01');
    expect(monthly[11]).toMatchObject({ key: '2026-12', distanceKm: 120, rides: 2 });
    expect(monthly.find((m) => m.key === '2026-06')?.distanceKm).toBe(120);
    expect(monthly.reduce((sum, m) => sum + m.rides, 0)).toBe(3);
  });

  it('handles no rides', () => {
    const s = summarizeRides([], now);
    expect(s).toMatchObject({ rides: 0, distanceKm: 0, averageKm: 0, longest: null });
  });
});

describe('formatDuration', () => {
  it('formats hours and minutes', () => {
    expect(formatDuration(3 * 3600 + 5 * 60)).toBe('3 h 05 min');
    expect(formatDuration(45 * 60)).toBe('45 min');
  });
});
