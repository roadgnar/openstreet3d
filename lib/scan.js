// Street LiDAR from OpenStreet3D's own scans: storefronts, curbs and signs, seen from the street, in colour where the tile has it.
// The API at /v1/lidar lists the tiles that cover a spot. A tile with a "copc" link is a Cloud Optimized Point Cloud:
// LAZ ordered as an octree with an index at the front, so only the boxes near the spot are downloaded, with range requests.
// The data is CC BY-NC 4.0: free for research, teaching and personal projects.
import createLazPerf from './vendor/laz-perf.js';

const API = 'https://openstreet3d.org/v1/lidar', RAD = Math.PI / 180;
const here = f => new URL(f, import.meta.url).href;
let laz;

// Metres per degree of longitude and latitude, at a latitude. The same as in openstreet3d.js.
const degree = lat => { const p = lat * RAD; return [111412.84 * Math.cos(p) - 93.5 * Math.cos(3 * p), 111132.954 - 559.822 * Math.cos(2 * p) + 1.175 * Math.cos(4 * p)]; };

// Latitude and longitude to UTM metres (WGS 84), with Krüger's series: well under a millimetre inside a zone.
export function utm(lat, lon, epsg) {
  const zone = epsg % 100, south = epsg > 32700, a = 6378137, f = 1 / 298.257223563, k0 = .9996, n = f / (2 - f), e = Math.sqrt(f * (2 - f));
  const A = a / (1 + n) * (1 + n * n / 4 + n ** 4 / 64), al = [n / 2 - 2 * n * n / 3 + 5 * n ** 3 / 16, 13 * n * n / 48 - 3 * n ** 3 / 5, 61 * n ** 3 / 240];
  const p = lat * RAD, l = (lon - (zone * 6 - 183)) * RAD, t = Math.sinh(Math.atanh(Math.sin(p)) - e * Math.atanh(e * Math.sin(p)));
  const xi = Math.atan2(t, Math.cos(l)), eta = Math.atanh(Math.sin(l) / Math.sqrt(1 + t * t));
  let x = eta, y = xi; al.forEach((c, j) => { const k = 2 * (j + 1); y += c * Math.sin(k * xi) * Math.cosh(k * eta); x += c * Math.cos(k * xi) * Math.sinh(k * eta); });
  return [500000 + k0 * A * x, (south ? 1e7 : 0) + k0 * A * y];
}
// UTM is a grid: its north is turned a little from true north, and its metres are a little short. Undo both near a spot.
export function frame(lat, lon, epsg) {
  const [e0, n0] = utm(lat, lon, epsg), d = 1e-4, [e1, n1] = utm(lat + d, lon, epsg), turn = Math.atan2(e1 - e0, n1 - n0), k = Math.hypot(e1 - e0, n1 - n0) / (d * degree(lat)[1]);
  const c = Math.cos(turn) / k, s = Math.sin(turn) / k;
  return { e0, n0, k, toLocal: (dx, dy) => [dx * c - dy * s, dy * c + dx * s] };
}
export const zoneOf = (lat, lon) => (lat < 0 ? 32700 : 32600) + Math.min(60, Math.floor((lon + 180) / 6) + 1);

class NoScan extends Error {}

// The tiles near a spot that a page can stream. `copc` reads one file of your own instead, such as a tile you converted.
export async function scanTiles(lat, lon, radius, { copc, epsg } = {}) {
  if (copc) return [{ copc, epsg: epsg ?? zoneOf(lat, lon), scan: 'your file', id: copc.split('/').pop() }];
  const r = await fetch(`${API}?at=${lat},${lon}&radius=${Math.min(500, Math.max(1, Math.round(radius)))}`);
  if (!r.ok) throw new NoScan(`The scan LiDAR list answered ${r.status}.`);
  const { tiles = [] } = await r.json();
  if (!tiles.length) throw new NoScan('No street scan covers this spot yet.');
  const ready = tiles.filter(t => t.copc && /^326|^327/.test(String(t.epsg)));
  if (!ready.length) throw new NoScan('The street scan here is not in a form a page can stream yet.');
  return ready.slice(0, 6);
}

