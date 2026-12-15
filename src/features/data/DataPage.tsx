import './DataPage.css';

import { Link, useNavigate } from 'react-router';

import { errorMessage } from '@/api/errors';
import { summarizeZones } from '@/features/map/zones';
import { useStats, useZones } from '@/features/stats/hooks';
import { MetricCard } from '@/features/stats/MetricCard';
import { METRICS, visibleMetrics } from '@/features/stats/metrics';
import { formatNumber } from '@/lib/format';
import type { AtlasState } from '@/pages/HomePage';

import { type Activity, formatDuration, summarizeRides } from './activityStats';
import { useAllActivities } from './api';
import { MonthlyDistanceChart } from './MonthlyDistanceChart';

const RECENT = 15;
const dateFmt = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const SOURCE_LABEL: Record<string, string> = { strava: 'Strava', garmin: 'Garmin', upload: 'File' };
const sourceLabel = (s: string) => SOURCE_LABEL[s] ?? s;

// Distance comes from the rides below (real data), so coverage shows the other figures.
const COVERAGE_METRICS = METRICS.filter((m) => m.key !== 'distanceKm');

/** Your data in detail: coverage zones, ride totals, distance per month and recent rides. */
export default function DataPage() {
  return (
    <div className="page data-page">
      <header className="data-page__header">
        <p className="eyebrow">Data</p>
        <h1>Your data</h1>
        <p className="muted">Everything behind your atlas, zone by zone and ride by ride.</p>
      </header>
      <CoverageSection />
      <RidesSection />
    </div>
  );
}

function CoverageSection() {
  const stats = useStats();
  const { zones, coverage } = useZones();
  const navigate = useNavigate();
  const list = zones ? summarizeZones(zones) : [];
  const totalArea = list.reduce((sum, z) => sum + z.areaKm2, 0);
  const metrics = stats.data
    ? visibleMetrics(stats.data).filter((m) => m.key !== 'distanceKm')
    : COVERAGE_METRICS.slice(0, 2);

  return (
    <section className="data-section" aria-labelledby="coverage-heading">
      <div className="data-section__head">
        <h2 id="coverage-heading">Coverage</h2>
        {stats.data?.source === 'mock' && (
          <span className="badge" title="The API doesn't compute coverage yet">
            Sample data
          </span>
        )}
      </div>
      {stats.isError && <p className="alert alert--error">{errorMessage(stats.error)}</p>}
      <dl className="data-metrics">
        {metrics.map((m) => (
          <MetricCard
            key={m.key}
            metric={m}
            value={stats.data?.[m.key]}
            loading={stats.isPending}
          />
        ))}
        <Tile label="Zones" value={zones ? formatNumber(list.length) : '—'} />
      </dl>

      {coverage.isError && <p className="alert alert--error">{errorMessage(coverage.error)}</p>}
      {list.length > 0 && (
        <ul className="zone-list" aria-label="Zones">
          {list.map((z) => {
            const share = totalArea ? z.areaKm2 / totalArea : 0;
            return (
              <li key={z.zone} className="zone">
                <span
                  className="zone__swatch"
                  style={{ background: z.fill, borderColor: z.outline }}
                  aria-hidden
                />
                <div className="zone__body">
                  <p className="zone__name">
                    Zone {z.zone} <span className="zone__color">{z.colorName}</span>
                  </p>
                  <div className="zone__share" aria-hidden>
                    <span style={{ width: `${Math.max(share * 100, 1)}%` }} />
                  </div>
                </div>
                <p className="zone__area">
                  <strong>{formatNumber(z.areaKm2, 0)}</strong> km²
                  <span className="field-hint"> · {formatNumber(share * 100, 0)}%</span>
                </p>
                <button
                  type="button"
                  className="btn btn--ghost zone__show"
                  onClick={() =>
                    void navigate('/', { state: { focusZone: z.zone } satisfies AtlasState })
                  }
                >
                  Show on map
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function RidesSection() {
  const activities = useAllActivities();

  if (activities.isPending) {
    return (
      <section className="data-section" aria-busy>
        <h2>Rides</h2>
        <p className="muted">Loading your rides…</p>
      </section>
    );
  }
  if (activities.isError) {
    return (
      <section className="data-section">
        <h2>Rides</h2>
        <p className="alert alert--error">{errorMessage(activities.error)}</p>
      </section>
    );
  }

  const { items, truncated } = activities.data;
  if (items.length === 0) {
    return (
      <section className="data-section">
        <h2>Rides</h2>
        <div className="data-empty card">
          <p>No rides yet. Import your history and your numbers show up here.</p>
          <Link to="/connect" className="btn">
            Connect your rides
          </Link>
        </div>
      </section>
    );
  }

  const s = summarizeRides(items);
  const sources = Object.entries(s.bySource)
    .sort((a, b) => b[1] - a[1])
    .map(([source, n]) => `${sourceLabel(source)} ${formatNumber(n)}`)
    .join(' · ');

  return (
    <section className="data-section" aria-labelledby="rides-heading">
      <div className="data-section__head">
        <h2 id="rides-heading">Rides</h2>
        <span className="field-hint">{sources}</span>
      </div>
      {truncated && (
        <p className="alert">Showing your latest {formatNumber(items.length)} rides only.</p>
      )}
      <dl className="data-metrics">
        <Tile label="Rides" value={formatNumber(s.rides)} />
        <Tile label="Distance" value={formatNumber(s.distanceKm, 0)} unit="km" />
        <Tile label="Time riding" value={formatNumber(s.elapsedS / 3600, 0)} unit="h" />
        <Tile label="Average ride" value={formatNumber(s.averageKm, 0)} unit="km" />
        {s.longest && (
          <Tile
            label="Longest ride"
            value={formatNumber(s.longest.distance_m / 1000, 0)}
            unit="km"
            note={s.longest.name ?? dateFmt.format(new Date(s.longest.start_time))}
          />
        )}
      </dl>

      <div className="card">
        <MonthlyDistanceChart months={s.monthly} />
      </div>

      <div className="card">
        <h3 className="data-table__title">Recent rides</h3>
        <RecentRides rides={items.slice(0, RECENT)} />
        {items.length > RECENT && (
          <p className="field-hint">
            Latest {RECENT} of {formatNumber(items.length)} rides.
          </p>
        )}
      </div>
    </section>
  );
}

function Tile({
  label,
  value,
  unit,
  note,
}: {
  label: string;
  value: string;
  unit?: string;
  note?: string;
}) {
  return (
    <div className="metric-card">
      <dt className="metric-card__label">{label}</dt>
      <dd className="metric-card__value">
        <span className="metric-card__number">{value}</span>
        {unit && <span className="metric-card__unit">{unit}</span>}
      </dd>
      {note && <dd className="metric-card__note">{note}</dd>}
    </div>
  );
}

function RecentRides({ rides }: { rides: Activity[] }) {
  return (
    <div className="data-table__scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Ride</th>
            <th scope="col" className="num">
              Distance
            </th>
            <th scope="col" className="num">
              Time
            </th>
            <th scope="col">Source</th>
          </tr>
        </thead>
        <tbody>
          {rides.map((r) => (
            <tr key={r.id}>
              <td className="nowrap">{dateFmt.format(new Date(r.start_time))}</td>
              <td>{r.name ?? 'Untitled ride'}</td>
              <td className="num nowrap">{formatNumber(r.distance_m / 1000, 1)} km</td>
              <td className="num nowrap">
                {r.elapsed_time_s === null ? '—' : formatDuration(r.elapsed_time_s)}
              </td>
              <td>{sourceLabel(r.source)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
