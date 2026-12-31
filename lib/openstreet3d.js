// OpenStreet3D for the browser. Open a real street in one line:
//
//   import { openStreet } from 'https://openstreet3d.org/lib/openstreet3d.js'
//   const street = await openStreet(document.querySelector('canvas'), { at: 'davis-square' })
//
// `at` is a published block ("davis-square") or any "latitude,longitude" in the US.
// At a "latitude,longitude", add lidar: 'scan' for our own street scans where there are any (storefronts, curbs and signs),
// and aerial LiDAR everywhere else.
// Units are metres. x points east, y points north, z points up, and 0,0 is the middle of the block.
import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';
export { THREE };
THREE.ColorManagement.enabled = false;   // colors stay exactly as measured

const HOME = new URL('..', import.meta.url).href;

// One degree of longitude and latitude in metres, at a latitude.
const degree = lat => {
  const p = lat * Math.PI / 180;
  return [111412.84 * Math.cos(p) - 93.5 * Math.cos(3 * p), 111132.954 - 559.822 * Math.cos(2 * p) + 1.175 * Math.cos(4 * p)];
};

// Read a block without drawing it. Returns points as plain typed arrays.
//   lidar   'aerial' (the default) or 'scan': street LiDAR from our own scans, streamed from Potree 2.0 octrees, or aerial if there is none
//   potree  a Potree 2.0 folder of your own (metadata.json, hierarchy.bin, octree.bin) to read instead of asking the API. Implies lidar: 'scan'
export async function loadBlock(at = 'davis-square', { radius = 80, max = Infinity, onProgress, lidar = 'aerial', potree } = {}) {
  const spot = String(at).match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (spot) {
    if (lidar === 'scan' || potree) {
      const { scan, NoScan } = await import('./scan.js');
      try { return new Block(await scan(+spot[1], +spot[2], radius, { max: Number.isFinite(max) ? max : 2.5e6, potree, onProgress })); }
      catch (e) { if (potree || !(e instanceof NoScan)) throw e; console.info(`OpenStreet3D: ${e.message} Showing aerial LiDAR instead.`); }
    }
    const { aerial } = await import('./aerial.js');
    return new Block(await aerial(+spot[1], +spot[2], radius, onProgress));
  }
  const url = /^https?:/.test(at) ? at : `${HOME}v1/blocks/${encodeURIComponent(at)}.json`;
  const got = await fetch(url);
  if (!got.ok) throw Error(`There is no block called "${at}". See ${HOME}v1/blocks.json for the list.`);
  const info = await got.json(); info.points = Math.min(info.points, max); // points are shuffled, so any first part is an even sample
  const part = info.points * info.stride, res = await fetch(new URL(info.file, got.url), part < 2e7 ? { headers: { Range: `bytes=0-${part - 1}` } } : {});
  if (!res.ok) throw Error(`Could not download ${info.file}`);
  const size = info.points * info.stride, bytes = new Uint8Array(size), read = res.body.getReader();
  for (let n = 0; ;) {
    const { done, value } = await read.read();
    if (done) break;
    bytes.set(value.subarray(0, size - n), n); n += value.length;
    if (n >= size) { read.cancel(); break; }
    onProgress?.(Math.min(1, n / size));
  }
  const view = new DataView(bytes.buffer), n = info.points;
  const xyz = new Float32Array(n * 3), rgb = new Uint8Array(n * 3), kind = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * info.stride;
    for (let k = 0; k < 3; k++) { xyz[i * 3 + k] = view.getInt16(o + k * 2, true) / 100; rgb[i * 3 + k] = bytes[o + 6 + k]; }
    kind[i] = bytes[o + 10];
  }
  return new Block({ info, xyz, rgb, kind });
}

// Street LiDAR from our own scans near a spot, falling back to aerial LiDAR. The same as loadBlock(at, { lidar: 'scan' }).
export const loadScanLidar = (at, radius = 80, options = {}) => loadBlock(at, { ...options, radius, lidar: 'scan' });

export class Block {
  constructor({ info, xyz, rgb, kind, color }) { Object.assign(this, { info, xyz, rgb, kind, color: color || Promise.resolve(false) }); }
  get count() { return this.xyz.length / 3; }

