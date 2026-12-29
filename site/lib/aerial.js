// Any US street, from the free LiDAR that the US Geological Survey flies over the country.
// Points come from the public 3DEP archive and colors from the public NAIP aerial photos.
// Both are in the public domain and are read straight from the source, so there is no server in between.
import createLazPerf from './vendor/laz-perf.js';

const RAD = Math.PI / 180, EARTH = 6378137;
const here = f => new URL(f, import.meta.url).href;
const json = async u => { const r = await fetch(u); if (!r.ok) throw Error(`${r.status} from ${u}`); return r.json(); };
let index, laz;

const inside = ([x, y], ring) => { let r = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) r = !r; } return r; };

// Which surveys cover a spot, newest first.
export async function surveys(lat, lon) {
  index ??= json(here('usgs.json'));
  return (await index).filter(s => s[3].some(ring => inside([lon, lat], ring))).map(([name, year, count]) => ({ name, year, count })).sort((a, b) => b.year - a.year);
}

export async function aerial(lat, lon, radius = 80, onProgress) {
  const found = await surveys(lat, lon);
  if (!found.length) throw Error('The US Geological Survey has no open LiDAR here yet. Try a street nearby or another city.');
  let why;
  for (const s of found.slice(0, 4)) {
    try { return await read(s, lat, lon, radius, onProgress); } catch (e) { why = e; }
  }
  throw why;
}

