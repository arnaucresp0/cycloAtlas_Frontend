import type { Feature, FeatureCollection, MultiPolygon, Polygon, Position } from 'geojson';

import { type Bbox, bboxCenter, polygonAreaKm2, polygonBbox } from '@/lib/geo';

/**
 * Coverage is a union of ridden areas, so it arrives as one or more (Multi)Polygons. Each
 * separate polygon is a *zone*. Zones are identified by a **name** (see zoneName below) and
 * painted with the UCI colours in a fixed order (blue, red, yellow, green), repeating after
 * four. The name, not the colour, tells zones apart: on the map label and in the Data page.
 *
 * Black is left out: the world is drawn dark, so a black zone would disappear. On the light
 * map UCI yellow is too pale to see as an edge (1.2:1), so yellow zones keep the yellow
 * fill with a darker gold edge (--zone-yellow-edge in theme.css).
 */

export interface ZoneColor {
  name: 'blue' | 'red' | 'yellow' | 'green';
  /** CSS custom property in theme.css, with the fallback used when it's missing. */
  cssVar: string;
  fallback: string;
  /** Edge colour variable when it differs from the fill. */
  edgeVar?: string;
}

export const ZONE_COLORS: readonly ZoneColor[] = [
  { name: 'blue', cssVar: '--uci-blue', fallback: '#0077c8' },
  { name: 'red', cssVar: '--uci-red', fallback: '#e3001b' },
  { name: 'yellow', cssVar: '--uci-yellow', fallback: '#ffd500', edgeVar: '--zone-yellow-edge' },
  { name: 'green', cssVar: '--uci-green', fallback: '#00964b' },
];

/**
 * Place names a coverage zone carries (feature properties from the API). The API knows the
 * administrative areas and places a zone overlaps; the client picks which to show by size.
 */
export interface ZoneNaming {
  /** Main town or village inside the zone (largest population). */
  place?: string;
  /** The district-level area containing most of the zone (comarca, county, département…). */
  district?: string;
  /** The region-level area containing most of the zone (Catalonia, Occitanie, Bavaria…). */
  region?: string;
  /** Where the zone sits within `region`, when it only covers part of it. */
  regionPart?: RegionPart;
  /** Country containing most of the zone, in English. */
  country?: string;
}

export type RegionPart =
  | 'north'
  | 'south'
  | 'east'
  | 'west'
  | 'central'
  | 'northeast'
  | 'northwest'
  | 'southeast'
  | 'southwest';

const PART_LABEL: Record<RegionPart, string> = {
  north: 'North',
  south: 'South',
  east: 'East',
  west: 'West',
  central: 'Central',
  northeast: 'North-East',
  northwest: 'North-West',
  southeast: 'South-East',
  southwest: 'South-West',
};

/** Below this a zone is named after its main town or village. */
export const SMALL_ZONE_KM2 = 1_000;
/** From this up a zone is region-sized: named as the part of the region it covers. */
export const LARGE_ZONE_KM2 = 10_000;

function coordinateLabel([lon, lat]: [number, number]): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}° ${ns}, ${Math.abs(lon).toFixed(2)}° ${ew}`;
}

/**
 * The zone's display name, by size:
 * - small zones: the main town or village, "Figueres (Spain)";
 * - bigger zones: the district, "Vallès Oriental (Spain)";
 * - region-sized zones: the part of the region, "South Catalonia (Spain)".
 * Missing names fall back to the next level, and to coordinates when nothing is known.
 */
export function zoneName(naming: ZoneNaming, areaKm2: number, center: [number, number]): string {
  const { place, district, region, regionPart, country } = naming;
  const regional = region && (regionPart ? `${PART_LABEL[regionPart]} ${region}` : region);
  const base =
    areaKm2 < SMALL_ZONE_KM2
      ? (place ?? district ?? regional)
      : areaKm2 < LARGE_ZONE_KM2
        ? (district ?? regional ?? place)
        : (regional ?? district ?? place);
  if (!base) return coordinateLabel(center);
  return country ? `${base} (${country})` : base;
}

export interface ZoneProperties {
  /** 1-based, stable for a given coverage; used to link to a zone, not shown. */
  zone: number;
  name: string;
  colorName: ZoneColor['name'];
  fill: string;
  edge: string;
  areaKm2: number;
}

export type ZoneFeature = Feature<Polygon, ZoneProperties>;
export type Zones = FeatureCollection<Polygon, ZoneProperties>;

export interface ZoneSummary extends ZoneProperties {
  bbox: Bbox;
}

type Resolve = (cssVar: string, fallback: string) => string;

function readCssVar(cssVar: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(cssVar).trim();
  return v || fallback;
}

function polygonsOf(feature: Feature): Position[][][] {
  const g = feature.geometry;
  if (!g) return [];
  if (g.type === 'Polygon') return [g.coordinates];
  if (g.type === 'MultiPolygon') return g.coordinates;
  return [];
}

function namingOf(feature: Feature): ZoneNaming {
  const p = (feature.properties ?? {}) as Record<string, unknown>;
  const str = (k: string) => {
    const v = p[k];
    return typeof v === 'string' && v ? v : undefined;
  };
  const part = str('regionPart');
  return {
    place: str('place'),
    district: str('district'),
    region: str('region'),
    regionPart: part && part in PART_LABEL ? (part as RegionPart) : undefined,
    country: str('country'),
  };
}

/**
 * Split coverage into named, coloured zones. Reads the theme's colours, so call it again
 * when the theme changes.
 */
export function toZones(
  coverage: FeatureCollection<Polygon | MultiPolygon> | FeatureCollection,
  resolve: Resolve = readCssVar,
): Zones {
  const features: ZoneFeature[] = [];
  for (const feature of coverage.features) {
    const naming = namingOf(feature);
    for (const rings of polygonsOf(feature)) {
      const color = ZONE_COLORS[features.length % ZONE_COLORS.length]!;
      const fill = resolve(color.cssVar, color.fallback);
      const areaKm2 = polygonAreaKm2(rings);
      const bbox = polygonBbox(rings);
      features.push({
        type: 'Feature',
        properties: {
          zone: features.length + 1,
          name: zoneName(naming, areaKm2, bbox ? bboxCenter(bbox) : [0, 0]),
          colorName: color.name,
          fill,
          edge: color.edgeVar ? resolve(color.edgeVar, fill) : fill,
          areaKm2,
        },
        geometry: { type: 'Polygon', coordinates: rings },
      });
    }
  }
  // Names identify zones, so make repeats unique ("Figueres (Spain) 2").
  const seen = new Map<string, number>();
  for (const f of features) {
    const n = (seen.get(f.properties.name) ?? 0) + 1;
    seen.set(f.properties.name, n);
    if (n > 1) f.properties.name = `${f.properties.name} ${n}`;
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
