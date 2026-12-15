import 'maplibre-gl/dist/maplibre-gl.css';
import './GlobeMap.css';

import type { FeatureCollection } from 'geojson';
import {
  AttributionControl,
  Map as MapLibreMap,
  NavigationControl,
  setWorkerUrl,
} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useEffect, useMemo, useRef, useState } from 'react';

import { computeBbox } from '@/lib/geo';

import { addCoverageLayers, setCoverageData } from './coverageLayers';
import { buildGrayscaleStyle } from './grayscaleStyle';
import { type FramePadding, spaceZoom, useGlobeChoreography } from './useGlobeChoreography';

export interface GlobeMapProps {
  /** `hero`: non-interactive, auto-rotating. `explore`: pan/zoom, framed once on the area. */
  mode: 'hero' | 'explore';
  coverage?: FeatureCollection;
  /** Space kept clear of the framed area, e.g. under the docked dashboard. */
  framePadding?: FramePadding;
  className?: string;
  ariaLabel?: string;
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

const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] };
const DEFAULT_PADDING: FramePadding = { top: 48, right: 48, bottom: 48, left: 48 };

export default function GlobeMap({
  mode,
  coverage,
  framePadding = DEFAULT_PADDING,
  className,
  ariaLabel = 'Globe showing the area you have ridden',
}: GlobeMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  // No WebGL (old device, disabled GPU): show a static fallback instead of a blank box.
  const [failed, setFailed] = useState(() => !supportsWebGL());
  const data = coverage ?? EMPTY;
  const bbox = useMemo(() => computeBbox(data), [data]);

  // Create the map once per mode. Data updates go through setData below.
  useEffect(() => {
    const container = containerRef.current;
    if (!container || failed) return;
    let instance: MapLibreMap;
    try {
      instance = new MapLibreMap({
        container,
        style: buildGrayscaleStyle(),
        center: [0, 20],
        zoom: spaceZoom(container.clientWidth, container.clientHeight),
        interactive: mode === 'explore',
        attributionControl: false,
        maxPitch: 60,
      });
    } catch {
      queueMicrotask(() => setFailed(true));
      return;
    }
    // In the hero the bottom edge sits under the docked dashboard, so credit goes top-right.
    instance.addControl(
      new AttributionControl({ compact: true }),
      mode === 'hero' ? 'top-right' : 'bottom-right',
    );
    if (mode === 'explore') {
      instance.addControl(new NavigationControl({ visualizePitch: true }), 'top-right');
    }
    instance.on('load', () => {
      addCoverageLayers(instance, EMPTY);
      setMap(instance);
    });
    const resize = new ResizeObserver(() => instance.resize());
    resize.observe(container);
    return () => {
      resize.disconnect();
      setMap(null);
      instance.remove();
    };
  }, [mode, failed]);

  useEffect(() => {
    if (map) setCoverageData(map, data);
  }, [map, data]);

  // Explore: frame the area once it is known.
  useEffect(() => {
    if (!map || mode !== 'explore' || !bbox) return;
    map.fitBounds(bbox, { padding: DEFAULT_PADDING, maxZoom: 11, duration: 1200 });
  }, [map, mode, bbox]);

  useGlobeChoreography(map, { bbox, padding: framePadding, enabled: mode === 'hero' });

  return (
    <div className={['globe-map', `globe-map--${mode}`, className].filter(Boolean).join(' ')}>
      <div ref={containerRef} className="globe-map__canvas" role="img" aria-label={ariaLabel} />
      {failed && (
        <div className="globe-map__fallback">
          <p className="muted">Your browser can't display the 3D map (WebGL unavailable).</p>
        </div>
      )}
    </div>
  );
}
