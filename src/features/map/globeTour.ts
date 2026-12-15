import type { Map as MapLibreMap } from 'maplibre-gl';
import { useCallback, useEffect, useRef, useState } from 'react';

import { type Bbox, bboxCenter } from '@/lib/geo';

/**
 * The Atlas camera: a "tour" that spins the globe from space, flies in to frame your zones,
 * holds, pulls back out and repeats. It's the intro and the resting state. The map stays
 * fully interactive: the first touch, drag, scroll or key press hands the camera to you,
 * and after IDLE_MS without input the tour resumes from wherever you left it.
 * With prefers-reduced-motion there's no tour: the map frames your zones once and waits.
 */

/** At zoom 1.5 the globe is about this many CSS pixels across. */
const GLOBE_PX_AT_Z1_5 = 405;
/** Share of the container's shorter side the globe fills when seen from space. */
const GLOBE_FILL = 0.75;
const SPIN_DEG_PER_SEC = 6;
const SPIN_MS = 9_000;
const FLY_MS = 4_500;
const HOLD_MS = 7_000;
const FRAME_MS = 2_000;
export const IDLE_MS = 60_000;

export interface FramePadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface TourOptions {
  /** Your zones' bounds, or null while unknown / when there's nothing to frame. */
  bbox: Bbox | null;
  padding: FramePadding;
  maxZoom: number;
  idleMs: number;
}

/** Zoom at which the whole globe fits the container, whatever the screen size. */
export function spaceZoom(width: number, height: number): number {
  const target = GLOBE_FILL * Math.min(width, height);
  return Math.max(0, Math.min(3, 1.5 + Math.log2(target / GLOBE_PX_AT_Z1_5)));
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export class GlobeTour {
  /** Bumped on every halt: async steps of an older run see the change and stop. */
  private run = 0;
  private raf = 0;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private idleTimer: ReturnType<typeof setTimeout> | undefined;
  // null until the first change, so the first halt or play always reports its state.
  private touring: boolean | null = null;

  constructor(
    private readonly map: MapLibreMap,
    private opts: TourOptions,
    private readonly onChange: (touring: boolean) => void,
  ) {
    // Capture on the outer container runs before MapLibre's own gesture handlers, so the
    // tour's camera animation is stopped *before* the user's drag or zoom begins.
    const el = map.getContainer();
    el.addEventListener('pointerdown', this.onUserInput, { capture: true });
    el.addEventListener('wheel', this.onUserInput, { capture: true, passive: true });
    el.addEventListener('keydown', this.onUserInput, { capture: true });
  }

  update(opts: TourOptions): void {
    this.opts = opts;
  }

  /** Start (or restart) the tour. `intro`: begin from space instead of flying out to it. */
  play(intro = false): void {
    this.halt();
    if (prefersReducedMotion()) {
      const framed = this.framed();
      if (framed) this.map.jumpTo(framed);
      return;
    }
    this.setTouring(true);
    void this.loop(this.run, intro);
  }

  /** Stop the tour and fly to `bbox` (default: all zones). The tour resumes when idle. */
  frame(bbox: Bbox | null = this.opts.bbox): void {
    this.halt();
    const framed = bbox ? this.map.cameraForBounds(bbox, this.cameraOptions()) : undefined;
    if (framed) {
      this.map.flyTo({ ...framed, duration: prefersReducedMotion() ? 0 : FRAME_MS });
    }
    this.armIdle();
  }

  dispose(): void {
    this.halt();
    clearTimeout(this.idleTimer);
    const el = this.map.getContainer();
    el.removeEventListener('pointerdown', this.onUserInput, { capture: true });
    el.removeEventListener('wheel', this.onUserInput, { capture: true });
    el.removeEventListener('keydown', this.onUserInput, { capture: true });
  }

  private onUserInput = (): void => {
    if (this.touring) this.halt();
    this.armIdle();
  };

  private halt(): void {
    this.run++;
    cancelAnimationFrame(this.raf);
    this.timers.forEach(clearTimeout);
    this.timers.clear();
    try {
      this.map.stop();
    } catch {
      // The map may already be removed.
    }
    this.setTouring(false);
  }

  private armIdle(): void {
    clearTimeout(this.idleTimer);
    if (this.opts.idleMs > 0) this.idleTimer = setTimeout(() => this.play(), this.opts.idleMs);
  }

  private setTouring(touring: boolean): void {
    if (this.touring === touring) return;
    this.touring = touring;
    this.onChange(touring);
  }

  private cameraOptions() {
    return { padding: this.opts.padding, maxZoom: this.opts.maxZoom };
  }

  private framed() {
    const { bbox } = this.opts;
    return bbox ? this.map.cameraForBounds(bbox, this.cameraOptions()) : undefined;
  }

  private spaceZoom(): number {
    const el = this.map.getContainer();
    return spaceZoom(el.clientWidth, el.clientHeight);
  }

  private spaceLat(): number {
    const { bbox } = this.opts;
    return bbox ? Math.max(-30, Math.min(30, bboxCenter(bbox)[1] * 0.6)) : 20;
  }

  private async loop(run: number, intro: boolean): Promise<void> {
    const alive = () => run === this.run;
    if (intro) {
      // Start a little east of the zones, so the spin carries them into view.
      const { bbox } = this.opts;
      const lng = bbox ? bboxCenter(bbox)[0] + (SPIN_DEG_PER_SEC * SPIN_MS) / 1000 : 0;
      this.map.jumpTo({
        center: [lng, this.spaceLat()],
        zoom: this.spaceZoom(),
        bearing: 0,
        pitch: 0,
      });
    } else {
      await this.flyToSpace();
    }
    while (alive()) {
      await this.spin(SPIN_MS, alive);
      const framed = this.framed();
      if (!alive() || !framed) continue;
      await this.fly(framed);
      if (!alive()) break;
      await this.sleep(HOLD_MS);
      if (!alive()) break;
      await this.flyToSpace();
    }
  }

  private flyToSpace(): Promise<void> {
    const lng = this.map.getCenter().lng;
    return this.fly({
      center: [lng, this.spaceLat()],
      zoom: this.spaceZoom(),
      bearing: 0,
      pitch: 0,
    });
  }

  private fly(options: Parameters<MapLibreMap['flyTo']>[0]): Promise<void> {
    return new Promise((resolve) => {
      // An interrupted flight also ends with moveend, so this always settles.
      this.map.once('moveend', () => resolve());
      this.map.flyTo({ ...options, duration: FLY_MS, essential: true });
    });
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const t = setTimeout(() => {
        this.timers.delete(t);
        resolve();
      }, ms);
      this.timers.add(t);
    });
  }

  private spin(ms: number, alive: () => boolean): Promise<void> {
    return new Promise((resolve) => {
      const start = performance.now();
      let last = start;
      const frame = (now: number) => {
        if (!alive()) return resolve();
        const c = this.map.getCenter();
        this.map.jumpTo({ center: [c.lng - (SPIN_DEG_PER_SEC * (now - last)) / 1000, c.lat] });
        last = now;
        if (now - start >= ms) return resolve();
        this.raf = requestAnimationFrame(frame);
      };
      this.raf = requestAnimationFrame(frame);
    });
  }
}

