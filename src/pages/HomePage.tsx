import './HomePage.css';

import { lazy, Suspense } from 'react';
import { Link } from 'react-router';

import { useCoverage } from '@/features/stats/hooks';
import { StatsDashboard } from '@/features/stats/StatsDashboard';

const GlobeMap = lazy(() => import('@/features/map/GlobeMap'));

// Keep the framed area clear of the dashboard that overlaps the bottom of the hero.
const HERO_PADDING = { top: 64, right: 48, bottom: 140, left: 48 };

export default function HomePage() {
  const coverage = useCoverage();

  return (
    <div className="home">
      <section className="home__hero" aria-label="Your coverage on the globe">
        <Suspense fallback={<div className="home__hero-fallback" />}>
          <GlobeMap mode="hero" coverage={coverage.data} framePadding={HERO_PADDING} />
        </Suspense>
        <div className="home__hero-caption">
          <span className="uci-stripe home__stripe" aria-hidden />
          <span className="eyebrow">Conquered territory</span>
        </div>
      </section>

      <div className="home__dock">
        <StatsDashboard />
        <div className="home__actions">
          <Link to="/map" className="btn btn--ghost">
            Explore your map
          </Link>
          <Link to="/connect" className="btn">
            Connect your rides
          </Link>
        </div>
      </div>
    </div>
  );
}
