import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Vessel } from '../src/types.ts';

const MARINE_TRAFFIC_BASE_URL = 'https://www.marinetraffic.com/en/reports';
const REPORT_COLUMNS = [
  'time_of_latest_position:desc',
  'flag',
  'shipname',
  'photo',
  'recognized_next_port',
  'reported_eta',
  'reported_destination',
  'current_port',
  'imo',
  'ship_type',
  'show_on_live_map',
  'area',
  'lat_of_latest_position',
  'lon_of_latest_position',
];
const REPORT_TIMEFRAME = '60,525600';
const VESSEL_IMAGE_HEADER = '0053e92efe9e7772299d24de2d0985adea14';
const SCRAPE_TIMEOUT_MS = 30000;
const CACHE_TTL_MS = 2 * 60 * 1000;

export interface MarineTrafficAreaRow {
  SHIPNAME?: string;
  MMSI?: string;
  LAT?: string;
  LON?: string;
  SPEED?: string;
  COURSE?: string;
  DESTINATION?: string;
  LAST_POS?: string;
}

export interface MarineTrafficAreaResponse {
  data?: MarineTrafficAreaRow[];
}

export function buildMarineTrafficAreaReportUrl(areaCodes: string[]) {
  const url = new URL(MARINE_TRAFFIC_BASE_URL);
  url.searchParams.set('asset_type', 'vessels');
  url.searchParams.set('columns', REPORT_COLUMNS.join(','));
  url.searchParams.set('area_in', areaCodes.join(','));
  url.searchParams.set('time_of_latest_position_between', REPORT_TIMEFRAME);
  return url.toString();
}

export function mapMarineTrafficAreaResponse(
  response: MarineTrafficAreaResponse,
): Vessel[] {
  return (response.data ?? [])
    .map((row) => {
      const rawMmsi = row.MMSI?.trim();
      const rawLat = row.LAT?.trim();
      const rawLng = row.LON?.trim();
      if (!rawMmsi || !rawLat || !rawLng) {
        return null;
      }

      const mmsi = Number(row.MMSI);
      const lat = Number(row.LAT);
      const lng = Number(row.LON);
      const speed = Number(row.SPEED ?? 0);
      const course = Number(row.COURSE ?? 0);
      const lastPosSeconds = Number(row.LAST_POS ?? 0);

      if (
        !Number.isFinite(mmsi) ||
        mmsi <= 0 ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lng)
      ) {
        return null;
      }

      return {
        mmsi,
        name: row.SHIPNAME?.trim() || `MMSI ${mmsi}`,
        lat,
        lng,
        speed: Number.isFinite(speed) ? speed : 0,
        course: Number.isFinite(course) ? course : 0,
        destination: row.DESTINATION?.trim() || 'Unknown',
        lastSeen: Number.isFinite(lastPosSeconds) && lastPosSeconds > 0
          ? lastPosSeconds * 1000
          : Date.now(),
      } satisfies Vessel;
    })
    .filter((vessel): vessel is Vessel => vessel !== null);
}

async function scrapeMarineTrafficAreaResponse(areaCodes: string[]) {
  const puppeteer = (await import('puppeteer-extra')).default;
  const stealthPlugin = (await import('puppeteer-extra-plugin-stealth')).default;
  puppeteer.use(stealthPlugin());
  const browser = await puppeteer.launch({
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
    ],
  });

  try {
    const page = await browser.newPage();
    await page.setExtraHTTPHeaders({
      'x-requested-with': 'XMLHttpRequest',
      referer:
        'https://www.marinetraffic.com/en/data/?asset_type=vessels&columns=time_of_latest_position:desc,flag,shipname,photo,recognized_next_port,reported_eta,reported_destination,current_port,imo,ship_type,show_on_live_map,area,lat_of_latest_position,lon_of_latest_position&area_in|in|Caspian%20Sea|area_in=CASPIAN&time_of_latest_position_between|gte|time_of_latest_position_between=60,525600',
      'vessel-image': VESSEL_IMAGE_HEADER,
    });
    await page.setViewport({ width: 2458, height: 1302 });
    await page.setUserAgent(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_13_6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/71.0.3578.98 Safari/537.36',
    );
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'languages', {
        get() {
          return ['en-US', 'en', 'de-DE'];
        },
      });
      Object.defineProperty(navigator, 'plugins', {
        get() {
          return [1, 2, 3, 4, 5];
        },
      });
    });

    const responsePromise = new Promise<MarineTrafficAreaResponse>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('Timed out waiting for MarineTraffic area response'));
      }, SCRAPE_TIMEOUT_MS);

      page.on('requestfinished', async (request) => {
        const url = request.url();
        if (!url.includes('/en/reports?')) {
          return;
        }

        try {
          clearTimeout(timer);
          const response = await request.response();
          if (!response) {
            reject(new Error('MarineTraffic request finished without a response'));
            return;
          }
          resolve(await response.json() as MarineTrafficAreaResponse);
        } catch (error) {
          reject(error);
        }
      });
    });

    await page.goto(buildMarineTrafficAreaReportUrl(areaCodes), {
      waitUntil: 'domcontentloaded',
      timeout: SCRAPE_TIMEOUT_MS,
    });

    return await responsePromise;
  } finally {
    await browser.close();
  }
}

export async function fetchMarineTrafficAreaVessels(areaCodes: string[]) {
  const response = await scrapeMarineTrafficAreaResponse(areaCodes);
  return mapMarineTrafficAreaResponse(response);
}

export function createCachedMarineTrafficAreaFetcher(areaCodes: string[]) {
  let cachedVessels: Vessel[] | null = null;
  let cachedAt = 0;
  let inflight: Promise<Vessel[]> | null = null;

  return async function getVessels() {
    if (cachedVessels && Date.now() - cachedAt < CACHE_TTL_MS) {
      return cachedVessels;
    }
    if (inflight) {
      return inflight;
    }

    inflight = fetchMarineTrafficAreaVessels(areaCodes)
      .then((vessels) => {
        cachedVessels = vessels;
        cachedAt = Date.now();
        return vessels;
      })
      .finally(() => {
        inflight = null;
      });

    return inflight;
  };
}

export function createMarineTrafficAreaMiddleware(areaCodes: string[]) {
  const getVessels = createCachedMarineTrafficAreaFetcher(areaCodes);

  return async function marineTrafficAreaMiddleware(
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void,
  ) {
    if (!req.url?.startsWith('/api/vessels/caspian')) {
      next();
      return;
    }
    if (req.method !== 'GET') {
      res.statusCode = 405;
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ error: 'Method not allowed' }));
      return;
    }

    try {
      const vessels = await getVessels();
      res.statusCode = 200;
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({
        vessels,
        source: 'marinetraffic-scrape',
        areaCodes,
        fetchedAt: new Date().toISOString(),
      }));
    } catch (error) {
      res.statusCode = 502;
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({
        error: error instanceof Error ? error.message : 'Failed to fetch vessels',
      }));
    }
  };
}
