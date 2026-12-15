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
