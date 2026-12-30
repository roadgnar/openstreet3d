// A person walks down the sidewalk, waits at the curb, crosses at the crosswalk and walks on.
import { openModel, findPath } from 'https://openstreet3d.org/lib/model.js';

const say = document.querySelector('output');
const street = await openModel(document.querySelector('canvas'), { eye: [-71, 2.6, 4.5], look: [-64, 1, 8], progress: p => { say.textContent = `Loading Elm Street, ${Math.round(p * 100)}%`; } });
const { THREE, scene } = street;

// The crosswalk comes from the street's own records: the painted one that spans the whole road.
const box = r => { const xs = r.g[0].map(p => p[0]), zs = r.g[0].map(p => p[1]); return { x: (Math.min(...xs) + Math.max(...xs)) / 2, z0: Math.min(...zs), z1: Math.max(...zs) }; };
const cross = street.records.filter(r => r.n === 'Crosswalk' && r.g).map(box).find(b => b.z1 - b.z0 > 8 && b.x > -60);
if (!cross) throw Error('No crosswalk found in the street records.');
const walkway = (x, side) => street.curb(x, side) + side * 1.4;                 // a little in from the curb

// A person made of simple shapes. Forward is +x. Each leg and arm turns at its top.
const person = new THREE.Group(), skin = c => new THREE.MeshStandardMaterial({ color: c, roughness: .7 });
const part = (geo, mat, x, y, z, parent = person) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.layers.enable(3); parent.add(m); return m; };   // layer 3 casts a shadow
const limb = (len, r, mat, x, y, z) => { const pivot = new THREE.Group(); pivot.position.set(x, y, z); person.add(pivot); part(new THREE.CapsuleGeometry(r, len, 4, 10), mat, 0, -len / 2 - r, 0, pivot); return pivot; };
const coat = skin(0x2f6fdb), pants = skin(0x2a2d34), face = skin(0xe0b48f);
part(new THREE.CapsuleGeometry(.17, .42, 4, 12), coat, 0, 1.2, 0); part(new THREE.SphereGeometry(.12, 20, 14), face, 0, 1.68, 0);
const legs = [-.09, .09].map(z => limb(.72, .065, pants, 0, .88, z)), arms = [-.24, .24].map(z => limb(.5, .05, coat, 0, 1.42, z));
scene.add(person);

// The route: along one sidewalk to the crosswalk, across, then along the other sidewalk.
const near = 1, far = -1, start = [-64, walkway(-64, near)], kerbA = [cross.x, walkway(cross.x, near)], kerbB = [cross.x, walkway(cross.x, far)], end = [6, walkway(6, far)];
const legA = findPath(street, start, kerbA, { room: .3 }), legC = findPath(street, kerbB, end, { room: .3 });
if (!legA || !legC) throw Error('No way along the sidewalk. Try other start and end spots.');
const legB = Array.from({ length: 40 }, (_, i) => [cross.x, kerbA[1] + (kerbB[1] - kerbA[1]) * i / 39]);
const path = [...legA, ...legB, ...legC], waitAt = legA.length - 1;
street.line(path, { color: '#2f6fdb', width: .08, alpha: .5 });

const long = path.reduce((s, p, i) => i ? s + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0, 0);
let gone = 0, waited = 0, heading = 0, stride = 0;
street.onFrame(dt => {
  let i = Math.floor(gone);
  if (i >= path.length - 1) { say.textContent = `Made it: ${Math.round(long * 3.28)} feet. Click Walk again to repeat.`; return false; }
  if (waited < 2 && gone > waitAt) { gone = waitAt; i = waitAt; }               // never skip the curb, even at a low frame rate
  const waiting = i === waitAt && waited < 2;                                  // stop at the curb and look both ways
  if (waiting) { waited += dt; person.rotation.y = heading + Math.sin(waited * 5) * .6; say.textContent = 'Waiting at the curb, looking both ways'; return; }
  const step = Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]) || .01;
  gone = Math.min(gone + dt * 1.35 / step, path.length - 1); i = Math.floor(gone);   // 1.35 m/s, a normal walking pace
  const a = path[i], b = path[Math.min(i + 1, path.length - 1)], f = gone - i, x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f;
  const ahead = path[Math.min(path.length - 1, i + 5)];
  if (Math.hypot(ahead[0] - x, ahead[1] - z) > .05) { const want = Math.atan2(-(ahead[1] - z), ahead[0] - x); heading += Math.atan2(Math.sin(want - heading), Math.cos(want - heading)) * Math.min(1, dt * 6); }
  stride += dt * 7; const swing = Math.sin(stride) * .5;
  legs[0].rotation.z = swing; legs[1].rotation.z = -swing; arms[0].rotation.z = -swing * .8; arms[1].rotation.z = swing * .8;
  const y = street.height(x, z); person.position.set(x, y + Math.abs(Math.cos(stride)) * .03, z); person.rotation.y = heading;
  street.follow(x, y + 1, z, heading);
  say.textContent = i > waitAt && i < waitAt + legB.length ? `Crossing Elm Street, ${(Math.abs(kerbA[1] - kerbB[1]) * 3.28).toFixed(0)} feet to the other side` : street.road(x, z) ? 'On the road' : 'On the sidewalk';
});

const again = document.querySelector('.actions').appendChild(document.createElement('button'));
again.textContent = 'Walk again'; again.onclick = () => { gone = 0; waited = 0; street.redraw(); };
