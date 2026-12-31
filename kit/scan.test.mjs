// node --test kit/scan.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { utm, frame, zoneOf } from '../lib/scan.js';

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} is not within ${tol} of ${b}`);

test('latitude and longitude to UTM agree with PROJ to a millimetre', () => {
  // Reference values from pyproj 3, EPSG:4326 to EPSG:32619 and EPSG:32756.
  const [e, n] = utm(42.3629, -71.0901, 32619); near(e, 327886.303904, .001, 'east'); near(n, 4692185.690475, .001, 'north');
  const [e2, n2] = utm(-33.8688, 151.2093, 32756); near(e2, 334368.633648, .001, 'east, south'); near(n2, 6250948.345385, .001, 'north, south');
});

test('the zone comes from the longitude', () => {
  assert.equal(zoneOf(42.36, -71.09), 32619); assert.equal(zoneOf(-33.87, 151.21), 32756); assert.equal(zoneOf(40, 179.9), 32660);
});

test('UTM metres near a spot turn into true north and true metres', () => {
  const lat = 42.3629, lon = -71.0901, f = frame(lat, lon, 32619), k = 111132.954 - 559.822 * Math.cos(2 * lat * Math.PI / 180) + 1.175 * Math.cos(4 * lat * Math.PI / 180);
  near(f.k, .9999645, 1e-6, 'scale');   // PROJ's meridional scale here
  const north = utm(lat + 100 / k, lon, 32619), [x, y] = f.toLocal(north[0] - f.e0, north[1] - f.n0);
  near(x, 0, .02, 'a spot 100 m north, east part'); near(y, 100, .02, 'a spot 100 m north, north part');
  const m = 111412.84 * Math.cos(lat * Math.PI / 180) - 93.5 * Math.cos(3 * lat * Math.PI / 180), east = utm(lat, lon + 100 / m, 32619), [x2, y2] = f.toLocal(east[0] - f.e0, east[1] - f.n0);
  near(x2, 100, .05, 'a spot 100 m east, east part'); near(y2, 0, .05, 'a spot 100 m east, north part');
});
