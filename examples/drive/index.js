// Drive down a real street. Use the arrow keys or WASD, or hold a finger where you want to go.
import { openStreet } from 'https://openstreet3d.org/lib/openstreet3d.js';

const canvas = document.querySelector('canvas'), street = await openStreet(canvas, { controls: false, fov: 60 });
const { THREE, scene, camera } = street, grid = street.grid(), say = document.querySelector('output');

const car = new THREE.Group(), paint = new THREE.MeshStandardMaterial({ color: 0xe2321c, roughness: .35, metalness: .2 }), dark = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: .4 });
const box = (w, d, h, m, x, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, d, h), m); b.position.set(x, 0, z); car.add(b); };
box(4.1, 1.8, .62, paint, 0, .68); box(2.1, 1.56, .56, dark, -.25, 1.24); box(1.7, 1.5, .08, paint, -.25, 1.54);
for (const x of [-1.25, 1.25]) for (const y of [-.86, .86]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.36, .36, .24, 24), dark); w.position.set(x, y, .36); car.add(w); }
scene.add(car);

const keys = new Set(), hold = { on: false, x: 0, y: 0 };
addEventListener('keydown', e => { if (e.target.matches?.('input')) return; keys.add(e.key.toLowerCase()); if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault(); });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
const aim = e => { const r = canvas.getBoundingClientRect(); hold.x = (e.clientX - r.left) / r.width * 2 - 1; hold.y = 1 - (e.clientY - r.top) / r.height * 2; };
canvas.addEventListener('pointerdown', e => { hold.on = true; aim(e); }); canvas.addEventListener('pointermove', aim); addEventListener('pointerup', () => { hold.on = false; });

// Start on the clearest stretch near the middle, facing the longest open road.
const clear = (x, y, a) => { let d = 0; for (; d < 60; d += .5) for (const s of [-1.2, 0, 1.2]) { const c = grid.at(x + Math.cos(a) * d - Math.sin(a) * s, y + Math.sin(a) * d + Math.cos(a) * s); if (c < 0 || grid.blocked[c]) return d; } return d; };
let x = 0, y = 0, heading = 0, speed = 0, best = -1;
for (let i = -24; i <= 24; i += 4) for (let j = -24; j <= 24; j += 4) for (let a = 0; a < 6.28; a += .26) { const d = clear(i, j, a) + Math.min(12, clear(i, j, a + Math.PI)); if (d > best) { best = d; x = i; y = j; heading = a; } }

const eye = new THREE.Vector3(), look = new THREE.Vector3(); let ready = false;
street.onFrame(dt => {
  const gas = (keys.has('arrowup') || keys.has('w') ? 1 : 0) - (keys.has('arrowdown') || keys.has('s') ? 1 : 0) + (hold.on ? hold.y < -.55 ? -1 : 1 : 0);
  const steer = (keys.has('arrowleft') || keys.has('a') ? 1 : 0) - (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (hold.on ? Math.max(-1, Math.min(1, hold.x * 1.8)) : 0);
  speed += (gas * 9 - speed * .7) * dt; heading += steer * Math.min(1.5, Math.abs(speed) * .22) * Math.sign(speed) * dt;
  const nx = x + Math.cos(heading) * speed * dt, ny = y + Math.sin(heading) * speed * dt, c = grid.at(nx + Math.cos(heading) * 2 * Math.sign(speed), ny + Math.sin(heading) * 2 * Math.sign(speed));
  if (c < 0 || grid.blocked[c] && grid.blocked[c + 1] && grid.blocked[c + grid.n]) speed *= -.3; else { x = nx; y = ny; }
  const h = (d, s) => grid.height(x + Math.cos(heading) * d - Math.sin(heading) * s, y + Math.sin(heading) * d + Math.cos(heading) * s), z = (h(1.2, 0) + h(-1.2, 0)) / 2;
  car.position.set(x, y, car.position.z + (z - car.position.z) * Math.min(1, dt * 10)); car.rotation.set(0, 0, 0); car.rotateZ(heading); car.rotateY(-Math.atan2(h(1.2, 0) - h(-1.2, 0), 2.4)); car.rotateX(Math.atan2(h(0, .8) - h(0, -.8), 1.6) - steer * speed * .004);
  const want = new THREE.Vector3(x - Math.cos(heading) * 8.5, y - Math.sin(heading) * 8.5, car.position.z + 3.6), k = ready ? Math.min(1, dt * 4) : 1; ready = true;
  eye.lerp(want, k); look.lerp(new THREE.Vector3(x + Math.cos(heading) * 5, y + Math.sin(heading) * 5, car.position.z + 1.2), ready ? Math.min(1, dt * 8) : 1); camera.position.copy(eye); camera.lookAt(look);
  say.textContent = Math.abs(speed) < .3 ? 'Drive with the arrow keys, or press and hold' : `${Math.abs(speed * 2.237).toFixed(0)} mph`;
});
look.set(x, y, 1);
