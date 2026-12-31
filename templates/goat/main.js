// GOAT parade: a duck boat rolls down Elm Street in Somerville, MA, a full 3D model of a real street, and the crowd loses it.
// Parody. Not affiliated with or endorsed by anyone named.
import { openModel } from 'https://openstreet3d.org/lib/model.js';

// CHANGE THIS: who rides up front, what the crowd yells, how fast the parade goes (metres a second) and how many fans turn out.
const HERO = 'Tom Brady', SPEED = 2.6, FANS = 150, FROM = -84, TO = 62;   // the route runs along x, in metres
const CHEERS = [`IT'S ${HERO.toUpperCase()}!!`, "OMG IT'S THE GOAT", 'GOAT! GOAT! GOAT!', "LET'S GO PATRIOTS!", 'I NAMED MY KID AFTER YOU', 'ONE MORE SEASON!!', 'BEST DAY OF MY LIFE', 'SIGN MY FOAM FINGER'];

const say = document.querySelector('output');
const street = await openModel(document.querySelector('canvas'), { eye: [FROM + 28, 4.2, 4.5], look: [FROM + 15, 2.4, 0], fov: 50, progress: p => { say.textContent = `Loading Elm Street, ${Math.round(p * 100)}%`; } });
const { THREE, scene, camera } = street;
const mat = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .5, ...o }), shade = m => { m.traverse(o => { o.castShadow = true; }); return m; };

// The duck boat, an amphibious truck: x is forward, y is up, z is across. Swap in your own model here.
function duckBoat() {
  const boat = new THREE.Group(), add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); boat.add(o); return o; };
  const side = (points, width, m, bevel = .08) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth: width, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 10 }); g.translate(0, 0, -width / 2); return add(g, m, 0, 0, 0); };
  const hull = mat(0x1d3f7a, { clearcoat: .8, clearcoatRoughness: .2, roughness: .35 }), white = mat(0xf4f5f6, { roughness: .4 }), dark = mat(0x16181b, { roughness: .9 }), steel = mat(0xb8bec5, { metalness: 1, roughness: .3 });
  side([[-4.6, .95], [3.0, .95], [4.75, 1.95], [4.7, 2.2], [-4.6, 2.2], [-4.75, 1.4]], 2.36, hull);   // the hull, with the bow raised for the water
  side([[-4.68, 2.12], [4.74, 2.12], [4.74, 2.32], [-4.68, 2.32]], 2.44, white, .03);                     // the white rail
  side([[-4.5, 3.62], [2.55, 3.62], [2.75, 3.74], [-4.6, 3.74]], 2.5, white, .06);                       // the canopy
  const glass = add(new THREE.BoxGeometry(.06, .95, 2.2), mat(0x9fb4c8, { metalness: .3, roughness: .05, transparent: true, opacity: .45 }), 2.62, 2.85, 0); glass.rotation.z = -.28;
  for (const x of [-4.3, -1.6, 1.1, 2.45]) for (const z of [-1.18, 1.18]) add(new THREE.CylinderGeometry(.04, .04, 1.4, 10), steel, x, 2.95, z);
  for (const x of [3.05, -1.55, -3.2]) for (const z of [-1.16, 1.16]) { const t = add(new THREE.CylinderGeometry(.56, .56, .42, 32), dark, x, .56, z), r = add(new THREE.CylinderGeometry(.3, .3, .44, 20), steel, x, .56, z); t.rotation.x = r.rotation.x = Math.PI / 2; }
  for (const z of [-.8, .8]) add(new THREE.SphereGeometry(.12, 16, 12), mat(0xfff3d6, { emissive: 0xfff3d6, emissiveIntensity: 1.2 }), 4.62, 2.05, z);
  // Passengers along the benches, and the hero standing up front with one arm in the air.
  for (let i = 0; i < 12; i++) boat.add(person(-3.9 + (i >> 1) * 1.1, 1.45, i % 2 ? .6 : -.6, .82));   // seated, so only their top half shows
  const hero = person(1.7, 2.25, 0, 1.08, 0x0e2a55); boat.add(hero);
  return { boat: shade(boat), arm: hero.userData.arm };
}
// A person: legs, a coat, a head and two arms. Scale 1 is about 1.75 m tall.
function person(x, y, z, s = 1, coat = new THREE.Color().setHSL(Math.random(), .45 + Math.random() * .3, .3 + Math.random() * .3)) {
  const p = new THREE.Group(), skin = mat([0xf1c7a5, 0xd59a6f, 0x9a6440, 0x5e3a22][Math.random() * 4 | 0]), cloth = mat(coat), jeans = mat(0x2c3446, { roughness: .8 });
  const part = (geo, m, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); p.add(o); return o; };
  part(new THREE.CapsuleGeometry(.13, .6, 4, 10), jeans, 0, .45, 0); part(new THREE.CapsuleGeometry(.19, .42, 6, 14), cloth, 0, 1.12, 0); part(new THREE.SphereGeometry(.12, 18, 14), skin, 0, 1.6, 0); part(new THREE.SphereGeometry(.127, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat([0x1b1410, 0x3b2516, 0x8a6a3a, 0x6b6b6b][Math.random() * 4 | 0], { roughness: .9 }), 0, 1.62, -.01);
  part(new THREE.CapsuleGeometry(.055, .5, 4, 8), cloth, 0, 1.15, -.24).rotation.x = .15;
  const arm = new THREE.Group(); arm.position.set(0, 1.38, .24); p.add(arm); const a = new THREE.Mesh(new THREE.CapsuleGeometry(.055, .5, 4, 8), cloth); a.position.y = .3; arm.add(a);
  p.userData.arm = arm; p.position.set(x, y, z); p.scale.setScalar(s); return p;
}

