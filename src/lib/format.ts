const cache = new Map<number, Intl.NumberFormat>();

/** Locale-aware number with at most `maxFractionDigits` decimals. */
export function formatNumber(value: number, maxFractionDigits = 0): string {
  let fmt = cache.get(maxFractionDigits);
  if (!fmt) {
    fmt = new Intl.NumberFormat(undefined, { maximumFractionDigits: maxFractionDigits });
    cache.set(maxFractionDigits, fmt);
  }
  return fmt.format(value);
}

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

/** "3 minutes ago", "yesterday"... */
export function formatRelativeTime(iso: string, now: number = Date.now()): string {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) return relative.format(seconds, 'second');
  if (abs < 3600) return relative.format(Math.round(seconds / 60), 'minute');
  if (abs < 86400) return relative.format(Math.round(seconds / 3600), 'hour');
  return relative.format(Math.round(seconds / 86400), 'day');
}
