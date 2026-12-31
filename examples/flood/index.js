// Make it rain and watch where water collects, or raise a river or the sea and see what it reaches.
// Rain: water only ever flows to a lower neighbor. Water level: every cell lower than the level and connected to the water fills.
import { openStreet } from 'https://openstreet3d.org/lib/openstreet3d.js';

const street = await openStreet(document.querySelector('canvas'), { distance: 95, pitch: .7, yaw: 2.6 });
const { THREE, scene, block } = street, say = document.querySelector('output'), { n, cell, R, ground, top, seen, blocked, center, at } = street.grid(1), N = n * n, ft = m => (m * 3.28084).toFixed(1);
const inside = Uint8Array.from(ground, (_, c) => { const [x, y] = center(c); return x * x + y * y < R * R * .9 ? 1 : 0; });
const water = new Float32Array(N), open = Uint8Array.from(ground, (_, c) => !blocked[c] && inside[c] ? 1 : 0), near = c => [c - 1, c + 1, c - n, c + n];

// Open water. LiDAR gets no returns off water, so a big patch with no points at all, or with points the survey marked as water (class 9), is a river, pond or sea.
// It only counts if the ground around it is low. Its cells have no ground height, so they get the height of the low edge of the bank.
const wet = new Uint8Array(N), river = new Uint8Array(N), land = []; let lowest = -1;
for (let i = 0; i < block.kind.length; i++) if (block.kind[i] === 9) { const c = at(block.xyz[i * 3], block.xyz[i * 3 + 1]); if (c >= 0) wet[c] = 1; }
for (let c = 0; c < N; c++) { if (inside[c] && top[c] === -Infinity) wet[c] = 1; if (inside[c] && seen[c] && !wet[c]) { land.push(ground[c]); if (lowest < 0 || ground[c] < ground[lowest]) lowest = c; } }
const pct = (a, p) => a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))], low = pct(land, .25), done = new Uint8Array(N), banks = [];
for (let c = 0; c < N; c++) {
  if (!wet[c] || done[c]) continue;
  const patch = [c], bank = []; done[c] = 1;
  for (let i = 0; i < patch.length; i++) for (const d of near(patch[i])) { if (d < 0 || d >= N || done[d]) continue; if (wet[d]) { done[d] = 1; patch.push(d); } else if (seen[d]) bank.push(ground[d]); }
  if (patch.length * cell * cell < 200 || !bank.length || pct(bank, .5) > low) continue;
  for (const d of patch) river[d] = 1; banks.push(...bank);
}
const lake = banks.length > 0, base = lake ? pct(banks, .1) : ground[lowest], from = lake ? 'the water surface' : 'the lowest ground';
for (let c = 0; c < N; c++) if (river[c]) { ground[c] = base; open[c] = 0; }   // rain that reaches the water is gone

// One sheet of water that sits on the ground and only shows where it is deep enough.
const pos = new Float32Array(N * 3), deep = new Float32Array(N), faces = [];
for (let c = 0; c < N; c++) { const [x, y] = center(c); pos.set([x, y, ground[c]], c * 3); if (c % n < n - 1 && c < n * (n - 1)) faces.push(c, c + 1, c + n + 1, c, c + n + 1, c + n); }
const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.BufferAttribute(pos, 3)); shape.setAttribute('deep', new THREE.BufferAttribute(deep, 1)); shape.setIndex(faces);
const sheet = new THREE.Mesh(shape, new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
  vertexShader: 'attribute float deep;varying float d;varying vec3 p;void main(){d=deep;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying float d;varying vec3 p;void main(){float a=smoothstep(.015,.10,d);if(a<.02)discard;gl_FragColor=vec4(mix(vec3(.33,.62,.86),vec3(.04,.22,.52),smoothstep(.03,.5,d)),a*.86);}' }));
sheet.frustumCulled = false; scene.add(sheet);

// Water level: fill outward from the water, or from the lowest ground, through every open cell below the level. Buildings stop it.
const filled = new Float32Array(N);
function fill(level) {
  const surface = base + level, todo = lake ? [...river.keys()].filter(c => river[c]) : [lowest], shut = new Uint8Array(N); let under = 0, most = 0;
  filled.fill(0); for (const c of todo) shut[c] = 1;
  for (let i = 0; i < todo.length; i++) {
    const c = todo[i]; filled[c] = Math.max(surface - ground[c], .02); if (!river[c]) { under++; most = Math.max(most, surface - ground[c]); }
    for (const d of near(c)) if (d >= 0 && d < N && !shut[d] && inside[d] && !blocked[d] && ground[d] < surface) { shut[d] = 1; todo.push(d); }
  }
  say.textContent = `Water level ${ft(level)} ft above ${from}: ${Math.round(under * cell * cell).toLocaleString()} m² of land under water, ${ft(most)} ft at the deepest. Heights are from ${from}, not sea level.`;
}

// Pick the mode from the place: with open water here, start with the water level. Anywhere else, rain.
let mode = lake ? 'level' : 'rain', fallen = 0, storm = 4;                                  // inches so far, and inches in the storm
const actions = document.querySelector('.actions'), button = (text, f) => Object.assign(actions.appendChild(document.createElement('button')), { className: 'btn small line', textContent: text, onclick: f });
const again = button('Rain again', () => { water.fill(0); fallen = 0; });
const swap = button('', () => { mode = mode === 'rain' ? 'level' : 'rain'; show(); });
const slider = Object.assign(actions.appendChild(document.createElement('input')), { type: 'range', min: 0, max: 6, step: .1, value: 1.5, title: `Water level, in metres above ${from}` });
slider.oninput = () => fill(+slider.value);
function show() { swap.textContent = mode === 'rain' ? 'Raise the water level' : 'Make it rain'; slider.hidden = mode === 'rain'; again.hidden = mode !== 'rain'; water.fill(0); fallen = 0; if (mode === 'level') fill(+slider.value); }
show();

function flow() {
  if (fallen < storm) { fallen += .02; for (let c = 0; c < N; c++) if (open[c]) water[c] += .02 * .0254; }
  for (let c = n; c < N - n; c++) {
    if (water[c] < 1e-5) continue;
    if (!open[c]) { water[c] = 0; continue; }                       // water leaves at the edge of the block, and into the river
    const level = ground[c] + water[c]; let low = c, best = level;
    for (const d of [c - 1, c + 1, c - n, c + n, c - n - 1, c - n + 1, c + n - 1, c + n + 1]) if (!blocked[d] && ground[d] + water[d] < best) { best = ground[d] + water[d]; low = d; }
    if (low !== c) { const m = Math.min(water[c], (level - best) / 2); water[c] -= m; water[low] += m; }
  }
}

let shown = 0;
street.onFrame((dt, t) => {
  if (mode === 'rain') for (let i = 0; i < 3; i++) flow();
  const puddles = [];
  for (let c = 0; c < N; c++) {
    deep[c] += ((mode === 'level' ? filled[c] : river[c] ? .3 : water[c]) - deep[c]) * .2; pos[c * 3 + 2] = ground[c] + deep[c] + .04;
    if (open[c] && deep[c] > .03) puddles.push(deep[c]);
  }
  shape.attributes.position.needsUpdate = shape.attributes.deep.needsUpdate = true;
  if (mode === 'rain' && t - shown > .25) { shown = t; puddles.sort((a, b) => a - b); say.textContent = `${fallen.toFixed(1)} in of rain. A typical puddle is ${((puddles[puddles.length >> 1] || 0) * 39.37).toFixed(0)} in deep. No storm drains in this sketch.`; }
});