  // Longitude and latitude to metres in the block, and back.
  toLocal(lon, lat) { const [a, b] = degree(this.info.origin[1]); return [(lon - this.info.origin[0]) * a, (lat - this.info.origin[1]) * b]; }
  toLonLat(x, y) { const [a, b] = degree(this.info.origin[1]); return [this.info.origin[0] + x / a, this.info.origin[1] + y / b]; }

  // A grid of the ground and of whatever stands on it. This is what robots, water and cars use.
  //   ground  height of the ground in each cell, in metres
  //   blocked 1 where something between knee and head height is in the way
  //   top     height of the highest thing in each cell
  grid(cell = this.info.kind === 'street' ? .25 : .75) {
    if (this._grid?.cell === cell) return this._grid;
    const R = this.info.radius, n = Math.ceil(2 * R / cell), N = n * n, { xyz } = this;
    const ground = new Float32Array(N).fill(Infinity), top = new Float32Array(N).fill(-Infinity), hits = new Uint16Array(N), count = new Uint16Array(N), { kind } = this;
    const at = (x, y) => { const i = Math.floor((x + R) / cell), j = Math.floor((y + R) / cell); return i < 0 || j < 0 || i >= n || j >= n ? -1 : j * n + i; };
    // The lowest points in wider squares give a first guess that a parked car or a roof cannot lift.
    const wide = this.info.kind === 'street' ? 3 : 14, w = Math.ceil(2 * R / wide), low = new Float32Array(w * w).fill(Infinity), floor = (x, y) => Math.min(w - 1, Math.max(0, Math.floor((y + R) / wide))) * w + Math.min(w - 1, Math.max(0, Math.floor((x + R) / wide)));
    const lows = Array.from({ length: w * w }, () => []);
    for (let i = 0; i < xyz.length; i += 3) lows[floor(xyz[i], xyz[i + 1])].push(xyz[i + 2]);
    lows.forEach((a, i) => { if (a.length > 8) { a.sort((p, q) => p - q); low[i] = a[Math.floor(a.length * .04)]; } });
    spread(low, w);
    const slack = this.info.kind === 'street' ? .45 : 2.5;
    for (let i = 0; i < xyz.length; i += 3) {
      const c = at(xyz[i], xyz[i + 1]); if (c < 0) continue;
      const z = xyz[i + 2], g = low[floor(xyz[i], xyz[i + 1])];
      if (z > g - .5 && z < g + slack) ground[c] = Math.min(ground[c], z);
      top[c] = Math.max(top[c], z); count[c]++;
    }
    const seen = Uint8Array.from(ground, v => Number.isFinite(v) ? 1 : 0);
    spread(ground, n);
    const smooth = ground.slice();
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
      const c = j * n + i, a = [ground[c], ground[c - 1], ground[c + 1], ground[c - n], ground[c + n]].sort((p, q) => p - q); smooth[c] = a[2];
    }
    for (let i = 0; i < xyz.length; i += 3) {
      const c = at(xyz[i], xyz[i + 1]); if (c < 0) continue;
      const h = xyz[i + 2] - smooth[c]; if (h > .3 && h < 2.1) hits[c]++;
    }
    const need = this.info.kind === 'street' ? 3 : 1, roof = new Uint8Array(N); for (let i = 0; i < xyz.length; i += 3) if (kind[i / 3] === 16 || kind[i / 3] === 6) { const c = at(xyz[i], xyz[i + 1]); if (c >= 0) for (const d of [0, 1, -1, n, -n]) roof[c + d] = 1; }
    const blocked = Uint8Array.from(hits, (v, c) => roof[c] || v >= need || (this.info.kind !== 'street' && top[c] - smooth[c] > 2.1 && !seen[c]) ? 1 : 0);
    const height = (x, y) => { const c = at(x, y); return c < 0 ? 0 : smooth[c]; };
    return this._grid = { cell, n, R, ground: smooth, top, blocked, seen, at, height, center: c => [(c % n + .5) * cell - R, (Math.floor(c / n) + .5) * cell - R] };
  }

  // The same points as a PLY file, which Blender, CloudCompare and most 3D tools open.
  toPLY() {
    const n = this.count, head = new TextEncoder().encode(`ply\nformat binary_little_endian 1.0\ncomment ${this.info.credit}\nelement vertex ${n}\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n`);
    const out = new Uint8Array(head.length + n * 15), v = new DataView(out.buffer); out.set(head);
    for (let i = 0, o = head.length; i < n; i++, o += 15) { for (let k = 0; k < 3; k++) { v.setFloat32(o + k * 4, this.xyz[i * 3 + k], true); out[o + 12 + k] = this.rgb[i * 3 + k]; } }
    return new Blob([out], { type: 'application/octet-stream' });
  }
}

