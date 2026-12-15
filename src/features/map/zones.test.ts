import type { FeatureCollection } from 'geojson';
import { describe, expect, it } from 'vitest';

import type { ZONE_COLORS } from './zones';
import { summarizeZones, toZones } from './zones';

const square = (w: number, s: number) => [
  [
    [w, s],
    [w + 1, s],
    [w + 1, s + 1],
    [w, s + 1],
    [w, s],
  ],
];

const fallback = (c: (typeof ZONE_COLORS)[number]) => c.fallback;

describe('toZones', () => {
  const coverage: FeatureCollection = {
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: square(0, 0) } },
      {
        type: 'Feature',
        properties: {},
        geometry: { type: 'MultiPolygon', coordinates: [square(5, 0), square(10, 0)] },
      },
      { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [0, 0] } },
    ],
  };

  it('splits multipolygons into numbered zones and skips non-areas', () => {
    const zones = toZones(coverage, fallback);
    expect(zones.features.map((f) => f.properties.zone)).toEqual([1, 2, 3]);
    expect(zones.features.every((f) => f.geometry.type === 'Polygon')).toBe(true);
  });

  it('assigns UCI colours in fixed order, black last with a light outline', () => {
    const many: FeatureCollection = {
      type: 'FeatureCollection',
      features: Array.from({ length: 6 }, (_, i) => ({
        type: 'Feature' as const,
        properties: {},
        geometry: { type: 'Polygon' as const, coordinates: square(i * 3, 0) },
      })),
    };
    const props = toZones(many, fallback).features.map((f) => f.properties);
    expect(props.map((p) => p.colorName)).toEqual([
      'blue',
      'red',
      'yellow',
      'green',
      'black',
      'blue',
    ]);
    const black = props[4]!;
    expect(black.outline).not.toBe(black.fill);
    expect(props[0]!.outline).toBe(props[0]!.fill);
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
