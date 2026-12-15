import type { GeoJSONSource, LayerSpecification, Map as MapLibreMap } from 'maplibre-gl';

import type { Theme } from '@/theme/theme';

import type { Zones } from './zones';

/**
 * The conquered area, one zone per polygon, each in its UCI colour (see zones.ts): a
 * translucent fill, a solid edge, and the zone's name once you're close enough to read it.
 */

export const COVERAGE_SOURCE = 'coverage';

const INK: Record<Theme, { text: string; halo: string; fillOpacity: number }> = {
  dark: { text: '#ffffff', halo: '#000000', fillOpacity: 0.32 },
  light: { text: '#111111', halo: '#ffffff', fillOpacity: 0.3 },
};

export function coverageLayers(theme: Theme): LayerSpecification[] {
  const ink = INK[theme];
  return [
    {
      id: 'coverage-fill',
      type: 'fill',
      source: COVERAGE_SOURCE,
      paint: { 'fill-color': ['get', 'fill'], 'fill-opacity': ink.fillOpacity },
    },
    {
      id: 'coverage-edge',
      type: 'line',
      source: COVERAGE_SOURCE,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': ['get', 'edge'],
        'line-width': ['interpolate', ['linear'], ['zoom'], 3, 1.25, 10, 2.5],
      },
    },
    // The name is what identifies a zone (colours repeat after four).
    {
      id: 'coverage-label',
      type: 'symbol',
      source: COVERAGE_SOURCE,
      minzoom: 5,
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Noto Sans Bold'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 5, 11, 10, 14],
        'text-max-width': 9,
        'symbol-placement': 'point',
      },
      paint: { 'text-color': ink.text, 'text-halo-color': ink.halo, 'text-halo-width': 1.5 },
    },
  ];
}

export function addCoverageLayers(map: MapLibreMap, data: Zones, theme: Theme): void {
  map.addSource(COVERAGE_SOURCE, { type: 'geojson', data });
  coverageLayers(theme).forEach((layer) => map.addLayer(layer));
}

export function setCoverageData(map: MapLibreMap, data: Zones): void {
  const source = map.getSource<GeoJSONSource>(COVERAGE_SOURCE);
  void source?.setData(data);
}
