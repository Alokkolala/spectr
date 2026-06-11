# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

SPECTRE - a Caspian corridor intelligence dashboard. Single-page React app with a Leaflet map, vessel tracking, and weather/congestion panels.

Current state:
- The original `aisstream.io` WebSocket path was investigated and confirmed to work in general, but the specific Caspian subscription box did not populate the UI consistently.
- The app now integrates with [transparency-everywhere/position-api](https://github.com/transparency-everywhere/position-api) as an external scraper service.
- The frontend polls a local HTTP endpoint; the Vite middleware proxies to a running position-api instance.
- Build, lint, and unit tests pass.

## Commands

- `npm run dev` - start Vite dev server with HMR
- `npm run build` - type-check with `tsc -b` then bundle with Vite
- `npm run lint` - ESLint across the project
- `npm run preview` - serve the production build locally
- `node --test server\marinetraffic.test.ts` - run unit tests for the MarineTraffic adapter (legacy)
- `node --test server\positionApi.test.ts` - run unit tests for the position-api adapter

## Architecture

- **React 19 + TypeScript + Vite 8** - single-page app, no router
- **Leaflet + react-leaflet** - full-screen map centered on the Caspian Sea
- **Frontend polling hook** - `src/hooks/useAIS.ts` polls `/api/vessels/caspian` on an interval and returns `Vessel[]`
- **Local Vite middleware API** - `vite.config.ts` mounts a custom route for `/api/vessels/caspian`
- **position-api adapter** - `server/positionApi.ts` fetches from a running `transparency-everywhere/position-api` instance, maps its response into the frontend `Vessel` shape, and caches responses for 2 minutes
- **MarineTraffic scraper adapter (legacy)** - `server/marinetraffic.ts` still present for reference but no longer wired into the middleware
- **Open-Meteo API** - weather data fetched client-side, no API key needed
- Frontend source lives in `src/`; local scraper/backend helper code lives in `server/`

## What Changed

- Replaced direct MarineTraffic Puppeteer scraping with a client for the `transparency-everywhere/position-api` service.
- Added `server/positionApi.ts` to:
  - fetch from position-api's `/legacy/getVesselsInArea/:area` endpoint
  - map its response into the frontend `Vessel` shape
  - cache vessel lists for 2 minutes
  - expose Vite middleware for `/api/vessels/caspian`
- Updated `vite.config.ts` to use the position-api adapter.
- Added unit tests in `server/positionApi.test.ts`.
- Kept `server/marinetraffic.ts` as legacy reference.

## Known Issues

- A running position-api instance is required for live vessel data.
- Without it, `/api/vessels/caspian` returns `502`.

## Verification Status

- `npm run build` passes
- `npm run lint` passes
- `node --test server\positionApi.test.ts` passes
- `node --test server\marinetraffic.test.ts` passes (legacy)

## Environment Variables

- `POSITION_API_URL` - URL of the running position-api instance (default: `http://localhost:5000`)
- Historical note: `VITE_AIS_KEY` was used for the earlier `aisstream.io` WebSocket implementation.