// The easiest way across a grid from one spot to another, as a list of [x, y, z].
// It keeps clear of anything blocked and would rather go around a curb than over it.
export function findPath(grid, from, to, { clearance = .45, climb = 30 } = {}) {
  const { n, cell, blocked, ground, seen, at, center } = grid, r = Math.ceil(clearance / cell), shut = new Uint8Array(n * n), near = Math.ceil(1.5 / cell);
  for (let c = 0; c < shut.length; c++) if (blocked[c]) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r) shut[c + j * n + i] = 1;
  for (let c = 0; c < shut.length; c++) if (!shut[c] && !seen[c]) { let ok = 0; for (const d of [near, -near, near * n, -near * n]) ok += seen[c + d] ? 1 : 0; if (ok < 2) shut[c] = 1; }
  const free = p => { const c = at(...p); if (c < 0) return -1; if (!shut[c]) return c; let best = -1, d = Infinity; const q = Math.ceil(9 / cell); for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) { const e = c + j * n + i, w = i * i + j * j; if (w < d && e >= 0 && e < shut.length && !shut[e]) { d = w; best = e; } } return best; };
  const a = free(from), b = free(to); if (a < 0 || b < 0) return null;
  const cost = new Float32Array(n * n).fill(Infinity), back = new Int32Array(n * n).fill(-1), heap = [[0, a]]; cost[a] = 0;
  const push = v => { let i = heap.push(v) - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= v[0]) break; heap[i] = heap[p]; i = p; } heap[i] = v; };
  const pop = () => { const top = heap[0], v = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= v[0]) break; heap[i] = heap[c]; i = c; } heap[i] = v; } return top; };
  const bx = b % n, by = Math.floor(b / n), guess = c => Math.hypot(c % n - bx, Math.floor(c / n) - by);
  let nearest = a;
  while (heap.length) {
    const c = pop()[1]; if (guess(c) < guess(nearest)) nearest = c; if (c === b) break; const x = c % n, y = Math.floor(c / n);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      if (!i && !j || x + i < 0 || y + j < 0 || x + i >= n || y + j >= n) continue; const d = c + j * n + i; if (shut[d]) continue;
      const w = cost[c] + Math.hypot(i, j) * (1 + climb * Math.abs(ground[d] - ground[c])); if (w < cost[d]) { cost[d] = w; back[d] = c; push([w + guess(d), d]); }
    }
  }
  const path = []; for (let c = back[b] < 0 ? nearest : b;   // when the spot is out of reach, stop as close as we can
    c >= 0; c = back[c]) path.push([...center(c), ground[c]]);
  path.reverse(); return path.map((p, i) => { const w = path.slice(Math.max(0, i - 3), i + 4); return [0, 1, 2].map(k => w.reduce((s, q) => s + q[k], 0) / w.length); });
}

// Fill empty cells from their neighbours.
function spread(a, n) {
  let edge = []; for (let c = 0; c < a.length; c++) if (Number.isFinite(a[c])) edge.push(c);
  if (!edge.length) return a.fill(0);
  while (edge.length) {
    const next = [];
    for (const c of edge) { const i = c % n; for (const d of [i ? c - 1 : -1, i < n - 1 ? c + 1 : -1, c - n, c + n]) if (d >= 0 && d < a.length && !Number.isFinite(a[d])) { a[d] = a[c]; next.push(d); } }
    edge = next;
  }
  return a;
}

