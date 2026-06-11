# SPECTRE Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build SPECTRE — a real-time Caspian corridor intelligence dashboard as a single-page React app with live AIS vessel tracking, weather data, and congestion panels over a full-screen Leaflet map.

**Architecture:** Full-screen Leaflet map with a fixed left sidebar and top bar overlay. AIS vessel data streams via WebSocket from aisstream.io, weather fetched from Open-Meteo API. All client-side, no backend. State managed with React hooks (useRef for WebSocket, useState for vessels with 100-vessel FIFO cap).

**Tech Stack:** React 19, TypeScript, Vite 8, Leaflet + react-leaflet, Open-Meteo REST API, aisstream.io WebSocket API.

---

## File Structure

```
src/
  types.ts              — All TypeScript interfaces (Vessel, Weather, Port, etc.)
  constants.ts          — Coordinates, bounding box, design tokens, port definitions
  hooks/
    useAIS.ts           — WebSocket connection to aisstream.io, vessel state management
    useWeather.ts       — Open-Meteo API fetch with polling
    useCongestion.ts    — Synthetic border crossing congestion algorithm
  components/
    TopBar.tsx          — Product name + last-updated timestamp
    Sidebar.tsx         — Left sidebar container
    WeatherPanel.tsx    — Caspian Weather card
    PortPanel.tsx       — Port Aktau congestion card
    BorderPanel.tsx     — Border Crossing card with progress bar
    VesselList.tsx      — Active Vessels scrolling list
    MapView.tsx         — Leaflet map with all layers (vessels, ports, route)
    VesselMarker.tsx    — Single vessel animated pulse dot + hover tooltip
    RouteOverlay.tsx    — Animated dashed route line Aktau → Turkmenbashy
  App.tsx               — Root layout assembling all components
  App.css               — All component styles (single stylesheet)
  index.css             — Global reset, Inter font import, CSS variables
  main.tsx              — React entry point (keep as-is)
  vite-env.d.ts         — Env type augmentation for VITE_AIS_KEY
```

---

### Task 1: Install Dependencies & Clean Scaffold

**Files:**
- Modify: `package.json`
- Delete: `src/assets/hero.png`, `src/assets/react.svg`, `src/assets/vite.svg`
- Modify: `src/App.tsx` (gut default content)
- Modify: `src/App.css` (clear)
- Modify: `src/index.css` (clear)

- [ ] **Step 1: Install leaflet and react-leaflet**

```bash
npm install leaflet react-leaflet
npm install -D @types/leaflet
```

- [ ] **Step 2: Remove default scaffold assets**

```bash
rm src/assets/hero.png src/assets/react.svg src/assets/vite.svg
```

- [ ] **Step 3: Replace App.tsx with minimal shell**

Replace `src/App.tsx` entirely:

```tsx
import './App.css'

function App() {
  return (
    <div className="app">
      <h1>SPECTRE</h1>
    </div>
  )
}

export default App
```

- [ ] **Step 4: Clear App.css**

