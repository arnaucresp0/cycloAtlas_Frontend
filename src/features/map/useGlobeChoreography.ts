import type { Map as MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { type Bbox, bboxCenter } from '@/lib/geo';

/**
 * The hero's camera loop: spin the globe from space, fly in to frame the conquered area,
 * hold, pull back out, repeat. With prefers-reduced-motion it just frames the area once.
 */

/** At zoom 1.5 the globe is about this many CSS pixels across. */
const GLOBE_PX_AT_Z1_5 = 405;
/** Share of the container's shorter side the globe fills when seen from space. */
const GLOBE_FILL = 0.75;
const SPIN_DEG_PER_SEC = 6;
const SPIN_MS = 9_000;
const FLY_MS = 4_500;
const HOLD_MS = 7_000;

export interface FramePadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface ChoreographyOptions {
  bbox: Bbox | null;
  padding: FramePadding;
  maxZoom?: number;
  enabled: boolean;
}

/** Zoom at which the whole globe fits the container, whatever the screen size. */
export function spaceZoom(width: number, height: number): number {
  const target = GLOBE_FILL * Math.min(width, height);
  return Math.max(0, Math.min(3, 1.5 + Math.log2(target / GLOBE_PX_AT_Z1_5)));
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function useGlobeChoreography(map: MapLibreMap | null, opts: ChoreographyOptions): void {
  const { bbox, enabled, maxZoom = 8.5 } = opts;
  const { top, right, bottom, left } = opts.padding;

  useEffect(() => {
    if (!map || !enabled) return;
    const padding = { top, right, bottom, left };
    let cancelled = false;
    let raf = 0;
    const timers = new Set<ReturnType<typeof setTimeout>>();

    const sleep = (ms: number) =>
      new Promise<void>((resolve) => {
        const t = setTimeout(() => {
          timers.delete(t);
          resolve();
        }, ms);
        timers.add(t);
      });

    const fly = (options: Parameters<MapLibreMap['flyTo']>[0]) =>
      new Promise<void>((resolve) => {
        map.once('moveend', () => resolve());
        map.flyTo({ ...options, duration: FLY_MS, essential: true });
      });

    const spin = (ms: number) =>
      new Promise<void>((resolve) => {
        const start = performance.now();
        let last = start;
        const frame = (now: number) => {
          if (cancelled) return resolve();
          const c = map.getCenter();
          map.jumpTo({ center: [c.lng - (SPIN_DEG_PER_SEC * (now - last)) / 1000, c.lat] });
          last = now;
          if (now - start >= ms) return resolve();
          raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
      });

    const framed = bbox ? map.cameraForBounds(bbox, { padding, maxZoom }) : undefined;

    if (prefersReducedMotion()) {
      if (framed) map.jumpTo(framed);
      return;
    }

    const space = () => {
      const el = map.getContainer();
      return spaceZoom(el.clientWidth, el.clientHeight);
    };
    const spaceLat = bbox ? Math.max(-30, Math.min(30, bboxCenter(bbox)[1] * 0.6)) : 20;

    void (async () => {
      // Start in space, a little east of the area, so the spin carries it into view.
      const startLng = bbox ? bboxCenter(bbox)[0] + (SPIN_DEG_PER_SEC * SPIN_MS) / 1000 : 0;
      map.jumpTo({ center: [startLng, spaceLat], zoom: space(), bearing: 0, pitch: 0 });
      while (!cancelled) {
        await spin(SPIN_MS);
        if (cancelled || !framed) continue;
        await fly(framed);
        if (cancelled) break;
        await sleep(HOLD_MS);
        if (cancelled) break;
        const lng = map.getCenter().lng;
        await fly({ center: [lng, spaceLat], zoom: space(), bearing: 0, pitch: 0 });
      }
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      try {
        map.stop();
      } catch {
        // The map may already be removed when the component unmounts.
      }
    };
  }, [map, enabled, bbox, top, right, bottom, left, maxZoom]);
}