export interface UseGlobeTourOptions {
  bbox: Bbox | null;
  padding: FramePadding;
  maxZoom?: number;
  idleMs?: number;
  /** Start once the map exists and the zones are known (or known to be empty). */
  ready: boolean;
  /** Frame this area first instead of playing the intro (e.g. "show zone 3 on the map"). */
  initialFocus?: Bbox | null;
}

export interface GlobeTourControls {
  touring: boolean;
  /** Fly to all zones (or the given bbox) and hand the camera to the user. */
  frame: (bbox?: Bbox | null) => void;
  /** Restart the tour now. */
  play: () => void;
}

export function useGlobeTour(
  map: MapLibreMap | null,
  opts: UseGlobeTourOptions,
): GlobeTourControls {
  const { bbox, maxZoom = 8.5, idleMs = IDLE_MS, ready, initialFocus } = opts;
  const { top, right, bottom, left } = opts.padding;
  // Assume the intro will play, so the camera buttons don't flash up before it starts.
  const [touring, setTouring] = useState(() => !prefersReducedMotion());
  const tourRef = useRef<GlobeTour | null>(null);
  const optsRef = useRef<TourOptions | null>(null);
  const focusRef = useRef(initialFocus);

  // Declared first so it runs before the effect below creates the tour with these values.
  useEffect(() => {
    const next: TourOptions = { bbox, padding: { top, right, bottom, left }, maxZoom, idleMs };
    optsRef.current = next;
    focusRef.current = initialFocus;
    tourRef.current?.update(next);
  }, [bbox, top, right, bottom, left, maxZoom, idleMs, initialFocus]);

  useEffect(() => {
    if (!map || !ready || !optsRef.current) return;
    const tour = new GlobeTour(map, optsRef.current, setTouring);
    tourRef.current = tour;
    if (focusRef.current) tour.frame(focusRef.current);
    else tour.play(true);
    return () => {
      tour.dispose();
      tourRef.current = null;
    };
  }, [map, ready]);

  const frame = useCallback((target?: Bbox | null) => tourRef.current?.frame(target), []);
  const play = useCallback(() => tourRef.current?.play(), []);
  return { touring, frame, play };
}
