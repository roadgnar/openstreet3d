// Street LiDAR from OpenStreet3D's own scans: storefronts, curbs and signs, seen from the street, in colour where the tile has it.
// The API at /v1/lidar lists the tiles that cover a spot. A tile with a "potree" link has a Potree 2.0 octree beside it:
// metadata.json, hierarchy.bin (which box holds what) and octree.bin (the points, one Brotli-packed block per box).
// Only the boxes near the spot are downloaded, with range requests, finer near the spot and coarser further out.
// The data is CC BY-NC 4.0: free for research, teaching and personal projects.

const API = 'https://openstreet3d.org/v1/lidar', RAD = Math.PI / 180;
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

// The tiles near a spot that a page can stream. `potree` reads one Potree 2.0 folder of your own instead.
export async function scanTiles(lat, lon, radius, { potree, epsg } = {}) {
  if (potree) return [{ potree: potree.replace(/\/?$/, '/'), epsg: epsg ?? zoneOf(lat, lon), scan: 'your files', id: potree.replace(/\/$/, '').split('/').pop() }];
  const r = await fetch(`${API}?at=${lat},${lon}&radius=${Math.min(500, Math.max(1, Math.round(radius)))}`);
  if (!r.ok) throw new NoScan(`The scan LiDAR list answered ${r.status}.`);
  const { tiles = [] } = await r.json();
  if (!tiles.length) throw new NoScan('No street scan covers this spot yet.');
  const ready = tiles.filter(t => t.potree && /^326|^327/.test(String(t.epsg)));
  if (!ready.length) throw new NoScan('The street scan here is not in a form a page can stream yet.');
  return ready.slice(0, 6);
}

// One range of a file, as bytes. Counts what it fetched in `got.bytes`.
async function range(url, from, size, got) {
  const r = await fetch(url, { headers: { Range: `bytes=${from}-${from + size - 1}` } });
  if (r.status !== 206) throw Error(r.status === 200 ? `${url} does not answer range requests, so it can't be streamed.` : `${r.status} from ${url}`);
  const b = new Uint8Array(await r.arrayBuffer()); got.bytes += b.length; return b;
}

// Many ranges of one file, in fewer requests: ranges less than `gap` bytes apart are read as one, wasting at most that
// much between them. The file host lets one address make only so many requests, and a box is often a few kilobytes.
async function ranges(url, parts, gap, got, each) {
  parts = [...parts].sort((p, q) => p.from - q.from); const runs = [];
  for (const p of parts) { const run = runs.at(-1); if (run && p.from - run.end <= gap) { run.parts.push(p); run.end = Math.max(run.end, p.from + p.size); } else runs.push({ from: p.from, end: p.from + p.size, parts: [p] }); }
  got.requests = (got.requests || 0) + runs.length;
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let run; (run = runs.shift());) { const b = await range(url, run.from, run.end - run.from, got); for (const p of run.parts) await each(p, b.subarray(p.from - run.from, p.from - run.from + p.size)); }
  }));
}

// A whole file. hierarchy.bin is about 1 KB for each MB of points: one request is cheaper than many.
async function whole(url, got) {
  const r = await fetch(url); if (!r.ok) throw Error(`${r.status} from ${url}`);
  const b = new Uint8Array(await r.arrayBuffer()); got.bytes += b.length; got.requests = (got.requests || 0) + 1; return b;
}

// Brotli. The browser's own decoder where it has one, which can stop once it has the first `need` bytes. If not, a JavaScript one.
let js;
const native = (() => { try { new DecompressionStream('brotli'); return true; } catch { return false; } })();
async function unbrotli(bytes, need) {
  if (native) {
    const out = new Uint8Array(need), reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('brotli')).getReader(); let have = 0;
    while (have < need) { const { done, value } = await reader.read(); if (done) break; out.set(value.subarray(0, need - have), have); have += value.length; }
    reader.cancel().catch(() => {});
    if (have < need) throw Error('A LiDAR box unpacked short.');
    return out;
  }
  js ??= import('./vendor/brotli-decode.js');
  const out = (await js).BrotliDecode(new Int8Array(bytes.buffer, bytes.byteOffset, bytes.length));
  return new Uint8Array(out.buffer, out.byteOffset, out.length);
}

