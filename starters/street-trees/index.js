// Find the street trees in the LiDAR, count them, and check which ones OpenStreetMap already knows about.
import { openStreet } from 'https://openstreet3d.org/lib/openstreet3d.js';

const say = document.querySelector('output');
const street = await openStreet(document.querySelector('canvas'), { at: 'davis-square', distance: 110, pitch: .9, yaw: 2.6, onProgress: p => { say.textContent = `Loading Davis Square, ${Math.round(p * 100)}%`; } });
const { THREE, scene, block } = street, ground = street.grid(), { xyz, kind } = block, R = block.info.radius;

// 1. From OpenStreetMap: buildings, mapped trees and roads around the block. One request, no key.
say.textContent = 'Asking OpenStreetMap for trees, buildings and roads';
const [w, s] = block.toLonLat(-R, -R), [e, n] = block.toLonLat(R, R), box = `${s},${w},${n},${e}`;
const osm = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', signal: AbortSignal.timeout(30000), body: new URLSearchParams({ data: `[out:json][timeout:25];(way[building](${box});node[natural=tree](${box});way[highway~"^(primary|secondary|tertiary|residential|unclassified|service|busway)$"](${box}););out geom;` }) })
  .then(r => r.ok ? r.json() : null).then(j => j?.remark ? null : j).catch(() => null);   // a remark means it ran out of time
const local = p => block.toLocal(p.lon, p.lat), els = osm?.elements ?? [];
const buildings = els.filter(x => x.tags?.building).map(x => x.geometry.map(local)), roads = els.filter(x => x.tags?.highway).map(x => x.geometry.map(local));
const mapped = els.filter(x => x.type === 'node').map(local);

// 2. From the LiDAR: a 1 metre grid of how tall things are. Roofs (kinds 6 and 16) and building outlines are not trees.
const C = 1, N = Math.ceil(2 * R / C), cellOf = (x, y) => { const i = Math.floor((x + R) / C), j = Math.floor((y + R) / C); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };
const high = new Uint16Array(N * N), low = new Uint16Array(N * N), top = new Float32Array(N * N), roof = new Uint8Array(N * N);
for (let p = 0; p < block.count; p++) {
  const x = xyz[p * 3], y = xyz[p * 3 + 1], c = cellOf(x, y); if (c < 0) continue;
  if (kind[p] === 6 || kind[p] === 16) { roof[c] = 1; continue; } if (kind[p] !== 1) continue;
  const h = xyz[p * 3 + 2] - ground.height(x, y);
  if (h > 3.5 && h < 25) { high[c]++; top[c] = Math.max(top[c], h); } else if (h > .5 && h < 2.5) low[c]++;
}
const inside = (x, y, ring) => { let yes = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) yes = !yes; } return yes; };
const near = (c, r, test) => { const i = c % N, j = Math.floor(c / N); for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const q = (j + b) * N + i + a; if (i + a >= 0 && i + a < N && j + b >= 0 && j + b < N && test(q)) return true; } return false; };
const centre = c => [(c % N + .5) * C - R, (Math.floor(c / N) + .5) * C - R];
// A crown: plenty of points up high, an open sidewalk under it, and no roof or building there.
const crown = Uint8Array.from(high, (v, c) => v >= 8 && low[c] < v * .25 && !near(c, 2, q => roof[q]) && !buildings.some(b => inside(...centre(c), b)) ? 1 : 0);
// Smooth the crown heights a little, then each tree is the highest spot of a crown at least 8 square metres big.
const count = (c, r, test) => { let k = 0; const i = c % N, j = Math.floor(c / N); for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (i + a >= 0 && i + a < N && j + b >= 0 && j + b < N && test((j + b) * N + i + a)) k++; return k; };
const smooth = Float32Array.from(top, (v, c) => crown[c] ? (v * 2 + [1, -1, N, -N].reduce((t, d) => t + (crown[c + d] ? top[c + d] : 0), 0)) / 6 : 0);
const PEAK = 2, trees = [];                                                     // metres: no higher crown spot this close
for (let c = 0; c < N * N; c++) if (crown[c] && smooth[c] > 4 && count(c, 2, q => crown[q]) >= 8 && !near(c, PEAK, q => q !== c && (smooth[q] > smooth[c] || smooth[q] === smooth[c] && q < c))) trees.push([...centre(c), top[c]]);

// 3. Street trees are near a road. Then see which of them are on the map.
const toLine = ([x, y], [a, b], [c, d]) => { const l = (c - a) ** 2 + (d - b) ** 2, t = l ? Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / l)) : 0; return Math.hypot(x - a - t * (c - a), y - b - t * (d - b)); };
const byRoad = p => !roads.length || roads.some(r => r.some((q, i) => i && toLine(p, r[i - 1], q) < 12));
const street3 = trees.filter(byRoad), onMap = p => mapped.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 4);
const known = street3.filter(onMap), missing = street3.filter(p => !onMap(p));
const here = mapped.filter(q => Math.hypot(...q) < R), seen = here.filter(q => trees.some(p => Math.hypot(p[0] - q[0], p[1] - q[1]) < 4)).length;

// Draw it: crown points green, a pin on each tree. Green pins are on OpenStreetMap, orange ones are not.
await block.color;
street.paint((i, x, y) => { const c = cellOf(x, y); return c >= 0 && crown[c] && kind[i] === 1 && xyz[i * 3 + 2] - ground.height(x, y) > 2.5 ? [70, 190, 80] : null; });
for (const [list, color] of [[known, 0x23a455], [missing, 0xff8a1f]]) for (const [x, y, h] of list) {
  const z = ground.height(x, y) + h + 1.5, pin = new THREE.Mesh(new THREE.SphereGeometry(.9, 20, 14), new THREE.MeshBasicMaterial({ color, depthTest: false }));
  pin.position.set(x, y, z); pin.renderOrder = 9; scene.add(pin);                // just above the crown
}
say.textContent = osm ? `${street3.length} street trees in the LiDAR. ${known.length} are on OpenStreetMap (green) and ${missing.length} are not (orange). OpenStreetMap has ${here.length} trees in this circle, and the LiDAR found ${seen} of them.`
  : `${trees.length} trees in the LiDAR. OpenStreetMap did not answer, so roofs may be counted too and nothing is checked against the map.`;
