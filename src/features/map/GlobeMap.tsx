import 'maplibre-gl/dist/maplibre-gl.css';
import './GlobeMap.css';

import {
  AttributionControl,
  Map as MapLibreMap,
  NavigationControl,
  setWorkerUrl,
} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useEffect, useMemo, useRef, useState } from 'react';

import { type Bbox, computeBbox } from '@/lib/geo';
import { useTheme } from '@/theme/theme';

import {
  addCoverageLayers,
  COVERAGE_SOURCE,
  coverageLayers,
  setCoverageData,
} from './coverageLayers';
import { type FramePadding, spaceZoom, useGlobeTour } from './globeTour';
import { buildGrayscaleStyle } from './grayscaleStyle';
import type { Zones } from './zones';

export interface GlobeMapProps {
  /** Your coverage as coloured zones. `undefined` while loading: the tour waits for it. */
  zones?: Zones;
  /** Space kept clear of framed areas, e.g. under the docked dashboard. */
  framePadding?: FramePadding;
  /** Frame this area first instead of playing the intro. */
  initialFocus?: Bbox | null;
  className?: string;
}

// MapLibre 6 locates its worker with a runtime-computed URL that bundlers can't see, so the
// worker would be missing from the build. Emit it as an asset and point MapLibre at it.
setWorkerUrl(maplibreWorkerUrl);

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

const EMPTY: Zones = { type: 'FeatureCollection', features: [] };
const DEFAULT_PADDING: FramePadding = { top: 64, right: 64, bottom: 64, left: 64 };

/**
 * The Atlas globe: a grayscale MapLibre globe with your zones, always interactive. It tours
 * by itself (intro and resting animation) until you grab it; see globeTour.ts.
 */
export default function GlobeMap({
  zones,
  framePadding = DEFAULT_PADDING,
  initialFocus,
  className,
}: GlobeMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  // No WebGL (old device, disabled GPU): show a static fallback instead of a blank box.
  const [failed, setFailed] = useState(() => !supportsWebGL());
  const data = zones ?? EMPTY;
  const bbox = useMemo(() => computeBbox(data), [data]);
  const [theme] = useTheme();
  // The map is created once; these refs give its callbacks the latest values.
  const themeRef = useRef(theme);
  const dataRef = useRef(data);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || failed) return;
    let instance: MapLibreMap;
    try {
      instance = new MapLibreMap({
        container,
        style: buildGrayscaleStyle(themeRef.current),
        center: [0, 20],
        zoom: spaceZoom(container.clientWidth, container.clientHeight),
        attributionControl: false,
        maxPitch: 60,
      });
    } catch {
      queueMicrotask(() => setFailed(true));
      return;
    }
    instance.addControl(new NavigationControl({ visualizePitch: true }), 'top-right');
    // Bottom-right; pages with a docked panel lift it above with --map-bottom-inset.
    instance.addControl(new AttributionControl({ compact: true }), 'bottom-right');
    instance.on('load', () => {
      addCoverageLayers(instance, dataRef.current, themeRef.current);
      setMap(instance);
    });
    const resize = new ResizeObserver(() => instance.resize());
    resize.observe(container);
    return () => {
      resize.disconnect();
      setMap(null);
      instance.remove();
    };
  }, [failed]);

  useEffect(() => {
    if (map) setCoverageData(map, data);
  }, [map, data]);

  // Theme switch: swap the basemap in place (camera and tour carry on) and re-add the
  // coverage on top with the new label colours.
  useEffect(() => {
    if (!map || themeRef.current === theme) return;
    themeRef.current = theme;
    map.setStyle(buildGrayscaleStyle(theme), {
      transformStyle: (_previous, next) => ({
        ...next,
        sources: {
          ...next.sources,
          [COVERAGE_SOURCE]: { type: 'geojson', data: dataRef.current },
        },
        layers: [...next.layers, ...coverageLayers(theme)],
      }),
    });
  }, [map, theme]);

  const tour = useGlobeTour(map, {
    bbox,
    padding: framePadding,
    ready: map !== null && zones !== undefined,
    initialFocus,
  });

  return (
    <div className={['globe-map', className].filter(Boolean).join(' ')}>
      <div
        ref={containerRef}
        className="globe-map__canvas"
        role="application"
        aria-label="Globe with the areas you have ridden. Drag to move, scroll or pinch to zoom."
      />
      {!failed && (
        <div className="globe-map__tools">
          {tour.touring ? (
            <span className="globe-map__hint">Drag the globe to explore</span>
          ) : (
            <>
              {bbox && (
                <button type="button" className="btn btn--ghost" onClick={() => tour.frame()}>
                  Frame my rides
                </button>
              )}
              <button type="button" className="btn btn--ghost" onClick={tour.play}>
                Play tour
              </button>
            </>
          )}
        </div>
      )}
      {failed && (
        <div className="globe-map__fallback">
          <p className="muted">Your browser can't display the 3D map (WebGL unavailable).</p>
        </div>
      )}
    </div>
  );
}
