// Fly a drone over any US address, on real LiDAR in real color. No license needed.
import { openStreet, atFromAddress } from 'https://openstreet3d.org/lib/openstreet3d.js';

// CHANGE THIS: where to start, and how the drone handles. Or type any US address in the box.
// START is a block from https://openstreet3d.org/v1/blocks.json: Davis Square is Cyvl's own street scan, in true color.
const START = 'davis-square', SPEED = 9, CLIMB = 4, START_HEIGHT = 12;   // metres, metres a second

const say = document.querySelector('output');
document.querySelector('.how').insertAdjacentHTML('afterend', '<form><input name="q" placeholder="Fly somewhere else: type a US address" aria-label="Address"></form>');
document.querySelector('form').onsubmit = async e => { e.preventDefault(); location.hash = `at=${await place(e.target.q.value)}`; location.reload(); };

// An address to "latitude,longitude", with the OpenStreet3D address search.
async function place(address) {
  say.textContent = `Finding ${address}`;
  const found = await fetch(`https://openstreet3d.org/v1/find.json?q=${encodeURIComponent(address)}`).then(r => r.json());
  if (!found.results?.length) throw Error(`Could not find ${address}. Try a street address with the city and state.`);
  return found.results[0].at;
}

const at = atFromAddress(location) ?? START;   // an address you type opens federal aerial LiDAR there
const street = await openStreet(document.querySelector('canvas'), { at, controls: false, fov: 55, size: .8, onProgress: p => { say.textContent = `Loading the LiDAR, ${Math.round(p * 100)}%`; } });
const { THREE, scene, camera } = street, grid = street.grid();

// A quadcopter about 0.9 m across: a body, four arms, motors and spinning rotors. z is up, x is forward.
const drone = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: 0xf2f3f5, roughness: .35 }), dark = new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: .5 });
const add = (geo, m, x, y, z, parent = drone) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
add(new THREE.SphereGeometry(1, 32, 18), white, 0, 0, 0).scale.set(.24, .14, .08);
add(new THREE.SphereGeometry(1, 24, 14), dark, -.04, 0, .04).scale.set(.12, .09, .05);
add(new THREE.SphereGeometry(.035, 16, 10), dark, .23, 0, -.03);   // the camera
const rotors = [[.32, .32], [.32, -.32], [-.32, .32], [-.32, -.32]].map(([x, y]) => {
  add(new THREE.BoxGeometry(.46, .035, .025), dark, x / 2, y / 2, .01).rotation.z = Math.atan2(y, x);
  add(new THREE.CylinderGeometry(.035, .04, .07, 16), dark, x, y, .03).rotation.x = Math.PI / 2;
  const spin = new THREE.Group(); spin.position.set(x, y, .075); drone.add(spin);
  add(new THREE.BoxGeometry(.3, .025, .006), dark, 0, 0, 0, spin);
  add(new THREE.CircleGeometry(.16, 32), new THREE.MeshBasicMaterial({ color: 0x3a4048, transparent: true, opacity: .18, depthWrite: false }), 0, 0, .002, spin);
  return spin;
});
drone.scale.setScalar(2.2); scene.add(drone);   // a little larger than life, so you can see it from the chase camera

const keys = new Set();
addEventListener('keydown', e => { if (e.target.matches('input')) return; keys.add(e.key.toLowerCase()); if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault(); });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
const held = (...k) => k.some(n => keys.has(n)) ? 1 : 0;

let x = 0, y = 0, z = grid.height(0, 0) + START_HEIGHT, heading = Math.PI / 2, speed = 0, lean = 0;
const eye = new THREE.Vector3(x, y - 14, z + 6), look = new THREE.Vector3(x, y, z - 3);
street.onFrame((dt, t) => {
  const go = held('w', 'arrowup') - held('s', 'arrowdown'), turn = held('a', 'arrowleft') - held('d', 'arrowright');
  speed += (go * SPEED - speed) * Math.min(1, dt * 2); heading += turn * 1.3 * dt; lean += (speed / SPEED * .25 - lean) * Math.min(1, dt * 4);
  x += Math.cos(heading) * speed * dt; y += Math.sin(heading) * speed * dt;
  z = Math.max(grid.height(x, y) + 3, z + (held('e', ' ') - held('q', 'shift')) * CLIMB * dt) + Math.sin(t * 1.7) * .004;   // a gentle hover
  drone.position.set(x, y, z); drone.rotation.set(0, lean, heading, 'ZYX');
  rotors.forEach((r, i) => { r.rotation.z += dt * (i % 2 ? -60 : 60); });
  // A camera that trails behind and above, smoothly.
  eye.lerp(new THREE.Vector3(x - Math.cos(heading) * 12, y - Math.sin(heading) * 12, z + 3.2), Math.min(1, dt * 2.5));
  look.lerp(new THREE.Vector3(x + Math.cos(heading) * 14, y + Math.sin(heading) * 14, z - 3.5), Math.min(1, dt * 4));
  camera.position.copy(eye); camera.lookAt(look);
  const c = grid.at(x, y), below = c < 0 ? 0 : grid.top[c] - grid.ground[c], up = (z - grid.height(x, y)) * 3.28084;
  say.textContent = `${up.toFixed(0)} ft up${up > 400 ? ': over the 400 ft limit for real drones' : ''}. Below: ${below > 1.5 ? `something ${(below * 3.28).toFixed(0)} ft tall` : 'open ground'}.`;
});
