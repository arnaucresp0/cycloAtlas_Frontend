import { lazy, Suspense } from 'react';

import { errorMessage } from '@/api/errors';
import { FullPageSpinner } from '@/components/FullPageSpinner';
import { useCoverage } from '@/features/stats/hooks';

const GlobeMap = lazy(() => import('@/features/map/GlobeMap'));

/** Interactive, zoomable coverage map on the same globe projection as the hero. */
export default function MapPage() {
  const coverage = useCoverage();
  return (
    <div className="map-page">
      <Suspense fallback={<FullPageSpinner label="Loading map" />}>
        <GlobeMap mode="explore" coverage={coverage.data} ariaLabel="Interactive coverage map" />
      </Suspense>
      <div className="map-page__legend card">
        <span className="uci-stripe" style={{ width: '2rem', borderRadius: 2 }} aria-hidden />
        <span>Your coverage</span>
        {coverage.isError && <span className="muted">— {errorMessage(coverage.error)}</span>}
      </div>
    </div>
  );
}