async function read(survey, lat, lon, radius, onProgress) {
  const base = `https://s3-us-west-2.amazonaws.com/usgs-lidar-public/${survey.name}/`, head = await json(base + 'ept.json');
  // The archive uses web map metres, which are stretched by 1 / cos(latitude).
  const k = Math.cos(lat * RAD), cx = EARTH * lon * RAD, cy = EARTH * Math.log(Math.tan(Math.PI / 4 + lat * RAD / 2)), r = radius / k;
  const [x0, y0, z0, x1] = head.bounds, side = x1 - x0, near = ([d, x, y]) => {
    const w = side / 2 ** d, a = x0 + x * w, b = y0 + y * w, dx = Math.max(a - cx, 0, cx - a - w), dy = Math.max(b - cy, 0, cy - b - w); return dx * dx + dy * dy < r * r;
  };
  // Walk down the tree, keeping only boxes that touch the circle.
  const tree = await json(base + 'ept-hierarchy/0-0-0-0.json'), nodes = []; let level = [[0, 0, 0, 0]], points = 0;
  while (level.length && nodes.length < 420) {
    const next = [];
    for (const n of level) {
      const key = n.join('-'); let c = tree[key]; if (c === undefined) continue;
      if (c === -1) { Object.assign(tree, await json(`${base}ept-hierarchy/${key}.json`)); c = tree[key]; }
      if (c > 0) { nodes.push([key, n[0]]); const w = side / 2 ** n[0]; points += c * Math.min(1, Math.PI * r * r / (w * w)); }
      for (let i = 0; i < 8; i++) { const m = [n[0] + 1, n[1] * 2 + (i & 1), n[2] * 2 + (i >> 1 & 1), n[3] * 2 + (i >> 2)]; if (near(m)) next.push(m); }
    }
    level = next; if (points > 1.1e6) break;
  }
  laz ??= createLazPerf({ locateFile: () => here('vendor/laz-perf.wasm') });
  const L = await laz, X = [], Y = [], Z = [], C = []; let done = 0; const queue = nodes.slice(), photo = aerialPhoto(cx, cy, r).catch(() => null);
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let n; (n = queue.shift());) {
      const res = await fetch(`${base}ept-data/${n[0]}.laz`); if (!res.ok) throw Error(`Could not read ${survey.name}`);
      const bytes = new Uint8Array(await res.arrayBuffer()), v = new DataView(bytes.buffer), at = L._malloc(bytes.length); L.HEAPU8.set(bytes, at);
      const file = new L.LASZip(); file.open(at, bytes.length);
      const count = file.getCount(), size = file.getPointLength(), form = file.getPointFormat() & 63, one = L._malloc(size);
      const s = [0, 1, 2].map(i => v.getFloat64(131 + i * 8, true)), o = [0, 1, 2].map(i => v.getFloat64(155 + i * 8, true));
      for (let i = 0; i < count; i++) {
        file.getPoint(one); const p = new DataView(L.HEAPU8.buffer, one, size), x = p.getInt32(0, true) * s[0] + o[0] - cx, y = p.getInt32(4, true) * s[1] + o[1] - cy;
        if (x * x + y * y > r * r) continue; const c = form >= 6 ? p.getUint8(16) : p.getUint8(15) & 31; if (c === 7 || c === 18) continue;
        X.push(x * k); Y.push(y * k); Z.push(p.getInt32(8, true) * s[2] + o[2]); C.push(c);
      }
      file.delete(); L._free(one); L._free(at); onProgress?.(++done / nodes.length);
    }
  }));
  const n = X.length; if (n < 4000) throw Error('The open LiDAR here is too thin to draw. Try another street.');
  // Shuffle, so any first part of the list is an even sample, then set the ground near zero.
  const order = Uint32Array.from({ length: n }, (_, i) => i); let seed = 7; for (let i = n - 1; i > 0; i--) { seed = (seed * 1103515245 + 12345) % 2147483648; const j = seed % (i + 1), t = order[i]; order[i] = order[j]; order[j] = t; }
  const ground = Z.filter((_, i) => C[i] === 2), sorted = Float64Array.from(ground.length > 200 ? ground : Z).sort(), zero = sorted[Math.floor(sorted.length * .5)], lo = sorted[Math.floor(sorted.length * .002)] - 3;
  const pick = order.filter(i => Z[i] > lo && Z[i] < zero + 420), m = Math.min(pick.length, 1.3e6), xyz = new Float32Array(m * 3), rgb = new Uint8Array(m * 3), kind = new Uint8Array(m);
  for (let a = 0; a < m; a++) {
    const i = pick[a], c = C[i]; xyz[a * 3] = X[i]; xyz[a * 3 + 1] = Y[i]; xyz[a * 3 + 2] = Z[i] - zero; kind[a] = c;
    rgb.set(c === 2 ? [150, 148, 144] : c >= 3 && c <= 5 ? [98, 124, 78] : [196, 184, 170], a * 3);
  }
  const info = {
    format: 'openstreet3d-block', version: 1, id: `${lat.toFixed(5)},${lon.toFixed(5)}`, name: '', origin: [lon, lat], ground_elevation: +zero.toFixed(2), radius, points: m, kind: 'aerial', captured: survey.year ? String(survey.year) : 'unknown',
    source: `US Geological Survey 3DEP LiDAR, ${survey.name}`, license: 'public-domain', credit: 'Data from the US Geological Survey and USDA' };
  // The photo server can be slow, so the shape comes first and the color follows.
  const color = photo.then(img => {
    if (!img) return false;
    for (let a = 0; a < m; a++) {
      const u = Math.min(img.width - 1, Math.max(0, Math.round((xyz[a * 3] / radius + 1) / 2 * img.width))), w = Math.min(img.height - 1, Math.max(0, Math.round((1 - xyz[a * 3 + 1] / radius) / 2 * img.height))), o = (w * img.width + u) * 4;
      for (let k = 0; k < 3; k++) rgb[a * 3 + k] = 255 * Math.pow(img.data[o + k] / 255, .7);
    }
    info.source += ', colored from NAIP aerial photos'; return true;
  });
  return { xyz, rgb, kind, info, color };
}

async function aerialPhoto(cx, cy, r) {
  const u = `https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage?bbox=${[cx - r, cy - r, cx + r, cy + r]}&bboxSR=3857&imageSR=3857&size=768,768&format=jpg&f=image`;
  const res = await fetch(u, { signal: AbortSignal.timeout(60000) }); if (!res.ok) throw 0;
  const b = await createImageBitmap(await res.blob()), c = new OffscreenCanvas(b.width, b.height), g = c.getContext('2d'); g.drawImage(b, 0, 0); return g.getImageData(0, 0, b.width, b.height);
}
