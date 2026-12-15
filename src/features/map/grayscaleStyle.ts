import type { ExpressionSpecification, StyleSpecification } from 'maplibre-gl';

import { config } from '@/config/env';
import type { Theme } from '@/theme/theme';

/**
 * Custom grayscale basemap on the OpenMapTiles vector schema (served by OpenFreeMap by
 * default; any OpenMapTiles-compatible TileJSON works via VITE_MAP_TILES_URL).
 * Globe projection with a soft atmosphere, so the Atlas reads as a planet in space.
 * Two palettes, dark and light, follow the app theme.
 */

const PALETTES = {
  dark: {
    space: '#000000',
    horizon: '#1c1c1c',
    land: '#262626',
    landcover: '#2d2d2d',
    urban: '#303030',
    water: '#0e0e0e',
    waterway: '#121212',
    border: '#6e6e6e',
    borderMinor: '#444444',
    roadMajor: '#5a5a5a',
    roadMid: '#474747',
    roadMinor: '#3a3a3a',
    building: '#333333',
    label: '#9a9a9a',
    halo: '#0d0d0d',
  },
  // The same map printed on white: water and roads a step darker than the land.
  light: {
    space: '#ffffff',
    horizon: '#e4e4e4',
    land: '#f0f0f0',
    landcover: '#e8e8e8',
    urban: '#e3e3e3',
    water: '#d2d2d2',
    waterway: '#cccccc',
    border: '#8e8e8e',
    borderMinor: '#b5b5b5',
    roadMajor: '#bdbdbd',
    roadMid: '#c9c9c9',
    roadMinor: '#d6d6d6',
    building: '#dcdcdc',
    label: '#5c5c5c',
    halo: '#f7f7f7',
  },
} satisfies Record<Theme, Record<string, string>>;

const name: ExpressionSpecification = [
  'coalesce',
  ['get', 'name:en'],
  ['get', 'name:latin'],
  ['get', 'name'],
];

const zoomWidth = (stops: [number, number][]): ExpressionSpecification => [
  'interpolate',
  ['exponential', 1.5],
  ['zoom'],
  ...stops.flat(),
];

export function buildGrayscaleStyle(theme: Theme = 'dark'): StyleSpecification {
  const C = PALETTES[theme];
  return {
    version: 8,
    name: 'Cycling Atlas grayscale',
    glyphs: config.map.glyphsUrl,
    projection: { type: 'globe' },
    sky: {
      'sky-color': C.space,
      'horizon-color': C.horizon,
      'fog-color': C.space,
      'sky-horizon-blend': 0.6,
      'horizon-fog-blend': 0.6,
      'fog-ground-blend': 0.8,
      // Soft halo around the globe when zoomed out, gone once you are close to the ground.
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.8, 5, 0.6, 7, 0],
    },
    sources: {
      omt: {
        type: 'vector',
        url: config.map.tilesUrl,
        attribution:
          '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
      },
    },
    layers: [
      { id: 'land', type: 'background', paint: { 'background-color': C.land } },
      {
        id: 'landcover',
        type: 'fill',
        source: 'omt',
        'source-layer': 'landcover',
        filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass', 'farmland', 'scrub']]],
        paint: { 'fill-color': C.landcover, 'fill-opacity': 0.6 },
      },
      {
        id: 'urban',
        type: 'fill',
        source: 'omt',
        'source-layer': 'landuse',
        minzoom: 6,
        filter: ['in', ['get', 'class'], ['literal', ['residential', 'commercial', 'industrial']]],
        paint: { 'fill-color': C.urban },
      },
      {
        id: 'water',
        type: 'fill',
        source: 'omt',
        'source-layer': 'water',
        paint: { 'fill-color': C.water },
      },
      {
        id: 'waterway',
        type: 'line',
        source: 'omt',
        'source-layer': 'waterway',
        minzoom: 8,
        paint: {
          'line-color': C.waterway,
          'line-width': zoomWidth([
            [8, 0.5],
            [14, 2],
          ]),
        },
      },
      {
        id: 'building',
        type: 'fill',
        source: 'omt',
        'source-layer': 'building',
        minzoom: 14,
        paint: { 'fill-color': C.building },
      },
      {
        id: 'road-minor',
        type: 'line',
        source: 'omt',
        'source-layer': 'transportation',
        minzoom: 11,
        filter: ['in', ['get', 'class'], ['literal', ['minor', 'service', 'track', 'path']]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': C.roadMinor,
          'line-width': zoomWidth([
            [11, 0.4],
            [16, 3],
          ]),
        },
      },
      {
        id: 'road-mid',
        type: 'line',
        source: 'omt',
        'source-layer': 'transportation',
        minzoom: 7,
        filter: ['in', ['get', 'class'], ['literal', ['primary', 'secondary', 'tertiary']]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': C.roadMid,
          'line-width': zoomWidth([
            [7, 0.4],
            [16, 6],
          ]),
        },
      },
      {
        id: 'road-major',
        type: 'line',
        source: 'omt',
        'source-layer': 'transportation',
        minzoom: 5,
        filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk']]],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': C.roadMajor,
          'line-width': zoomWidth([
            [5, 0.4],
            [16, 8],
          ]),
        },
      },
      {
        id: 'boundary-region',
        type: 'line',
        source: 'omt',
        'source-layer': 'boundary',
        minzoom: 4,
        filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]],
        paint: { 'line-color': C.borderMinor, 'line-width': 0.6, 'line-dasharray': [3, 2] },
      },
      {
        id: 'boundary-country',
        type: 'line',
        source: 'omt',
        'source-layer': 'boundary',
        filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]],
        paint: {
          'line-color': C.border,
          'line-width': zoomWidth([
            [0, 0.5],
            [8, 1.5],
          ]),
        },
      },
      {
        id: 'label-city',
        type: 'symbol',
        source: 'omt',
        'source-layer': 'place',
        minzoom: 5,
        filter: ['in', ['get', 'class'], ['literal', ['city', 'town']]],
        layout: {
          'text-field': name,
          'text-font': ['Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 5, 10, 12, 15],
          'text-max-width': 8,
        },
        paint: { 'text-color': C.label, 'text-halo-color': C.halo, 'text-halo-width': 1.2 },
      },
      {
        id: 'label-country',
        type: 'symbol',
        source: 'omt',
        'source-layer': 'place',
        // Orientation from space only: once cities and borders tell you where you are
        // (zoom ~5), country names fade out instead of sitting over your rides.
        maxzoom: 5,
        filter: ['==', ['get', 'class'], 'country'],
        layout: {
          'text-field': name,
          'text-font': ['Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 1, 8, 4, 11],
          'text-transform': 'uppercase',
          'text-letter-spacing': 0.12,
          'text-max-width': 6,
        },
        paint: {
          'text-color': C.label,
          'text-halo-color': C.halo,
          'text-halo-width': 1,
          'text-opacity': ['interpolate', ['linear'], ['zoom'], 4, 0.85, 5, 0],
        },
      },
    ],
  };
}