// One range of a file, as bytes. Counts what it fetched in `got.bytes`.
async function range(url, from, size, got) {
  const r = await fetch(url, { headers: { Range: `bytes=${from}-${from + size - 1}` } });
  if (r.status !== 206) throw Error(r.status === 200 ? `${url} does not answer range requests, so it can't be streamed.` : `${r.status} from ${url}`);
  const b = new Uint8Array(await r.arrayBuffer()); got.bytes += b.length; return b;
}

// The header and the COPC index of one file.
async function open(url, got) {
  const h = await range(url, 0, 589, got), v = new DataView(h.buffer), text = (o, n) => String.fromCharCode(...h.subarray(o, o + n)).replace(/\0.*$/, '');
  if (text(0, 4) !== 'LASF' || text(377, 16) !== 'copc' || v.getUint16(393, true) !== 1) throw Error(`${url} is not a COPC file.`);
  const f = n => v.getFloat64(n, true), u64 = n => Number(v.getBigUint64(n, true));
  return { url, form: h[104] & 63, size: v.getUint16(105, true), scale: [f(131), f(139), f(147)], offset: [f(155), f(163), f(171)],
    center: [f(429), f(437), f(445)], half: f(453), root: [u64(469), u64(477)] };
}

// Index pages: 32 bytes for each box, key d-x-y-z, then where its points are and how many. -1 points: another page.
async function page(file, [at, size], into, got) {
  const b = await range(file.url, at, size, got), v = new DataView(b.buffer);
  for (let o = 0; o + 32 <= b.length; o += 32) into.set([0, 4, 8, 12].map(i => v.getInt32(o + i, true)).join('-'), { at: Number(v.getBigUint64(o + 16, true)), size: v.getInt32(o + 24, true), count: v.getInt32(o + 28, true) });
}

// Pick the boxes that touch the circle, coarse to fine, until there are about `max` points in it.
async function boxes(file, cx, cy, r, max, got) {
  const index = new Map(); await page(file, file.root, index, got);
  const [mx, my] = file.center, side = 2 * file.half, picked = []; let level = [[0, 0, 0, 0]], points = 0;
  const touches = ([d, x, y]) => { const w = side / 2 ** d, a = mx - file.half + x * w, b = my - file.half + y * w, dx = Math.max(a - cx, 0, cx - a - w), dy = Math.max(b - cy, 0, cy - b - w); return dx * dx + dy * dy < r * r; };
  while (level.length) {
    const found = [];
    for (const n of level) {
      const key = n.join('-'); let e = index.get(key); if (!e) continue;
      if (e.count === -1) { await page(file, [e.at, e.size], index, got); e = index.get(key); if (!e || e.count === -1) continue; }
      const w = side / 2 ** n[0], inside = e.count * Math.min(1, Math.PI * r * r / (w * w)), far = Math.hypot(mx - file.half + (n[1] + .5) * w - cx, my - file.half + (n[2] + .5) * w - cy);
      found.push({ n, e, inside, far });
    }
    // The whole level if it fits. If not, the boxes nearest the middle, so the spot itself is sharpest.
    const add = found.reduce((s, f) => s + f.inside, 0);
    if (points + add > max) { found.sort((p, q) => p.far - q.far); for (const f of found) { if (points > max) break; if (f.e.count > 0) { picked.push(f); points += f.inside; } } break; }
    for (const f of found) if (f.e.count > 0) picked.push(f);
    points += add;
    level = found.flatMap(({ n }) => Array.from({ length: 8 }, (_, i) => [n[0] + 1, n[1] * 2 + (i & 1), n[2] * 2 + (i >> 1 & 1), n[3] * 2 + (i >> 2)])).filter(touches);
  }
  return picked;
}

