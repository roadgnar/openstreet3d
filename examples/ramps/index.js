// Find curb ramps that have no raised warning dots for people who cannot see the curb.
import { openStreet } from 'https://openstreet3d.org/lib/openstreet3d.js';

const street = await openStreet(document.querySelector('canvas'), { at: 'davis-square', distance: 62, pitch: .7, yaw: 1.7, ceiling: 7 });
const { THREE, scene, block, camera } = street, grid = street.grid(), say = document.querySelector('output');

const city = await (await fetch('https://openstreet3d.org/v1/cities/somerville/ramps.geojson')).json();
const missing = city.features.filter(f => f.properties.warning_dots === 'No');

const pins = [];
for (const f of city.features) {
  const [x, y] = block.toLocal(...f.geometry.coordinates); if (Math.hypot(x, y) > block.info.radius * .9) continue;
  const bad = f.properties.warning_dots === 'No', color = bad ? 0xe5321b : 0x1f9d55, z = grid.height(x, y);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 3), new THREE.MeshBasicMaterial({ color })); stem.rotation.x = Math.PI / 2; stem.position.set(x, y, z + 1.5);
  const head = new THREE.Mesh(new THREE.SphereGeometry(1.1, 24, 16), new THREE.MeshBasicMaterial({ color })); head.position.set(x, y, z + 3.8); head.userData = f.properties;
  pins.push(head); scene.add(stem, head);
}
const here = pins.filter(p => p.userData.warning_dots === 'No').length;
say.textContent = `${here} of ${pins.length} ramps here have no warning dots. In the wider survey it is ${missing.length} of ${city.features.length}.`;

// Click a pin to see the street photo it came from.
const ray = new THREE.Raycaster(), photo = document.body.appendChild(document.createElement('img')); photo.className = 'photo'; photo.alt = 'Street photo of this curb ramp'; photo.hidden = true;
document.querySelector('canvas').addEventListener('click', e => {
  const r = e.target.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
  show(ray.intersectObjects(pins)[0]?.object);
});
function show(pin) { photo.hidden = !pin?.userData.photo; if (!photo.hidden) photo.src = pin.userData.photo; }
show(pins.find(p => p.userData.warning_dots === 'No'));
