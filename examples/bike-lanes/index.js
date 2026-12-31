// Fit a bike lane on any US street, and find out if it fits between the curbs.
// The street's direction comes from our street photos where we have them (the way the car drove), else from the gap between buildings.
// Its width comes from the curbs in the LiDAR, else from the building faces, else a guess. Either way the width is a slider you can change.
// On Elm Street in Davis Square, examples/design does the same on the full 3D model, with the real curbs.
import { openStreet } from 'https://openstreet3d.org/lib/openstreet3d.js';

const street = await openStreet(document.querySelector('canvas'), { pitch: .75, ceiling: 12 });
const { THREE, scene, block } = street, grid = street.grid(), say = document.querySelector('output'), rad = Math.PI / 180, feet = m => Math.round(m * 3.28084);
const [lon, lat] = block.info.origin, photos = await fetch(`https://openstreet3d.org/v1/photos?at=${lat},${lon}&radius=50&limit=200`).then(r => r.ok ? r.json() : {}, () => ({}));

// 1. Direction. A photo's heading is the way the car drove, so the most common heading, either way, is the street. Side streets fall out.
const axial = h => ((h % 180) + 180) % 180, apart = (a, b) => Math.abs((((a - b) % 180) + 270) % 180 - 90), shots = photos.photos ?? [];
let bearing = 0, lanes = null, how;
if (shots.length >= 6) {
  let most = 0; for (let a = 0; a < 180; a++) { const k = shots.filter(p => apart(axial(p.heading), a) < 12).length; if (k > most) { most = k; bearing = a; } }
  const keep = shots.filter(p => apart(axial(p.heading), bearing) < 20), sum = f => keep.reduce((s, p) => s + f(2 * p.heading * rad), 0);
  bearing = axial(Math.atan2(sum(Math.sin), sum(Math.cos)) / 2 / rad);
  // Where the car drove, across the street: the lanes are somewhere in there.
  const off = keep.map(p => { const [x, y] = block.toLocal(p.lon, p.lat); return x * Math.cos(bearing * rad) - y * Math.sin(bearing * rad); }).sort((a, b) => a - b), mid = off[off.length >> 1], on = off.filter(o => Math.abs(o - mid) < 12);
  lanes = [on[0], on.at(-1)]; how = `the direction from ${keep.length} of our street photos`;
} else {
  let least = Infinity;                                                          // no photos: look for the longest gap between buildings
  for (let a = 0; a < 180; a += 2) { const u = [Math.sin(a * rad), Math.cos(a * rad)]; let hit = 0, all = 0;
    for (let t = -grid.R * .85; t <= grid.R * .85; t++) for (let s = -4; s <= 4; s += 2) { const c = grid.at(t * u[0] + s * u[1], t * u[1] - s * u[0]); if (c >= 0) { all++; if (grid.top[c] - grid.ground[c] > 2.5) hit++; } }
    if (hit / all < least) { least = hit / all; bearing = a; } }
  how = 'the direction from the gap between buildings';
}
const u = [Math.sin(bearing * rad), Math.cos(bearing * rad)], v = [u[1], -u[0]], to = (t, s) => [t * u[0] + s * v[0], t * u[1] + s * v[1]];   // t along the street, s across it

// 2. Width. Cut the ground across the street, 40 m long in 25 cm steps. A curb is a step up of 6 cm or more that stays up.
const step = .25, W = 35, m = 2 * W / step, bins = Array.from({ length: m }, () => []), roof = new Uint16Array(m), { xyz, kind } = block;
for (let i = 0; i < kind.length; i++) { const x = xyz[i * 3], y = xyz[i * 3 + 1]; if (Math.abs(x * u[0] + y * u[1]) > 20) continue; const k = Math.floor((x * v[0] + y * v[1] + W) / step); if (k < 0 || k >= m) continue; if (kind[i] === 2) bins[k].push(xyz[i * 3 + 2]); else if (kind[i] === 6 || kind[i] === 16) roof[k]++; }
const mid = a => (a = a.filter(x => x === x)).length ? a.sort((p, q) => p - q)[a.length >> 1] : NaN, z = bins.map(a => a.length > 3 ? mid(a) : NaN), S = k => (k + .5) * step - W, K = s => Math.floor((s + W) / step);
const middle = lanes ? (lanes[0] + lanes[1]) / 2 : 0;
function side(dir) {
  let face = null; for (let k = K(middle); k > 0 && k < m - 1; k += dir) if (roof[k] > 20 && roof[k + dir] > 20) { face = k; break; }
  const from = K(lanes ? lanes[dir < 0 ? 0 : 1] + .9 * dir : 2.5 * dir), end = (face ?? from + dir * 60) - dir * 8; let curb = null, most = .06;
  for (let k = from; (end - k) * dir > 0; k += dir) {
    const before = mid([0, 1, 2, 3].map(j => z[k - j * dir])), after = mid([1, 2, 3, 4].map(j => z[k + j * dir])), beyond = mid([...Array(8)].map((_, j) => (end + 8 * dir - k) * dir > 4 + j ? z[k + (4 + j) * dir] : NaN));
    if (after - before > most && !(beyond < before + .05)) { most = after - before; curb = S(k) + step / 2 * dir; }
  }
  if (curb !== null) return [curb, 'curb'];
  if (face !== null && Math.abs(S(face) - middle) < 25) return [S(face) - dir * 3.5, 'face'];    // a building, less an 11 ft sidewalk
  return null;
}
const a = side(-1), b = side(1), center = a && b ? (a[0] + b[0]) / 2 : middle, found = a && b ? b[0] - a[0] : a ? 2 * (middle - a[0]) : b ? 2 * (b[0] - middle) : 0;
const what = { curb: 'the curb in the LiDAR', face: 'the building face, less an 11 ft sidewalk' }, source = a && b ? (a[1] !== b[1] ? 'a curb on one side and a building face on the other' : a[1] === 'curb' ? 'the curbs in the LiDAR' : 'the building faces, less 11 ft sidewalks') : `${what[(a || b)?.[1]]}, mirrored to the other side`;
let width = found > 5 && found < 35 ? found : 12.2, guessed = !(found > 5 && found < 35), set = false;

