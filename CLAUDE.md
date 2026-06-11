# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

SPECTRE — a real-time Caspian corridor intelligence dashboard. Single-page React app with a Leaflet map, live AIS vessel tracking via aisstream.io WebSocket, and weather/congestion panels. No backend; everything runs client-side.

## Commands

- `npm run dev` — start Vite dev server with HMR
- `npm run build` — type-check with `tsc -b` then bundle with Vite
- `npm run lint` — ESLint across the project
- `npm run preview` — serve the production build locally

## Architecture

- **React 19 + TypeScript + Vite 8** — single-page app, no router
- **Leaflet + react-leaflet** — full-screen map centered on the Caspian Sea
- **AIS WebSocket** — connects to aisstream.io using `VITE_AIS_KEY` env var; vessels stored in state (max 100, FIFO)
- **Open-Meteo API** — weather data fetched client-side, no API key needed
- All source lives in `src/`; no backend or API routes

## Environment Variables

- `VITE_AIS_KEY` — aisstream.io API key (required for live vessel data)
