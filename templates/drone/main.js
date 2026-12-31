// Fly a drone over any US address, no license needed. The LiDAR is colored by height: blue is low, red is tall.
import { openStreet, atFromAddress } from 'https://openstreet3d.org/lib/openstreet3d.js';

// CHANGE THIS: where to fly, and how the drone handles. Or type another address in the box.
const ADDRESS = '1350 Massachusetts Ave, Cambridge, MA', SPEED = 10, CLIMB = 5, START_HEIGHT = 35;   // metres, metres a second

const say = document.querySelector('output');
say.insertAdjacentHTML('afterend', '<form><input name="q" placeholder="Fly somewhere else: an address"></form>');
document.querySelector('form').onsubmit = async e => { e.preventDefault(); location.hash = `at=${await place(e.target.q.value)}`; location.reload(); };

// An address to "latitude,longitude", with the OpenStreet3D address search.
async function place(address) {
  say.textContent = `Finding ${address}`;
  const found = await fetch(`https://openstreet3d.org/v1/find.json?q=${encodeURIComponent(address)}`).then(r => r.json());
  if (!found.results?.length) throw Error(`Could not find ${address}. Try a street address with the city and state.`);
  return found.results[0].at;
}

const at = atFromAddress(location) ?? await place(ADDRESS);
say.textContent = 'Loading the LiDAR';
const street = await openStreet(document.querySelector('canvas'), { at, controls: false, fov: 60 });
const { THREE, scene, camera } = street, grid = street.grid();

// Paint every point by how far it stands above the ground, once the photo colors have arrived. Hide the solid sheet, which keeps them.
const color = new THREE.Color();
await street.block.color; if (street.surface) street.surface.visible = false;
street.paint((i, x, y, z) => { const tall = Math.min(1, Math.max(0, (z - grid.height(x, y)) / 25)); color.setHSL(.62 * (1 - tall), .85, .5); return [color.r * 255, color.g * 255, color.b * 255]; });

// The drone: a body and four rotors.
const drone = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: 0x1c1f24 });
drone.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, .3), new THREE.MeshStandardMaterial({ color: 0xffffff })));
for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, .05, 20), dark); r.rotation.x = Math.PI / 2; r.position.set(dx * .7, dy * .7, .2); drone.add(r); }
drone.scale.setScalar(2); scene.add(drone);

const keys = new Set();
addEventListener('keydown', e => { if (e.target.matches('input')) return; keys.add(e.key.toLowerCase()); if (e.key.startsWith('Arrow')) e.preventDefault(); });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
const held = (...k) => k.some(n => keys.has(n)) ? 1 : 0;

let x = 0, y = 0, z = grid.height(0, 0) + START_HEIGHT, heading = Math.PI / 2;
street.onFrame(dt => {
  const go = held('w', 'arrowup') - held('s', 'arrowdown');
  heading += (held('a', 'arrowleft') - held('d', 'arrowright')) * 1.5 * dt;
  x += Math.cos(heading) * go * SPEED * dt; y += Math.sin(heading) * go * SPEED * dt;
  z = Math.max(grid.height(x, y) + 2, z + (held('e', ' ') - held('q', 'shift')) * CLIMB * dt);
  drone.position.set(x, y, z); drone.rotation.z = heading;
  camera.position.lerp(new THREE.Vector3(x - Math.cos(heading) * 16, y - Math.sin(heading) * 16, z + 9), Math.min(1, dt * 3));
  camera.lookAt(x, y, z - 4);
  const c = grid.at(x, y), below = c < 0 ? 0 : grid.top[c] - grid.ground[c];
  const up = (z - grid.height(x, y)) * 3.28084;
  say.textContent = `${up.toFixed(0)} ft up${up > 400 ? '. Over 400 ft: a real drone would be in trouble now' : ''}. Below you: ${below > 1.5 ? `something ${(below * 3.28).toFixed(0)} ft tall. Probably not a bird` : 'open ground. Boring'}. WASD to fly, Q and E for down and up.`;
});
camera.position.set(x - Math.cos(heading) * 16, y - Math.sin(heading) * 16, z + 9);