// Points within `radius` metres of a spot, from every streamable scan tile there. Throws if there is none.
export async function scan(lat, lon, radius = 80, { max = 1.5e6, copc, epsg, onProgress } = {}) {
  const tiles = await scanTiles(lat, lon, radius, { copc, epsg }), got = { bytes: 0 }, started = performance.now();
  laz ??= createLazPerf({ locateFile: () => here('vendor/laz-perf.wasm') });
  const L = await laz, X = [], Y = [], Z = [], C = [], R = [], G = [], B = [], I = []; let wide = false, colour = false;
  const jobs = [];
  for (const t of tiles) {
    const file = await open(t.copc, got), fr = frame(lat, lon, t.epsg), r = radius * fr.k;
    if (file.form < 6 || file.form > 8) throw Error(`${t.copc} uses point format ${file.form}. COPC files use 6, 7 or 8.`);
    for (const b of await boxes(file, fr.e0, fr.n0, r, max / tiles.length, got)) jobs.push({ file, fr, r, b });
  }
  if (!jobs.length) throw new NoScan('The street scan has no points within that radius.');
  let done = 0;
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let j; (j = jobs.shift());) {
      const { file, fr, r, b: { e } } = j, bytes = await range(file.url, e.at, e.size, got), at = L._malloc(bytes.length), one = L._malloc(file.size);
      L.HEAPU8.set(bytes, at);
      const dec = new L.ChunkDecoder(); dec.open(file.form | 0, file.size, at);
      const [sx, sy, sz] = file.scale, [ox, oy, oz] = file.offset;
      try {
        for (let i = 0; i < e.count; i++) {
          dec.getPoint(one); const p = new DataView(L.HEAPU8.buffer, one, file.size), dx = p.getInt32(0, true) * sx + ox - fr.e0, dy = p.getInt32(4, true) * sy + oy - fr.n0;
          if (dx * dx + dy * dy > r * r) continue;
          const [x, y] = fr.toLocal(dx, dy), rgb = file.form > 6, red = rgb ? p.getUint16(30, true) : 0, green = rgb ? p.getUint16(32, true) : 0, blue = rgb ? p.getUint16(34, true) : 0;
          X.push(x); Y.push(y); Z.push(p.getInt32(8, true) * sz + oz); C.push(p.getUint8(16)); R.push(red); G.push(green); B.push(blue); I.push(p.getUint16(12, true));
          if (red > 255 || green > 255 || blue > 255) wide = true; if (red || green || blue) colour = true;
        }
      } finally { dec.delete(); L._free(one); L._free(at); }
      onProgress?.(++done / (done + jobs.length));
    }
  }));
  const n = X.length; if (n < 2000) throw new NoScan('The street scan is too thin here to draw.');
  // Shuffle, so any first part of the list is an even sample, then put the street near zero.
  const order = Uint32Array.from({ length: n }, (_, i) => i); let seed = 11; for (let i = n - 1; i > 0; i--) { seed = (seed * 1103515245 + 12345) % 2147483648; const j = seed % (i + 1), t = order[i]; order[i] = order[j]; order[j] = t; }
  const ground = Z.filter((_, i) => C[i] === 2), sorted = Float64Array.from(ground.length > 500 ? ground : Z).sort(), zero = sorted[Math.floor(sorted.length * (ground.length > 500 ? .5 : .08))];
  const keep = order.filter(i => Z[i] > zero - 6 && Z[i] < zero + 150), m = Math.min(keep.length, max), xyz = new Float32Array(m * 3), rgb = new Uint8Array(m * 3), kind = new Uint8Array(m), s = wide ? 1 / 256 : 1;
  // Tiles with no colour get shades of grey from how strongly each point sent the laser back: paint, signs and glass stand out.
  const bright = Float64Array.from(I).sort()[Math.floor(n * .98)] || 1, grey = v => 30 + 215 * Math.pow(Math.min(1, v / bright), .55);
  for (let a = 0; a < m; a++) { const i = keep[a]; xyz.set([X[i], Y[i], Z[i] - zero], a * 3); rgb.set(colour ? [R[i] * s, G[i] * s, B[i] * s] : [grey(I[i]) * .98, grey(I[i]), grey(I[i]) * 1.02], a * 3); kind[a] = C[i]; }
  const scans = [...new Set(tiles.map(t => t.scan))];
  const info = {
    format: 'openstreet3d-block', version: 1, id: `${lat.toFixed(5)},${lon.toFixed(5)}`, name: '', origin: [lon, lat], ground_elevation: +zero.toFixed(2), radius, points: m, kind: 'street',
    captured: scans.map(s => s.split('/')[2] ?? s).join(', '), source: `OpenStreet3D street scan LiDAR, ${scans.join(', ')}${colour ? '' : ', shaded by laser intensity (no colour in these tiles)'}`, license: 'CC-BY-NC-4.0', credit: 'OpenStreet3D, built by Cyvl and contributors',
    files: tiles.map(t => t.copc), bytes_read: got.bytes, seconds: +((performance.now() - started) / 1000).toFixed(2) };
  return { xyz, rgb, kind, info, color: Promise.resolve(false) };
}
export { NoScan };