// 3. The plan, drawn on the ground. Lanes are laid out from the left curb, looking along the street.
const plan = { bike: 1, lanes: Math.max(1, Math.min(4, Math.floor((width - 5.3) / 3.35))), parking: 1 }, drawn = new THREE.Group(), L = 26; scene.add(drawn);
function band(s0, s1, color, up = .08, t0 = -L, t1 = L) {
  const pos = []; for (let t = t0; t <= t1 + .01; t += 1) for (const s of [s0, s1]) { const [x, y] = to(t, center + s); pos.push(x, y, grid.height(x, y) + up); }
  const idx = []; for (let i = 0; i < pos.length / 6 - 1; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  drawn.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: .92, depthTest: false })));
}
function label(text, s) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 512; c.height = 96; g.font = '600 40px "Instrument Sans", system-ui, sans-serif'; const w = g.measureText(text).width + 36;
  g.fillStyle = 'rgba(20,22,26,.82)'; g.beginPath(); g.roundRect((512 - w) / 2, 14, w, 68, 34); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(text, 256, 62);
  const [x, y] = to(-6, center + s), sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false })); sprite.position.set(x, y, grid.height(x, y) + 1.4); sprite.scale.set(10, 1.9, 1); sprite.renderOrder = 9; drawn.add(sprite);
}
let edges = [];
function draw() {
  drawn.clear(); const parts = [];
  if (plan.parking === 2) parts.push(['Parking', 2.4]);
  if (plan.bike) parts.push(['Bike lane', 2], ['Buffer', .9]);
  for (let i = 0; i < plan.lanes; i++) parts.push(['Travel lane', 3.35]);
  if (plan.bike === 2) parts.push(['Buffer', .9], ['Bike lane', 2]);
  if (plan.parking) parts.push(['Parking', 2.4]);
  const used = parts.reduce((s, p) => s + p[1], 0), spare = width - used, left = -width / 2, colors = { 'Bike lane': 0x33f2ad, Buffer: 0xffffff, 'Travel lane': 0x45474a, Parking: 0x8a8d93 };
  band(left - .15, left, 0xffd23f); band(-left, -left + .15, 0xffd23f); edges = [left, -left];
  let d = left; for (const [name, w] of parts) { if (d + w > -left + .01) break; band(d + .06, d + w - .06, colors[name], name === 'Buffer' ? .09 : .08); if (w > 1.5) label(`${name} ${feet(w)} ft`, d + w / 2); d += w; edges.push(d); }
  if (spare > .4) { band(d + .06, -left - .06, 0xb8b2a8); label(`Wider sidewalk ${feet(spare)} ft`, d + spare / 2); }
  say.textContent = (spare > -.01 ? `It fits in ${feet(width)} ft${spare > .4 ? `, with ${feet(spare)} ft for a wider sidewalk` : ''}.` : `It does not fit. You need ${feet(used)} ft and the street has ${feet(width)}.`)
    + ` Curb to curb ${set ? 'is yours' : guessed ? 'is a guess: the LiDAR shows no curbs or buildings here' : `comes from ${source}`}, ${how}. Drag the slider if it's off.`;
}

const actions = document.querySelector('.actions'), add = (name, press) => { const b = actions.appendChild(document.createElement('button')); b.className = 'btn small line'; const show = () => { b.textContent = name(); }; b.onclick = () => { press(); show(); draw(); }; show(); };
add(() => `Bike lane: ${['none', 'one side', 'both sides'][+plan.bike]}`, () => { plan.bike = (plan.bike + 1) % 3; });
add(() => `Parking: ${['none', 'one side', 'both sides'][plan.parking]}`, () => { plan.parking = (plan.parking + 1) % 3; });
add(() => `Travel lanes: ${plan.lanes}`, () => { plan.lanes = plan.lanes % 4 + 1; });
const slider = Object.assign(actions.appendChild(document.createElement('input')), { type: 'range', min: 20, max: 110, value: feet(width), title: 'Curb to curb, in feet' });
slider.oninput = () => { width = slider.value / 3.28084; set = true; draw(); };
const file = actions.appendChild(document.createElement('button')); file.className = 'btn small line'; file.textContent = 'Save for CAD';
file.onclick = () => {   // DXF, in metres: x along the street, y across it
  const rows = edges.flatMap((s, i) => ['0', 'LINE', '8', i < 2 ? 'CURB' : 'STRIPE', '10', -L, '20', s.toFixed(3), '11', L, '21', s.toFixed(3)]);
  const text = ['0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', '6', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES', ...rows, '0', 'ENDSEC', '0', 'EOF'].join('\n');
  Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text])), download: 'street-design.dxf' }).click();
};
street.controls.target.set(...to(0, center), 1); street.place(62, .95, -bearing * rad + .5);
draw();
