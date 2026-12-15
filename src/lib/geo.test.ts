import { describe, expect, it } from 'vitest';

import { bboxCenter, computeBbox, polygonAreaKm2 } from './geo';

describe('computeBbox', () => {
  it('spans every coordinate of mixed geometries', () => {
    const bbox = computeBbox({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [1, 1],
                [3, 1],
                [3, 4],
                [1, 1],
              ],
            ],
          },
        },
        { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [-2, 0.5] } },
      ],
    });
    expect(bbox).toEqual([
      [-2, 0.5],
      [3, 4],
    ]);
    expect(bboxCenter(bbox!)).toEqual([0.5, 2.25]);
  });

  it('returns null for an empty collection', () => {
    expect(computeBbox({ type: 'FeatureCollection', features: [] })).toBeNull();
  });
});

describe('spaceZoom', () => {
  it('zooms out on phones so the whole globe fits', async () => {
    const { spaceZoom } = await import('@/features/map/globeTour');
    const phone = spaceZoom(390, 490);
    const desktop = spaceZoom(1280, 585);
    expect(phone).toBeLessThan(desktop);
    expect(phone).toBeCloseTo(1.03, 1);
  });
});

describe('polygonAreaKm2', () => {
  const square = (w: number, s: number, size: number) => [
    [
      [w, s],
      [w + size, s],
      [w + size, s + size],
      [w, s + size],
      [w, s],
    ],
  ];

  it('measures a 1° square at the equator (~12,364 km²)', () => {
    expect(polygonAreaKm2(square(0, 0, 1))).toBeCloseTo(12_364, -1);
  });

  it('shrinks with latitude', () => {
    expect(polygonAreaKm2(square(0, 60, 1))).toBeLessThan(polygonAreaKm2(square(0, 0, 1)) * 0.52);
  });

  it('ignores ring orientation and subtracts holes', () => {
    const outer = square(0, 0, 2)[0]!;
    const hole = square(0.5, 0.5, 1)[0]!;
    const reversed = [...outer].reverse();
    expect(polygonAreaKm2([reversed])).toBeCloseTo(polygonAreaKm2([outer]), 6);
    expect(polygonAreaKm2([outer, hole])).toBeCloseTo(
      polygonAreaKm2([outer]) - polygonAreaKm2([hole]),
      6,
    );
  });
});
