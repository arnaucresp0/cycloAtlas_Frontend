import type { FeatureCollection, Geometry, Position } from 'geojson';

export type Bbox = [[number, number], [number, number]];

function visit(geometry: Geometry, fn: (p: Position) => void): void {
  switch (geometry.type) {
    case 'Point':
      fn(geometry.coordinates);
      break;
    case 'MultiPoint':
    case 'LineString':
      geometry.coordinates.forEach(fn);
      break;
    case 'MultiLineString':
    case 'Polygon':
      geometry.coordinates.forEach((ring) => ring.forEach(fn));
      break;
    case 'MultiPolygon':
      geometry.coordinates.forEach((poly) => poly.forEach((ring) => ring.forEach(fn)));
      break;
    case 'GeometryCollection':
      geometry.geometries.forEach((g) => visit(g, fn));
      break;
  }
}

/** [[west, south], [east, north]] of every coordinate, or null for an empty collection. */
export function computeBbox(fc: FeatureCollection): Bbox | null {
  let w = Infinity;
  let s = Infinity;
  let e = -Infinity;
  let n = -Infinity;
  for (const feature of fc.features) {
    if (!feature.geometry) continue;
    visit(feature.geometry, ([lon, lat]) => {
      if (lon === undefined || lat === undefined) return;
      w = Math.min(w, lon);
      s = Math.min(s, lat);
      e = Math.max(e, lon);
      n = Math.max(n, lat);
    });
  }
  return Number.isFinite(w)
    ? [
        [w, s],
        [e, n],
      ]
    : null;
}

export function bboxCenter([[w, s], [e, n]]: Bbox): [number, number] {
  return [(w + e) / 2, (s + n) / 2];
}

const EARTH_RADIUS_KM = 6371.0088;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Area of a lon/lat ring on the sphere, in km² (orientation-independent). */
function ringAreaKm2(ring: Position[]): number {
  let total = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [lon1 = 0, lat1 = 0] = ring[i]!;
    const [lon2 = 0, lat2 = 0] = ring[i + 1]!;
    total += rad(lon2 - lon1) * (2 + Math.sin(rad(lat1)) + Math.sin(rad(lat2)));
  }
  return Math.abs((total * EARTH_RADIUS_KM * EARTH_RADIUS_KM) / 2);
}

/** Geodesic area of a polygon (outer ring minus holes), in km². Rings must be closed. */
export function polygonAreaKm2(rings: Position[][]): number {
  const [outer, ...holes] = rings;
  if (!outer) return 0;
  return Math.max(0, ringAreaKm2(outer) - holes.reduce((sum, h) => sum + ringAreaKm2(h), 0));
}

/** Bbox of a single polygon's outer ring. */
export function polygonBbox(rings: Position[][]): Bbox | null {
  return computeBbox({
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: rings } },
    ],
  });
}
