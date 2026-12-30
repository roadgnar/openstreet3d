// Cast the sun's shadows on Elm Street for any time of day, and see how much of the sidewalk is in the sun.
import { openModel } from 'https://openstreet3d.org/lib/model.js';

const say = document.querySelector('output');
const street = await openModel(document.querySelector('canvas'), { eye: [-75, 26, 20], look: [-25, 0, 0], progress: p => { say.textContent = `Loading Elm Street, ${Math.round(p * 100)}%`; } });
const { THREE, scene, renderer } = street, rad = Math.PI / 180;

// Where Elm Street is, and which way the model faces. The model's x axis points 333.6° from north,
// found by lining up its street trees with the city's tree map.
const LAT = 42.3955, LON = -71.1215, X_BEARING = 333.6, Z_BEARING = X_BEARING + 90;

// The sun's direction for a time, from the usual astronomy formulas. Good to about a degree.
function sunAt(date) {
  const d = (date - Date.UTC(2000, 0, 1, 12)) / 864e5, g = (357.529 + .98560028 * d) * rad, q = 280.459 + .98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * rad, e = (23.439 - 3.6e-7 * d) * rad;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const H = ((280.46061837 + 360.98564736629 * d + LON) * rad - ra), lat = LAT * rad;
  const up = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H));
  const bearing = Math.atan2(-Math.sin(H) * Math.cos(dec), Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.sin(lat) * Math.cos(H)) / rad;
  return { up: up / rad, bearing: (bearing + 360) % 360, dir: new THREE.Vector3(Math.cos(up) * Math.cos((bearing - X_BEARING) * rad), Math.sin(up), Math.cos(up) * Math.cos((bearing - Z_BEARING) * rad)) };
}

// Look at the street from the sun and record how far away each thing is. A spot on the ground is
// in shadow when something sits between it and the sun.
if (!renderer.extensions.has('EXT_color_buffer_float')) throw Error('This browser cannot read back depth, so it cannot work out shadows. Try a recent Chrome, Edge or Firefox.');
const SIZE = 1024, target = new THREE.WebGLRenderTarget(SIZE, SIZE, { type: THREE.FloatType }), pixels = new Float32Array(SIZE * SIZE * 4);
const eye = new THREE.OrthographicCamera(-80, 80, 80, -80, 1, 500), depth = new THREE.MeshDepthMaterial();
const X0 = -88, X1 = 44, Z0 = -10, Z1 = 10, CELL = .25, NX = (X1 - X0) / CELL, NZ = (Z1 - Z0) / CELL;
const mask = new Uint8Array(NX * NZ * 4), tex = new THREE.DataTexture(mask, NX, NZ); tex.magFilter = THREE.LinearFilter;

// A sheet that hugs the ground and carries the shadows.
const sheet = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, NX / 4, NZ / 4), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, toneMapped: false }));
sheet.geometry.rotateX(-Math.PI / 2).translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
const pos = sheet.geometry.attributes.position, uv = sheet.geometry.attributes.uv;
for (let i = 0; i < pos.count; i++) { pos.setY(i, street.height(pos.getX(i), pos.getZ(i)) + .03); uv.setY(i, (pos.getZ(i) - Z0) / (Z1 - Z0)); }
sheet.frustumCulled = false; scene.add(sheet);

function cast(sun) {
  const mid = new THREE.Vector3((X0 + X1) / 2, 0, 0); eye.position.copy(mid).addScaledVector(sun.dir, 250); eye.up.set(0, 1, 0); if (sun.dir.y > .99) eye.up.set(1, 0, 0); eye.lookAt(mid); eye.updateMatrixWorld(); eye.updateProjectionMatrix();
  sheet.visible = false; scene.overrideMaterial = depth; const env = scene.environment; scene.environment = null;
  const clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
  renderer.setRenderTarget(target); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, eye); renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, pixels);   // black means nothing there
  renderer.setRenderTarget(null); renderer.setClearColor(clear, alpha);
  scene.overrideMaterial = null; scene.environment = env; sheet.visible = true;
  // Low sun stretches each pixel of the map along the ground, so allow more slack then.
  const slack = Math.min(3, .4 + 160 / SIZE / Math.tan(Math.max(1, sun.up) * rad)) / 499;
  let walk = 0, lit = 0; const p = new THREE.Vector3();
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = X0 + (i + .5) * CELL, z = Z0 + (j + .5) * CELL, k = (j * NX + i) * 4;
    if (street.free(x, z) < .05) { mask[k + 3] = 0; continue; }                     // inside a building or a tree trunk
    p.set(x, street.height(x, z) + .05, z).project(eye);
    const u = Math.floor((p.x + 1) / 2 * SIZE), v = Math.floor((p.y + 1) / 2 * SIZE), seen = 1 - pixels[(v * SIZE + u) * 4];   // MeshDepthMaterial writes 1 - depth
    const shade = sun.up <= 0 || (u >= 0 && v >= 0 && u < SIZE && v < SIZE && seen < (p.z + 1) / 2 - slack);
    mask[k + 3] = shade ? 120 : 0;
    if (!street.road(x, z) && Math.abs(z) < 9) { walk++; if (!shade) lit++; }
  }
  tex.needsUpdate = true; street.redraw();
  return Math.round(lit / walk * 100);
}

// A date and a time slider, in Somerville's own clock time.
const bar = document.querySelector('.actions');
bar.innerHTML = '<input type="date" aria-label="Day"> <input type="range" min="300" max="1260" step="10" style="width:100%" aria-label="Time of day">';
const [day, time] = bar.querySelectorAll('input'); day.value = new Date().toLocaleDateString('en-CA'); time.value = 720;   // today at noon
const offset = d => +(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', timeZoneName: 'shortOffset' }).formatToParts(d).find(p => p.type === 'timeZoneName').value.slice(3) || 0);
let busy = false;
function update() {
  if (busy || !day.value) return; busy = true;
  requestAnimationFrame(() => { try {
    const [y, m, dd] = day.value.split('-').map(Number), mins = +time.value, noon = new Date(Date.UTC(y, m - 1, dd, 12));
    const sun = sunAt(new Date(Date.UTC(y, m - 1, dd, 0, mins) - offset(noon) * 36e5)), sunny = cast(sun), clock = `${Math.floor(mins / 60) % 12 || 12}:${String(mins % 60).padStart(2, '0')} ${mins < 720 ? 'am' : 'pm'}`;
    say.textContent = sun.up <= 0 ? `${clock}: the sun is down.` : `${clock}: sun ${sun.up.toFixed(0)}° up, from ${sun.bearing.toFixed(0)}° on the compass. ${sunny}% of the sidewalk is in the sun.`;
  } finally { busy = false; } });
}
day.oninput = time.oninput = update; update();
