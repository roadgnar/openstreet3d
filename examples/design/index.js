// Redesign a street and find out if it fits between the real curbs.
import { openModel, dxf, save } from 'https://openstreet3d.org/lib/model.js';

const say = document.querySelector('output');
const street = await openModel(document.querySelector('canvas'), { eye: [-63.4, 3.7, .55], look: [-48, -.2, .6], fov: 58, progress: p => { say.textContent = `Loading Elm Street, ${Math.round(p * 100)}%`; } });
const { THREE } = street, feet = m => Math.round(m * 3.28084 * 2) / 2, x0 = -61, x1 = -32.5;
const plan = { bike: true, lanes: 1, parking: 1 };                                         // what the street should have
const curb = side => { const at = []; for (let x = -74; x <= -37; x++) at.push(street.curb(x, side)); return x => { const t = Math.max(0, Math.min(35.99, x + 74)), i = t | 0; return at[i] + (at[i + 1] - at[i]) * (t - i); }; };
const left = curb(-1), right = curb(1), width = right(-50) - left(-50);
let edges = [];

function draw() {
  const parts = []; if (plan.parking === 2) parts.push(['Parking', 2.4]);
  if (plan.bike) parts.push(['Bike lane', 2], ['Buffer', .9]);
  for (let i = 0; i < plan.lanes; i++) parts.push(['Travel lane', 3.35]);
  if (plan.parking) parts.push(['Parking', 2.4]);
  const used = parts.reduce((s, p) => s + p[1], 0), spare = width - used, at = d => x => Math.min(left(x) + d, right(x));
  street.clear(); street.band(x0, x1, at(.02), at(width), { color: '#45474a', alpha: .8 });
  edges = [0]; let d = 0;
  const post = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5 }), drawn = street.band(x0, x1, at(0), at(.05), { color: '#ffffff' }).parent;
  for (const [name, w] of parts) {
    if (d + w > width + .01) break;
    if (name === 'Bike lane') street.band(x0, x1, at(d + .1), at(d + w), { color: '#33f2ad', paint: true, order: 2 });
    if (name === 'Buffer') for (let x = x0 + .8; x < x1; x += 3.2) { const z = left(x) + d + w / 2, p = new THREE.Mesh(new THREE.CylinderGeometry(.045, .055, .9, 12), post); p.position.set(x, street.height(x, z) + .45, z); drawn.add(p); }
    if (name === 'Buffer') street.line(Array.from({ length: 17 }, (_, i) => { const x = x0 + i * 1.7; return [[x, left(x) + d + .1], [x + .75, left(x + .75) + d + w]]; }), { color: '#ffffff', width: .12, up: .014 });
    if (name === 'Parking') for (let x = x0 + 1; x < x1; x += 6.1) street.band(x, x + .11, at(d), at(d + w), { color: '#ffffff', order: 3 });
    d += w; edges.push(d); street.band(x0, x1, at(d), at(d + .11), { color: '#ffffff', order: 3 });
  }
  const fits = spare > -.01, wider = fits && spare > .4;
  if (wider) { street.band(x0, x1, at(d + .1), at(width), { color: '#b8b2a8', alpha: .94, order: 2 }); street.line(Array.from({ length: 19 }, (_, i) => { const x = x0 + i * 1.5; return [[x, left(x) + d + .15], [x, right(x)]]; }), { color: '#77716a', width: .03, up: .016 }); }
  let p = 0; for (const [name, w] of [...parts, ...(wider ? [['New sidewalk', spare]] : [])]) { if (p + w > width + .01) break; if (w > 1.2) street.label([-52, .25, left(-52) + p + w / 2], `${name} ${feet(w)} ft`); p += w; }
  say.textContent = fits ? `It fits in ${feet(width)} feet${wider ? `, with ${feet(spare)} feet left for a wider sidewalk` : ''}.` : `It does not fit. You need ${feet(used)} feet and the street has ${feet(width)}.`;
}

const actions = document.querySelector('.actions'), add = (name, press, on) => { const b = actions.appendChild(document.createElement('button')); const show = () => { b.textContent = name(); b.className = `btn small${on() ? '' : ' line'}`; b.setAttribute('aria-pressed', on()); }; b.onclick = () => { press(); show(); draw(); }; show(); };
add(() => 'Bike lane', () => { plan.bike = !plan.bike; }, () => plan.bike);
add(() => `Parking: ${['none', 'one side', 'both sides'][plan.parking]}`, () => { plan.parking = (plan.parking + 1) % 3; }, () => plan.parking > 0);
add(() => (plan.lanes === 2 ? 'Two travel lanes' : 'One travel lane'), () => { plan.lanes = 3 - plan.lanes; }, () => plan.lanes === 2);
const file = actions.appendChild(document.createElement('button')); file.className = 'btn small line'; file.textContent = 'Save for CAD';
file.onclick = () => { const lines = []; for (const [layer, f] of [['CURB', left], ['CURB', right], ...edges.slice(1).map(d => ['STRIPE', x => left(x) + d])]) for (let x = x0; x < x1; x += .5) lines.push([layer, x, -f(x), x + .5, -f(x + .5)]); save(dxf(lines), 'elm-street-design.dxf'); };
draw();
