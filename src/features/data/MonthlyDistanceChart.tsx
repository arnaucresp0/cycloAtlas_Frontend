import { useEffect, useRef, useState } from 'react';

import { formatNumber } from '@/lib/format';

import type { MonthBucket } from './activityStats';

interface MonthlyDistanceChartProps {
  months: MonthBucket[];
}

const HEIGHT = 220;
const PAD = { top: 22, right: 8, bottom: 26, left: 44 };
const BAR_GAP = 2; // surface gap between neighbouring bars
const RADIUS = 4; // rounded data end; the baseline end stays square

const monthShort = new Intl.DateTimeFormat(undefined, { month: 'short' });
const monthLong = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });

/** "Nice" axis maximum and three evenly spaced ticks above zero. */
function niceScale(max: number): number[] {
  if (max <= 0) return [0, 50, 100, 150];
  const rough = max / 3;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= rough) ?? rough;
  return [0, step, step * 2, step * 3];
}

/** A bar with a rounded top and a square base, anchored to the baseline. */
function barPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(RADIUS, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

/**
 * Distance ridden per month. One series, so one neutral colour and no legend; exact values
 * are in the hover tooltip and in the table view.
 */
export function MonthlyDistanceChart({ months }: MonthlyDistanceChartProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(280, Math.round(entry.contentRect.width)));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [asTable]); // the plot remounts when switching back from the table

  const ticks = niceScale(Math.max(...months.map((m) => m.distanceKm)));
  const yMax = ticks[ticks.length - 1]!;
  const plotW = width - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const slot = plotW / months.length;
  const barW = Math.max(4, Math.min(36, slot * 0.62) - BAR_GAP);
  const y = (km: number) => PAD.top + plotH - (km / yMax) * plotH;
  const peak = months.reduce(
    (best, m, i) => (m.distanceKm > months[best]!.distanceKm ? i : best),
    0,
  );
  const active = hover === null ? null : months[hover];
  // Two-letter labels on narrow screens would collide; show every other month there.
  const labelEvery = slot < 34 ? 2 : 1;

  return (
    <figure className="month-chart">
      <div className="month-chart__head">
        <figcaption>
          <h3>Distance per month</h3>
          <p className="field-hint">Last 12 months, km</p>
        </figcaption>
        <button
          type="button"
          className="btn btn--ghost month-chart__toggle"
          aria-pressed={asTable}
          onClick={() => setAsTable((v) => !v)}
        >
          {asTable ? 'Show chart' : 'Show table'}
        </button>
      </div>

      {asTable ? (
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Month</th>
              <th scope="col" className="num">
                Distance (km)
              </th>
              <th scope="col" className="num">
                Rides
              </th>
            </tr>
          </thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.key}>
                <td>{monthLong.format(m.start)}</td>
                <td className="num">{formatNumber(m.distanceKm, 0)}</td>
                <td className="num">{m.rides}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div ref={wrapRef} className="month-chart__plot" onMouseLeave={() => setHover(null)}>
          <svg
            width={width}
            height={HEIGHT}
            role="img"
            aria-label={`Distance per month over the last 12 months. Peak: ${monthLong.format(months[peak]!.start)}, ${formatNumber(months[peak]!.distanceKm, 0)} km.`}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line
                  x1={PAD.left}
                  x2={width - PAD.right}
                  y1={y(t)}
                  y2={y(t)}
                  className={t === 0 ? 'month-chart__baseline' : 'month-chart__grid'}
                />
                <text x={PAD.left - 8} y={y(t)} className="month-chart__tick" textAnchor="end">
                  {formatNumber(t, 0)}
                </text>
              </g>
            ))}
            {months.map((m, i) => {
              const cx = PAD.left + slot * i + slot / 2;
              const h = Math.max(0, PAD.top + plotH - y(m.distanceKm));
              return (
                <g key={m.key}>
                  {h > 0 && (
                    <path
                      d={barPath(cx - barW / 2, y(m.distanceKm), barW, h)}
                      className={
                        hover === i
                          ? 'month-chart__bar month-chart__bar--active'
                          : 'month-chart__bar'
                      }
                    />
                  )}
                  {i === peak && m.distanceKm > 0 && (
                    <text
                      x={cx}
                      y={y(m.distanceKm) - 6}
                      className="month-chart__label"
                      textAnchor="middle"
                    >
                      {formatNumber(m.distanceKm, 0)}
                    </text>
                  )}
                  {(months.length - 1 - i) % labelEvery === 0 && (
                    <text x={cx} y={HEIGHT - 8} className="month-chart__tick" textAnchor="middle">
                      {monthShort.format(m.start)}
                    </text>
                  )}
                  {/* Hit target: the whole column, much bigger than the bar. */}
                  <rect
                    x={PAD.left + slot * i}
                    y={PAD.top}
                    width={slot}
                    height={plotH}
                    fill="transparent"
                    onMouseEnter={() => setHover(i)}
                    onTouchStart={() => setHover(i)}
                  />
                </g>
              );
            })}
          </svg>
          {active && hover !== null && (
            <div
              className="month-chart__tooltip"
              style={{
                left: Math.min(Math.max(PAD.left + slot * hover + slot / 2, 70), width - 70),
                top: Math.max(y(active.distanceKm) - 12, 0),
              }}
              role="status"
            >
              <strong>{monthLong.format(active.start)}</strong>
              <span>
                {formatNumber(active.distanceKm, 0)} km · {active.rides}{' '}
                {active.rides === 1 ? 'ride' : 'rides'}
              </span>
            </div>
          )}
        </div>
      )}
    </figure>
  );
}