// One smooth sheet: the ground for a street scan, or the tops of things for an aerial one.
function surface(block, u) {
  const street = block.info.kind === 'street', cell = street ? .4 : .7, R = block.info.radius, n = Math.ceil(2 * R / cell), N = n * n;
  const g = street ? block.grid(.25) : null, z = new Float32Array(N).fill(-Infinity), sum = new Float32Array(N * 3), w = new Uint16Array(N), { xyz, rgb, kind } = block;
  for (let i = 0; i < xyz.length; i += 3) {
    const a = Math.floor((xyz[i] + R) / cell), b = Math.floor((xyz[i + 1] + R) / cell); if (a < 0 || b < 0 || a >= n || b >= n) continue;
    const c = b * n + a, h = xyz[i + 2], roof = street && kind[i / 3] === 16; if (street && !roof && (z[c] > 0 || h - g.height(xyz[i], xyz[i + 1]) > .12)) continue;
    if (roof && !(z[c] > 0)) { w[c] = 0; sum.fill(0, c * 3, c * 3 + 3); }
    if (roof || !street) { if (h > z[c]) z[c] = h; } else z[c] = 0;
    sum[c * 3] += rgb[i]; sum[c * 3 + 1] += rgb[i + 1]; sum[c * 3 + 2] += rgb[i + 2]; w[c]++;
  }
  for (let c = 0; c < N; c++) if (w[c]) for (let k = 0; k < 3; k++) sum[c * 3 + k] /= w[c];
  // Close small gaps from their neighbours, and leave big ones open.
  for (let pass = 0; pass < (street ? 7 : 3); pass++) {
    const add = [];
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
      const c = j * n + i; if (w[c]) continue; let m = 0, h = 0, r = 0, q = 0, b = 0;
      for (const d of [1, -1, n, -n, n + 1, n - 1, 1 - n, -n - 1]) if (w[c + d]) { m++; h += z[c + d]; r += sum[(c + d) * 3]; q += sum[(c + d) * 3 + 1]; b += sum[(c + d) * 3 + 2]; }
      if (m >= 3) add.push([c, street && h / m < 1.5 ? 0 : h / m, r / m, q / m, b / m]);
    }
    for (const [c, h, r, q, b] of add) { w[c] = 1; z[c] = h; sum[c * 3] = r; sum[c * 3 + 1] = q; sum[c * 3 + 2] = b; }
  }
  if (street) {
    // Pull building masses back from the fronts we scanned, and give their walls the color of those fronts.
    const front = new Float32Array(N * 4);
    for (let i = 0; i < xyz.length; i += 3) { if (kind[i / 3] !== 1 || xyz[i + 2] < 1) continue; const a = Math.floor((xyz[i] + R) / cell), b = Math.floor((xyz[i + 1] + R) / cell); if (a < 0 || b < 0 || a >= n || b >= n) continue; const c = (b * n + a) * 4; front[c] += rgb[i]; front[c + 1] += rgb[i + 1]; front[c + 2] += rgb[i + 2]; front[c + 3]++; }
    for (let pass = 0; pass < 2; pass++) { const drop = []; for (let c = n + 1; c < N - n - 1; c++) if (z[c] > 1 && [1, -1, n, -n].some(d => w[c + d] && !(z[c + d] > 1))) drop.push(c); for (const c of drop) z[c] = 0; }
    for (let c = 5 * n; c < N - 5 * n; c++) if (z[c] > 1 && [1, -1, n, -n].some(d => !(z[c + d] > 1))) { let m = 0, r = 0, q = 0, b = 0; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const e = (c + j * n + i) * 4; if (front[e + 3]) { m += front[e + 3]; r += front[e]; q += front[e + 1]; b += front[e + 2]; } } if (m > 5) sum.set([r / m, q / m, b / m], c * 3); }
  }
  const pos = new Float32Array(N * 3), tint = new Uint8Array(N * 3), face = [];
  for (let j = 0, c = 0; j < n; j++) for (let i = 0; i < n; i++, c++) {
    const x = (i + .5) * cell - R, y = (j + .5) * cell - R; pos.set([x, y, (street ? z[c] > 1 ? z[c] : g.height(x, y) : w[c] ? z[c] : 0) - (street ? .03 : .15)], c * 3);
    let shade = 1; if (i && w[c] && w[c - 1]) shade = 1 - Math.min(.45, Math.max(-.12, (z[c - 1] - z[c]) * .06));
    for (let k = 0; k < 3; k++) tint[c * 3 + k] = Math.min(255, sum[c * 3 + k] * shade * .97);
    if (i < n - 1 && j < n - 1 && w[c] && w[c + 1] && w[c + n] && w[c + n + 1] && x * x + y * y < R * R * .92) face.push(c, c + 1, c + n + 1, c, c + n + 1, c + n);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('tint', new THREE.BufferAttribute(tint, 3, true)); geo.setIndex(face);
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 tint;varying vec3 c;varying float e;uniform float rise,night,R,ceiling,lift;void main(){vec3 p=position;p.z=min(p.z,ceiling)*rise;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);e=length(position.xy)/R+.04*sin(position.x*1.7)*cos(position.y*1.3);vec3 t=pow(tint,vec3(lift));c=mix(t,t*vec3(.42,.50,.68),night);}',
    fragmentShader: 'varying vec3 c;varying float e;void main(){if(e>.93)discard;gl_FragColor=vec4(c,1.);}' }));
  mesh.frustumCulled = false; mesh.name = 'surface'; return mesh;
}

