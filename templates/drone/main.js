// Fly a drone over any US address, on real LiDAR in real color. Press C to see through its camera.
import * as THREE from 'three';   // the same three.js the library runs on, through the import map in index.html
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { openStreet, atFromAddress } from 'https://openstreet3d.org/lib/openstreet3d.js';

// CHANGE THIS: where to start, and how the drone handles. Or type any US address in the box.
// SPOTS are quick jumps. Cambridge has 360 street photos: fly low and slow there with C on and the real photo appears.
// START is a block from https://openstreet3d.org/v1/blocks.json: Davis Square is Cyvl's own street scan, in true color.
const START = 'davis-square', SPOTS = [['Davis Square', 'davis-square'], ['Harvard Square', '42.37335,-71.11895'], ['Kendall Square', '42.36255,-71.0864']], SPEED = 12, CLIMB = 4, START_HEIGHT = 14, SUN = [-.55, -.45, .7];   // metres, metres a second; SUN points at the sun

const say = document.querySelector('output'), cam = document.querySelector('.cam');
document.querySelector('.how').insertAdjacentHTML('afterend', `<nav class="spots">${SPOTS.map(([n, at]) => `<button data-at="${at}">${n}</button>`).join('')}</nav><form><input name="q" placeholder="Fly somewhere else: type a US address" aria-label="Address"></form>`);
document.querySelectorAll('.spots button').forEach(b => b.onclick = () => { location.hash = `at=${b.dataset.at}`; location.reload(); });
document.querySelector('form').onsubmit = async e => {
  e.preventDefault(); say.textContent = `Finding ${e.target.q.value}`;
  const found = await fetch(`https://openstreet3d.org/v1/find.json?q=${encodeURIComponent(e.target.q.value)}`).then(r => r.json());
  if (!found.results?.length) return say.textContent = 'Could not find that. Try a street address with the city and state.';
  location.hash = `at=${found.results[0].at}`; location.reload();   // an address opens federal aerial LiDAR there
};

const street = await openStreet(document.querySelector('canvas'), { at: atFromAddress(location) ?? START, lidar: 'scan', controls: false, fov: 55, size: .55, onProgress: p => { say.textContent = `Loading the LiDAR, ${Math.round(p * 100)}%`; } });
const { scene, camera, renderer, points, sky } = street, grid = street.grid(), sun = new THREE.Vector3(...SUN).normalize();

// Light and air: a sky with a sun, reflections for the drone, sunlight from the same side, and haze that swallows the far edge.
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
scene.traverse(o => { if (o.isHemisphereLight) o.intensity = .9; if (o.isDirectionalLight) { o.position.copy(sun).multiplyScalar(100); o.intensity = 2.2; } });
const HAZE = new THREE.Color(.78, .85, .92);
sky.material = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { sun: { value: sun }, haze: { value: HAZE } },
  vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform vec3 sun,haze;varying vec3 d;void main(){float s=max(dot(d,sun),0.);vec3 c=mix(haze,vec3(.24,.47,.82),smoothstep(-.08,.75,d.z));c+=vec3(1.,.85,.6)*(pow(s,600.)*4.+pow(s,8.)*.25);gl_FragColor=vec4(c,1.);}' });
const fog = { fogc: { value: HAZE }, near: { value: 35 }, far: { value: 170 } };   // the library's point shader, with haze added after its own color
Object.assign(points.material.uniforms, fog);
points.material.vertexShader = 'uniform vec3 fogc;uniform float near,far;\n' + points.material.vertexShader.replace(/}\s*$/, 'c=mix(c,fogc,smoothstep(near,far,-m.z)*.85);}'); points.material.needsUpdate = true;

