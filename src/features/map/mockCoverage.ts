import type { Feature, FeatureCollection, Polygon } from 'geojson';

/**
 * Placeholder "conquered area" until the API computes real coverage (backend Phase 1).
 * Organic blobs generated deterministically, so the hero looks plausible and stable.
 * Five zones, so every UCI colour shows up.
 */

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function blob(
  [lon, lat]: [number, number],
  radiusKm: number,
  seed: number,
  points = 64,
): Feature<Polygon> {
  const rand = seeded(seed);
  // A few low-frequency harmonics give a natural, non-spiky outline.
  const harmonics = Array.from({ length: 4 }, (_, i) => ({
    k: i + 2,
    amp: (0.18 / (i + 1)) * (0.6 + rand()),
    phase: rand() * Math.PI * 2,
  }));
  const kmPerDegLat = 110.574;
  const kmPerDegLon = 111.32 * Math.cos((lat * Math.PI) / 180);
  const ring: [number, number][] = [];
  for (let i = 0; i < points; i++) {
    const t = (i / points) * Math.PI * 2;
    const r =
      radiusKm * (1 + harmonics.reduce((acc, h) => acc + h.amp * Math.sin(h.k * t + h.phase), 0));
    ring.push([lon + (r * Math.cos(t)) / kmPerDegLon, lat + (r * Math.sin(t)) / kmPerDegLat]);
  }
  ring.push(ring[0]!);
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } };
}

export const mockCoverage: FeatureCollection<Polygon> = {
  type: 'FeatureCollection',
  features: [
    // Kept apart on purpose: real coverage is a union, so its parts never overlap.
    blob([2.3, 41.9], 34, 7), // Catalan pre-coastal range
    blob([3.05, 42.3], 13, 11), // Empordà
    blob([1.65, 42.38], 13, 23), // Pre-Pyrenees
    blob([2.25, 42.72], 11, 31), // Roussillon (France)
    blob([2.95, 39.62], 24, 5), // Mallorca
  ],
};
