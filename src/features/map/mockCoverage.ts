import type { Feature, FeatureCollection, Polygon } from 'geojson';

import type { ZoneNaming } from './zones';

/**
 * Placeholder "conquered area" until the API computes real coverage (backend Phase 1).
 * Organic blobs generated deterministically, so the hero looks plausible and stable.
 * Six zones: small, medium and region-sized names, and the colours repeating after four.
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
  naming: ZoneNaming,
  points = 64,
): Feature<Polygon, ZoneNaming> {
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
  return {
    type: 'Feature',
    properties: naming,
    geometry: { type: 'Polygon', coordinates: [ring] },
  };
}

export const mockCoverage: FeatureCollection<Polygon, ZoneNaming> = {
  type: 'FeatureCollection',
  // Kept apart on purpose: real coverage is a union, so its parts never overlap. The names
  // are what the API is expected to send (see ZoneNaming), covering all three name sizes.
  features: [
    blob([2.3, 41.9], 34, 7, {
      place: 'Granollers',
      district: 'Vallès Oriental',
      region: 'Catalonia',
      country: 'Spain',
    }),
    blob([3.05, 42.3], 13, 11, {
      place: 'Figueres',
      district: 'Alt Empordà',
      region: 'Catalonia',
      country: 'Spain',
    }),
    blob([1.48, 42.33], 13, 23, {
      place: "La Seu d'Urgell",
      district: 'Alt Urgell',
      region: 'Catalonia',
      country: 'Spain',
    }),
    blob([2.42, 42.62], 11, 31, {
      place: 'Prades',
      district: 'Pyrénées-Orientales',
      region: 'Occitanie',
      country: 'France',
    }),
    blob([2.95, 39.62], 24, 5, {
      place: 'Palma',
      district: 'Mallorca',
      region: 'Balearic Islands',
      country: 'Spain',
    }),
    blob([0.3, 41.2], 58, 41, {
      place: 'Tortosa',
      district: 'Baix Ebre',
      region: 'Catalonia',
      regionPart: 'south',
      country: 'Spain',
    }),
  ],
};