Replace `src/App.css` with an empty file (we'll populate it in Task 3).

- [ ] **Step 5: Set up index.css with global reset and CSS variables**

Replace `src/index.css` entirely:

```css
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap');

*,
*::before,
*::after {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

:root {
  --bg: #f8fafc;
  --surface: #ffffff;
  --primary: #2563eb;
  --text-heading: #0f172a;
  --text-secondary: #64748b;
  --green: #16a34a;
  --amber: #d97706;
  --red: #dc2626;
  --radius: 8px;
  --shadow: 0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.06);
  --shadow-hover: 0 4px 12px rgba(0, 0, 0, 0.1), 0 2px 4px rgba(0, 0, 0, 0.06);
}

html, body, #root {
  height: 100%;
  width: 100%;
  overflow: hidden;
}

body {
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
  background: var(--bg);
  color: var(--text-heading);
  -webkit-font-smoothing: antialiased;
}
```

- [ ] **Step 6: Verify dev server runs**

```bash
npm run dev
```

Open browser — should show "SPECTRE" text on light background. No errors in console.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "chore: clean scaffold, install leaflet + react-leaflet"
```

---

### Task 2: Types, Constants & Env Types

**Files:**
- Create: `src/types.ts`
- Create: `src/constants.ts`
- Create: `src/vite-env.d.ts`

- [ ] **Step 1: Create src/types.ts**

```ts
export interface Vessel {
  mmsi: number;
  name: string;
  lat: number;
  lng: number;
  speed: number;
  course: number;
  destination: string;
  lastSeen: number; // timestamp ms
}

export interface WeatherData {
  temperature: number;    // celsius
  windSpeed: number;      // km/h
  visibility: number;     // km
}

export type CongestionLevel = 'low' | 'medium' | 'high';

export interface PortStatus {
  vesselCount: number;
  congestion: CongestionLevel;
}

export interface BorderStatus {
  congestionPercent: number;
  predictedWaitHrs: number;
  level: CongestionLevel;
}
```

- [ ] **Step 2: Create src/constants.ts**

```ts
import type { LatLngTuple } from 'leaflet';

// Map defaults
export const MAP_CENTER: LatLngTuple = [43.65, 51.16];
export const MAP_ZOOM = 7;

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
```

- [ ] **Step 3: Create src/vite-env.d.ts**

```ts
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_AIS_KEY: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
```

- [ ] **Step 4: Verify build passes**

```bash
npm run build
```

Expected: clean build, no type errors.

- [ ] **Step 5: Commit**

```bash
git add src/types.ts src/constants.ts src/vite-env.d.ts
git commit -m "feat: add types, constants, and env type definitions"
```

---

### Task 3: Layout Shell — TopBar + Sidebar + Map Placeholder

**Files:**
- Create: `src/components/TopBar.tsx`
- Create: `src/components/Sidebar.tsx`
- Modify: `src/App.tsx`
- Modify: `src/App.css`

- [ ] **Step 1: Create src/components/TopBar.tsx**

```tsx
interface TopBarProps {
  lastUpdated: Date | null;
}

export function TopBar({ lastUpdated }: TopBarProps) {
  const timeStr = lastUpdated
    ? lastUpdated.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : '--:--:--';

  return (
    <header className="topbar">
      <div className="topbar-brand">
        <span className="topbar-logo">SPECTRE</span>
        <span className="topbar-subtitle">Caspian Corridor Intelligence Dashboard</span>
      </div>
      <div className="topbar-time">Last updated {timeStr}</div>
    </header>
  );
}
```

- [ ] **Step 2: Create src/components/Sidebar.tsx**

```tsx
import type { ReactNode } from 'react';

interface SidebarProps {
  children: ReactNode;
}

export function Sidebar({ children }: SidebarProps) {
  return (
    <aside className="sidebar">
      {children}
    </aside>
  );
}
```

- [ ] **Step 3: Update src/App.tsx with layout structure**

```tsx
import { useState } from 'react';
import { TopBar } from './components/TopBar';
import { Sidebar } from './components/Sidebar';
import './App.css';

function App() {
  const [lastUpdated] = useState<Date | null>(null);

  return (
    <div className="app">
      <TopBar lastUpdated={lastUpdated} />
      <div className="main">
        <Sidebar>
          <div className="panel">Sidebar panels go here</div>
        </Sidebar>
        <div className="map-container">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-secondary)' }}>
            Map placeholder
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
```

- [ ] **Step 4: Write src/App.css with full layout styles**

```css
/* ===== Layout ===== */
.app {
  display: flex;
  flex-direction: column;
  height: 100vh;
  width: 100vw;
  overflow: hidden;
}

/* ===== Top Bar ===== */
.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 48px;
  padding: 0 20px;
  background: var(--surface);
  border-bottom: 1px solid #e2e8f0;
  flex-shrink: 0;
  z-index: 1000;
}

.topbar-brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.topbar-logo {
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 1.5px;
  color: var(--text-heading);
}

.topbar-subtitle {
  font-size: 13px;
  font-weight: 400;
  color: var(--text-secondary);
}

.topbar-time {
  font-size: 12px;
  color: var(--text-secondary);
}

/* ===== Main Area ===== */
.main {
  display: flex;
  flex: 1;
  overflow: hidden;
  position: relative;
}

/* ===== Sidebar ===== */
.sidebar {
  width: 280px;
  flex-shrink: 0;
  background: var(--bg);
  padding: 12px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  z-index: 500;
}

/* ===== Map ===== */
.map-container {
  flex: 1;
  position: relative;
}

.map-container .leaflet-container {
  height: 100%;
  width: 100%;
}

/* ===== Panels (Cards) ===== */
.panel {
  background: var(--surface);
  border-radius: var(--radius);
  padding: 16px;
  box-shadow: var(--shadow);
  transition: box-shadow 0.2s ease;
}

.panel:hover {
  box-shadow: var(--shadow-hover);
}

.panel-title {
  font-size: 11px;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: var(--text-secondary);
  margin-bottom: 8px;
}

.panel-stat {
  font-size: 28px;
  font-weight: 600;
  color: var(--text-heading);
  line-height: 1.2;
}

.panel-label {
  font-size: 13px;
  font-weight: 400;
  color: var(--text-secondary);
}

/* ===== Congestion Indicators ===== */
.congestion-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-right: 6px;
}

