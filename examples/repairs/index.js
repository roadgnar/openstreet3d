// See which streets need repair first. Taller and redder means worse.
import { THREE, openMap } from 'https://openstreet3d.org/lib/openstreet3d.js';

const map = await openMap(document.querySelector('canvas'), { center: [-71.1093, 42.3918], distance: 3300, pitch: .62, yaw: .5 }), say = document.querySelector('output');
const roads = await (await fetch('https://openstreet3d.org/v1/cities/somerville/pavement.geojson')).json();

const color = s => s < 40 ? 0xd93a20 : s < 55 ? 0xef7d22 : s < 70 ? 0xf2bd2c : s < 85 ? 0x9cc56b : 0x3d9a5f;
const walls = new Map();
for (const f of roads.features) {
  const line = f.geometry.coordinates.map(p => map.toLocal(...p)), high = 6 + Math.max(0, 85 - f.properties.score) * 3.4, c = color(f.properties.score), out = walls.get(c) || walls.set(c, []).get(c);
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i], l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l * 5, ny = (bx - ax) / l * 5, a = [ax + nx, ay + ny], b = [bx + nx, by + ny], d = [bx - nx, by - ny], e = [ax - nx, ay - ny];
    const quad = (p, q, r, s) => out.push(...p, ...q, ...r, ...p, ...r, ...s);
    quad([...a, high], [...b, high], [...d, high], [...e, high]); quad([...a, 0], [...b, 0], [...b, high], [...a, high]); quad([...d, 0], [...e, 0], [...e, high], [...d, high]);
  }
}
for (const [c, xyz] of walls) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3)); g.computeVertexNormals(); map.scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }))); }

const total = roads.features.reduce((s, f) => s + f.properties.length_ft, 0), bad = roads.features.filter(f => f.properties.score < 55).reduce((s, f) => s + f.properties.length_ft, 0);
const street = {}; for (const f of roads.features) { const s = street[f.properties.street] ||= [0, 0]; s[0] += f.properties.score * f.properties.length_ft; s[1] += f.properties.length_ft; }
const worst = Object.entries(street).filter(([, s]) => s[1] > 700).map(([n, s]) => [n, s[0] / s[1]]).sort((a, b) => a[1] - b[1])[0];
say.textContent = `${Math.round(bad / 5280)} of ${Math.round(total / 5280)} miles are in poor shape or worse. ${worst[0]} is the worst street, at ${worst[1].toFixed(0)} out of 100.`;
