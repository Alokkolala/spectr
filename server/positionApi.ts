import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Vessel } from '../src/types.ts';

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

/**
 * Seed vessels across major global shipping lanes.
 * Used when position-api is unreachable.
 */
const SEED_VESSELS: Vessel[] = [
  // ── Caspian Sea ──
  // Aktau port inner basin (43.6360 N, 51.1470 E)
  { mmsi: 436291000, name: 'PROFESSOR GIUL',          lat: 43.6362, lng: 51.1485, speed: 0.0,  course: 0,   destination: 'AKTAU',          lastSeen: Date.now() - 60_000 },
  { mmsi: 436000120, name: 'DAGESTAN',                 lat: 43.6345, lng: 51.1440, speed: 0.0,  course: 0,   destination: 'AKTAU',          lastSeen: Date.now() - 90_000 },
  // Aktau roadstead (anchorage SW of port)
  { mmsi: 436114000, name: 'KAPITAN BALASHOV',         lat: 43.6100, lng: 51.1200, speed: 0.3,  course: 195, destination: 'TURKMENBASHI',   lastSeen: Date.now() - 60_000 },
  // Mid-Caspian open water (en route Aktau → Turkmenbashi, verified on water)
  { mmsi: 436292000, name: 'KOMSOMOLETS KAZAKHSTANA',  lat: 42.3000, lng: 51.7000, speed: 6.4,  course: 200, destination: 'TURKMENBASHI',   lastSeen: Date.now() - 150_000 },
  { mmsi: 436113000, name: 'MERKURIY',                 lat: 41.5000, lng: 52.0000, speed: 5.9,  course: 210, destination: 'TURKMENBASHI',   lastSeen: Date.now() - 45_000 },
  // Turkmenbashi port basin (40.023 N, 52.968 E)
  { mmsi: 423051800, name: 'LACHIN',                   lat: 40.0235, lng: 52.9640, speed: 0.0,  course: 0,   destination: 'TURKMENBASHI',   lastSeen: Date.now() - 120_000 },
  { mmsi: 423052100, name: 'BERKARAR',                 lat: 40.0260, lng: 52.9580, speed: 0.0,  course: 0,   destination: 'TURKMENBASHI',   lastSeen: Date.now() - 30_000 },
  // Baku old port / Bayil bay (40.345 N, 49.835 E)
  { mmsi: 423400330, name: 'BAKU',                     lat: 40.3450, lng: 49.8380, speed: 0.0,  course: 0,   destination: 'BAKU',           lastSeen: Date.now() - 300_000 },
  // Alyat / Baku Int'l Sea Trade Port (39.942 N, 49.413 E)
  { mmsi: 423068000, name: 'SHEKI',                    lat: 39.9430, lng: 49.4160, speed: 0.0,  course: 0,   destination: 'ALYAT',          lastSeen: Date.now() - 360_000 },
  // Mid-Caspian open water (west side, en route Baku → Turkmenbashi)
  { mmsi: 423400110, name: 'AZERBAIJAN',               lat: 40.4000, lng: 50.6000, speed: 11.5, course: 90,  destination: 'TURKMENBASHI',   lastSeen: Date.now() - 240_000 },
  { mmsi: 423457000, name: 'BABEK',                    lat: 40.5500, lng: 51.5000, speed: 8.1,  course: 85,  destination: 'TURKMENBASHI',   lastSeen: Date.now() - 200_000 },
  // Bandar Anzali port (37.469 N, 49.462 E — inside the lagoon)
  { mmsi: 422100000, name: 'IRAN SHAHED',              lat: 37.4720, lng: 49.4700, speed: 0.0,  course: 0,   destination: 'ANZALI',         lastSeen: Date.now() - 190_000 },
  // Open water south Caspian (Iranian side)
  { mmsi: 422103000, name: 'IRAN CASPIAN',             lat: 38.0000, lng: 50.5000, speed: 6.3,  course: 350, destination: 'BAKU',           lastSeen: Date.now() - 350_000 },
  // Northern Caspian open water (wide shallow area)
  { mmsi: 273351000, name: 'VOLGA-DON 5072',           lat: 45.0000, lng: 50.5000, speed: 4.5,  course: 160, destination: 'AKTAU',          lastSeen: Date.now() - 180_000 },
  // Makhachkala port (42.964 N, 47.508 E)
  { mmsi: 273410000, name: 'DAGESTAN FERRY',           lat: 42.9640, lng: 47.5060, speed: 0.0,  course: 0,   destination: 'MAKHACHKALA',    lastSeen: Date.now() - 160_000 },

  // ── Mediterranean ──
  // Central Med open water (south of Malta)
  { mmsi: 241234000, name: 'AEGEAN STAR',              lat: 35.4000, lng: 16.0000, speed: 14.2, course: 90,  destination: 'PIRAEUS',        lastSeen: Date.now() - 40_000 },
  // Strait of Messina
  { mmsi: 247890000, name: 'MSC FANTASIA',             lat: 38.1500, lng: 15.6400, speed: 18.5, course: 10,  destination: 'GENOA',          lastSeen: Date.now() - 55_000 },
  // Marseille Fos port basin (43.3280 N, 5.0480 E)
  { mmsi: 228100000, name: 'CMA CGM RIVIERA',          lat: 43.3280, lng: 5.0480, speed: 0.0,  course: 0,   destination: 'MARSEILLE',      lastSeen: Date.now() - 20_000 },
  // Western Med open water (off Algiers)
  { mmsi: 356700000, name: 'MAERSK SEALAND',           lat: 37.5000, lng: 2.0000, speed: 16.0, course: 80,  destination: 'ALGIERS',        lastSeen: Date.now() - 130_000 },
  // Piraeus port anchorage (37.9420 N, 23.6280 E)
  { mmsi: 240100000, name: 'OLYMPIC CARRIER',          lat: 37.9420, lng: 23.6280, speed: 0.0,  course: 0,   destination: 'PIRAEUS',        lastSeen: Date.now() - 70_000 },
  // Sea of Marmara (east of Istanbul, on water)
  { mmsi: 271001000, name: 'ANKARA EXPRESS',           lat: 40.7300, lng: 29.0500, speed: 12.0, course: 240, destination: 'ISTANBUL',       lastSeen: Date.now() - 100_000 },

  // ── Suez Canal / Red Sea ──
  // Suez Canal (Great Bitter Lake) (30.3500 N, 32.3700 E)
  { mmsi: 353800000, name: 'EVER GIVEN',               lat: 30.3500, lng: 32.3700, speed: 7.5,  course: 170, destination: 'JEDDAH',         lastSeen: Date.now() - 80_000 },
  // Suez Canal south entrance (29.9300 N, 32.5700 E)
  { mmsi: 477900000, name: 'COSCO SHIPPING ARIES',     lat: 29.9300, lng: 32.5700, speed: 8.0,  course: 160, destination: 'SINGAPORE',      lastSeen: Date.now() - 45_000 },
  // Bab el-Mandeb strait (12.6500 N, 43.3000 E)
  { mmsi: 215800000, name: 'MALTESE FALCON',           lat: 12.6500, lng: 43.3000, speed: 15.5, course: 150, destination: 'DJIBOUTI',       lastSeen: Date.now() - 200_000 },
  // Red Sea open water (shipping lane ~midway)
  { mmsi: 538700000, name: 'NORDIC TANKER',            lat: 20.5000, lng: 38.8000, speed: 12.3, course: 340, destination: 'SUEZ',           lastSeen: Date.now() - 160_000 },

  // ── Persian Gulf ──
  // Ras Laffan port (25.9200 N, 51.5600 E)
  { mmsi: 470100000, name: 'QATAR GAS',                lat: 25.9260, lng: 51.5620, speed: 0.0,  course: 0,   destination: 'RAS LAFFAN',     lastSeen: Date.now() - 30_000 },
  // Strait of Hormuz (26.5600 N, 56.2500 E — on water in the strait)
  { mmsi: 422200000, name: 'IRAN HORMUZ',              lat: 26.5600, lng: 56.2500, speed: 13.0, course: 280, destination: 'BANDAR ABBAS',   lastSeen: Date.now() - 75_000 },
  // Persian Gulf open water (shipping lane)
  { mmsi: 403100000, name: 'SAUDI DIRIYAH',            lat: 27.2000, lng: 50.5000, speed: 9.8,  course: 140, destination: 'RAS TANURA',     lastSeen: Date.now() - 110_000 },
  // Jebel Ali / Dubai port (25.0180 N, 55.0580 E)
  { mmsi: 470200000, name: 'AL JASRA',                 lat: 25.0180, lng: 55.0580, speed: 0.0,  course: 0,   destination: 'DUBAI',          lastSeen: Date.now() - 50_000 },

  // ── English Channel / North Sea ──
  // Dover Strait mid-channel (51.0200 N, 1.5000 E)
  { mmsi: 235090000, name: 'BRITANNIA SEAWAYS',        lat: 51.0200, lng: 1.5000, speed: 16.8,  course: 50,  destination: 'ROTTERDAM',      lastSeen: Date.now() - 35_000 },
  // Rotterdam Europoort (51.9550 N, 4.0200 E)
  { mmsi: 245800000, name: 'ROTTERDAM EXPRESS',        lat: 51.9550, lng: 4.0200, speed: 0.0,  course: 0,   destination: 'ROTTERDAM',      lastSeen: Date.now() - 25_000 },
  // Hamburg port Elbe (53.5400 N, 9.9300 E)
  { mmsi: 211300000, name: 'HAMBURG SUD',              lat: 53.5400, lng: 9.9300, speed: 0.0,  course: 0,   destination: 'HAMBURG',        lastSeen: Date.now() - 60_000 },
  // Skagerrak (57.7500 N, 10.5000 E)
  { mmsi: 220400000, name: 'COPENHAGEN MAERSK',        lat: 57.7500, lng: 10.5000, speed: 14.0, course: 350, destination: 'GOTHENBURG',    lastSeen: Date.now() - 90_000 },
  // Bergen harbour (60.3930 N, 5.3100 E)
  { mmsi: 259100000, name: 'BERGEN FJORD',             lat: 60.3930, lng: 5.3100, speed: 0.0,  course: 0,   destination: 'BERGEN',         lastSeen: Date.now() - 140_000 },

  // ── South China Sea / East Asia ──
  // Hong Kong Kwai Tsing container terminal (22.3200 N, 114.1200 E)
  { mmsi: 477300000, name: 'OOCL HONG KONG',           lat: 22.3200, lng: 114.1200, speed: 0.0, course: 0,  destination: 'HONG KONG',      lastSeen: Date.now() - 40_000 },
  // Singapore Strait anchorage (1.2200 N, 103.8800 E)
  { mmsi: 563000000, name: 'SINGAPORE SPIRIT',         lat: 1.2200,  lng: 103.8800, speed: 0.0, course: 0,  destination: 'SINGAPORE',      lastSeen: Date.now() - 55_000 },
  // Manila Bay anchorage (14.5500 N, 120.9200 E)
  { mmsi: 548700000, name: 'MANILA EXPRESS',            lat: 14.5500, lng: 120.9200, speed: 0.0, course: 0,  destination: 'MANILA',         lastSeen: Date.now() - 80_000 },
  // Tanjung Priok port Jakarta (-6.0900 N, 106.8800 E)
  { mmsi: 525100000, name: 'JAKARTA CARRIER',          lat: -6.0900, lng: 106.8800, speed: 0.0, course: 0,  destination: 'JAKARTA',        lastSeen: Date.now() - 100_000 },
  // South China Sea shipping lane (10.5000 N, 111.5000 E)
  { mmsi: 416500000, name: 'KAOHSIUNG TRADER',         lat: 10.5000, lng: 111.5000, speed: 15.0, course: 45, destination: 'KAOHSIUNG',     lastSeen: Date.now() - 130_000 },
  // Nagoya port Ise Bay (34.9800 N, 136.8800 E)
  { mmsi: 431200000, name: 'NIPPON MARU',              lat: 34.9800, lng: 136.8800, speed: 0.0, course: 0,  destination: 'NAGOYA',         lastSeen: Date.now() - 150_000 },
  // Busan port (35.0800 N, 129.0600 E)
  { mmsi: 440100000, name: 'BUSAN PIONEER',            lat: 35.0800, lng: 129.0600, speed: 0.0, course: 0,  destination: 'BUSAN',          lastSeen: Date.now() - 65_000 },

  // ── Indian Ocean ──
  // Mumbai Nhava Sheva anchorage (18.9500 N, 72.9200 E)
  { mmsi: 419500000, name: 'MUMBAI GATEWAY',           lat: 18.9500, lng: 72.9200, speed: 0.0,  course: 0,   destination: 'MUMBAI',        lastSeen: Date.now() - 30_000 },
  // Colombo port (6.9480 N, 79.8450 E)
  { mmsi: 422300000, name: 'COLOMBO STAR',             lat: 6.9480,  lng: 79.8450, speed: 0.0,  course: 0,   destination: 'COLOMBO',       lastSeen: Date.now() - 50_000 },
  // Indian Ocean shipping lane (open water)
  { mmsi: 538800000, name: 'OCEAN JADE',               lat: 4.0000,  lng: 65.0000, speed: 14.2, course: 90,  destination: 'SINGAPORE',     lastSeen: Date.now() - 200_000 },

  // ── US East Coast ──
  // New York / Newark Bay anchorage (40.6620 N, -74.0450 W)
  { mmsi: 367100000, name: 'LIBERTY BELL',             lat: 40.6620, lng: -74.0450, speed: 0.0,  course: 0,  destination: 'NEW YORK',      lastSeen: Date.now() - 45_000 },
  // Chesapeake Bay approach (36.9800 N, -75.9800 W — on water)
  { mmsi: 367200000, name: 'ATLANTIC HORIZON',         lat: 36.9800, lng: -75.9800, speed: 16.5, course: 20, destination: 'NORFOLK',       lastSeen: Date.now() - 70_000 },
  // Savannah River approach (32.0300 N, -80.8500 W)
  { mmsi: 367300000, name: 'SAVANNAH TRADER',          lat: 32.0300, lng: -80.8500, speed: 0.0,  course: 0,  destination: 'SAVANNAH',      lastSeen: Date.now() - 95_000 },
  // Port of Miami (25.7700 N, -80.1700 W)
  { mmsi: 367400000, name: 'GULF STREAM',              lat: 25.7700, lng: -80.1700, speed: 0.0,  course: 0,  destination: 'MIAMI',         lastSeen: Date.now() - 120_000 },

  // ── US West Coast / Pacific ──
  // Port of Los Angeles / San Pedro Bay (33.7300 N, -118.2600 W)
  { mmsi: 367500000, name: 'PACIFIC VOYAGER',          lat: 33.7300, lng: -118.2600, speed: 0.0, course: 0,  destination: 'LOS ANGELES',   lastSeen: Date.now() - 35_000 },
  // San Francisco Bay (37.8100 N, -122.3800 W)
  { mmsi: 367600000, name: 'GOLDEN GATE',              lat: 37.8100, lng: -122.3800, speed: 5.0, course: 270, destination: 'SAN FRANCISCO', lastSeen: Date.now() - 85_000 },
  // Puget Sound / Seattle (47.5800 N, -122.3600 W)
  { mmsi: 367700000, name: 'SEATTLE EXPRESS',           lat: 47.5800, lng: -122.3600, speed: 0.0, course: 0,  destination: 'SEATTLE',      lastSeen: Date.now() - 55_000 },

  // ── Panama Canal ──
  // Gatun Lake (9.2500 N, -79.9200 W)
  { mmsi: 371100000, name: 'PANAMA BRIDGE',            lat: 9.2500,  lng: -79.9200, speed: 6.0,  course: 310, destination: 'COLON',        lastSeen: Date.now() - 100_000 },

  // ── South America ──
  // Santos port anchorage (-23.9800 N, -46.2900 W)
  { mmsi: 710100000, name: 'SANTOS EXPRESS',           lat: -23.9800, lng: -46.2900, speed: 0.0, course: 0,  destination: 'SANTOS',        lastSeen: Date.now() - 40_000 },
  // Rio de la Plata approach (-34.9000 N, -56.2000 W — on water, not in the city)
  { mmsi: 701100000, name: 'BUENOS AIRES STAR',       lat: -34.9000, lng: -56.2000, speed: 8.0, course: 290, destination: 'BUENOS AIRES', lastSeen: Date.now() - 110_000 },

  // ── Africa ──
  // Cape Town Table Bay anchorage (-33.8900 N, 18.4300 E)
  { mmsi: 601100000, name: 'CAPE GUARDIAN',            lat: -33.8900, lng: 18.4300, speed: 0.0,  course: 0,  destination: 'CAPE TOWN',     lastSeen: Date.now() - 60_000 },
  // Lagos / Apapa port (6.4400 N, 3.3700 E)
  { mmsi: 620100000, name: 'LAGOS TRADER',             lat: 6.4400,  lng: 3.3700, speed: 0.0,  course: 0,   destination: 'LAGOS',         lastSeen: Date.now() - 80_000 },

  // ── Australia ──
  // Sydney Botany Bay (Port Botany) (-33.9700 N, 151.2200 E)
  { mmsi: 503100000, name: 'SYDNEY HARBOUR',           lat: -33.9700, lng: 151.2200, speed: 0.0, course: 0,  destination: 'SYDNEY',       lastSeen: Date.now() - 50_000 },
  // Melbourne port (Station Pier) (-37.8500 N, 144.9300 E)
  { mmsi: 503200000, name: 'MELBOURNE STAR',           lat: -37.8500, lng: 144.9300, speed: 0.0, course: 0,  destination: 'MELBOURNE',    lastSeen: Date.now() - 90_000 },

  // ── Baltic Sea ──
  // Tallinn Old City Harbour (59.4430 N, 24.7650 E)
  { mmsi: 275100000, name: 'BALTIC CARRIER',           lat: 59.4430, lng: 24.7650, speed: 0.0,  course: 0,  destination: 'TALLINN',        lastSeen: Date.now() - 40_000 },
  // Gulf of Finland mid-channel (59.9000 N, 24.6000 E)
  { mmsi: 276100000, name: 'HELSINKI SPIRIT',           lat: 59.9000, lng: 24.6000, speed: 8.5,  course: 180, destination: 'TALLINN',      lastSeen: Date.now() - 70_000 },
  // Gdansk / Nowy Port (54.4050 N, 18.6700 E)
  { mmsi: 261100000, name: 'GDANSK EXPRESS',            lat: 54.4050, lng: 18.6700, speed: 0.0,  course: 0,  destination: 'GDANSK',       lastSeen: Date.now() - 100_000 },

  // ── Black Sea ──
  // Odessa port basin (46.4900 N, 30.7500 E)
  { mmsi: 272100000, name: 'ODESSA STAR',              lat: 46.4900, lng: 30.7500, speed: 0.0,  course: 0,   destination: 'ODESSA',        lastSeen: Date.now() - 30_000 },
  // Bosphorus south entrance (41.0050 N, 29.0100 E — on water)
  { mmsi: 271200000, name: 'BOSPHORUS TRADER',         lat: 41.0050, lng: 29.0100, speed: 7.0,  course: 200, destination: 'ISTANBUL',     lastSeen: Date.now() - 60_000 },
  // Novorossiysk port (44.7250 N, 37.7800 E)
  { mmsi: 273500000, name: 'NOVOROSSIYSK',             lat: 44.7250, lng: 37.7800, speed: 0.0,  course: 0,   destination: 'NOVOROSSIYSK', lastSeen: Date.now() - 85_000 },
];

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
  type?: string;
  country?: string;
  destination?: string;
  port_current_id?: string;
  port_current?: string;
  port_next_id?: string;
  port_next?: string;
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