// A tile's metadata.json, and the root of its octree, still to be read from hierarchy.bin.
async function open(base, got) {
  const r = await fetch(`${base}metadata.json`); if (!r.ok) throw Error(`${r.status} from ${base}metadata.json`);
  const text = await r.text(), meta = JSON.parse(text); got.bytes += text.length;
  if (meta.version !== '2.0' || meta.encoding !== 'BROTLI') throw Error(`${base} is Potree ${meta.version} with ${meta.encoding} encoding. This reads Potree 2.0 with BROTLI.`);
  // In a BROTLI block, each attribute comes for every point before the next one starts. Position is 16 bytes, a Morton code,
  // and rgb 8; the rest are as metadata.json says. Where each attribute starts, in bytes per point:
  const at = {}; let per = 0;
  for (const a of meta.attributes) { at[a.name] = per; per += a.name === 'position' ? 16 : a.name === 'rgb' ? 8 : a.size; }
  for (const need of ['position', 'intensity', 'classification']) if (!(need in at)) throw Error(`${base} has no ${need}.`);
  const rgb = meta.attributes.find(a => a.name === 'rgb'), colour = !!rgb && rgb.max.some(v => v > 0);   // every tile so far has rgb 0 throughout
  const read = Math.max(...['position', 'intensity', 'classification', ...(colour ? ['rgb'] : [])].map(n => at[n] + (n === 'position' ? 16 : n === 'rgb' ? 8 : meta.attributes.find(a => a.name === n).size)));
  const { min, max } = meta.boundingBox;
  return { base, meta, at, read, colour, root: { level: 0, min, max, type: 2, hat: 0, hsize: meta.hierarchy.firstChunkSize, children: [] } };
}

// A box's eight children split it in half on x (bit 4), y (bit 2) and z (bit 1).
const child = (n, i) => {
  const half = [0, 1, 2].map(k => (n.max[k] - n.min[k]) / 2), bit = [4, 2, 1].map(b => (i & b) ? 1 : 0), min = n.min.map((v, k) => v + bit[k] * half[k]);
  return { level: n.level + 1, min, max: min.map((v, k) => v + half[k]), children: [] };
};

// One chunk of hierarchy.bin: 22 bytes for each box, in breadth-first order from `first`. Type 2 is a proxy: its
// offset and size say where the next chunk is, read only if the box is wanted.
function hierarchy(first, b) {
  const v = new DataView(b.buffer, b.byteOffset, b.length), nodes = [first];
  for (let i = 0, k = 1; i < b.length / 22; i++) {
    const n = nodes[i], o = i * 22, type = v.getUint8(o), mask = v.getUint8(o + 1), count = v.getUint32(o + 2, true), at = Number(v.getBigInt64(o + 6, true)), size = Number(v.getBigInt64(o + 14, true));
    if (n.type !== 2 && type === 2) Object.assign(n, { hat: at, hsize: size, count });
    else Object.assign(n, { at, size, count: size ? count : 0 });
    n.type = type;
    if (type === 2) continue;
    for (let c = 0; c < 8; c++) if (mask & 1 << c) { const ch = child(n, c); n.children.push(ch); nodes[k++] = ch; }
  }
}

// Boxes to read: those that touch the circle, nearest and biggest first, as Potree does on screen, until about `max` points.
async function boxes(tile, cx, cy, r, max, got) {
  const away = n => Math.hypot(Math.max(n.min[0] - cx, 0, cx - n.max[0]), Math.max(n.min[1] - cy, 0, cy - n.max[1]));
  const weigh = n => { n.away = away(n); n.weight = (n.max[0] - n.min[0]) / (n.away + 4); return n.away < r; };
  // About how much of a box is inside the circle, from an 8 by 8 grid of spots in it.
  const share = n => { let k = 0; for (let i = .5; i < 8; i++) for (let j = .5; j < 8; j++) { const x = n.min[0] + (n.max[0] - n.min[0]) * i / 8 - cx, y = n.min[1] + (n.max[1] - n.min[1]) * j / 8 - cy; if (x * x + y * y < r * r) k++; } return Math.max(k, 1) / 64; };
  const queue = [tile.root], picked = []; let points = 0; weigh(tile.root);
  while (queue.length && points < max) {
    queue.sort((p, q) => q.weight - p.weight);
    // Read the hierarchy of every waiting proxy at once: one round trip, not one each.
    const proxies = queue.filter(n => n.type === 2);
    if (proxies.length) { tile.hierarchy ??= await whole(`${tile.base}hierarchy.bin`, got); for (const n of proxies) hierarchy(n, tile.hierarchy.subarray(n.hat, n.hat + n.hsize)); continue; }
    const n = queue.shift();
    if (n.count > 0) { picked.push(n); points += n.count * share(n); }
    for (const c of n.children) if (weigh(c)) queue.push(c);
  }
  return picked;
}