.congestion-dot.low { background: var(--green); }
.congestion-dot.medium { background: var(--amber); }
.congestion-dot.high { background: var(--red); }

.congestion-label {
  font-size: 13px;
  font-weight: 500;
}

.congestion-label.low { color: var(--green); }
.congestion-label.medium { color: var(--amber); }
.congestion-label.high { color: var(--red); }

/* ===== Progress Bar ===== */
.progress-bar {
  width: 100%;
  height: 4px;
  background: #e2e8f0;
  border-radius: 2px;
  margin-top: 8px;
  overflow: hidden;
}

.progress-bar-fill {
  height: 100%;
  border-radius: 2px;
  transition: width 0.5s ease;
}

.progress-bar-fill.low { background: var(--green); }
.progress-bar-fill.medium { background: var(--amber); }
.progress-bar-fill.high { background: var(--red); }

/* ===== Vessel List ===== */
.vessel-list {
  max-height: 200px;
  overflow-y: auto;
}

.vessel-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 0;
  border-bottom: 1px solid #f1f5f9;
  font-size: 12px;
}

.vessel-item:last-child {
  border-bottom: none;
}

.vessel-name {
  font-weight: 500;
  color: var(--text-heading);
}

.vessel-dest {
  color: var(--text-secondary);
}

.vessel-speed {
  color: var(--text-secondary);
  white-space: nowrap;
}

/* ===== Vessel Pulse Marker ===== */
.vessel-pulse {
  width: 12px;
  height: 12px;
  background: var(--primary);
  border-radius: 50%;
  border: 2px solid #fff;
  box-shadow: 0 0 0 0 rgba(37, 99, 235, 0.4);
  animation: pulse 2s ease-out infinite;
}

@keyframes pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(37, 99, 235, 0.4);
  }
  70% {
    box-shadow: 0 0 0 10px rgba(37, 99, 235, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(37, 99, 235, 0);
  }
}

/* ===== Port Markers ===== */
.port-marker {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  background: var(--primary);
  border-radius: 50%;
  border: 2px solid #fff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
  color: #fff;
  font-size: 14px;
}

.border-marker {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  background: var(--amber);
  border-radius: 50%;
  border: 2px solid #fff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
  color: #fff;
  font-size: 14px;
}

/* ===== Route Line Animation ===== */
.animated-route {
  stroke-dasharray: 12, 8;
  animation: dash 1.5s linear infinite;
}

@keyframes dash {
  to {
    stroke-dashoffset: -20;
  }
}

/* ===== View All Button ===== */
.view-all-btn {
  display: block;
  width: 100%;
  padding: 8px;
  margin-top: 8px;
  background: none;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  font-size: 12px;
  color: var(--primary);
  cursor: pointer;
  text-align: center;
  font-family: inherit;
}

.view-all-btn:hover {
  background: #f8fafc;
}

/* ===== Weather Stats Row ===== */
.weather-stats {
  display: flex;
  gap: 16px;
  margin-top: 4px;
}

.weather-stat {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.weather-stat .panel-stat {
  font-size: 24px;
}

.weather-stat .panel-label {
  font-size: 11px;
  margin-top: 2px;
}
```

- [ ] **Step 5: Verify layout in browser**

```bash
npm run dev
```

Open browser — should show white top bar with "SPECTRE" + subtitle, left sidebar (light gray bg with a placeholder card), and empty map area on the right. No console errors.

- [ ] **Step 6: Commit**

```bash
git add src/components/TopBar.tsx src/components/Sidebar.tsx src/App.tsx src/App.css
git commit -m "feat: layout shell with topbar, sidebar, and map placeholder"
```

---

### Task 4: Leaflet Map with Tile Layer & Fixed Port Markers

**Files:**
- Create: `src/components/MapView.tsx`
- Modify: `src/App.tsx`

- [ ] **Step 1: Create src/components/MapView.tsx**

```tsx
import { MapContainer, TileLayer, Marker, Tooltip } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MAP_CENTER, MAP_ZOOM, TILE_URL, TILE_ATTR, PORTS } from '../constants';