// A quadcopter about 0.9 m across. z is up, x is forward. Generic: no brand, just a white body, carbon arms, a camera on a gimbal.
function quadcopter() {
  const d = new THREE.Group(), m = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .45, ...o });
  const shell = m(0xe9ecef, { roughness: .3, clearcoat: 1, clearcoatRoughness: .15 }), carbon = m(0x1c1f24, { roughness: .35, clearcoat: .6 }), metal = m(0x3a3f46, { metalness: .9, roughness: .28 }), glass = m(0x0b1420, { roughness: .05, clearcoat: 1, metalness: .2 });
  const add = (geo, mat, x, y, z, parent = d) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  add(new RoundedBoxGeometry(.36, .17, .1, 4, .045), shell, 0, 0, 0);                    // body
  add(new RoundedBoxGeometry(.3, .15, .03, 3, .012), m(0x9aa1a9, { roughness: .6 }), -.01, 0, -.045);      // grey belly
  add(new RoundedBoxGeometry(.22, .13, .05, 3, .02), carbon, -.04, 0, .065);             // battery on top
  add(new RoundedBoxGeometry(.06, .13, .05, 3, .02), glass, .17, 0, .005);               // front sensor bar
  for (const y of [-.035, .035]) add(new THREE.CircleGeometry(.012, 20), m(0x7fa7d9, { metalness: 1, roughness: .1 }), .2005, y, .005).rotation.y = Math.PI / 2;
  const rotors = [[.26, .26], [.26, -.26], [-.26, .26], [-.26, -.26]].map(([x, y], i) => {
    const arm = add(new THREE.CylinderGeometry(.013, .02, Math.hypot(x, y) * 1.05, 12), carbon, x / 2, y / 2, .01); arm.rotation.z = Math.atan2(y, x) - Math.PI / 2;
    add(new THREE.CylinderGeometry(.034, .036, .045, 24).rotateX(Math.PI / 2), metal, x, y, .03); add(new THREE.CylinderGeometry(.012, .012, .02, 12).rotateX(Math.PI / 2), shell, x, y, .06);
    add(new THREE.SphereGeometry(.012, 12, 8), new THREE.MeshBasicMaterial({ color: x < 0 ? 0xffffff : y > 0 ? 0xff2020 : 0x20ff60 }), x, y, -.01);   // navigation lights
    const spin = new THREE.Group(); spin.position.set(x, y, .072); d.add(spin);
    const blade = new THREE.Shape([[0, -.012], [.06, -.016], [.13, -.008], [.135, .004], [.06, .012], [0, .01]].map(p => new THREE.Vector2(...p)));
    for (const a of [0, Math.PI]) add(new THREE.ExtrudeGeometry(blade, { depth: .003, bevelEnabled: false }), carbon, 0, 0, 0, spin).rotation.set(.12, 0, a);
    add(new THREE.CircleGeometry(.14, 48), new THREE.MeshBasicMaterial({ map: disc, transparent: true, depthWrite: false }), 0, 0, .004, spin);
    return { spin, dir: i === 0 || i === 3 ? 1 : -1 };
  });
  for (const y of [-.07, .07]) {   // landing gear: two legs and a skid on each side
    for (const x of [-.08, .08]) add(new THREE.CylinderGeometry(.007, .008, .14, 8).rotateX(Math.PI / 2), carbon, x, y * 1.32, -.11).rotation.x = y > 0 ? -.4 : .4;
    add(new THREE.CapsuleGeometry(.009, .26, 4, 8).rotateZ(Math.PI / 2), carbon, 0, y * 1.75, -.175);
  }
  const gimbal = new THREE.Group(); gimbal.position.set(.13, 0, -.065); d.add(gimbal);
  add(new RoundedBoxGeometry(.03, .12, .03, 2, .01), metal, 0, 0, .01, gimbal); for (const y of [-.055, .055]) add(new RoundedBoxGeometry(.025, .012, .07, 2, .005), metal, .01, y, -.025, gimbal);
  const head = new THREE.Group(); gimbal.add(head);
  add(new RoundedBoxGeometry(.08, .09, .075, 3, .02), carbon, .01, 0, -.035, head);
  add(new THREE.CylinderGeometry(.03, .033, .035, 32).rotateZ(Math.PI / 2), metal, .065, 0, -.035, head); add(new THREE.CircleGeometry(.024, 32).rotateY(Math.PI / 2), glass, .0835, 0, -.035, head);
  return { drone: d, rotors, head };
}
// The blur of spinning blades: a disc that's darker toward the tips, like a photo of a real rotor.
const disc = new THREE.CanvasTexture((() => { const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 6, 64, 64, 64);
  r.addColorStop(0, 'rgba(30,32,36,0)'); r.addColorStop(.25, 'rgba(30,32,36,.10)'); r.addColorStop(.85, 'rgba(30,32,36,.22)'); r.addColorStop(.97, 'rgba(30,32,36,.32)'); r.addColorStop(1, 'rgba(30,32,36,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return c; })());
const { drone, rotors, head } = quadcopter(); drone.scale.setScalar(1.6); scene.add(drone);   // a little larger than life, so it reads from the chase camera

// A soft shadow on the ground under the drone, fainter and wider the higher it flies.
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: 0x000000, polygonOffset: true, polygonOffsetFactor: -4,
  alphaMap: new THREE.CanvasTexture((() => { const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c; })()) }));