const { boat, arm } = duckBoat(); scene.add(boat);
// Confetti over the boat.
const BITS = 700, bits = new Float32Array(BITS * 3), tints = new Float32Array(BITS * 3), hue = new THREE.Color();
for (let i = 0; i < BITS; i++) { bits.set([(Math.random() - .5) * 16, Math.random() * 9, (Math.random() - .5) * 9], i * 3); hue.setHSL(Math.random(), .8, .6).toArray(tints, i * 3); }
const confetti = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(bits, 3)).setAttribute('color', new THREE.BufferAttribute(tints, 3)), new THREE.PointsMaterial({ size: .07, vertexColors: true }));
confetti.frustumCulled = false; scene.add(confetti);
// The crowd lines both sidewalks.
const centre = x => { const a = street.curb(x, -1), b = street.curb(x, 1); return a != null && b != null ? (a + b) / 2 : .5; };
const fans = Array.from({ length: FANS }, (_, i) => {
  const x = FROM + 6 + (TO - FROM - 10) * (i + Math.random()) / FANS, s = i % 2 ? 1 : -1, z = (street.curb(x, s) ?? s * 6) + s * (.6 + Math.random() * 1.8), y = street.height(x, z);
  const f = shade(person(x, y, z)); f.rotation.y = s * Math.PI / 2 + (Math.random() - .5) * .6; scene.add(f); return { f, y, x, jump: Math.random() * 6 };
});
// Speech bubbles: at most three at a time, each fades after a couple of seconds.
const bubbles = Array.from({ length: 3 }, () => { const b = document.createElement('div'); b.className = 'bubble'; b.style.opacity = 0; document.body.append(b); return { b, fan: null, until: 0 }; });
const spot = new THREE.Vector3();

let x = FROM + 16, z = centre(x), t = 0, said = 0;   // start in the thick of it
const eye = new THREE.Vector3(x + 13, 4, z + 1.2), look = new THREE.Vector3(x - 1, 2.4, z);
// The viewer keeps its camera close, between the buildings. Take it over, as the site's showcases do.
const lookAt = camera.lookAt.bind(camera); camera.lookAt = () => { camera.position.copy(eye); lookAt(look); };
street.onFrame(dt => {
  t += dt; x += SPEED * dt; if (x > TO) x = FROM;
  z += (centre(x + 6) - z) * Math.min(1, dt), boat.position.set(x, street.height(x, z), z);
  arm.rotation.x = -2.6 + Math.sin(t * 7) * .35;   // waving
  for (let i = 0; i < BITS; i++) { bits[i * 3 + 1] -= dt * (.8 + (i % 7) * .1); bits[i * 3] += Math.sin(t * 2 + i) * dt * .3; if (bits[i * 3 + 1] < 0) bits[i * 3 + 1] = 9; }
  confetti.geometry.attributes.position.needsUpdate = true; confetti.position.set(x, boat.position.y, z);
  for (const fan of fans) { const near = Math.abs(fan.x - x) < 10; fan.f.position.y = fan.y + (near ? Math.abs(Math.sin(t * 6 + fan.jump)) * .28 : 0); fan.f.userData.arm.rotation.x = near ? -2.5 + Math.sin(t * 9 + fan.jump) * .4 : 0; }
  // A new cheer from someone near the boat, now and then.
  const free = bubbles.find(q => q.until < t), close = fans.filter(q => Math.abs(q.x - x - 3) < 9 && !bubbles.some(o => o.fan === q && o.until > t));
  if (free && close.length && t > said + .7) { said = t; free.fan = close[Math.random() * close.length | 0]; free.until = t + 2.4; free.b.textContent = CHEERS[Math.random() * CHEERS.length | 0]; }
  for (const q of bubbles) {
    if (!q.fan) continue; spot.copy(q.fan.f.position).setY(q.fan.f.position.y + 2.15).project(camera);
    q.b.style.opacity = q.until > t && spot.z < 1 ? 1 : 0; q.b.style.transform = `translate(-50%, -100%) translate(${Math.min(innerWidth - 130, Math.max(130, (spot.x + 1) / 2 * innerWidth))}px, ${(1 - spot.y) / 2 * innerHeight}px)`;
  }
  // The camera rides ahead of the boat, looking back at it.
  eye.lerp(new THREE.Vector3(x + 13, boat.position.y + 4, z + 1.2), Math.min(1, dt * 2)); look.lerp(new THREE.Vector3(x - 1, boat.position.y + 2.4, z), Math.min(1, dt * 3));
  camera.lookAt();
  say.textContent = `${HERO} is on parade. ${fans.filter(f => f.x < x).length} fans have lost their minds.`;
});
