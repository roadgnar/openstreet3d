// GOAT simulator: a duck boat parade down Elm Street, a full 3D model of a real street. The crowd loses it.
// A parody. Not affiliated with or endorsed by anyone named here, any team or any league.
import { openModel } from 'https://openstreet3d.org/lib/model.js';

// CHANGE THIS: who rides the boat, what the crowd yells, how fast the parade goes (metres a second) and how many fans line the street.
const HERO = 'Tom Brady', SPEED = 3, FANS = 40;
const CHEERS = [`IT'S ${HERO.toUpperCase()}!!`, 'OMG IT\'S THE GOAT', 'GOAT! GOAT! GOAT!', 'LET\'S GO PATRIOTS!', 'SIGN MY FOAM FINGER', 'I NAMED MY KID AFTER YOU', 'ONE MORE SEASON!!', 'THAT\'S MY QUARTERBACK', 'BEST DAY OF MY LIFE', 'I CAN SEE HIM!!'];
const FROM = -70, TO = 45;   // the parade route, along the street (x, in metres)

const say = document.querySelector('output');
const street = await openModel(document.querySelector('canvas'), { progress: p => { say.textContent = `Loading Elm Street, ${Math.round(p * 100)}%. The crowd is gathering.`; } });
const { THREE, scene } = street, paint = color => new THREE.MeshStandardMaterial({ color, roughness: .5 });

// The duck boat: a hull on wheels, with the GOAT standing up front. x is along the street, z across it, y is up.
const boat = new THREE.Group(), part = (shape, color, x, y, z) => { const m = new THREE.Mesh(shape, paint(color)); m.position.set(x, y, z); boat.add(m); return m; };
part(new THREE.BoxGeometry(9, 1.6, 2.6), 0xd9302b, 0, 1.5, 0); part(new THREE.BoxGeometry(9.2, .3, 2.7), 0xffffff, 0, 2.2, 0); part(new THREE.BoxGeometry(2.2, 1.2, 2.4), 0xf2c230, 3.6, 1.6, 0);
part(new THREE.BoxGeometry(8, .12, 2.6), 0x1c3f94, -.3, 3.6, 0); for (const x of [-3.6, 3.2]) for (const z of [-1.2, 1.2]) part(new THREE.BoxGeometry(.1, 1.4, .1), 0xffffff, x, 2.9, z);
for (const x of [-3, 0, 3]) for (const z of [-1.35, 1.35]) part(new THREE.CylinderGeometry(.55, .55, .4, 20), 0x15171a, x, .55, z).rotation.x = Math.PI / 2;
part(new THREE.CylinderGeometry(.28, .28, 1.1, 16), 0x0b2a5b, 2.4, 2.9, 0); part(new THREE.SphereGeometry(.22, 16, 12), 0xe8b48a, 2.4, 3.65, 0);   // the GOAT
const arm = part(new THREE.CylinderGeometry(.07, .07, .8, 8), 0x0b2a5b, 2.4, 3.6, .35);
scene.add(boat);
const hero = street.label(new THREE.Vector3(), `${HERO} 🐐`);

// The crowd: people on both sidewalks, each with a speech bubble that pops when the boat goes by.
const fans = Array.from({ length: FANS }, (_, i) => {
  const x = FROM + 4 + (TO - FROM - 8) * Math.random(), side = i % 2 ? 1 : -1, z = street.curb(x, side) + side * (1 + Math.random() * 1.5), y = street.height(x, z);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.22, .9, 4, 8), paint(new THREE.Color().setHSL(Math.random(), .6, .5)));
  body.position.set(x, y + .7, z); scene.add(body);
  const bubble = street.label(new THREE.Vector3(x, y + 2.2, z), ''); bubble.e.style.display = 'none';
  return { body, bubble, y: y + .7, cheered: false };
});

let x = FROM, laps = 0;
street.onFrame(dt => {
  x += SPEED * dt;
  if (x > TO) { x = FROM; laps++; fans.forEach(f => { f.cheered = false; f.bubble.e.style.display = 'none'; }); }
  const z = (street.curb(x, -1) + street.curb(x, 1)) / 2, y = street.height(x, z);
  boat.position.set(x, y, z); hero.at.set(x + 2.4, y + 4.6, z);
  arm.rotation.x = Math.sin(performance.now() / 150) * .8;   // waving
  for (const f of fans) {
    const near = Math.abs(f.body.position.x - x) < 7;
    f.body.position.y = f.y + (near ? Math.abs(Math.sin(performance.now() / 120 + f.y)) * .4 : 0);   // jumping
    if (near && !f.cheered) { f.cheered = true; f.bubble.e.textContent = CHEERS[Math.floor(Math.random() * CHEERS.length)]; f.bubble.e.style.display = ''; }
  }
  street.follow(x, y + 3, z, 0);
  say.textContent = `${HERO} is on parade. ${fans.filter(f => f.cheered).length} fans have lost their minds${laps ? `, ${laps} lap${laps > 1 ? 's' : ''} in` : ''}.`;
});