scene.add(shadow);

// The real street photo. In the camera view, low and slow, it asks for the nearest 360 photo and fades it in around the camera.
const API = 'https://openstreet3d.org/v1', PHOTO_HEIGHT = 8, PHOTO_RANGE = 25;   // metres above the ground, and how far away a photo may be
const sphere = new THREE.Mesh(new THREE.SphereGeometry(60, 96, 48), new THREE.MeshBasicMaterial({ side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
sphere.scale.x = -1; sphere.rotation.order = 'ZXY'; sphere.renderOrder = 999; sphere.visible = false; scene.add(sphere);
const tag = cam.querySelector('.photo'), photo = { asked: 0, at: new THREE.Vector3(1e9, 0, 0), id: null, loading: false, near: false, look: 0, tilt: 0 };
async function nearestPhoto(x, y) {
  const [lon, lat] = street.block.toLonLat(x, y); photo.asked = performance.now(); photo.at.set(x, y, 0);
  const hit = (await fetch(`${API}/photos?at=${lat.toFixed(6)},${lon.toFixed(6)}&camera=360&limit=1`).then(r => r.json()).catch(() => ({}))).photos?.[0];
  if (!hit || hit.meters_away > PHOTO_RANGE) { photo.near = false; tag.textContent = 'No street photo here'; tag.className = 'photo none'; return; }
  photo.near = true; if (hit.id === photo.id || photo.loading) return; photo.loading = true;
  const res = await fetch(hit.files.full), size = +res.headers.get('content-length') || 6e6, parts = []; let got = 0;   // about 6 MB: show how far along it is
  for (const reader = res.body.getReader(); ;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; tag.textContent = `Loading street photo, ${Math.min(99, Math.round(got / size * 100))}%`; tag.className = 'photo'; }
  const img = await createImageBitmap(new Blob(parts), { resizeWidth: Math.min(8192, renderer.capabilities.maxTextureSize), imageOrientation: 'flipY' }), t = new THREE.Texture(img); t.flipY = false; t.needsUpdate = true;
  sphere.material.map?.dispose(); sphere.material.map = t; sphere.material.needsUpdate = true; sphere.rotation.set(Math.PI / 2, 0, Math.PI / 2 - hit.heading * Math.PI / 180 + Math.PI);   // the photo's middle faces its heading
  photo.id = hit.id; photo.loading = false; photo.look = 0; photo.tilt = 0;
  tag.textContent = `REAL PHOTO · ${new Date(hit.taken).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })} · ${Math.round(hit.meters_away)} m`;
}
// Drag to look around inside the photo.
let drag = null; addEventListener('pointerdown', e => { if (e.target.tagName === 'CANVAS') drag = [e.clientX, e.clientY]; }); addEventListener('pointerup', () => { drag = null; });
addEventListener('pointermove', e => { if (!drag) return; photo.look += (e.clientX - drag[0]) * .004; photo.tilt = THREE.MathUtils.clamp(photo.tilt - (e.clientY - drag[1]) * .004, -1.2, 1.2); drag = [e.clientX, e.clientY]; });

const keys = new Set(); let idle = 0, view = 'chase', rec = 0;
addEventListener('keydown', e => { if (e.target.matches?.('input')) return; keys.add(e.key.toLowerCase()); if (e.key.toLowerCase() !== 'c') idle = 0; if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault();
  if (e.key.toLowerCase() === 'c') { view = view === 'chase' ? 'gimbal' : 'chase'; cam.hidden = view !== 'gimbal'; document.body.classList.toggle('gimbal', view === 'gimbal'); drone.visible = view === 'chase'; rec = 0; if (view === 'chase') sphere.material.opacity = 0, sphere.visible = false; } });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
const held = (...k) => k.some(n => keys.has(n)) ? 1 : 0;

// The physics: thrust pushes, air drags, and the body leans into where it's going: nose down to speed up, banked into turns.
const pos = new THREE.Vector3(0, 0, grid.height(0, 0) + START_HEIGHT), vel = new THREE.Vector3(), eye = pos.clone().add(new THREE.Vector3(-9, 0, 3)), look = pos.clone();
let heading = Math.PI / 2, turn = 0, pitch = 0, roll = 0;
street.onFrame((dt, t) => {
  if (!dt) return;
  idle += dt; const auto = idle > 4 && view === 'chase';   // nobody flying: it circles the block by itself
  const go = auto ? .45 : held('w', 'arrowup') - held('s', 'arrowdown'), steer = auto ? .35 : held('a', 'arrowleft') - held('d', 'arrowright'), lift = auto ? (START_HEIGHT + 6 - (pos.z - grid.height(0, 0))) * .3 : held('e', ' ') - held('q', 'shift');
  turn += (steer * 1.1 - turn) * Math.min(1, dt * 3); heading += turn * dt;
  const ahead = new THREE.Vector3(Math.cos(heading), Math.sin(heading), 0), want = ahead.clone().multiplyScalar(go * SPEED).setZ(THREE.MathUtils.clamp(lift, -1, 1) * CLIMB);
  const push = want.sub(vel).multiplyScalar(Math.min(1, dt * 1.6)); vel.add(push); pos.addScaledVector(vel, dt);
  pos.z = Math.max(pos.z, grid.height(pos.x, pos.y) + 2.5);
  const side = new THREE.Vector3(-ahead.y, ahead.x, 0), fwd = vel.dot(ahead);
  pitch += (THREE.MathUtils.clamp(push.dot(ahead) / Math.max(dt, .001) * .03 + fwd * .012, -.35, .35) - pitch) * Math.min(1, dt * 5);
  roll += (THREE.MathUtils.clamp(-turn * fwd * .05 - vel.dot(side) * .03, -.5, .5) - roll) * Math.min(1, dt * 4);
  drone.position.copy(pos).setZ(pos.z + Math.sin(t * 1.9) * .03); drone.rotation.set(roll, pitch, heading, 'ZYX');
  rotors.forEach(r => { r.spin.rotation.z += dt * r.dir * (70 + vel.length() * 3); });
  const ground = grid.height(pos.x, pos.y), up = pos.z - ground; shadow.position.set(pos.x, pos.y, ground + .08); shadow.scale.setScalar(1.6 + up * .04); shadow.material.opacity = THREE.MathUtils.clamp(.55 - up * .012, .12, .55);
  if (view === 'chase') {   // trail behind and a little above, swinging wide in turns
    eye.lerp(pos.clone().addScaledVector(ahead, -3.6).addScaledVector(side, -turn * 1.5).setZ(pos.z + 2), Math.min(1, dt * 5)); look.lerp(pos.clone().addScaledVector(ahead, 8).setZ(pos.z - 2.5), Math.min(1, dt * 4));
    camera.position.copy(eye); camera.up.set(0, 0, 1); camera.lookAt(look); camera.fov = 55;
  } else {                  // through the gimbal camera: steady and level, tipped 12 degrees down
    const low = up <= PHOTO_HEIGHT && vel.length() < 1.5, k = sphere.material.opacity, a = heading + photo.look * k;
    if (low && !photo.loading && performance.now() - photo.asked > 1500 && photo.at.distanceTo(pos.clone().setZ(0)) > 5) nearestPhoto(pos.x, pos.y);   // at most one look-up per 1.5 s or 5 m
    sphere.material.opacity = THREE.MathUtils.clamp(k + (low && photo.near && photo.id && !photo.loading ? dt : -dt * 2), 0, 1); sphere.visible = sphere.material.opacity > 0; sphere.position.copy(camera.position);
    if (!low) { tag.textContent = up > PHOTO_HEIGHT ? `Fly below ${Math.round(PHOTO_HEIGHT * 3.28)} ft and stop to see the real street photo` : ''; tag.className = 'photo hint'; photo.at.set(1e9, 0, 0); }
    head.getWorldPosition(camera.position); camera.up.set(0, 0, 1); camera.lookAt(camera.position.clone().add(new THREE.Vector3(Math.cos(a), Math.sin(a), Math.tan(-.21 + photo.tilt * k)))); camera.fov = 72;
    rec += dt; cam.querySelector('b').textContent = `${String(rec / 60 | 0).padStart(2, '0')}:${String(rec % 60 | 0).padStart(2, '0')}`;
    cam.querySelector('.read').textContent = `ALT ${(up * 3.28).toFixed(0)} ft   SPD ${(vel.length() * 2.237).toFixed(0)} mph   HDG ${String(Math.round(((450 - heading * 180 / Math.PI) % 360 + 360) % 360)).padStart(3, '0')}°`;
  }
  camera.updateProjectionMatrix();
  say.textContent = `${(up * 3.28).toFixed(0)} ft up, ${(vel.length() * 2.237).toFixed(0)} mph${up * 3.28 > 400 ? ': over the 400 ft limit for real drones' : ''}${auto ? '. Autopilot: press a key to fly' : ''}.`;
});
