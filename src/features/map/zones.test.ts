import type { FeatureCollection, Polygon } from 'geojson';
import { describe, expect, it } from 'vitest';

import { summarizeZones, toZones, zoneName } from './zones';

const square = (w: number, s: number, size = 1) => [
  [
    [w, s],
    [w + size, s],
    [w + size, s + size],
    [w, s + size],
    [w, s],
  ],
];

const fallback = (_: string, value: string) => value;
const poly = (coordinates: number[][][], properties: Record<string, string> = {}) => ({
  type: 'Feature' as const,
  properties,
  geometry: { type: 'Polygon' as const, coordinates } satisfies Polygon,
});

describe('zoneName', () => {
  const naming = {
    place: 'Figueres',
    district: 'Alt Empordà',
    region: 'Catalonia',
    regionPart: 'south' as const,
    country: 'Spain',
  };

  it('names small zones after the main town', () => {
    expect(zoneName(naming, 400, [3, 42])).toBe('Figueres (Spain)');
  });

  it('names bigger zones after the district', () => {
    expect(zoneName(naming, 3_000, [3, 42])).toBe('Alt Empordà (Spain)');
  });

  it('names region-sized zones after the part of the region', () => {
    expect(zoneName(naming, 15_000, [3, 42])).toBe('South Catalonia (Spain)');
    expect(zoneName({ ...naming, regionPart: undefined }, 15_000, [3, 42])).toBe(
      'Catalonia (Spain)',
    );
  });

  it('falls back to the next level, then to coordinates', () => {
    expect(zoneName({ district: 'Osona', country: 'Spain' }, 400, [2, 42])).toBe('Osona (Spain)');
    expect(zoneName({ place: 'Vic' }, 400, [2, 42])).toBe('Vic');
    expect(zoneName({}, 400, [2.25, 41.9])).toBe('41.90° N, 2.25° E');
    expect(zoneName({}, 400, [-3.7, -12.05])).toBe('12.05° S, 3.70° W');
  });
});

describe('toZones', () => {
  const coverage: FeatureCollection = {
    type: 'FeatureCollection',
    features: [
      poly(square(0, 0), { place: 'Vic', country: 'Spain' }),
      {
        type: 'Feature',
        properties: { place: 'Olot', country: 'Spain' },
        geometry: { type: 'MultiPolygon', coordinates: [square(5, 0), square(10, 0)] },
      },
      { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [0, 0] } },
    ],
  };

  it('splits multipolygons into zones, skips non-areas and keeps names unique', () => {
    const zones = toZones(coverage, fallback);
    expect(zones.features.map((f) => f.properties.zone)).toEqual([1, 2, 3]);
    // A 1° square is ~12,000 km²: region-sized, but only a place name is known.
    expect(zones.features.map((f) => f.properties.name)).toEqual([
      'Vic (Spain)',
      'Olot (Spain)',
      'Olot (Spain) 2',
    ]);
  });

  it('cycles blue, red, yellow, green, never black', () => {
    const many: FeatureCollection = {
      type: 'FeatureCollection',
      features: Array.from({ length: 6 }, (_, i) => poly(square(i * 3, 0))),
    };
    const props = toZones(many, fallback).features.map((f) => f.properties);
    expect(props.map((p) => p.colorName)).toEqual([
      'blue',
      'red',
      'yellow',
      'green',
      'blue',
      'red',
    ]);
  });

  it('gives yellow its own edge colour variable', () => {
    const resolve = (cssVar: string, value: string) =>
      cssVar === '--zone-yellow-edge' ? '#9c7a00' : value;
    const many: FeatureCollection = {
      type: 'FeatureCollection',
      features: Array.from({ length: 3 }, (_, i) => poly(square(i * 3, 0))),
    };
    const [blue, , yellow] = toZones(many, resolve).features.map((f) => f.properties);
    expect(blue!.edge).toBe(blue!.fill);
    expect(yellow!.fill).toBe('#ffd500');
    expect(yellow!.edge).toBe('#9c7a00');
  });

  it('measures each zone and gives its bbox', () => {
    const [first] = summarizeZones(toZones(coverage, fallback));
    expect(first!.areaKm2).toBeCloseTo(12_364, -1);
    expect(first!.bbox).toEqual([
      [0, 0],
      [1, 1],
    ]);
  });
});
