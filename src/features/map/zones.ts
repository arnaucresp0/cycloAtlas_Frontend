import type { Feature, FeatureCollection, MultiPolygon, Polygon, Position } from 'geojson';

import { type Bbox, polygonAreaKm2, polygonBbox } from '@/lib/geo';

/**
 * Coverage is a union of ridden areas, so it arrives as one or more (Multi)Polygons. Each
 * separate polygon is a *zone*: numbered in the order the data gives them, and painted
 * with one UCI colour each, in a fixed order (blue, red, yellow, green, black).
 *
 * The order is checked for colour-vision deficiency on the dark basemap: neighbours in the
 * order stay distinguishable, but red and green are close for deuteranopes, so zones also
 * carry their number (map labels and the Data page list), never colour alone. Black can't
 * be told from the dark land, so it comes last and is drawn with a light outline.
 */

export interface ZoneColor {
  name: 'blue' | 'red' | 'yellow' | 'green' | 'black';
  /** CSS custom property in theme.css, with the fallback used when it's missing. */
  cssVar: string;
  fallback: string;
  /** Edge colour. Black needs a light edge to read on the dark map. */
  outline?: string;
}

export const ZONE_COLORS: readonly ZoneColor[] = [
  { name: 'blue', cssVar: '--uci-blue', fallback: '#0077c8' },
  { name: 'red', cssVar: '--uci-red', fallback: '#e3001b' },
  { name: 'yellow', cssVar: '--uci-yellow', fallback: '#ffd500' },
  { name: 'green', cssVar: '--uci-green', fallback: '#00964b' },
  { name: 'black', cssVar: '--uci-black', fallback: '#111111', outline: '#d6d6d6' },
];

export interface ZoneProperties {
  /** 1-based, stable for a given coverage. */
  zone: number;
  colorName: ZoneColor['name'];
  fill: string;
  outline: string;
  areaKm2: number;
}

export type ZoneFeature = Feature<Polygon, ZoneProperties>;
export type Zones = FeatureCollection<Polygon, ZoneProperties>;

export interface ZoneSummary extends ZoneProperties {
  bbox: Bbox;
}

type Resolve = (c: ZoneColor) => string;

function readCssVar(c: ZoneColor): string {
  if (typeof document === 'undefined') return c.fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(c.cssVar).trim();
  return v || c.fallback;
}

function polygonsOf(feature: Feature): Position[][][] {
  const g = feature.geometry;
  if (!g) return [];
  if (g.type === 'Polygon') return [g.coordinates];
  if (g.type === 'MultiPolygon') return g.coordinates;
  return [];
}

/** Split coverage into numbered, coloured zones. */
export function toZones(
  coverage: FeatureCollection<Polygon | MultiPolygon> | FeatureCollection,
  resolve: Resolve = readCssVar,
): Zones {
  const features: ZoneFeature[] = [];
  for (const feature of coverage.features) {
    for (const rings of polygonsOf(feature)) {
      const color = ZONE_COLORS[features.length % ZONE_COLORS.length]!;
      const fill = resolve(color);
      features.push({
        type: 'Feature',
        properties: {
          zone: features.length + 1,
          colorName: color.name,
          fill,
          outline: color.outline ?? fill,
          areaKm2: polygonAreaKm2(rings),
        },
        geometry: { type: 'Polygon', coordinates: rings },
      });
    }
  }
  return { type: 'FeatureCollection', features };
}

/** Per-zone figures for lists and legends. */
export function summarizeZones(zones: Zones): ZoneSummary[] {
  return zones.features.flatMap((f) => {
    const bbox = polygonBbox(f.geometry.coordinates);
    return bbox ? [{ ...f.properties, bbox }] : [];
  });
}
