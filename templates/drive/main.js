// Drive a box car down a real street, measured with LiDAR. Arrow keys or WASD. Everything you hit was really there.
import { openStreet, atFromAddress } from 'https://openstreet3d.org/lib/openstreet3d.js';

// CHANGE THIS: the street and how the car handles.
// AT is a block from https://openstreet3d.org/v1/blocks.json or any US "latitude,longitude". #at=... in the page address wins.
const AT = 'davis-square', TOP_SPEED = 12, TURN = 1.6, COLOR = 0xe2321c;   // metres a second, radians a second
const EXCUSES = ['That was a real thing. Measured to the centimetre.', 'Your insurance has been notified.', 'The LiDAR saw that coming. You did not.', 'Classic.', 'It came out of nowhere (it had been there the whole time).'];

const say = document.querySelector('output');
const street = await openStreet(document.querySelector('canvas'), { at: atFromAddress(location) ?? AT, controls: false, fov: 60 });
const { THREE, scene, camera } = street, grid = street.grid();   // grid: ground height and what is in the way, cell by cell

// The car: two boxes. Swap in anything you like.
const car = new THREE.Group();
const box = (w, d, h, z, color) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, d, h), new THREE.MeshStandardMaterial({ color })); m.position.z = z; car.add(m); };
box(4.2, 1.8, .8, .7, COLOR); box(2.2, 1.6, .6, 1.4, 0x1c1f24);
scene.add(car);

// Start near the middle, facing the longest open stretch of road.
const open = (x, y) => { const c = grid.at(x, y); return c >= 0 && !grid.blocked[c]; };
const run = (x, y, a) => { let d = 0; while (d < 60 && [-1, 0, 1].every(s => open(x + Math.cos(a) * d - Math.sin(a) * s, y + Math.sin(a) * d + Math.cos(a) * s))) d += .5; return d; };
let x = 0, y = 0, heading = 0, speed = 0, crashes = 0, excuse = '', best = 0;
for (let i = -20; i <= 20; i += 4) for (let j = -20; j <= 20; j += 4) for (let a = 0; a < 6.28; a += .26) { const d = run(i, j, a); if (d > best) { best = d; x = i; y = j; heading = a; } }

const keys = new Set();
addEventListener('keydown', e => { keys.add(e.key.toLowerCase()); if (e.key.startsWith('Arrow')) e.preventDefault(); });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
const held = (...k) => k.some(n => keys.has(n)) ? 1 : 0;

street.onFrame(dt => {
  const gas = held('w', 'arrowup') - held('s', 'arrowdown'), steer = held('a', 'arrowleft') - held('d', 'arrowright');
  speed += (gas * TOP_SPEED - speed) * Math.min(1, dt * 1.5);
  heading += steer * TURN * dt * Math.sign(speed) * Math.min(1, Math.abs(speed) / 3);
  const nx = x + Math.cos(heading) * speed * dt, ny = y + Math.sin(heading) * speed * dt;
  const ahead = grid.at(nx + Math.cos(heading) * 2.2 * Math.sign(speed), ny + Math.sin(heading) * 2.2 * Math.sign(speed));
  if (ahead < 0 || grid.blocked[ahead]) { if (Math.abs(speed) > 2) excuse = `Crash #${++crashes}. ${EXCUSES[crashes % EXCUSES.length]}`; speed = 0; } else { x = nx; y = ny; }   // bump into whatever the LiDAR saw
  car.position.set(x, y, grid.height(x, y)); car.rotation.z = heading;
  // A camera that follows from behind.
  camera.position.lerp(new THREE.Vector3(x - Math.cos(heading) * 9, y - Math.sin(heading) * 9, car.position.z + 4), Math.min(1, dt * 4));
  camera.lookAt(x, y, car.position.z + 1);
  const mph = Math.abs(speed * 2.237);
  say.textContent = excuse || (mph < 1 ? 'Arrow keys or WASD. Try not to hit anything real.' : `${mph.toFixed(0)} mph${mph > 25 ? ' in a 25. Bold.' : ''}`);
  if (mph > 4) excuse = '';
});
camera.position.set(x - Math.cos(heading) * 9, y - Math.sin(heading) * 9, grid.height(x, y) + 4);
