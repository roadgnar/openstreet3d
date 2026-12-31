// Color every LiDAR point by how high it is above the ground, then click two points to measure between them.
import { openStreet } from 'https://openstreet3d.org/lib/openstreet3d.js';

const say = document.querySelector('output');
const street = await openStreet(document.querySelector('canvas'), { at: 'davis-square', distance: 90, pitch: .55, yaw: 2.4, onProgress: p => { say.textContent = `Loading Davis Square, ${Math.round(p * 100)}%`; } });
const { THREE, scene, block } = street, ground = street.grid(), TOP = 15;      // metres: anything this high or higher is red

// Blue on the ground, through green and yellow, to red at the top.
const STOPS = [[40, 70, 200], [30, 180, 120], [250, 210, 40], [230, 50, 40]];
function ramp(t) {
  const s = Math.min(.999, Math.max(0, t)) * (STOPS.length - 1), i = Math.floor(s), f = s - i;
  return STOPS[i].map((v, k) => v + (STOPS[i + 1][k] - v) * f);
}
const above = (x, y, z) => z - ground.height(x, y);
await block.color;                                                              // wait for the photo colors, so they don't paint over ours
street.paint((i, x, y, z) => ramp(above(x, y, z) / TOP));

// A legend under the text.
document.querySelector('.actions').innerHTML = `<div style="width:100%"><div style="height:10px;border-radius:5px;background:linear-gradient(90deg,${STOPS.map(c => `rgb(${c})`).join(',')})"></div><div style="display:flex;justify-content:space-between;font-size:13px"><span>ground</span><span>${Math.round(TOP / 2 * 3.28)} ft</span><span>${Math.round(TOP * 3.28)} ft and up</span></div></div>`;

// Two dots and a line between them.
const white = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false });
const dots = [0, 1].map(() => new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), white)), line = new THREE.Mesh(new THREE.BufferGeometry(), white);
line.frustumCulled = false; dots.forEach(d => { d.renderOrder = line.renderOrder = 9; }); scene.add(line, ...dots);
let ends = [];
function show() {
  dots.forEach((d, i) => { d.visible = !!ends[i]; if (ends[i]) d.position.copy(ends[i]); });
  line.visible = ends.length === 2;
  if (ends.length < 2) return say.textContent = ends.length ? 'Now click a second point.' : `${block.count.toLocaleString()} points colored by height. Click two points to measure.`;
  line.geometry.dispose(); line.geometry = new THREE.TubeGeometry(new THREE.LineCurve3(...ends), 1, .08, 8);
  const [a, b] = ends, ft = m => (m * 3.28084).toFixed(1);
  say.textContent = `${ft(a.distanceTo(b))} ft apart, ${ft(Math.hypot(a.x - b.x, a.y - b.y))} ft along the ground. The points are ${ft(above(a.x, a.y, a.z))} ft and ${ft(above(b.x, b.y, b.z))} ft above the ground.`;
}
street.onClick(p => { ends = ends.length === 2 ? [p.clone()] : [...ends, p.clone()]; show(); });
street.onFrame(() => dots.forEach(d => d.scale.setScalar(street.camera.position.distanceTo(d.position) * .01)));
show();
