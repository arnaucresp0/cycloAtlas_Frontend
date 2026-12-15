import './HomePage.css';

import { type CSSProperties, lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';

import { summarizeZones } from '@/features/map/zones';
import { useZones } from '@/features/stats/hooks';
import { StatsDashboard } from '@/features/stats/StatsDashboard';

const GlobeMap = lazy(() => import('@/features/map/GlobeMap'));

/** Navigation state the Data page sends to show one zone on the map. */
export interface AtlasState {
  focusZone?: number;
}

const SIDE_PADDING = 56;
// Room for the map credit, which sits just above the dock.
const GAP_ABOVE_DOCK = 56;

/**
 * The Atlas: your zones on a globe that tours by itself and that you can grab at any time,
 * with the headline numbers docked at the bottom.
 */
export default function HomePage() {
  const { zones } = useZones();
  const location = useLocation();
  const focusZone = (location.state as AtlasState | null)?.focusZone;

  // Keep framed areas clear of the docked dashboard, whatever its height on this screen.
  const dockRef = useRef<HTMLDivElement>(null);
  const [dockHeight, setDockHeight] = useState(160);
  useEffect(() => {
    const el = dockRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setDockHeight(Math.round(entry.borderBoxSize[0]?.blockSize ?? el.offsetHeight));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const padding = useMemo(
    () => ({
      top: 72,
      right: SIDE_PADDING,
      bottom: dockHeight + GAP_ABOVE_DOCK,
      left: SIDE_PADDING,
    }),
    [dockHeight],
  );

  const initialFocus = useMemo(() => {
    if (!zones || focusZone === undefined) return null;
    return summarizeZones(zones).find((z) => z.zone === focusZone)?.bbox ?? null;
  }, [zones, focusZone]);

  return (
    <div
      className="atlas"
      style={{ '--map-bottom-inset': `${dockHeight + 28}px` } as CSSProperties}
    >
      <Suspense fallback={<div className="atlas__fallback" />}>
        <GlobeMap zones={zones} framePadding={padding} initialFocus={initialFocus} />
      </Suspense>
      <div className="atlas__dock" ref={dockRef}>
        <StatsDashboard
          compact
          action={
            <Link to="/data" className="atlas__details">
              Your data →
            </Link>
          }
        />
      </div>
    </div>
  );
}
