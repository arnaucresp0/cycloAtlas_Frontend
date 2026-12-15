import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';

import type { Zones } from './zones';

/**
 * The conquered area, one zone per polygon, each in its own UCI colour (see zones.ts):
 * a translucent fill, a solid edge, and the zone number once you're close enough to read it.
 */

export const COVERAGE_SOURCE = 'coverage';

export function addCoverageLayers(map: MapLibreMap, data: Zones): void {
  map.addSource(COVERAGE_SOURCE, { type: 'geojson', data });

  map.addLayer({
    id: 'coverage-fill',
    type: 'fill',
    source: COVERAGE_SOURCE,
    paint: {
      'fill-color': ['get', 'fill'],
      // Black can't show through the dark land as a tint; give it more body.
      'fill-opacity': ['match', ['get', 'colorName'], 'black', 0.7, 0.32],
    },
  });

  map.addLayer({
    id: 'coverage-edge',
    type: 'line',
    source: COVERAGE_SOURCE,
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: {
      'line-color': ['get', 'outline'],
      'line-width': ['interpolate', ['linear'], ['zoom'], 3, 1.25, 10, 2.5],
    },
  });

  // Secondary encoding: identity never rests on colour alone (red/green for deuteranopes).
  map.addLayer({
    id: 'coverage-label',
    type: 'symbol',
    source: COVERAGE_SOURCE,
    minzoom: 6,
    layout: {
      'text-field': ['to-string', ['get', 'zone']],
      'text-font': ['Noto Sans Bold'],
      'text-size': 13,
      'symbol-placement': 'point',
    },
    paint: { 'text-color': '#ffffff', 'text-halo-color': '#000000', 'text-halo-width': 1.5 },
  });
}

export function setCoverageData(map: MapLibreMap, data: Zones): void {
  const source = map.getSource<GeoJSONSource>(COVERAGE_SOURCE);
  void source?.setData(data);
}
