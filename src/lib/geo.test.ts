import { describe, expect, it } from 'vitest';

import { bboxCenter, computeBbox } from './geo';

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
    const { spaceZoom } = await import('@/features/map/useGlobeChoreography');
    const phone = spaceZoom(390, 490);
    const desktop = spaceZoom(1280, 585);
    expect(phone).toBeLessThan(desktop);
    expect(phone).toBeCloseTo(1.03, 1);
  });
});
