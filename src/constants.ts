import type { LatLngTuple } from 'leaflet';

// Map defaults — world overview, user can zoom into any region
export const MAP_CENTER: LatLngTuple = [30, 40];
export const MAP_ZOOM = 3;

// AIS bounding box: [[south, west], [north, east]]
export const AIS_BBOX: [LatLngTuple, LatLngTuple] = [[37, 49], [47.5, 55]];

// Ports & landmarks
export const PORTS = {
  aktau: { name: 'Port Aktau', coords: [43.6525, 51.1575] as LatLngTuple, type: 'port' as const },
  turkmenbashi: { name: 'Turkmenbashi', coords: [40.0, 53.03] as LatLngTuple, type: 'port' as const },
  baku: { name: 'Baku Port', coords: [40.38, 49.87] as LatLngTuple, type: 'port' as const },
  garabogaz: { name: 'Garabogaz Border', coords: [41.5, 53.7] as LatLngTuple, type: 'border' as const },
} as const;

// Route: Aktau -> Turkmenbashi (TMTM corridor)
export const TMTM_ROUTE: LatLngTuple[] = [
  [43.6525, 51.1575],
  [42.5, 51.8],
  [41.2, 52.4],
  [40.0, 53.03],
];

// Vessel limits
export const MAX_VESSELS = 100;

// Port proximity threshold (degrees)
export const PORT_PROXIMITY = 0.3;

// Tile layer
export const TILE_URL = 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';
export const TILE_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/">CARTO</a>';
