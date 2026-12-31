// Click two points on a real street, measured with LiDAR, to get the distance and the height between them.
import { openStreet, atFromAddress } from 'https://openstreet3d.org/lib/openstreet3d.js';

// CHANGE THIS: the street, and what to say about a measurement.
// AT is a block from https://openstreet3d.org/v1/blocks.json or any US "latitude,longitude". #at=... in the page address wins.
const AT = 'davis-square';
// Units nobody asked for, in metres each. Add your own.
const UNITS = [['golden retrievers', 1.1], ['bananas', .18], ['regulation parking spaces', 5.5], ['basketball centers lying down', 2.16], ['school buses', 12.2], ['cats (stretched)', .7]];
const describe = (a, b) => {
  const metres = a.distanceTo(b), rise = Math.abs(a.z - b.z), [unit, size] = UNITS[Math.floor(Math.random() * UNITS.length)];
  return `${(metres * 3.28084).toFixed(1)} ft (${metres.toFixed(2)} m). That is ${(metres / size).toFixed(1)} ${unit}. One end is ${(rise * 39.37).toFixed(0)} in higher.`;
};

const say = document.querySelector('output');
const street = await openStreet(document.querySelector('canvas'), { at: atFromAddress(location) ?? AT, distance: 30, pitch: .6, ceiling: 7 });
const { THREE, scene } = street;

const red = new THREE.MeshBasicMaterial({ color: 0xff3b1f, depthTest: false });
const dots = [0, 1].map(() => new THREE.Mesh(new THREE.SphereGeometry(.12, 16, 12), red));
const line = new THREE.Mesh(new THREE.BufferGeometry(), red);
dots.forEach(d => { d.visible = false; d.renderOrder = 1; }); line.renderOrder = 1; line.frustumCulled = false;
scene.add(line, ...dots);

let ends = [];
street.onClick(point => {   // point is a THREE.Vector3 in metres: x east, y north, z up
  ends = ends.length === 2 ? [point] : [...ends, point];
  dots.forEach((d, i) => { d.visible = !!ends[i]; if (ends[i]) d.position.copy(ends[i]); });
  line.visible = ends.length === 2;
  if (ends.length < 2) return say.textContent = 'Now click the second point.';
  line.geometry.dispose(); line.geometry = new THREE.TubeGeometry(new THREE.LineCurve3(...ends), 1, .04, 8);
  say.textContent = describe(...ends);
});
say.textContent = 'Click two points on the street. Real LiDAR, real distances, ridiculous units. Drag to turn.';
