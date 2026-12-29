// Send a delivery robot down a real sidewalk. Click anywhere to give it a new address.
import { openModel, findPath } from 'https://openstreet3d.org/lib/model.js';

const say = document.querySelector('output');
const street = await openModel(document.querySelector('canvas'), { eye: [-75.6, 2.2, -5.6], look: [-72, .5, -6.45], fov: 50, progress: p => { say.textContent = `Loading Elm Street, ${Math.round(p * 100)}%`; } });
const { THREE, scene } = street, feet = m => Math.round(m * 3.28084), robot = new THREE.Group();

// A cooler on six wheels.
const skin = (color, roughness) => new THREE.MeshStandardMaterial({ color, roughness }), white = skin(0xf4f5f6, .35), dark = skin(0x15171a, .5), blue = skin(0x1769ff, .4);
const add = (shape, m, x, y, z, turn = 0) => { const o = new THREE.Mesh(shape, m); o.position.set(x, y, z); o.rotation.x = turn; o.layers.enable(3); robot.add(o); };
const slab = (x, y, z, r) => { const s = new THREE.Shape(), a = x / 2, b = y / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); const g = new THREE.ExtrudeGeometry(s, { depth: z - .06, bevelSize: .03, bevelThickness: .03, bevelSegments: 4 }); g.translate(0, 0, -(z - .06) / 2); return g; };
add(slab(.72, .3, .5, .09), white, 0, .38, 0); add(slab(.66, .05, .46, .02), dark, 0, .58, 0); add(slab(.74, .06, .52, .02), blue, 0, .27, 0); add(new THREE.CylinderGeometry(.075, .075, .09, 24), dark, .16, .66, 0); add(slab(.03, .12, .34, .01), dark, .375, .42, 0);
for (const x of [-.25, 0, .25]) for (const z of [-.29, .29]) add(new THREE.CylinderGeometry(.12, .12, .09, 24), dark, x, .12, z, Math.PI / 2);
scene.add(robot);

let path, gone = 0, at = [-72, -6.45], heading = 0;
function go(to) {
  const found = findPath(street, at, to); if (!found || found.length < 5) { say.textContent = 'The robot cannot fit there. Try another spot.'; return; }
  path = found; gone = 0; street.clear();
  street.line(path, { color: '#1769ff', width: .32, alpha: .3 }); street.line(path, { color: '#1769ff', width: .1, order: 4 });
  let long = 0, room = 9, curbs = 0; path.forEach((p, i) => { room = Math.min(room, street.free(...p)); if (i) { long += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]); if (street.road(...p) !== street.road(...path[i - 1])) curbs++; } });
  say.textContent = `${feet(long)} feet${curbs ? `, over ${curbs} curb${curbs > 1 ? 's' : ''}` : ''}, never closer than ${(room * 3.28084).toFixed(1)} feet to anything. Click the street to send it somewhere else.`;
}
street.onFrame(dt => {
  if (!path) return false;
  let i = Math.floor(gone), walk = dt * 1.5;                                                  // a brisk walking pace
  while (walk > 0 && i < path.length - 1) { const step = Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]) || .01, left = (i + 1 - gone) * step; if (walk < left) { gone += walk / step; walk = 0; } else { walk -= left; gone = ++i; } }
  i = Math.min(Math.floor(gone), path.length - 2); const f = Math.min(1, gone - i), a = path[i], b = path[i + 1], c = path[Math.min(path.length - 1, i + 6)]; at = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  if (Math.hypot(c[0] - at[0], c[1] - at[1]) > .1) { const want = Math.atan2(-(c[1] - at[1]), c[0] - at[0]); heading += Math.atan2(Math.sin(want - heading), Math.cos(want - heading)) * Math.min(1, dt * 5); }
  const y = street.height(...at); robot.position.set(at[0], robot.position.y + (y + .01 - robot.position.y) * Math.min(1, dt * 12), at[1]); robot.rotation.y = heading; street.follow(at[0], y + .55, at[1], heading);
  if (gone >= path.length - 1) path = null;
});
street.onClick((x, z) => go([x, z]));
go([-39, 8]);
