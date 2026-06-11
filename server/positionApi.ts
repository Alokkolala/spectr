import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Vessel } from '../src/types.ts';
import { SEED_VESSELS } from './seedVessels.ts';

const POSITION_API_BASE =
  process.env.POSITION_API_URL || 'http://localhost:5000';
const CACHE_TTL_MS = 2 * 60 * 1000;

/** Bounding box for viewport queries. */
export interface Bbox {
  south: number;
  west: number;
  north: number;
  east: number;
}

// Seed data is in ./seedVessels.ts

/**
 * Shape returned by position-api's /legacy/getVesselsInArea/:area
 * after its internal mapResult transform.
 */
export interface PositionApiVessel {
  name?: string;
  id?: string;
  lat?: number;
  lon?: number;
  timestamp?: string;
  mmsi?: string;
  imo?: string;
  callsign?: string;
  speed?: number;
  area?: string;
  type?: string; // TYPE_SUMMARY from MarineTraffic
  country?: string;
  destination?: string;
  port_current_id?: string;
  port_current?: string;
  port_next_id?: string;
  port_next?: string;
}

function inferVesselType(typeSummary?: string): Vessel['type'] {
  if (!typeSummary) return 'other';
  const t = typeSummary.toLowerCase();
  if (t.includes('cargo') || t.includes('container') || t.includes('bulk')) return 'cargo';
  if (t.includes('tanker') || t.includes('oil') || t.includes('gas') || t.includes('chemical')) return 'tanker';
  if (t.includes('passenger') || t.includes('ferry') || t.includes('cruise')) return 'passenger';
  if (t.includes('fish') || t.includes('trawl')) return 'fishing';
  return 'other';
}

export function mapPositionApiVessel(row: PositionApiVessel): Vessel | null {
  const lat = Number(row.lat);
  const lon = Number(row.lon);
  const mmsi = Number(row.mmsi);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    !Number.isFinite(mmsi) ||
    mmsi <= 0
  ) {
    return null;
  }

  const speed = Number(row.speed ?? 0);
  const lastPosSeconds = Number(row.timestamp ?? 0);

  return {
    mmsi,
    name: row.name?.trim() || `MMSI ${mmsi}`,
    lat,
    lng: lon,
    speed: Number.isFinite(speed) ? speed : 0,
    course: 0,
    destination: row.destination?.trim() || row.port_next?.trim() || 'Unknown',
    type: inferVesselType(row.type),
    lastSeen:
      Number.isFinite(lastPosSeconds) && lastPosSeconds > 0
        ? lastPosSeconds * 1000
        : Date.now(),
  };
}

export function mapPositionApiResponse(rows: PositionApiVessel[]): Vessel[] {
  return rows
    .map(mapPositionApiVessel)
    .filter((v): v is Vessel => v !== null);
}

function filterByBbox(vessels: Vessel[], bbox: Bbox): Vessel[] {
  return vessels.filter(
    (v) =>
      v.lat >= bbox.south &&
      v.lat <= bbox.north &&
      v.lng >= bbox.west &&
      v.lng <= bbox.east,
  );
}

function bboxCenter(bbox: Bbox) {
  return {
    lat: (bbox.south + bbox.north) / 2,
    lng: (bbox.west + bbox.east) / 2,
  };
}

function bboxRadiusDeg(bbox: Bbox): number {
  const dLat = bbox.north - bbox.south;
  const dLng = bbox.east - bbox.west;
  return Math.max(dLat, dLng) / 2;
}

export async function fetchVesselsFromPositionApi(
  bbox: Bbox,
): Promise<Vessel[]> {
  const center = bboxCenter(bbox);
  const distance = Math.max(1, Math.round(bboxRadiusDeg(bbox)));
  const url = `${POSITION_API_BASE}/legacy/getVesselsNearMe/${center.lat}/${center.lng}/${distance}`;
  const res = await fetch(url, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(30_000),
  });

  if (!res.ok) {
    throw new Error(`position-api returned ${res.status}`);
  }

  const body: unknown = await res.json();
  const rows: PositionApiVessel[] = Array.isArray(body)
    ? body
    : Array.isArray((body as Record<string, unknown>)?.data)
      ? (body as Record<string, unknown>).data as PositionApiVessel[]
      : [];
  return mapPositionApiResponse(rows);
}

function parseBbox(url: URL): Bbox | null {
  const s = Number(url.searchParams.get('south'));
  const w = Number(url.searchParams.get('west'));
  const n = Number(url.searchParams.get('north'));
  const e = Number(url.searchParams.get('east'));
  if ([s, w, n, e].every(Number.isFinite)) {
    return { south: s, west: w, north: n, east: e };
  }
  return null;
}

export function createPositionApiMiddleware() {
  let cachedVessels: Vessel[] | null = null;
  let cachedAt = 0;
  let cachedBboxKey = '';
  let inflight: Promise<Vessel[]> | null = null;

  function bboxKey(bbox: Bbox) {
    // Round to 1 decimal so small pans reuse cache
    return [bbox.south, bbox.west, bbox.north, bbox.east]
      .map((v) => v.toFixed(1))
      .join(',');
  }

  async function getVessels(bbox: Bbox): Promise<{ vessels: Vessel[]; source: string }> {
    const key = bboxKey(bbox);
    if (cachedVessels && cachedBboxKey === key && Date.now() - cachedAt < CACHE_TTL_MS) {
      return { vessels: cachedVessels, source: 'cache' };
    }

    if (inflight && cachedBboxKey === key) {
      return inflight.then((v) => ({ vessels: v, source: 'position-api' }));
    }

    cachedBboxKey = key;

    inflight = fetchVesselsFromPositionApi(bbox)
      .then((vessels) => {
        cachedVessels = vessels;
        cachedAt = Date.now();
        return vessels;
      })
      .catch(() => {
        const filtered = filterByBbox(SEED_VESSELS, bbox);
        cachedVessels = filtered;
        cachedAt = Date.now();
        return filtered;
      })
      .finally(() => {
        inflight = null;
      });

    const vessels = await inflight;
    const isSeed = vessels.length <= SEED_VESSELS.length &&
      vessels.every((v) => SEED_VESSELS.some((s) => s.mmsi === v.mmsi));
    return { vessels, source: isSeed ? 'seed' : 'position-api' };
  }

  return async function positionApiMiddleware(
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void,
  ) {
    if (!req.url?.startsWith('/api/vessels')) {
      next();
      return;
    }
    if (req.method !== 'GET') {
      res.statusCode = 405;
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ error: 'Method not allowed' }));
      return;
    }

    const parsed = new URL(req.url, 'http://localhost');
    const bbox = parseBbox(parsed);

    // Default to global bounds if no bbox provided
    const effectiveBbox: Bbox = bbox ?? { south: -90, west: -180, north: 90, east: 180 };

    const { vessels, source } = await getVessels(effectiveBbox);
    res.statusCode = 200;
    res.setHeader('content-type', 'application/json');
    res.end(
      JSON.stringify({
        vessels,
        source,
        fetchedAt: new Date().toISOString(),
      }),
    );
  };
}