// Darken a pixel when things around it are closer to the camera. This gives points the depth that light would.
const DEPTH = `varying vec2 v;uniform sampler2D tColor,tDepth;uniform vec2 px;uniform float near,far,power;
float z(vec2 p){float d=texture2D(tDepth,p).r;return d>=1.?1e5:near*far/(far-d*(far-near));}
void main(){vec4 c=texture2D(tColor,v);float a=z(v);if(a<9e4){float s=0.,l=log2(a);for(int i=0;i<8;i++){float t=float(i)*.7854;vec2 o=vec2(cos(t),sin(t))*px*(i%2==0?1.:2.);s+=clamp(l-log2(z(v+o))-.004,0.,.10);}c.rgb*=mix(.55,1.,exp(-s*power));}
gl_FragColor=c;}`;

const SKY = `varying vec3 v;uniform float night;uniform float base;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){vec3 d=normalize(v);float e=max(d.z,0.);
vec3 day=mix(vec3(.80,.89,.965),vec3(.16,.39,.74),pow(smoothstep(0.,.62,e),.62));
vec2 q=d.xy/(e+.16);float c=smoothstep(.54,.86,fbm(q*1.15+3.))*smoothstep(.02,.22,e);day=mix(day,vec3(1.),c*.78);
vec3 dusk=mix(vec3(.16,.20,.27),vec3(.02,.035,.075),pow(smoothstep(0.,.6,e),.6));dusk+=c*vec3(.035,.04,.05);
vec3 s=mix(day,dusk,night),b=mix(vec3(1.),vec3(0.),night);
gl_FragColor=vec4(mix(b,s,smoothstep(base,base+.5,d.z)),1.);}`;

// The street named in a page address: #at= first, since what follows # is not sent to the page's server, then ?at=.
// Only a block name or "latitude,longitude" is taken from the address. A full link works only when code passes it as `at`.
export function atFromAddress({ hash = '', search = '' } = {}) {
  for (const at of [new URLSearchParams(hash.slice(1)).get('at'), new URLSearchParams(search).get('at')]) {
    if (!at) continue;
    if (/^[a-z0-9-]+$/.test(at)) return at;
    const spot = at.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (spot && Math.abs(spot[1]) <= 90 && Math.abs(spot[2]) <= 180) return at;
  }
  return null;
}