function createIcon(className: string) {
  return L.divIcon({
    className: '',
    html: `<div class="${className}">&#9875;</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

const portIcon = createIcon('port-marker');
const borderIcon = createIcon('border-marker');

export function MapView() {
  return (
    <MapContainer
      center={MAP_CENTER}
      zoom={MAP_ZOOM}
      zoomControl={false}
      style={{ height: '100%', width: '100%' }}
    >
      <TileLayer url={TILE_URL} attribution={TILE_ATTR} />

      {Object.values(PORTS).map((port) => (
        <Marker
          key={port.name}
          position={port.coords}
          icon={port.type === 'border' ? borderIcon : portIcon}
        >
          <Tooltip direction="top" offset={[0, -16]}>
            {port.name}
          </Tooltip>
        </Marker>
      ))}
    </MapContainer>
  );
}
```

- [ ] **Step 2: Wire MapView into App.tsx**

Replace the map placeholder `<div>` in `src/App.tsx`:

```tsx
import { useState } from 'react';
import { TopBar } from './components/TopBar';
import { Sidebar } from './components/Sidebar';
import { MapView } from './components/MapView';
import './App.css';

function App() {
  const [lastUpdated] = useState<Date | null>(null);

  return (
    <div className="app">
      <TopBar lastUpdated={lastUpdated} />
      <div className="main">
        <Sidebar>
          <div className="panel">Sidebar panels go here</div>
        </Sidebar>
        <div className="map-container">
          <MapView />
        </div>
      </div>
    </div>
  );
}

export default App;
```

- [ ] **Step 3: Verify map renders in browser**

```bash
npm run dev
```

Open browser — should see a CartoDB Positron light map centered on Caspian Sea with 4 markers: Port Aktau (blue anchor), Turkmenbashi (blue anchor), Baku Port (blue anchor), Garabogaz Border (amber gate). Hovering shows name tooltip. No console errors.

- [ ] **Step 4: Commit**

```bash
git add src/components/MapView.tsx src/App.tsx
git commit -m "feat: leaflet map with CartoDB tiles and port markers"
```

---

### Task 5: Animated Route Line (Aktau to Turkmenbashi)

**Files:**
- Create: `src/components/RouteOverlay.tsx`
- Modify: `src/components/MapView.tsx`

- [ ] **Step 1: Create src/components/RouteOverlay.tsx**

```tsx
import { Polyline } from 'react-leaflet';
import { TMTM_ROUTE } from '../constants';

export function RouteOverlay() {
  return (
    <Polyline
      positions={TMTM_ROUTE}
      pathOptions={{
        color: '#2563eb',
        weight: 2.5,
        dashArray: '12 8',
        opacity: 0.7,
        className: 'animated-route',
      }}
    />
  );
}
```

- [ ] **Step 2: Add RouteOverlay to MapView**

In `src/components/MapView.tsx`, add import and render inside `<MapContainer>` after the markers:

```tsx
import { MapContainer, TileLayer, Marker, Tooltip } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MAP_CENTER, MAP_ZOOM, TILE_URL, TILE_ATTR, PORTS } from '../constants';
import { RouteOverlay } from './RouteOverlay';

function createIcon(className: string) {
  return L.divIcon({
    className: '',
    html: `<div class="${className}">&#9875;</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

const portIcon = createIcon('port-marker');
const borderIcon = createIcon('border-marker');

export function MapView() {
  return (
    <MapContainer
      center={MAP_CENTER}
      zoom={MAP_ZOOM}
      zoomControl={false}
      style={{ height: '100%', width: '100%' }}
    >
      <TileLayer url={TILE_URL} attribution={TILE_ATTR} />

      {Object.values(PORTS).map((port) => (
        <Marker
          key={port.name}
          position={port.coords}
          icon={port.type === 'border' ? borderIcon : portIcon}
        >
          <Tooltip direction="top" offset={[0, -16]}>
            {port.name}
          </Tooltip>
        </Marker>
      ))}

      <RouteOverlay />
    </MapContainer>
  );
}
```

- [ ] **Step 3: Verify animated route in browser**

```bash
npm run dev
```

Open browser — should see a dashed blue line from Aktau to Turkmenbashi with a flowing/pulsing dash animation. Line curves through intermediate waypoints.

- [ ] **Step 4: Commit**

```bash
git add src/components/RouteOverlay.tsx src/components/MapView.tsx
git commit -m "feat: animated TMTM corridor route line"
```

---

### Task 6: AIS WebSocket Hook

**Files:**
- Create: `src/hooks/useAIS.ts`

- [ ] **Step 1: Create src/hooks/useAIS.ts**

```ts
import { useState, useEffect, useRef, useCallback } from 'react';
import type { Vessel } from '../types';
import { AIS_BBOX, MAX_VESSELS } from '../constants';

const AIS_WS_URL = 'wss://stream.aisstream.io/v0/stream';
const RECONNECT_DELAY = 5000;

export function useAIS() {
  const [vessels, setVessels] = useState<Vessel[]>([]);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout>>();

  const connect = useCallback(() => {
    const apiKey = import.meta.env.VITE_AIS_KEY;
    if (!apiKey) {
      console.warn('VITE_AIS_KEY not set — AIS feed disabled');
      return;
    }

    const ws = new WebSocket(AIS_WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({
        APIKey: apiKey,
        BoundingBoxes: [AIS_BBOX],
        FilterMessageTypes: ['PositionReport'],
      }));
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        const meta = data.MetaData;
        const pos = data.Message?.PositionReport;
        if (!meta || !pos) return;

        const vessel: Vessel = {
          mmsi: meta.MMSI,
          name: meta.ShipName?.trim() || `MMSI ${meta.MMSI}`,
          lat: meta.latitude,
          lng: meta.longitude,
          speed: pos.Sog ?? 0,
          course: pos.Cog ?? 0,
          destination: meta.Destination?.trim() || 'Unknown',
          lastSeen: Date.now(),
        };

        setVessels((prev) => {
          const filtered = prev.filter((v) => v.mmsi !== vessel.mmsi);
          const updated = [vessel, ...filtered];
          return updated.slice(0, MAX_VESSELS);
        });
        setLastUpdated(new Date());
      } catch {
        // skip malformed messages
      }
    };

    ws.onclose = () => {
      reconnectTimer.current = setTimeout(connect, RECONNECT_DELAY);
    };

    ws.onerror = () => {
      ws.close();
    };
  }, []);

  useEffect(() => {
    connect();
    return () => {
      clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, [connect]);

  return { vessels, lastUpdated };
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
npm run build
```

Expected: clean build, no type errors.

- [ ] **Step 3: Commit**

```bash
git add src/hooks/useAIS.ts
git commit -m "feat: AIS WebSocket hook with auto-reconnect"
```

---

### Task 7: Weather Hook

**Files:**
- Create: `src/hooks/useWeather.ts`

- [ ] **Step 1: Create src/hooks/useWeather.ts**

```ts
import { useState, useEffect } from 'react';
import type { WeatherData } from '../types';
import { PORTS } from '../constants';

const POLL_INTERVAL = 600_000; // 10 minutes

export function useWeather() {
  const [weather, setWeather] = useState<WeatherData | null>(null);

  useEffect(() => {
    const [lat, lon] = PORTS.aktau.coords;
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,wind_speed_10m,visibility&wind_speed_unit=kmh`;

    async function fetchWeather() {
      try {
        const res = await fetch(url);
        const data = await res.json();
        const c = data.current;
        setWeather({
          temperature: Math.round(c.temperature_2m),
          windSpeed: Math.round(c.wind_speed_10m),
          visibility: Math.round((c.visibility ?? 10000) / 1000), // m -> km
        });
      } catch (err) {
        console.error('Weather fetch failed:', err);
      }
    }

    fetchWeather();
    const id = setInterval(fetchWeather, POLL_INTERVAL);
    return () => clearInterval(id);
  }, []);

  return weather;
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
npm run build
```

Expected: clean build.

- [ ] **Step 3: Commit**

```bash
git add src/hooks/useWeather.ts
git commit -m "feat: weather hook polling Open-Meteo API"
```

---

### Task 8: Congestion Hook

**Files:**
- Create: `src/hooks/useCongestion.ts`

- [ ] **Step 1: Create src/hooks/useCongestion.ts**

```ts
import { useState, useEffect } from 'react';
import type { BorderStatus, CongestionLevel, WeatherData } from '../types';

function getCongestionLevel(pct: number): CongestionLevel {
  if (pct < 40) return 'low';
  if (pct < 70) return 'medium';
  return 'high';
}

function computeCongestion(windSpeed: number | null): BorderStatus {
  const now = new Date();
  const hour = now.getHours() + now.getMinutes() / 60;
  const day = now.getDay(); // 0=Sun

  // Sine curve: peaks around 12-14h, trough around 0-4h
  // Maps to range [0.3, 0.9]
  const sineFactor = 0.3 + 0.3 * (1 + Math.sin((hour - 6) * Math.PI / 12));

  // Weekday factor: Mon-Fri adds 0.15
  const weekdayFactor = (day >= 1 && day <= 5) ? 0.15 : 0;

  // Wind penalty: if wind > 30 km/h, add 0.1
  const windPenalty = (windSpeed !== null && windSpeed > 30) ? 0.1 : 0;

  const raw = sineFactor * (1 + weekdayFactor) * (1 + windPenalty);
  const congestionPercent = Math.min(Math.round(raw * 100), 100);
  const level = getCongestionLevel(congestionPercent);

  // Predicted wait: scale 0-4 hours based on congestion
  const predictedWaitHrs = Math.round(raw * 4 * 10) / 10;

  return { congestionPercent, predictedWaitHrs, level };
}

export function useCongestion(weather: WeatherData | null) {
  const [status, setStatus] = useState<BorderStatus>(() =>
    computeCongestion(weather?.windSpeed ?? null)
  );

  useEffect(() => {
    setStatus(computeCongestion(weather?.windSpeed ?? null));
    const id = setInterval(() => {
      setStatus(computeCongestion(weather?.windSpeed ?? null));
    }, 60_000); // recalc every minute
    return () => clearInterval(id);
  }, [weather?.windSpeed]);

  return status;
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
npm run build
```

Expected: clean build.

- [ ] **Step 3: Commit**

```bash
git add src/hooks/useCongestion.ts
git commit -m "feat: synthetic border congestion algorithm"
```

---

### Task 9: Sidebar Panels — Weather, Port, Border, Vessel List

**Files:**
- Create: `src/components/WeatherPanel.tsx`
- Create: `src/components/PortPanel.tsx`
- Create: `src/components/BorderPanel.tsx`
- Create: `src/components/VesselList.tsx`

- [ ] **Step 1: Create src/components/WeatherPanel.tsx**

```tsx
import type { WeatherData } from '../types';

interface Props {
  weather: WeatherData | null;
}

export function WeatherPanel({ weather }: Props) {
  return (
    <div className="panel">
      <div className="panel-title">Caspian Weather</div>
      {weather ? (
        <div className="weather-stats">
          <div className="weather-stat">
            <span className="panel-stat">{weather.windSpeed}</span>
            <span className="panel-label">km/h wind</span>
          </div>
          <div className="weather-stat">
            <span className="panel-stat">{weather.visibility}</span>
            <span className="panel-label">km visibility</span>
          </div>
          <div className="weather-stat">
            <span className="panel-stat">{weather.temperature}&#176;</span>
            <span className="panel-label">celsius</span>
          </div>
        </div>
      ) : (
        <p className="panel-label">Loading weather...</p>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Create src/components/PortPanel.tsx**

```tsx
import type { Vessel, CongestionLevel } from '../types';
import { PORTS, PORT_PROXIMITY } from '../constants';

interface Props {
  vessels: Vessel[];
}

function getPortCongestion(count: number): CongestionLevel {
  if (count <= 3) return 'low';
  if (count <= 8) return 'medium';
  return 'high';
}

export function PortPanel({ vessels }: Props) {
  const [portLat, portLng] = PORTS.aktau.coords;
  const nearbyCount = vessels.filter(
    (v) =>
      Math.abs(v.lat - portLat) < PORT_PROXIMITY &&
      Math.abs(v.lng - portLng) < PORT_PROXIMITY
  ).length;

  const level = getPortCongestion(nearbyCount);

  return (
    <div className="panel">
      <div className="panel-title">Port Aktau</div>
      <div className="panel-stat">{nearbyCount}</div>
      <p className="panel-label">vessels within 0.3° of port</p>
      <div style={{ marginTop: 8, display: 'flex', alignItems: 'center' }}>
        <span className={`congestion-dot ${level}`} />
        <span className={`congestion-label ${level}`}>
          {level.charAt(0).toUpperCase() + level.slice(1)} congestion
        </span>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Create src/components/BorderPanel.tsx**

```tsx
import type { BorderStatus } from '../types';

interface Props {
  status: BorderStatus;
}

export function BorderPanel({ status }: Props) {
  return (
    <div className="panel">
      <div className="panel-title">Border Crossing</div>
      <div className="panel-stat">{status.congestionPercent}%</div>
      <div style={{ marginTop: 4, display: 'flex', alignItems: 'center' }}>
        <span className={`congestion-dot ${status.level}`} />
        <span className={`congestion-label ${status.level}`}>
          {status.level.charAt(0).toUpperCase() + status.level.slice(1)}
        </span>
      </div>
      <div className="progress-bar">
        <div
          className={`progress-bar-fill ${status.level}`}
          style={{ width: `${status.congestionPercent}%` }}
        />
      </div>
      <p className="panel-label" style={{ marginTop: 6 }}>
        Predicted wait: {status.predictedWaitHrs} hrs
      </p>
    </div>
  );
}
```

- [ ] **Step 4: Create src/components/VesselList.tsx**

```tsx
import type { Vessel } from '../types';

interface Props {
  vessels: Vessel[];
}

export function VesselList({ vessels }: Props) {
  return (
    <div className="panel">
      <div className="panel-title">Active Vessels</div>
      {vessels.length === 0 ? (
        <p className="panel-label">Waiting for AIS data...</p>
      ) : (
        <>
          <div className="vessel-list">
            {vessels.slice(0, 20).map((v) => (
              <div key={v.mmsi} className="vessel-item">
                <div>
                  <span className="vessel-name">{v.name}</span>
                  <span className="vessel-dest"> &rarr; {v.destination}</span>
                </div>
                <span className="vessel-speed">{v.speed.toFixed(1)} kn</span>
              </div>
            ))}
          </div>
          {vessels.length > 20 && (
            <button className="view-all-btn" type="button">
              View all {vessels.length} vessels
            </button>
          )}
        </>
      )}
    </div>
  );
}
```

- [ ] **Step 5: Verify TypeScript compiles**

```bash
npm run build
```

Expected: clean build.

- [ ] **Step 6: Commit**

```bash
git add src/components/WeatherPanel.tsx src/components/PortPanel.tsx src/components/BorderPanel.tsx src/components/VesselList.tsx
git commit -m "feat: sidebar panels — weather, port, border, vessel list"
```

---

### Task 10: Vessel Markers on Map

**Files:**
- Create: `src/components/VesselMarker.tsx`
- Modify: `src/components/MapView.tsx`

- [ ] **Step 1: Create src/components/VesselMarker.tsx**

```tsx
import { Marker, Tooltip } from 'react-leaflet';
import L from 'leaflet';
import type { Vessel } from '../types';

const vesselIcon = L.divIcon({
  className: '',
  html: '<div class="vessel-pulse"></div>',
  iconSize: [12, 12],
  iconAnchor: [6, 6],
});

interface Props {
  vessel: Vessel;
}

function timeAgo(ts: number): string {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

export function VesselMarker({ vessel }: Props) {
  return (
    <Marker position={[vessel.lat, vessel.lng]} icon={vesselIcon}>
      <Tooltip direction="top" offset={[0, -10]}>
        <div style={{ fontSize: 12, lineHeight: 1.5 }}>
          <strong>{vessel.name}</strong>
          <br />
          {vessel.speed.toFixed(1)} kn &middot; {vessel.destination}
          <br />
          <span style={{ color: '#64748b' }}>Last seen: {timeAgo(vessel.lastSeen)}</span>
        </div>
      </Tooltip>
    </Marker>
  );
}
```

- [ ] **Step 2: Update MapView to accept and render vessels**

Replace `src/components/MapView.tsx`:

```tsx
import { MapContainer, TileLayer, Marker, Tooltip } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MAP_CENTER, MAP_ZOOM, TILE_URL, TILE_ATTR, PORTS } from '../constants';
import { RouteOverlay } from './RouteOverlay';
import { VesselMarker } from './VesselMarker';
import type { Vessel } from '../types';

function createIcon(className: string) {
  return L.divIcon({
    className: '',
    html: `<div class="${className}">&#9875;</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

const portIcon = createIcon('port-marker');
const borderIcon = createIcon('border-marker');

interface Props {
  vessels: Vessel[];
}

export function MapView({ vessels }: Props) {
  return (
    <MapContainer
      center={MAP_CENTER}
      zoom={MAP_ZOOM}
      zoomControl={false}
      style={{ height: '100%', width: '100%' }}
    >
      <TileLayer url={TILE_URL} attribution={TILE_ATTR} />

      {Object.values(PORTS).map((port) => (
        <Marker
          key={port.name}
          position={port.coords}
          icon={port.type === 'border' ? borderIcon : portIcon}
        >
          <Tooltip direction="top" offset={[0, -16]}>
            {port.name}
          </Tooltip>
        </Marker>
      ))}

      <RouteOverlay />

      {vessels.map((v) => (
        <VesselMarker key={v.mmsi} vessel={v} />
      ))}
    </MapContainer>
  );
}
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
npm run build
```

Expected: clean build.

- [ ] **Step 4: Commit**

```bash
git add src/components/VesselMarker.tsx src/components/MapView.tsx
git commit -m "feat: vessel pulse markers on map with hover tooltips"
```

---

### Task 11: Wire Everything Together in App.tsx

**Files:**
- Modify: `src/App.tsx`

- [ ] **Step 1: Update App.tsx to connect all hooks and components**

Replace `src/App.tsx` entirely:

```tsx
import { useAIS } from './hooks/useAIS';
import { useWeather } from './hooks/useWeather';
import { useCongestion } from './hooks/useCongestion';
import { TopBar } from './components/TopBar';
import { Sidebar } from './components/Sidebar';
import { MapView } from './components/MapView';
import { WeatherPanel } from './components/WeatherPanel';
import { PortPanel } from './components/PortPanel';
import { BorderPanel } from './components/BorderPanel';
import { VesselList } from './components/VesselList';
import './App.css';

function App() {
  const { vessels, lastUpdated } = useAIS();
  const weather = useWeather();
  const borderStatus = useCongestion(weather);

  return (
    <div className="app">
      <TopBar lastUpdated={lastUpdated} />
      <div className="main">
        <Sidebar>
          <WeatherPanel weather={weather} />
          <PortPanel vessels={vessels} />
          <BorderPanel status={borderStatus} />
          <VesselList vessels={vessels} />
        </Sidebar>
        <div className="map-container">
          <MapView vessels={vessels} />
        </div>
      </div>
    </div>
  );
}

export default App;
```

- [ ] **Step 2: Create .env file for local development**

Create `.env` at the project root (if not already present):

```
VITE_AIS_KEY=your_aisstream_api_key_here
```

Also ensure `.env` is in `.gitignore`:

```bash
echo ".env" >> .gitignore
```

- [ ] **Step 3: Verify full build**

```bash
npm run build
```

Expected: clean build, zero type errors.

- [ ] **Step 4: Verify in browser**

```bash
npm run dev
```

Open browser and verify:
- Top bar shows "SPECTRE" + "Caspian Corridor Intelligence Dashboard" + timestamp
- Sidebar shows 4 panels: Weather (loading then populates), Port Aktau (0 vessels if no AIS key), Border Crossing (percent + progress bar), Active Vessels (waiting message)
- Map shows CartoDB Positron tiles centered on Caspian Sea
- 4 port/border markers visible with hover tooltips
- Dashed animated route line from Aktau to Turkmenbashi
- If `VITE_AIS_KEY` is set: vessel pulse dots appear and update live
- Console has no errors (except possible AIS key warning if not set)

- [ ] **Step 5: Commit**

```bash
git add src/App.tsx .gitignore
git commit -m "feat: wire all hooks and panels into complete dashboard"
```

---

### Task 12: Final Polish & Build Verification

**Files:**
- Modify: `src/index.css` (if needed for any missed styles)
- Verify all files

- [ ] **Step 1: Run lint**

```bash
npm run lint
```

Fix any lint errors that appear. Common fixes:
- Add `type` keyword to type-only imports if needed by verbatimModuleSyntax
- Remove unused imports

- [ ] **Step 2: Run production build**

```bash
npm run build
```

Expected: clean build.

- [ ] **Step 3: Test production build**

```bash
npm run preview
```

Open browser — full dashboard should render identically to dev mode.

- [ ] **Step 4: Visual check against reference image**

Verify these match the reference:
- [x] White top bar with "SPECTRE" logo left, timestamp right
- [x] Left sidebar ~280px with 4 white cards stacked vertically
- [x] Weather card: 3 stats in a row (wind, visibility, temp)
- [x] Port card: large vessel count number + congestion indicator
- [x] Border card: percentage + color progress bar + predicted wait
- [x] Vessel list: name + destination + speed per row
- [x] Full-screen light map with blue vessel dots
- [x] Blue dashed route line Aktau → Turkmenbashi
- [x] Port markers with anchor icons, border marker in amber

- [ ] **Step 5: Final commit**

```bash
git add -A
git commit -m "chore: lint fixes and final polish"
```

---

## Summary

| Task | Description | Files |
|------|-------------|-------|
| 1 | Install deps & clean scaffold | package.json, index.css, App.tsx, App.css |
| 2 | Types, constants, env types | types.ts, constants.ts, vite-env.d.ts |
| 3 | Layout shell (TopBar + Sidebar) | TopBar.tsx, Sidebar.tsx, App.tsx, App.css |
| 4 | Leaflet map + port markers | MapView.tsx, App.tsx |
| 5 | Animated route line | RouteOverlay.tsx, MapView.tsx |
| 6 | AIS WebSocket hook | useAIS.ts |
| 7 | Weather hook | useWeather.ts |
| 8 | Congestion hook | useCongestion.ts |
| 9 | Sidebar panels (4 cards) | WeatherPanel, PortPanel, BorderPanel, VesselList |
| 10 | Vessel markers on map | VesselMarker.tsx, MapView.tsx |
| 11 | Wire everything in App.tsx | App.tsx, .env, .gitignore |
| 12 | Lint, build, visual QA | All files |
