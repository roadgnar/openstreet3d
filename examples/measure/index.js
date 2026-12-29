// Click two points on the street to measure between them.
import { openStreet } from 'https://openstreet3d.org/lib/openstreet3d.js';

const street = await openStreet(document.querySelector('canvas'), { distance: 30, pitch: .6, yaw: .3, ceiling: 7 });
const { THREE, scene } = street, say = document.querySelector('output');

const line = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xff3b1f, depthTest: false }));
const dots = [0, 1].map(() => new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xff3b1f, depthTest: false })));
line.frustumCulled = false; scene.add(line, ...dots);
let ends = [];

function show() {
  dots.forEach((d, i) => { d.visible = !!ends[i]; if (ends[i]) d.position.copy(ends[i]); });
  line.visible = ends.length === 2;
  if (ends.length < 2) return say.textContent = ends.length ? 'Now click the second point' : 'Click two points on the street';
  line.geometry.dispose(); line.geometry = new THREE.TubeGeometry(new THREE.LineCurve3(...ends), 1, .07, 8);
  const metres = ends[0].distanceTo(ends[1]), rise = Math.abs(ends[0].z - ends[1].z);
  say.textContent = `${(metres * 3.28084).toFixed(1)} ft (${metres.toFixed(2)} m), rising ${(rise * 39.37).toFixed(0)} in`;
}

street.onClick(p => { ends = ends.length === 2 ? [p] : [...ends, p]; show(); });
street.onFrame(() => dots.forEach(d => d.scale.setScalar(street.camera.position.distanceTo(d.position) * .012)));

// Start with one across the middle of the street.
const g = street.grid();
ends = [[-4, 6], [9, 0]].map(([x, y]) => new THREE.Vector3(x, y, g.height(x, y) + .05)); show();
