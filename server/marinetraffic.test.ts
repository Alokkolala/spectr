import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMarineTrafficAreaReportUrl,
  mapMarineTrafficAreaResponse,
  type MarineTrafficAreaResponse,
} from './marinetraffic.ts';

test('buildMarineTrafficAreaReportUrl targets the requested MarineTraffic area code', () => {
  const url = buildMarineTrafficAreaReportUrl(['CASPIAN']);

  assert.match(url, /area_in=CASPIAN/);
  assert.match(url, /asset_type=vessels/);
});

test('mapMarineTrafficAreaResponse converts report rows into frontend vessel data', () => {
  const response: MarineTrafficAreaResponse = {
    data: [
      {
        SHIPNAME: 'KAZMORTRANS',
        MMSI: '440123456',
        LAT: '43.6525',
        LON: '51.1575',
        SPEED: '12.4',
        COURSE: '181',
        DESTINATION: 'AKTAU',
        LAST_POS: '1718100000',
      },
    ],
  };

  assert.deepEqual(mapMarineTrafficAreaResponse(response), [
    {
      mmsi: 440123456,
      name: 'KAZMORTRANS',
      lat: 43.6525,
      lng: 51.1575,
      speed: 12.4,
      course: 181,
      destination: 'AKTAU',
      lastSeen: 1718100000000,
    },
  ]);
});

test('mapMarineTrafficAreaResponse drops malformed rows', () => {
  const response: MarineTrafficAreaResponse = {
    data: [
      {
        SHIPNAME: 'BAD LAT',
        MMSI: '440123456',
        LAT: '',
        LON: '51.1575',
        SPEED: '12.4',
        COURSE: '181',
        DESTINATION: 'AKTAU',
        LAST_POS: '1718100000',
      },
      {
        SHIPNAME: 'MISSING MMSI',
        MMSI: '',
        LAT: '43.6525',
        LON: '51.1575',
        SPEED: '12.4',
        COURSE: '181',
        DESTINATION: 'AKTAU',
        LAST_POS: '1718100000',
      },
    ],
  };

  assert.deepEqual(mapMarineTrafficAreaResponse(response), []);
});
