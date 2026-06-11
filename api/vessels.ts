import type { VercelRequest, VercelResponse } from '@vercel/node';

type VesselType = 'cargo' | 'tanker' | 'passenger' | 'fishing' | 'other';

interface Vessel {
  mmsi: number;
  name: string;
  lat: number;
  lng: number;
  speed: number;
  course: number;
  destination: string;
  type?: VesselType;
  lastSeen: number;
}

interface PositionApiVessel {
  name?: string;
  lat?: number;
  lon?: number;
  timestamp?: string;
  mmsi?: string;
  speed?: number;
  type?: string;
  destination?: string;
  port_next?: string;
}

interface Bbox {
  south: number;
  west: number;
  north: number;
  east: number;
}

const POSITION_API_BASE =
  process.env.POSITION_API_URL || 'http://localhost:5000';
const CACHE_TTL_MS = 2 * 60 * 1000;

let cachedVessels: Vessel[] | null = null;
let cachedAt = 0;
let cachedBboxKey = '';

const t = Date.now;

const SEED_VESSELS: Vessel[] = [
  // Caspian Sea
  { mmsi: 436291000, name: 'PROFESSOR GIUL',          lat: 43.6362, lng: 51.1485, speed: 0.0,  course: 0,   destination: 'AKTAU',         type: 'cargo',     lastSeen: t() - 60_000 },
  { mmsi: 436000120, name: 'DAGESTAN',                 lat: 43.6345, lng: 51.1440, speed: 0.0,  course: 0,   destination: 'AKTAU',         type: 'cargo',     lastSeen: t() - 90_000 },
  { mmsi: 436000250, name: 'BEKET ATA',                lat: 43.6380, lng: 51.1520, speed: 0.0,  course: 0,   destination: 'AKTAU',         type: 'tanker',    lastSeen: t() - 30_000 },
  { mmsi: 436295000, name: 'AKTAU STAR',               lat: 43.6300, lng: 51.1350, speed: 0.0,  course: 0,   destination: 'AKTAU',         type: 'cargo',     lastSeen: t() - 120_000 },
  { mmsi: 436296000, name: 'MANGYSTAU',                lat: 43.6200, lng: 51.1280, speed: 0.5,  course: 180, destination: 'TURKMENBASHI',  type: 'cargo',     lastSeen: t() - 45_000 },
  { mmsi: 436297000, name: 'KAZMORTRANSFLOT',          lat: 43.6150, lng: 51.1100, speed: 2.1,  course: 210, destination: 'TURKMENBASHI',  type: 'tanker',    lastSeen: t() - 75_000 },
  { mmsi: 436114000, name: 'KAPITAN BALASHOV',         lat: 43.6050, lng: 51.0900, speed: 0.0,  course: 195, destination: 'TURKMENBASHI',  type: 'cargo',     lastSeen: t() - 60_000 },
  { mmsi: 436298000, name: 'KAPITAN VODENKO',          lat: 43.5950, lng: 51.1000, speed: 0.0,  course: 0,   destination: 'TURKMENBASHI',  type: 'cargo',     lastSeen: t() - 80_000 },
  { mmsi: 436310000, name: 'KEZHENOV',                 lat: 44.2500, lng: 51.2000, speed: 5.8,  course: 350, destination: 'ATYRAU',        type: 'cargo',     lastSeen: t() - 100_000 },
  { mmsi: 436311000, name: 'ZHENIS',                   lat: 44.6000, lng: 51.0000, speed: 7.2,  course: 175, destination: 'AKTAU',         type: 'tanker',    lastSeen: t() - 130_000 },
  { mmsi: 436312000, name: 'KARAGANDA',                lat: 44.0500, lng: 50.8000, speed: 4.5,  course: 200, destination: 'AKTAU',         type: 'cargo',     lastSeen: t() - 160_000 },
  { mmsi: 436313000, name: 'ASTANA',                   lat: 44.8000, lng: 50.5000, speed: 6.0,  course: 190, destination: 'AKTAU',         type: 'cargo',     lastSeen: t() - 90_000 },
  { mmsi: 273351000, name: 'VOLGA-DON 5072',           lat: 45.5000, lng: 50.3000, speed: 4.5,  course: 160, destination: 'AKTAU',         type: 'cargo',     lastSeen: t() - 180_000 },
  { mmsi: 273352000, name: 'NEFTEGAZ-55',              lat: 45.8500, lng: 50.8000, speed: 3.8,  course: 180, destination: 'MAKHACHKALA',   type: 'tanker',    lastSeen: t() - 250_000 },
  { mmsi: 273353000, name: 'KASPY',                    lat: 45.2000, lng: 49.8000, speed: 6.2,  course: 140, destination: 'AKTAU',         type: 'cargo',     lastSeen: t() - 320_000 },
  { mmsi: 273354000, name: 'ASTRAKHAN CARRIER',        lat: 46.3000, lng: 49.5000, speed: 3.0,  course: 170, destination: 'MAKHACHKALA',   type: 'cargo',     lastSeen: t() - 400_000 },
  { mmsi: 273355000, name: 'VOLGA-4001',               lat: 46.1000, lng: 50.2000, speed: 5.5,  course: 195, destination: 'AKTAU',         type: 'tanker',    lastSeen: t() - 110_000 },
  { mmsi: 273356000, name: 'SHEKSNA',                  lat: 45.4000, lng: 49.2000, speed: 0.0,  course: 0,   destination: 'ASTRAKHAN',     type: 'fishing',   lastSeen: t() - 200_000 },
  { mmsi: 273357000, name: 'URAL RIVER',               lat: 46.5000, lng: 51.0000, speed: 2.0,  course: 220, destination: 'ATYRAU',        type: 'other',     lastSeen: t() - 50_000 },
  { mmsi: 273410000, name: 'DAGESTAN FERRY',           lat: 42.9640, lng: 47.5060, speed: 0.0,  course: 0,   destination: 'MAKHACHKALA',   type: 'passenger', lastSeen: t() - 160_000 },
  { mmsi: 273411000, name: 'GENERAL ASLANOV',          lat: 42.9580, lng: 47.5200, speed: 0.0,  course: 0,   destination: 'MAKHACHKALA',   type: 'cargo',     lastSeen: t() - 70_000 },
  { mmsi: 273412000, name: 'SULAK',                    lat: 42.9700, lng: 47.5500, speed: 3.5,  course: 100, destination: 'AKTAU',         type: 'tanker',    lastSeen: t() - 40_000 },
  { mmsi: 273413000, name: 'DERBENT',                  lat: 42.8500, lng: 47.8000, speed: 7.0,  course: 110, destination: 'AKTAU',         type: 'cargo',     lastSeen: t() - 120_000 },
  { mmsi: 273414000, name: 'RIO',                      lat: 42.5000, lng: 48.5000, speed: 8.5,  course: 130, destination: 'BAKU',          type: 'cargo',     lastSeen: t() - 85_000 },
  { mmsi: 273415000, name: 'KAPITAN MESCHERYAKOV',     lat: 42.2000, lng: 49.0000, speed: 6.8,  course: 150, destination: 'BAKU',          type: 'tanker',    lastSeen: t() - 95_000 },
  { mmsi: 273416000, name: 'SAMUR',                    lat: 41.8500, lng: 48.8000, speed: 5.0,  course: 170, destination: 'BAKU',          type: 'fishing',   lastSeen: t() - 180_000 },
  { mmsi: 436292000, name: 'KOMSOMOLETS KAZAKHSTANA',  lat: 42.8000, lng: 51.5000, speed: 6.4,  course: 195, destination: 'TURKMENBASHI',  type: 'cargo',     lastSeen: t() - 150_000 },
  { mmsi: 436113000, name: 'MERKURIY',                 lat: 42.2000, lng: 51.8000, speed: 5.9,  course: 200, destination: 'TURKMENBASHI',  type: 'cargo',     lastSeen: t() - 45_000 },
  { mmsi: 436320000, name: 'BALTIYSKIY-201',           lat: 41.6000, lng: 52.1000, speed: 8.5,  course: 205, destination: 'TURKMENBASHI',  type: 'tanker',    lastSeen: t() - 65_000 },
  { mmsi: 436321000, name: 'INZHENER NAZAROV',         lat: 41.0000, lng: 52.4000, speed: 7.2,  course: 210, destination: 'TURKMENBASHI',  type: 'cargo',     lastSeen: t() - 110_000 },
  { mmsi: 436322000, name: 'SUNKAR',                   lat: 43.0000, lng: 51.3000, speed: 9.5,  course: 195, destination: 'TURKMENBASHI',  type: 'cargo',     lastSeen: t() - 55_000 },
  { mmsi: 436323000, name: 'KAPITAN CHIKISHEV',        lat: 41.3000, lng: 52.0000, speed: 7.0,  course: 15,  destination: 'AKTAU',         type: 'cargo',     lastSeen: t() - 40_000 },
  { mmsi: 436324000, name: 'PETROVSK',                 lat: 42.0000, lng: 51.6000, speed: 8.0,  course: 10,  destination: 'AKTAU',         type: 'tanker',    lastSeen: t() - 130_000 },
  { mmsi: 436325000, name: 'GIDROLOG',                 lat: 42.5000, lng: 51.3000, speed: 6.5,  course: 5,   destination: 'AKTAU',         type: 'other',     lastSeen: t() - 170_000 },
  { mmsi: 423400110, name: 'AZERBAIJAN',               lat: 40.4500, lng: 50.8000, speed: 11.5, course: 90,  destination: 'TURKMENBASHI',  type: 'passenger', lastSeen: t() - 240_000 },
  { mmsi: 423457000, name: 'BABEK',                    lat: 40.3000, lng: 51.5000, speed: 8.1,  course: 85,  destination: 'TURKMENBASHI',  type: 'cargo',     lastSeen: t() - 200_000 },
  { mmsi: 423401000, name: 'GARABAGH',                 lat: 40.2000, lng: 52.0000, speed: 9.0,  course: 80,  destination: 'TURKMENBASHI',  type: 'cargo',     lastSeen: t() - 300_000 },
  { mmsi: 423402000, name: 'KHAZAR',                   lat: 40.1500, lng: 51.2000, speed: 10.3, course: 88,  destination: 'TURKMENBASHI',  type: 'tanker',    lastSeen: t() - 100_000 },
  { mmsi: 423403000, name: 'HEYDAR ALIYEV',            lat: 40.5500, lng: 50.3000, speed: 10.1, course: 92,  destination: 'TURKMENBASHI',  type: 'passenger', lastSeen: t() - 220_000 },
  { mmsi: 423404000, name: 'ZARIFA ALIYEVA',           lat: 40.3500, lng: 52.3000, speed: 9.8,  course: 270, destination: 'ALYAT',         type: 'passenger', lastSeen: t() - 80_000 },
  { mmsi: 423405000, name: 'NAKHCHIVAN',               lat: 40.2500, lng: 51.8000, speed: 7.5,  course: 265, destination: 'BAKU',          type: 'cargo',     lastSeen: t() - 140_000 },
  { mmsi: 423406000, name: 'TOVUZ',                    lat: 40.5000, lng: 51.0000, speed: 11.0, course: 275, destination: 'ALYAT',         type: 'cargo',     lastSeen: t() - 190_000 },
  { mmsi: 436330000, name: 'CASPIAN PIONEER',          lat: 41.5000, lng: 50.5000, speed: 12.0, course: 135, destination: 'TURKMENBASHI',  type: 'tanker',    lastSeen: t() - 110_000 },
  { mmsi: 436331000, name: 'CASPIAN BREEZE',           lat: 42.1000, lng: 50.0000, speed: 8.7,  course: 170, destination: 'BAKU',          type: 'cargo',     lastSeen: t() - 140_000 },
  { mmsi: 436332000, name: 'VOLGONEFT-231',            lat: 41.8000, lng: 50.5000, speed: 6.0,  course: 160, destination: 'BAKU',          type: 'tanker',    lastSeen: t() - 200_000 },
  { mmsi: 436333000, name: 'KAPITAN BORCHAGIN',        lat: 43.2000, lng: 50.2000, speed: 7.5,  course: 120, destination: 'AKTAU',         type: 'cargo',     lastSeen: t() - 60_000 },
  { mmsi: 273420000, name: 'LENKORAN',                 lat: 41.0000, lng: 49.5000, speed: 5.0,  course: 180, destination: 'BAKU',          type: 'fishing',   lastSeen: t() - 250_000 },
  { mmsi: 273421000, name: 'SURAKHANY',                lat: 42.5000, lng: 49.5000, speed: 4.0,  course: 170, destination: 'MAKHACHKALA',   type: 'fishing',   lastSeen: t() - 300_000 },
  { mmsi: 436334000, name: 'ARAL',                     lat: 43.5000, lng: 50.0000, speed: 6.2,  course: 140, destination: 'BAKU',          type: 'cargo',     lastSeen: t() - 330_000 },
  { mmsi: 423051800, name: 'LACHIN',                   lat: 40.0235, lng: 52.9640, speed: 0.0,  course: 0,   destination: 'TURKMENBASHI',  type: 'cargo',     lastSeen: t() - 120_000 },
  { mmsi: 423052100, name: 'BERKARAR',                 lat: 40.0260, lng: 52.9580, speed: 0.0,  course: 0,   destination: 'TURKMENBASHI',  type: 'passenger', lastSeen: t() - 30_000 },
  { mmsi: 423052200, name: 'TURKMENBASHI FERRY',       lat: 40.0190, lng: 52.9700, speed: 0.0,  course: 0,   destination: 'TURKMENBASHI',  type: 'passenger', lastSeen: t() - 50_000 },
  { mmsi: 423052300, name: 'OGUZ HAN',                 lat: 40.0300, lng: 52.9500, speed: 0.0,  course: 0,   destination: 'TURKMENBASHI',  type: 'tanker',    lastSeen: t() - 170_000 },
  { mmsi: 423052400, name: 'KENAR',                    lat: 40.0500, lng: 52.9000, speed: 5.0,  course: 310, destination: 'BAKU',          type: 'cargo',     lastSeen: t() - 35_000 },
  { mmsi: 423052500, name: 'TURKMENBASHI TRADER',      lat: 40.0800, lng: 52.8500, speed: 3.2,  course: 300, destination: 'ALYAT',         type: 'tanker',    lastSeen: t() - 95_000 },
  { mmsi: 423400330, name: 'BAKU',                     lat: 40.3450, lng: 49.8380, speed: 0.0,  course: 0,   destination: 'BAKU',          type: 'cargo',     lastSeen: t() - 300_000 },
  { mmsi: 423068000, name: 'SHEKI',                    lat: 40.3480, lng: 49.8420, speed: 0.0,  course: 0,   destination: 'BAKU',          type: 'tanker',    lastSeen: t() - 360_000 },
  { mmsi: 423069000, name: 'AGDASH',                   lat: 40.3420, lng: 49.8350, speed: 0.0,  course: 0,   destination: 'BAKU',          type: 'cargo',     lastSeen: t() - 400_000 },
  { mmsi: 423410000, name: 'SHIRVAN',                  lat: 40.3200, lng: 49.8800, speed: 0.0,  course: 0,   destination: 'BAKU',          type: 'tanker',    lastSeen: t() - 70_000 },
  { mmsi: 423411000, name: 'GANJA',                    lat: 40.3100, lng: 49.9000, speed: 0.5,  course: 90,  destination: 'TURKMENBASHI',  type: 'cargo',     lastSeen: t() - 55_000 },
  { mmsi: 423420000, name: 'ALYAT MERCHANT',           lat: 39.9430, lng: 49.4160, speed: 0.0,  course: 0,   destination: 'ALYAT',         type: 'cargo',     lastSeen: t() - 100_000 },
  { mmsi: 423421000, name: 'ISMAYILLI',                lat: 39.9400, lng: 49.4200, speed: 0.0,  course: 0,   destination: 'ALYAT',         type: 'cargo',     lastSeen: t() - 40_000 },
  { mmsi: 423422000, name: 'GOBUSTAN',                 lat: 39.9350, lng: 49.4100, speed: 2.0,  course: 95,  destination: 'TURKMENBASHI',  type: 'tanker',    lastSeen: t() - 20_000 },
  { mmsi: 423430000, name: 'OIL ROCKS SUPPLY',         lat: 40.2000, lng: 50.3000, speed: 3.0,  course: 45,  destination: 'OIL ROCKS',     type: 'other',     lastSeen: t() - 150_000 },
  { mmsi: 423431000, name: 'SHAH DENIZ SUPPORT',       lat: 40.0500, lng: 50.6000, speed: 4.5,  course: 200, destination: 'BAKU',          type: 'other',     lastSeen: t() - 80_000 },
  { mmsi: 423432000, name: 'GUNASHLI',                 lat: 40.4500, lng: 50.5000, speed: 2.0,  course: 0,   destination: 'OIL ROCKS',     type: 'other',     lastSeen: t() - 220_000 },
  { mmsi: 423433000, name: 'ACG SHUTTLE',              lat: 40.3000, lng: 50.1500, speed: 6.0,  course: 80,  destination: 'OIL ROCKS',     type: 'tanker',    lastSeen: t() - 90_000 },
  { mmsi: 422100000, name: 'IRAN SHAHED',              lat: 37.4720, lng: 49.4700, speed: 0.0,  course: 0,   destination: 'ANZALI',        type: 'cargo',     lastSeen: t() - 190_000 },
  { mmsi: 422101000, name: 'CASPIAN GLORY',            lat: 37.4750, lng: 49.4650, speed: 0.0,  course: 0,   destination: 'ANZALI',        type: 'tanker',    lastSeen: t() - 280_000 },
  { mmsi: 422102000, name: 'BANDAR ANZALI',            lat: 37.4800, lng: 49.4800, speed: 2.0,  course: 350, destination: 'ASTARA',        type: 'cargo',     lastSeen: t() - 60_000 },
  { mmsi: 422110000, name: 'IRAN NEKA',                lat: 36.8800, lng: 53.3500, speed: 0.0,  course: 0,   destination: 'NEKA',          type: 'tanker',    lastSeen: t() - 120_000 },
  { mmsi: 422111000, name: 'AMIRABAD',                 lat: 36.8900, lng: 53.3600, speed: 0.0,  course: 0,   destination: 'AMIRABAD',      type: 'cargo',     lastSeen: t() - 180_000 },
  { mmsi: 422120000, name: 'NOWSHAHR PORT',            lat: 36.6600, lng: 51.5100, speed: 0.0,  course: 0,   destination: 'NOWSHAHR',      type: 'cargo',     lastSeen: t() - 210_000 },
  { mmsi: 422103000, name: 'IRAN CASPIAN',             lat: 38.0000, lng: 50.5000, speed: 6.3,  course: 350, destination: 'BAKU',          type: 'tanker',    lastSeen: t() - 350_000 },
  { mmsi: 422104000, name: 'KHAZAR EXPLORER',          lat: 37.8000, lng: 51.0000, speed: 7.5,  course: 10,  destination: 'TURKMENBASHI',  type: 'cargo',     lastSeen: t() - 140_000 },
  { mmsi: 422105000, name: 'GORGAN',                   lat: 37.2000, lng: 50.8000, speed: 4.0,  course: 300, destination: 'ANZALI',        type: 'fishing',   lastSeen: t() - 230_000 },
  { mmsi: 422106000, name: 'SEPID RUD',                lat: 37.6000, lng: 49.8000, speed: 5.5,  course: 60,  destination: 'NEKA',          type: 'fishing',   lastSeen: t() - 170_000 },
  { mmsi: 422107000, name: 'MAZANDARAN',               lat: 38.5000, lng: 51.5000, speed: 8.0,  course: 340, destination: 'BAKU',          type: 'cargo',     lastSeen: t() - 260_000 },
  // Mediterranean
  { mmsi: 241234000, name: 'AEGEAN STAR',              lat: 35.4000, lng: 16.0000, speed: 14.2, course: 90,  destination: 'PIRAEUS',       type: 'cargo',     lastSeen: t() - 40_000 },
  { mmsi: 247890000, name: 'MSC FANTASIA',             lat: 38.1500, lng: 15.6400, speed: 18.5, course: 10,  destination: 'GENOA',         type: 'cargo',     lastSeen: t() - 55_000 },
  { mmsi: 228100000, name: 'CMA CGM RIVIERA',          lat: 43.3280, lng: 5.0480, speed: 0.0,  course: 0,   destination: 'MARSEILLE',     type: 'cargo',     lastSeen: t() - 20_000 },
  { mmsi: 356700000, name: 'MAERSK SEALAND',           lat: 37.5000, lng: 2.0000, speed: 16.0, course: 80,  destination: 'ALGIERS',       type: 'cargo',     lastSeen: t() - 130_000 },
  { mmsi: 240100000, name: 'OLYMPIC CARRIER',          lat: 37.9420, lng: 23.6280, speed: 0.0,  course: 0,   destination: 'PIRAEUS',      type: 'tanker',    lastSeen: t() - 70_000 },
  { mmsi: 271001000, name: 'ANKARA EXPRESS',           lat: 40.7300, lng: 29.0500, speed: 12.0, course: 240, destination: 'ISTANBUL',     type: 'cargo',     lastSeen: t() - 100_000 },
  // Suez / Red Sea
  { mmsi: 353800000, name: 'EVER GIVEN',               lat: 30.3500, lng: 32.3700, speed: 7.5,  course: 170, destination: 'JEDDAH',       type: 'cargo',     lastSeen: t() - 80_000 },
  { mmsi: 477900000, name: 'COSCO SHIPPING ARIES',     lat: 29.9300, lng: 32.5700, speed: 8.0,  course: 160, destination: 'SINGAPORE',    type: 'cargo',     lastSeen: t() - 45_000 },
  { mmsi: 215800000, name: 'MALTESE FALCON',           lat: 12.6500, lng: 43.3000, speed: 15.5, course: 150, destination: 'DJIBOUTI',     type: 'tanker',    lastSeen: t() - 200_000 },
  { mmsi: 538700000, name: 'NORDIC TANKER',            lat: 20.5000, lng: 38.8000, speed: 12.3, course: 340, destination: 'SUEZ',         type: 'tanker',    lastSeen: t() - 160_000 },
  // Persian Gulf
  { mmsi: 470100000, name: 'QATAR GAS',                lat: 25.9260, lng: 51.5620, speed: 0.0,  course: 0,   destination: 'RAS LAFFAN',   type: 'tanker',    lastSeen: t() - 30_000 },
  { mmsi: 422200000, name: 'IRAN HORMUZ',              lat: 26.5600, lng: 56.2500, speed: 13.0, course: 280, destination: 'BANDAR ABBAS', type: 'tanker',    lastSeen: t() - 75_000 },
  { mmsi: 403100000, name: 'SAUDI DIRIYAH',            lat: 27.2000, lng: 50.5000, speed: 9.8,  course: 140, destination: 'RAS TANURA',   type: 'tanker',    lastSeen: t() - 110_000 },
  { mmsi: 470200000, name: 'AL JASRA',                 lat: 25.0180, lng: 55.0580, speed: 0.0,  course: 0,   destination: 'DUBAI',        type: 'cargo',     lastSeen: t() - 50_000 },
  // English Channel / North Sea
  { mmsi: 235090000, name: 'BRITANNIA SEAWAYS',        lat: 51.0200, lng: 1.5000, speed: 16.8,  course: 50,  destination: 'ROTTERDAM',    type: 'cargo',     lastSeen: t() - 35_000 },
  { mmsi: 245800000, name: 'ROTTERDAM EXPRESS',        lat: 51.9550, lng: 4.0200, speed: 0.0,  course: 0,   destination: 'ROTTERDAM',     type: 'cargo',     lastSeen: t() - 25_000 },
  { mmsi: 211300000, name: 'HAMBURG SUD',              lat: 53.5400, lng: 9.9300, speed: 0.0,  course: 0,   destination: 'HAMBURG',       type: 'cargo',     lastSeen: t() - 60_000 },
  { mmsi: 220400000, name: 'COPENHAGEN MAERSK',        lat: 57.7500, lng: 10.5000, speed: 14.0, course: 350, destination: 'GOTHENBURG',   type: 'cargo',     lastSeen: t() - 90_000 },
  // East Asia
  { mmsi: 477300000, name: 'OOCL HONG KONG',           lat: 22.3200, lng: 114.1200, speed: 0.0, course: 0,  destination: 'HONG KONG',     type: 'cargo',     lastSeen: t() - 40_000 },
  { mmsi: 563000000, name: 'SINGAPORE SPIRIT',         lat: 1.2200,  lng: 103.8800, speed: 0.0, course: 0,  destination: 'SINGAPORE',     type: 'tanker',    lastSeen: t() - 55_000 },
  { mmsi: 416500000, name: 'KAOHSIUNG TRADER',         lat: 10.5000, lng: 111.5000, speed: 15.0, course: 45, destination: 'KAOHSIUNG',    type: 'cargo',     lastSeen: t() - 130_000 },
  { mmsi: 440100000, name: 'BUSAN PIONEER',            lat: 35.0800, lng: 129.0600, speed: 0.0, course: 0,  destination: 'BUSAN',          type: 'cargo',     lastSeen: t() - 65_000 },
  // US Coasts
  { mmsi: 367100000, name: 'LIBERTY BELL',             lat: 40.6620, lng: -74.0450, speed: 0.0,  course: 0,  destination: 'NEW YORK',      type: 'cargo',     lastSeen: t() - 45_000 },
  { mmsi: 367200000, name: 'ATLANTIC HORIZON',         lat: 36.9800, lng: -75.9800, speed: 16.5, course: 20, destination: 'NORFOLK',       type: 'tanker',    lastSeen: t() - 70_000 },
  { mmsi: 367500000, name: 'PACIFIC VOYAGER',          lat: 33.7300, lng: -118.2600, speed: 0.0, course: 0,  destination: 'LOS ANGELES',   type: 'cargo',     lastSeen: t() - 35_000 },
  { mmsi: 367700000, name: 'SEATTLE EXPRESS',           lat: 47.5800, lng: -122.3600, speed: 0.0, course: 0, destination: 'SEATTLE',       type: 'cargo',     lastSeen: t() - 55_000 },
  // Black Sea
  { mmsi: 272100000, name: 'ODESSA STAR',              lat: 46.4900, lng: 30.7500, speed: 0.0,  course: 0,   destination: 'ODESSA',       type: 'cargo',     lastSeen: t() - 30_000 },
  { mmsi: 271200000, name: 'BOSPHORUS TRADER',         lat: 41.0050, lng: 29.0100, speed: 7.0,  course: 200, destination: 'ISTANBUL',     type: 'cargo',     lastSeen: t() - 60_000 },
  { mmsi: 273500000, name: 'NOVOROSSIYSK',             lat: 44.7250, lng: 37.7800, speed: 0.0,  course: 0,   destination: 'NOVOROSSIYSK', type: 'tanker',    lastSeen: t() - 85_000 },
  // Baltic
  { mmsi: 275100000, name: 'BALTIC CARRIER',           lat: 59.4430, lng: 24.7650, speed: 0.0,  course: 0,  destination: 'TALLINN',        type: 'cargo',     lastSeen: t() - 40_000 },
  { mmsi: 276100000, name: 'HELSINKI SPIRIT',           lat: 59.9000, lng: 24.6000, speed: 8.5,  course: 180, destination: 'TALLINN',      type: 'passenger', lastSeen: t() - 70_000 },
  // Africa / South America / Oceania
  { mmsi: 601100000, name: 'CAPE GUARDIAN',            lat: -33.8900, lng: 18.4300, speed: 0.0,  course: 0,  destination: 'CAPE TOWN',     type: 'cargo',     lastSeen: t() - 60_000 },
  { mmsi: 710100000, name: 'SANTOS EXPRESS',           lat: -23.9800, lng: -46.2900, speed: 0.0, course: 0,  destination: 'SANTOS',        type: 'cargo',     lastSeen: t() - 40_000 },
  { mmsi: 503100000, name: 'SYDNEY HARBOUR',           lat: -33.9700, lng: 151.2200, speed: 0.0, course: 0,  destination: 'SYDNEY',        type: 'cargo',     lastSeen: t() - 50_000 },
];

