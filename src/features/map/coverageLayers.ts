import type { FeatureCollection } from 'geojson';
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';

/**
 * The conquered area: a light fill edged with the five UCI rainbow stripes, drawn as
 * parallel lines straddling the boundary (so ring orientation doesn't matter).
 */

export const COVERAGE_SOURCE = 'coverage';

// Read from the CSS theme so the palette lives in one place.
function cssVar(name: string, fallback: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

const STRIPE_WIDTH = 2;

export function addCoverageLayers(map: MapLibreMap, data: FeatureCollection): void {
  const stripes = [
    cssVar('--uci-blue', '#0077c8'),
    cssVar('--uci-red', '#e3001b'),
    cssVar('--uci-black', '#111111'),
    cssVar('--uci-yellow', '#ffd500'),
    cssVar('--uci-green', '#00964b'),
  ];

  map.addSource(COVERAGE_SOURCE, { type: 'geojson', data });

  map.addLayer({
    id: 'coverage-fill',
    type: 'fill',
    source: COVERAGE_SOURCE,
    paint: { 'fill-color': '#ffffff', 'fill-opacity': 0.14 },
  });

  const mid = (stripes.length - 1) / 2;
  stripes.forEach((color, i) => {
    map.addLayer({
      id: `coverage-stripe-${i}`,
      type: 'line',
      source: COVERAGE_SOURCE,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': color,
        'line-width': STRIPE_WIDTH,
        'line-offset': (i - mid) * STRIPE_WIDTH,
      },
    });
  });
}

export function setCoverageData(map: MapLibreMap, data: FeatureCollection): void {
  const source = map.getSource<GeoJSONSource>(COVERAGE_SOURCE);
  void source?.setData(data);
}
