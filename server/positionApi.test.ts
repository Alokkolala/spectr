import assert from 'node:assert/strict';
import test from 'node:test';
import {
  mapPositionApiResponse,
  type PositionApiVessel,
} from './positionApi.ts';

test('mapPositionApiResponse converts position-api rows into frontend vessel data', () => {
  const rows: PositionApiVessel[] = [
    {
      name: 'KAZMORTRANS',
      mmsi: '440123456',
      lat: 43.6525,
      lon: 51.1575,
      speed: 12.4,
      destination: 'AKTAU',
      timestamp: '1718100000',
    },
  ];

  assert.deepEqual(mapPositionApiResponse(rows), [
    {
      mmsi: 440123456,
      name: 'KAZMORTRANS',
      lat: 43.6525,
      lng: 51.1575,
      speed: 12.4,
      course: 0,
      destination: 'AKTAU',
      lastSeen: 1718100000000,
    },
  ]);
});

test('mapPositionApiResponse drops rows with missing mmsi or coords', () => {
  const rows: PositionApiVessel[] = [
    { name: 'NO MMSI', lat: 43.6, lon: 51.1 },
    { name: 'NO LAT', mmsi: '123456', lon: 51.1 },
    { name: 'NO LON', mmsi: '123456', lat: 43.6 },
  ];

  assert.deepEqual(mapPositionApiResponse(rows), []);
});

test('mapPositionApiResponse falls back to port_next for destination', () => {
  const rows: PositionApiVessel[] = [
    {
      name: 'FALLBACK DEST',
      mmsi: '440123456',
      lat: 43.6525,
      lon: 51.1575,
      speed: 5,
      port_next: 'BAKU',
      timestamp: '1718100000',
    },
  ];

  const result = mapPositionApiResponse(rows);
  assert.equal(result[0].destination, 'BAKU');
});
