// A delivery robot (a blue dot with ambitions) on Elm Street, a full 3D model of a real street. Click to send it somewhere.
import { openModel, findPath } from 'https://openstreet3d.org/lib/model.js';

// CHANGE THIS: where the robot starts and first goes, how fast (metres a second), how much room it needs (metres), and what it carries.
// x runs along the street, z across it, y is up. The street is about 132 m long.
const START = [-72, -6.45], FIRST_STOP = [-39, -6.5], SPEED = 1.5, ROOM = .36, CARGO = 'one (1) burrito';

const say = document.querySelector('output');
const street = await openModel(document.querySelector('canvas'), { progress: p => { say.textContent = `Loading Elm Street, ${Math.round(p * 100)}%. The robot is stretching.`; } });
const { THREE, scene } = street;

const robot = new THREE.Mesh(new THREE.SphereGeometry(.3, 24, 16), new THREE.MeshStandardMaterial({ color: 0x1769ff }));
scene.add(robot);

const feet = m => Math.round(m * 3.28084);
let at = START, path = null, next = 1, left = 0;
function go(to) {
  path = findPath(street, at, to, { room: ROOM }); next = 1; street.clear();   // a list of [x, z], or null when there is no way through
  if (!path) return say.textContent = 'The robot looked at that spot and said no. Click somewhere it can actually reach.';
  street.line(path, { color: '#1769ff', width: .1 });
}

street.onFrame(dt => {
  if (!path) return false;   // nothing moved, so nothing to draw
  let walk = SPEED * dt;
  while (walk > 0 && next < path.length) {
    const [tx, tz] = path[next], gap = Math.hypot(tx - at[0], tz - at[1]);
    if (gap > walk) { at = [at[0] + (tx - at[0]) * walk / gap, at[1] + (tz - at[1]) * walk / gap]; walk = 0; } else { at = path[next++]; walk -= gap; }
  }
  left = path.slice(next).reduce((s, p, i, a) => s + Math.hypot(p[0] - (a[i - 1] ?? at)[0], p[1] - (a[i - 1] ?? at)[1]), 0);
  robot.position.set(at[0], street.height(...at) + .3, at[1]);
  say.textContent = `Delivering ${CARGO}. ${feet(left)} ft to go. It will not be making eye contact.`;
  if (next >= path.length) { path = null; say.textContent = `Delivered ${CARGO}. No tip received. Click the street to send it again.`; }
});
street.onClick((x, z) => go([x, z]));
robot.position.set(START[0], street.height(...START) + .3, START[1]);
go(FIRST_STOP);
