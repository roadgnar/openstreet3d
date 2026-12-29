// Send a delivery robot across a real street. Click anywhere to give it a new address.
import { openStreet, findPath } from 'https://openstreet3d.org/lib/openstreet3d.js';

const street = await openStreet(document.querySelector('canvas'), { distance: 17, pitch: .42, yaw: 2.6, ceiling: 3.5 });
const { THREE, scene, controls } = street, grid = street.grid(), say = document.querySelector('output');

// A small cooler on wheels.
const robot = new THREE.Group(), part = (shape, color, x, y, z) => { const m = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color, roughness: .55 })); m.position.set(x, y, z); robot.add(m); return m; };
part(new THREE.BoxGeometry(.95, .62, .5), 0xffffff, 0, 0, .52); part(new THREE.BoxGeometry(.86, .56, .1), 0x1c1f24, 0, 0, .8); part(new THREE.CylinderGeometry(.015, .015, 1.1), 0x1c1f24, -.38, .22, 1.3).rotation.x = Math.PI / 2; part(new THREE.BoxGeometry(.02, .3, .2), 0xff3b1f, -.38, .06, 1.75);
for (const x of [-.34, 0, .34]) for (const y of [-.34, .34]) part(new THREE.CylinderGeometry(.16, .16, .1, 20), 0x1c1f24, x, y, .17);
robot.scale.setScalar(street.block.info.kind === 'street' ? 1.5 : 2.6); scene.add(robot);

const trail = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x1769ff })); scene.add(trail);
let path = [], done = 0, here = [0, 0];

function go(to) {
  const found = findPath(grid, here, to);
  if (!found || found.length < 6) return say.textContent = 'The robot cannot get there. Try another spot.';
  path = found; done = 0;
  const curve = new THREE.CatmullRomCurve3(path.filter((_, i) => i % 4 === 0 || i === path.length - 1).map(([x, y, z]) => new THREE.Vector3(x, y, z + .12)));
  trail.geometry.dispose(); trail.geometry = new THREE.TubeGeometry(curve, path.length, .09, 6);
}

street.onClick(p => go([p.x, p.y]));
street.onFrame(dt => {
  if (done < path.length - 1) {
    done = Math.min(path.length - 1, done + dt * 4.5 / grid.cell);
    const i = Math.floor(done), a = path[i], b = path[Math.min(i + 1, path.length - 1)], t = done - i;
    here = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; robot.position.set(...here, a[2] + (b[2] - a[2]) * t);
    const ahead = path[Math.min(i + 6, path.length - 1)], turn = Math.atan2(ahead[1] - here[1], ahead[0] - here[0]) - robot.rotation.z; robot.rotation.z += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 6);
    const left = (path.length - 1 - done) * grid.cell; say.textContent = left > .5 ? `${(left * 3.28084).toFixed(0)} ft to go` : 'Delivered. Click anywhere to send it again.';
  }
  const move = robot.position.clone().sub(controls.target).multiplyScalar(Math.min(1, dt * 2)); controls.target.add(move); street.camera.position.add(move);
});

// Try a few starting corners and keep the first with a good long trip.
for (const s of [[-6, 4], [-18, 14], [10, 12], [14, -16], [-14, -18]]) { const trip = findPath(grid, s, [-s[0] * 1.8, -s[1] * 1.8]); if (trip?.length * grid.cell > 18) { here = trip[0]; go(trip.at(-1)); break; } }