// Potree packs x, y and z into one 128-bit Morton code. This undoes it, as Potree's own BROTLI decoder does.
const dealign = x => {
  x = ((x & 0b001000001000001000001000) >> 2) | (x & 0b000001000001000001000001);
  x = ((x & 0b000011000000000011000000) >> 4) | (x & 0b000000000011000000000011);
  x = ((x & 0b000000001111000000000000) >> 8) | (x & 0b000000000000000000001111);
  return x & 0xffff;
};
function unmorton(v, o, out) {
  const m0 = v.getUint32(o + 4, true), m1 = v.getUint32(o, true), m2 = v.getUint32(o + 12, true), m3 = v.getUint32(o + 8, true);
  const lo = (m3 & 0xffffff) >>> 0, hi = ((m3 >>> 24) | (m2 << 8)) >>> 0, lo2 = (m1 & 0xffffff) >>> 0, hi2 = ((m1 >>> 24) | (m0 << 8)) >>> 0, big = m1 !== 0 || m2 !== 0;
  for (let k = 0; k < 3; k++) {
    let c = dealign(lo >>> k) | dealign(hi >>> k) << 8;
    if (big) c = (c | dealign(lo2 >>> k) << 16 | dealign(hi2 >>> k) << 24) >>> 0;
    out[k] = c;
  }
}
// The same for colour: 64 bits for r, g and b.
function unmorton2(v, o, out) {
  const m0 = v.getUint32(o + 4, true), m1 = v.getUint32(o, true), lo = (m1 & 0xffffff) >>> 0, hi = ((m1 >>> 24) | (m0 << 8)) >>> 0;
  for (let k = 0; k < 3; k++) out[k] = dealign(lo >>> k) | dealign(hi >>> k) << 8;
}

// Points within `radius` metres of a spot, from every streamable scan tile there. Throws if there is none.
export async function scan(lat, lon, radius = 80, { max = 1.5e6, potree, epsg, onProgress } = {}) {
  const tiles = await scanTiles(lat, lon, radius, { potree, epsg }), got = { bytes: 0 }, started = performance.now();
  const X = [], Y = [], Z = [], C = [], R = [], G = [], B = [], I = []; let wide = false, colour = false;
  const picked = await Promise.all(tiles.map(async t => {
    const tile = await open(t.potree, got), fr = frame(lat, lon, t.epsg), r = radius * fr.k;
    return { tile, fr, r, nodes: await boxes(tile, fr.e0, fr.n0, r, max / tiles.length, got) };
  }));
  const all = picked.reduce((s, t) => s + t.nodes.length, 0); let done = 0;
  if (!all) throw new NoScan('The street scan has no points within that radius.');
  const p = [0, 0, 0], col = [0, 0, 0];
  // Boxes close together in octree.bin are read together. At 2.5 million points that is about 150 requests and 45 MB.
  await Promise.all(picked.map(({ tile: { base, meta: { scale: [sx, sy, sz], offset: [ox, oy, oz] }, at, read, colour: rgb }, fr, r, nodes }) =>
    ranges(`${base}octree.bin`, nodes.map(n => ({ n, from: n.at, size: n.size })), 256e3, got, async ({ n }, bytes) => {
      const b = await unbrotli(bytes, n.count * read), v = new DataView(b.buffer, b.byteOffset, b.length);
      const pi = at.intensity * n.count, pc = at.classification * n.count, pr = rgb ? at.rgb * n.count : 0;
      for (let i = 0; i < n.count; i++) {
        unmorton(v, i * 16, p);
        const dx = p[0] * sx + ox - fr.e0, dy = p[1] * sy + oy - fr.n0;
        if (dx * dx + dy * dy > r * r) continue;
        const [x, y] = fr.toLocal(dx, dy);
        if (rgb) { unmorton2(v, pr + i * 8, col); if (col[0] > 255 || col[1] > 255 || col[2] > 255) wide = true; if (col[0] || col[1] || col[2]) colour = true; }
        X.push(x); Y.push(y); Z.push(p[2] * sz + oz); C.push(b[pc + i]); I.push(v.getUint16(pi + i * 2, true)); R.push(col[0]); G.push(col[1]); B.push(col[2]);
      }
      onProgress?.(++done / all);
    })));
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
    files: tiles.map(t => t.potree), bytes_read: got.bytes, requests: got.requests, seconds: +((performance.now() - started) / 1000).toFixed(2) };
  return { xyz, rgb, kind, info, color: Promise.resolve(false) };
}
export { NoScan };
