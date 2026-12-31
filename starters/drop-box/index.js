// Click the street to drop a delivery box. It falls, bounces and settles on the real ground, curbs and all.
import { openModel } from 'https://openstreet3d.org/lib/model.js';

const say = document.querySelector('output');
const street = await openModel(document.querySelector('canvas'), { eye: [-56, 3.2, 9], look: [-47, .2, 4], progress: p => { say.textContent = `Loading Elm Street, ${Math.round(p * 100)}%`; } });
const { THREE, scene } = street, V = THREE.Vector3, g = 9.81, size = new V(.5, .36, .4);   // metres: long, tall, wide

// A cardboard box with a strip of tape.
function makeBox() {
  const b = new THREE.Group(), card = new THREE.MeshStandardMaterial({ color: 0xb8865a, roughness: .9 }), tape = new THREE.MeshStandardMaterial({ color: 0xd9c49a, roughness: .5 });
  for (const [geo, mat] of [[new THREE.BoxGeometry(size.x, size.y, size.z), card], [new THREE.BoxGeometry(size.x + .004, size.y + .004, .07), tape]]) { const m = new THREE.Mesh(geo, mat); m.layers.enable(3); b.add(m); }   // layer 3 casts a shadow
  scene.add(b); return b;
}
// The eight corners of the box where it is now.
const corners = b => [-1, 1].flatMap(i => [-1, 1].flatMap(j => [-1, 1].map(k => new V(i * size.x / 2, j * size.y / 2, k * size.z / 2).applyQuaternion(b.quaternion).add(b.position))));

const boxes = [];
function drop(x, z) {
  if (boxes.length >= 8) scene.remove(boxes.shift().mesh);                       // keep the street tidy
  const mesh = makeBox(), from = street.height(x, z) + 5;
  mesh.position.set(x, from, z); mesh.quaternion.setFromEuler(new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3));
  boxes.push({ mesh, v: new V((Math.random() - .5) * .6, 0, (Math.random() - .5) * .6), spin: new V().randomDirection().multiplyScalar(3), from, t: 0, hit: 0, done: false });
}

street.onFrame(dt => {
  let moving = false;
  for (const b of boxes) {
    if (b.done) continue; moving = true; const m = b.mesh; b.t += dt;
    b.v.y -= g * dt; m.position.addScaledVector(b.v, dt);                          // gravity
    m.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(b.spin.clone().normalize(), b.spin.length() * dt));
    // Push any corner that went into the ground back out, and bounce.
    const deepest = corners(m).reduce((d, c) => Math.max(d, street.height(c.x, c.z) - c.y), 0);
    if (deepest > 0) {
      m.position.y += deepest;
      if (!b.hit) b.hit = Math.abs(b.v.y);
      b.v.y = Math.abs(b.v.y) * .35; b.v.x *= .6; b.v.z *= .6; b.spin.multiplyScalar(.55);   // lose energy at each bounce
      if (b.v.y < .4) settle(b);
    }
  }
  return moving;
});

// Lay the box flat on the ground under it: fit a slope through the ground at its four bottom corners.
function settle(b) {
  const m = b.mesh, yaw = new THREE.Euler().setFromQuaternion(m.quaternion, 'YXZ').y, flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0));
  const foot = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => new V(i * size.x / 2, 0, k * size.z / 2).applyQuaternion(flat).add(m.position)).map(c => [c.x, street.height(c.x, c.z), c.z]);
  const along = new V(...foot[1]).sub(new V(...foot[0])).add(new V(...foot[2]).sub(new V(...foot[3]))), across = new V(...foot[3]).sub(new V(...foot[0])).add(new V(...foot[2]).sub(new V(...foot[1])));
  const up = across.clone().cross(along).normalize(); if (up.y < 0) up.negate();
  m.quaternion.copy(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), up).multiply(flat));
  m.position.y += corners(m).reduce((d, c) => Math.max(d, street.height(c.x, c.z) - c.y), -Infinity);   // rest it on the highest ground under it
  b.done = true;
  const tilt = Math.acos(up.y) * 180 / Math.PI, where = street.road(m.position.x, m.position.z) ? 'the road' : 'the sidewalk';
  say.textContent = `Landed on ${where}, tilted ${tilt.toFixed(1)}°. It fell ${Math.round((b.from - m.position.y) * 3.28)} feet and hit at ${(b.hit * 2.237).toFixed(0)} mph. Click to drop another.`;
}

street.onClick((x, z) => { drop(x, z); street.redraw(); });
say.textContent = 'Click the street to drop a box. Try the edge of a curb.';
drop(-47, street.curb(-47, 1));                                                     // one on the curb to start