function inferVesselType(typeSummary?: string): VesselType {
  if (!typeSummary) return 'other';
  const s = typeSummary.toLowerCase();
  if (s.includes('cargo') || s.includes('container') || s.includes('bulk')) return 'cargo';
  if (s.includes('tanker') || s.includes('oil') || s.includes('gas') || s.includes('chemical')) return 'tanker';
  if (s.includes('passenger') || s.includes('ferry') || s.includes('cruise')) return 'passenger';
  if (s.includes('fish') || s.includes('trawl')) return 'fishing';
  return 'other';
}

function mapPositionApiVessel(row: PositionApiVessel): Vessel | null {
  const lat = Number(row.lat);
  const lon = Number(row.lon);
  const mmsi = Number(row.mmsi);

  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(mmsi) || mmsi <= 0) {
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
    lastSeen: Number.isFinite(lastPosSeconds) && lastPosSeconds > 0
      ? lastPosSeconds * 1000
      : Date.now(),
  };
}

function filterByBbox(vessels: Vessel[], bbox: Bbox): Vessel[] {
  return vessels.filter(
    (v) => v.lat >= bbox.south && v.lat <= bbox.north && v.lng >= bbox.west && v.lng <= bbox.east,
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

function bboxKey(bbox: Bbox) {
  return [bbox.south, bbox.west, bbox.north, bbox.east]
    .map((v) => v.toFixed(1))
    .join(',');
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

async function fetchVesselsFromPositionApi(bbox: Bbox): Promise<Vessel[]> {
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
  return rows.map(mapPositionApiVessel).filter((v): v is Vessel => v !== null);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const url = new URL(req.url!, `https://${req.headers.host}`);
  const bbox = parseBbox(url);
  const effectiveBbox: Bbox = bbox ?? { south: -90, west: -180, north: 90, east: 180 };

  const key = bboxKey(effectiveBbox);
  if (cachedVessels && cachedBboxKey === key && Date.now() - cachedAt < CACHE_TTL_MS) {
    return res.status(200).json({
      vessels: cachedVessels,
      source: 'cache',
      fetchedAt: new Date().toISOString(),
    });
  }

  let vessels: Vessel[];
  let source: string;

  try {
    vessels = await fetchVesselsFromPositionApi(effectiveBbox);
    source = 'position-api';
  } catch {
    vessels = filterByBbox(SEED_VESSELS, effectiveBbox);
    source = 'seed';
  }

  cachedVessels = vessels;
  cachedAt = Date.now();
  cachedBboxKey = key;

  res.setHeader('Access-Control-Allow-Origin', '*');
  return res.status(200).json({
    vessels,
    source,
    fetchedAt: new Date().toISOString(),
  });
}