// Draw a block and look around it. Everything you need to add your own things is on the object it returns.
export async function openStreet(canvas, { at, radius, max, block, spin = false, controls = true, distance, pitch = .42, yaw = -.9, target = 2, size = 1, reveal = false, solid = true, onProgress, fov = 42, shift, ceiling, lidar, potree } = {}) {
  max ??= innerWidth < 760 ? 6e5 : lidar === 'scan' || potree ? 2.5e6 : 1.5e6;
  at ??= atFromAddress(location) || canvas.dataset.at || 'davis-square';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov, 1, .1, 3000); camera.up.set(0, 0, 1);
  const night = { value: 0 };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 32), new THREE.ShaderMaterial({ uniforms: { night, base: { value: -.62 } }, vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: SKY, side: THREE.BackSide, depthWrite: false }));
  scene.add(sky, new THREE.HemisphereLight(0xffffff, 0x9a958c, 2.3)); const sun = new THREE.DirectionalLight(0xfff4e0, 1.5); sun.position.set(40, -60, 90); scene.add(sun);

  block ??= await loadBlock(at, { radius, max, onProgress, lidar, potree });
  // Views are framed for street scans. Aerial data has roofs but no fronts, so look from higher up.
  if (block.info.kind === 'aerial') {
    distance = Math.max(48, (distance ?? block.info.radius * 1.2) * 1.45); pitch = Math.max(pitch, .78);
    // Tip the view up until no roof stands between the camera and the street.
    const s = 4, m = Math.ceil(2 * block.info.radius / s), top = new Float32Array(m * m).fill(-99), { xyz } = block, cell = (x, y) => { const i = Math.floor(x / s + m / 2), j = Math.floor(y / s + m / 2); return i < 0 || j < 0 || i >= m || j >= m ? -1 : j * m + i; };
    for (let i = 0; i < xyz.length; i += 3) { const c = cell(xyz[i], xyz[i + 1]); if (c >= 0 && xyz[i + 2] > top[c]) top[c] = xyz[i + 2]; }
    const hidden = () => { for (let d = 14; d <= distance + 6; d += 2) { const c = cell(d * Math.cos(pitch) * Math.sin(yaw), -d * Math.cos(pitch) * Math.cos(yaw)); if (c >= 0 && top[c] > target + d * Math.sin(pitch) - 3) return true; } return false; };
    for (let n = 0; n < 12 && hidden(); n++) { if (pitch < 1.3) pitch = Math.min(1.3, pitch + .1); else distance *= 1.2; }
  }
  const R = block.info.radius, far = distance ?? R * 1.75, street = block.info.kind === 'street';
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(block.xyz, 3)); geo.setAttribute('tint', new THREE.BufferAttribute(block.rgb, 3, true));
  const u = { px: { value: 1 }, night, rise: { value: reveal ? 0 : 1 }, R: { value: R }, dot: { value: (street ? .125 * Math.sqrt(Math.max(1, 2.6e6 / block.count)) : .5) * size }, ceiling: { value: ceiling ?? 1e4 }, lift: { value: street ? .8 : 1.03 } };
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: false,
    vertexShader: `attribute vec3 tint;varying vec3 c;uniform float px,rise,R,dot,night,ceiling,lift;
      void main(){vec3 p=position;p.z*=rise;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;
      float r=length(position.xy)/R;float edge=smoothstep(1.,.86,r+.05*sin(position.x*3.1)*cos(position.y*2.7));
      gl_PointSize=edge<=0.02||position.z>ceiling?0.:clamp(dot*px/-m.z,1.2,14.)*mix(.35,1.,edge);
      vec3 t=pow(tint,vec3(lift));c=mix(t,t*vec3(.42,.50,.68),night);}`,
    fragmentShader: 'varying vec3 c;void main(){vec2 q=gl_PointCoord-.5;if(dot(q,q)>.25)discard;gl_FragColor=vec4(c,1.);}' }));
  points.frustumCulled = false; scene.add(points);

  // A solid surface under the points, so streets read as streets. It only covers cells next to real measurements.
  let sheet = solid ? surface(block, u) : null; if (sheet) scene.add(sheet);

  const orbit = new OrbitControls(camera, canvas); orbit.target.set(0, 0, target); orbit.enableDamping = true; orbit.dampingFactor = .08; orbit.maxPolarAngle = 1.54; orbit.minDistance = 4; orbit.maxDistance = R * 4; orbit.enabled = controls; orbit.enableZoom = controls !== 'turn'; orbit.enablePan = controls !== 'turn'; orbit.autoRotate = spin; orbit.autoRotateSpeed = .55;
  const place = (d = far, p = pitch, w = yaw) => camera.position.set(orbit.target.x + d * Math.cos(p) * Math.sin(w), orbit.target.y + d * Math.cos(p) * -Math.cos(w), orbit.target.z + d * Math.sin(p)); place();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches; if (still) { orbit.autoRotate = false; u.rise.value = 1; }

  const rt = new THREE.WebGLRenderTarget(1, 1, { samples: 0, depthTexture: new THREE.DepthTexture(1, 1) }), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), post = new THREE.Scene();
  const du = { tColor: { value: rt.texture }, tDepth: { value: rt.depthTexture }, px: { value: new THREE.Vector2() }, near: { value: camera.near }, far: { value: camera.far }, power: { value: 1.9 } };
  post.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: du, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: DEPTH, depthTest: false })));

  const jobs = new Set(); let last = 0, seen = true, started = 0, dead = false;
  const fit = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const k = Math.min(devicePixelRatio, 2); renderer.setPixelRatio(k); renderer.setSize(w, h, false); camera.aspect = w / h; if (shift) camera.setViewOffset(w, h, -shift[0] * w, -shift[1] * h, w, h); camera.updateProjectionMatrix(); rt.setSize(w * k, h * k); du.px.value.set(1 / (w * k), 1 / (h * k)); u.px.value = h * k / (2 * Math.tan(camera.fov * Math.PI / 360)); };
  new ResizeObserver(fit).observe(canvas); fit();
  const theme = () => { night.value = document.documentElement.dataset.theme === 'dark' ? 1 : 0; }; theme(); addEventListener('theme', theme);
  function frame(t) {
    if (dead) return; if (!seen) { last = 0; return; }
    const dt = last ? Math.min((t - last) / 1000, .05) : 0; last = t; started ||= t;
    if (reveal && u.rise.value < 1) { const e = Math.min(1, Math.max(0, (t - started - 700) / 2200)); u.rise.value = 1 - Math.pow(1 - e, 4); }
    if (orbit.enabled || orbit.autoRotate) orbit.update(dt);
    for (const f of jobs) f(dt, t / 1000);
    du.near.value = camera.near; du.far.value = camera.far; sky.position.copy(camera.position); renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(post, flat); requestAnimationFrame(frame);
  }
  new IntersectionObserver(([e]) => { const was = seen; seen = e.isIntersecting; if (seen && !was) requestAnimationFrame(frame); }).observe(canvas);
  requestAnimationFrame(frame);

  if (block.info.kind !== 'street') u.ceiling.value = 1e4;

  // The point on the street under the cursor, found by walking along the line of sight.
  const ray = new THREE.Raycaster();
  function pick(e) {
    const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
    const { origin: o, direction: d } = ray.ray, { xyz } = block, k = Math.tan(camera.fov * Math.PI / 360) / r.height * 2 * 5; let best = null, score = Infinity;
    for (let i = 0; i < xyz.length; i += 3) {
      if (xyz[i + 2] > u.ceiling.value) continue; const x = xyz[i] - o.x, y = xyz[i + 1] - o.y, z = xyz[i + 2] - o.z, t = x * d.x + y * d.y + z * d.z; if (t < .5) continue;
      const off = Math.sqrt(Math.max(0, x * x + y * y + z * z - t * t)) / t; if (off > k) continue;
      const s = t * (1 + off / k * .04); if (s < score) { score = s; best = i; }
    }
    return best === null ? null : new THREE.Vector3(xyz[best], xyz[best + 1], xyz[best + 2]);
  }
  // Tell a click apart from a drag.
  function onClick(f) { let a; canvas.addEventListener('pointerdown', e => { a = [e.clientX, e.clientY]; }); canvas.addEventListener('pointerup', e => { if (a && Math.hypot(e.clientX - a[0], e.clientY - a[1]) < 6) { const p = pick(e); if (p) f(p, e); } }); }
  // Recolor points in place: paint(i, x, y, z) returns [r, g, b] from 0 to 255, or nothing to keep the photo color.
  const original = block.rgb.slice();
  block.color.then(ok => { if (!ok) return; original.set(block.rgb); geo.attributes.tint.needsUpdate = true; if (sheet) { const show = sheet.visible; scene.remove(sheet); sheet.geometry.dispose(); sheet = surface(block, u); sheet.visible = show; scene.add(sheet); } });
  function paint(f) { for (let i = 0; i < block.count; i++) { const c = f?.(i, block.xyz[i * 3], block.xyz[i * 3 + 1], block.xyz[i * 3 + 2]); for (let k = 0; k < 3; k++) block.rgb[i * 3 + k] = c ? c[k] : original[i * 3 + k]; } geo.attributes.tint.needsUpdate = true; }

  return { THREE, scene, camera, renderer, controls: orbit, points, block, sky, original, get surface() { return sheet; }, grid: c => block.grid(c), onFrame: f => (jobs.add(f), () => jobs.delete(f)), onClick, pick, paint, place, close() { dead = true; renderer.dispose(); } };
}

// An empty sky and ground for data that covers a whole city. Add your own shapes with toLocal(longitude, latitude).
export async function openMap(canvas, { center: [lon, lat], distance = 3000, pitch = .8, yaw = 0 }) {
  const R = distance, flat = { info: { id: 'map', kind: 'map', origin: [lon, lat], radius: R, credit: '' }, xyz: new Float32Array(3), rgb: new Uint8Array(3), kind: new Uint8Array(1) };
  const map = await openStreet(canvas, { block: new Block(flat), solid: false, distance, pitch, yaw, target: 0 });
  map.points.visible = false; map.controls.minDistance = distance / 20; map.camera.far = distance * 12; map.camera.near = distance / 400; map.camera.updateProjectionMatrix(); map.sky.scale.setScalar(distance / 400);
  return Object.assign(map, { toLocal: (a, b) => map.block.toLocal(a, b), toLonLat: (x, y) => map.block.toLonLat(x, y) });
}
