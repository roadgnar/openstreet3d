// GOAT parade: a duck boat rolls down Elm Street in Somerville, MA, a full 3D model of a real street, and the crowd loses it.
// Parody. Not affiliated with or endorsed by anyone named. Every person here is a generic CC0 figure: nobody's real face or likeness.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { openModel } from 'https://openstreet3d.org/lib/model.js';

// CHANGE THIS: who rides up front, what the crowd yells, how fast the parade goes (metres a second) and how many fans turn out.
const HERO = 'Tom Brady', SPEED = 2.2, FANS = 340, FROM = -84, TO = 40;   // the route runs along x, in metres
const CHEERS = [`IT'S ${HERO.toUpperCase()}!!`, "OMG IT'S THE GOAT", 'GOAT! GOAT! GOAT!', 'I NAMED MY KID AFTER YOU', 'ONE MORE SEASON!!', 'BEST DAY OF MY LIFE', 'SIGN MY FOAM FINGER', 'WE LOVE YOU!!'];
// The people and their moves: free CC0 models by Quaternius, next to this file in assets/. A copy made with curl loads them from the site.
const ASSETS = await fetch('assets/people.glb', { method: 'HEAD' }).then(r => r.ok ? 'assets/' : null, () => null) ?? 'https://openstreet3d.org/templates/goat/assets/';

const say = document.querySelector('output');
const street = await openModel(document.querySelector('canvas'), { eye: [FROM + 30, 3, 3], look: [FROM + 15, 2.6, 0], fov: 42, progress: p => { say.textContent = `Loading Elm Street, ${Math.round(p * 100)}%`; } });
say.textContent = 'Loading the crowd';
const { scene, camera } = street, gltf = await new GLTFLoader().loadAsync(ASSETS + 'people.glb'), rand = seeded(156), pick = a => a[rand() * a.length | 0];
function seeded(n) { return () => (n = (n * 16807) % 2147483647) / 2147483647; }   // the same crowd every time: change the number for another
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .5, ...o }), mover = o => { o.traverse(q => q.layers.enable(3)); return o; };   // layer 3: casts a moving shadow

// ---- The duck boat: an amphibious WWII-style truck. A boat hull on six wheels, a canopy on posts, rails. x is forward, y up, z across.
function duckBoat() {
  const boat = new THREE.Group(), add = (geo, m, x, y, z, parent = boat) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const navy = 0x1b2c4f, white = mat(0xf2f3f1, { roughness: .35 }), steel = mat(0xc4c9cf, { metalness: 1, roughness: .3 }), rubber = mat(0x141516, { roughness: .9 });
  // The hull, lofted through cross-sections from stern to bow: each row is x and, from the keel up, [height, half width]. Navy below, white above.
  const rows = [[-4.8, [[.95, .9], [1.15, 1.18], [1.6, 1.22], [2.15, 1.24]]], [-4.5, [[.78, .95], [1.05, 1.22], [1.6, 1.26], [2.15, 1.27]]], [2.9, [[.78, .95], [1.05, 1.22], [1.6, 1.26], [2.15, 1.27]]],
    [3.9, [[.95, .8], [1.2, 1.1], [1.55, 1.2], [2.15, 1.24]]], [4.6, [[1.3, .45], [1.45, .85], [1.6, 1.0], [2.12, 1.12]]], [5.05, [[1.62, .15], [1.68, .42], [1.74, .58], [2.1, .7]]]];
  const p = [], c = [], band = [new THREE.Color(navy), new THREE.Color(navy), new THREE.Color(0xf2f3f1)], quad = (a, b, d, e, col) => { p.push(...a, ...b, ...d, ...a, ...d, ...e); for (let i = 0; i < 6; i++) c.push(col.r, col.g, col.b); };
  for (let r = 0; r < rows.length - 1; r++) for (const s of [-1, 1]) {
    const [x0, A] = rows[r], [x1, B] = rows[r + 1];
    for (let k = 0; k < 3; k++) quad([x0, A[k][0], s * A[k][1]], [x1, B[k][0], s * B[k][1]], [x1, B[k + 1][0], s * B[k + 1][1]], [x0, A[k + 1][0], s * A[k + 1][1]], band[k]);
    if (s > 0) quad([x0, A[0][0], A[0][1]], [x1, B[0][0], B[0][1]], [x1, B[0][0], -B[0][1]], [x0, A[0][0], -A[0][1]], band[0]);   // the bottom
    if (s > 0 && r >= 2) quad([x0, A[3][0], -A[3][1]], [x1, B[3][0], -B[3][1]], [x1, B[3][0], B[3][1]], [x0, A[3][0], A[3][1]], band[2]);   // the foredeck
  }
  for (let k = 0; k < 3; k++) { const [, S] = rows[0]; quad([-4.8, S[k][0], -S[k][1]], [-4.8, S[k][0], S[k][1]], [-4.8, S[k + 1][0], S[k + 1][1]], [-4.8, S[k + 1][0], -S[k + 1][1]], band[k]); }   // the flat stern
  const hull = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); hull.computeVertexNormals();
  add(hull, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .1, side: THREE.DoubleSide }), 0, 0, 0);
  add(new THREE.BoxGeometry(7.4, .06, 2.3), mat(0x3b3f45, { roughness: .8 }), -.9, 1.72, 0);                                     // the deck the riders stand on
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(9.7, .07, .09), white, .1, 2.17, s * 1.27);                                // gunwale caps
  // Six wheels: one axle under the bow, two at the back.
  const wheels = [];
  for (const x of [3.05, -1.75, -3.1]) for (const s of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(x, .56, s * 1.02); boat.add(w); wheels.push(w);
    add(new THREE.TorusGeometry(.42, .15, 14, 32), rubber, 0, 0, s * .02, w); add(new THREE.CylinderGeometry(.3, .3, .26, 24).rotateX(Math.PI / 2), mat(0x5a5f66, { metalness: .6, roughness: .4 }), 0, 0, 0, w);
    add(new THREE.CylinderGeometry(.1, .1, .3, 12).rotateX(Math.PI / 2), steel, 0, 0, s * .03, w);
  }
  // The canopy roof on steel posts, a windshield up front, and rails along both sides.
  add(new THREE.BoxGeometry(7.3, .09, 2.62), white, -1.05, 3.78, 0); for (const s of [-1, 1]) add(new THREE.BoxGeometry(7.3, .2, .03), mat(navy), -1.05, 3.68, s * 1.31);
  add(new THREE.BoxGeometry(.03, .2, 2.62), mat(navy), -4.7, 3.68, 0); add(new THREE.BoxGeometry(.03, .2, 2.62), mat(navy), 2.6, 3.68, 0);
  for (const x of [-4.55, -2.7, -.85, 1, 2.5]) for (const s of [-1, 1]) add(new THREE.CylinderGeometry(.035, .035, 1.62, 10), steel, x, 2.97, s * 1.2);
  const glass = add(new THREE.BoxGeometry(.05, .85, 2.3), new THREE.MeshPhysicalMaterial({ color: 0xa9c3d6, roughness: .05, metalness: .2, transparent: true, opacity: .35 }), 2.72, 2.6, 0); glass.rotation.z = -.32;
  for (const s of [-1, 1]) { for (const y of [2.55, 2.95]) add(new THREE.CylinderGeometry(.025, .025, 7.1, 8).rotateZ(Math.PI / 2), steel, -1, y, s * 1.21); }
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(.08, .08, .12, 20).rotateZ(Math.PI / 2), mat(0xfff6dc, { emissive: 0xfff2cc, emissiveIntensity: .6 }), 4.1, 2.22, s * .95);   // headlights
  add(new THREE.BoxGeometry(.12, .14, 1.5), mat(0x2b2e33, { metalness: .5, roughness: .5 }), 4.75, 1.15, 0);                                              // bumper
  for (const s of [-1, 1]) { const ring = add(new THREE.TorusGeometry(.3, .07, 12, 32), mat(0xff6a13, { roughness: .6 }), -2.4, 1.7, s * 1.3); ring.rotation.y = 0; }   // life rings
  return { boat, wheels };
}

// ---- People. Two bodies, five hairstyles and a few moves, all shared: each move plays once on its own skeleton and many fans use it.
const part = name => gltf.scenes.find(s => s.name === name), clip = name => gltf.animations.find(a => a.name === name);
const names = new Set(); part('man').traverse(o => names.add(o.name));   // the loader numbers repeated bone names (pelvis_3): undo that, so moves fit every body
const plain = n => names.has(n) ? n : names.has(n.replace(/_\d+$/, '')) ? n.replace(/_\d+$/, '') : n;
gltf.scenes.forEach(s => s.traverse(o => { o.name = plain(o.name); })); gltf.animations.forEach(a => a.tracks.forEach(k => { const [node, ...rest] = k.name.split('.'); k.name = [plain(node), ...rest].join('.'); }));
const tex = (f, color = true) => { const t = new THREE.TextureLoader().load(ASSETS + f); t.flipY = false; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; };
const BODY = { man: { skin: tex('man_light.jpg'), normal: tex('man_normal.jpg', false), hair: ['hair_simpleparted', 'hair_buzzed', 'hair_beard'] },
  woman: { skin: tex('woman_light.jpg'), normal: tex('woman_normal.jpg', false), hair: ['hair_long', 'hair_buns', 'hair_simpleparted'] } };
// Skin tones, light to deep. The body texture keeps only its shading; the tone sets the color. Everyone gets one of these, evenly.
const TONES = [0xf6d8c4, 0xeec1a0, 0xdba680, 0xc48a62, 0xa06a46, 0x7c4c2f, 0x5a3420, 0x3e2416];
// Jerseys in a home crowd's colors, with big block numbers. Plain on purpose: no names, logos or stripes. JERSEY_SHARE of fans wear one.
const JERSEYS = [[0x0c2340, 0xffffff], [0x0c2340, 0xc0c5cc], [0xc8102e, 0xffffff], [0xf4f4f2, 0x0c2340], [0xb8bec6, 0x0c2340]], JERSEY_SHARE = .8;   // [shirt, number]
const SHIRTS = [0x1b4fd1, 0x101418, 0x2a9d58, 0xf2b705, 0x8d99ae, 0xff7b00, 0x264653], PANTS = [0x22304a, 0x2b2b2b, 0x56657a, 0x7a6a55, 0x1d1f22, 0x3c4f6b];
const HAIR = [0x1a1410, 0x2e1f15, 0x4a3020, 0x8a6a3a, 0xc9a86b, 0x6d6d6d, 0x5a2a17];
// Clothes are painted onto the body by height: shoes, trousers or shorts, a shirt with short or long sleeves. Change the colors above.
const outfits = new Map();
function dress(kind, tone, shirt, pants, sleeve, shorts, number = 0, ink = 0xffffff) {
  const key = [kind, tone, shirt, pants, sleeve, shorts, number, ink].join(); if (outfits.has(key)) return outfits.get(key);
  const m = new THREE.MeshStandardMaterial({ map: BODY[kind].skin, normalMap: BODY[kind].normal, color: new THREE.Color(TONES[tone]).multiply(new THREE.Color(2.62, 5.43, 10.2)), roughness: .62 });   // divides out the texture's own tan
  const u = { shirt: { value: new THREE.Color(shirt) }, pants: { value: new THREE.Color(pants) }, cut: { value: new THREE.Vector3(sleeve, shorts, kind === 'man' ? 1.81 : 1.7) }, num: { value: number }, ink: { value: new THREE.Color(ink) } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = 'varying vec3 vBind;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;');
    s.fragmentShader = 'varying vec3 vBind;uniform vec3 shirt,pants,cut,ink;uniform float num;float cloth;\n' + DIGITS + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        float y = vBind.y / cut.z, ax = abs(vBind.x); vec3 wear = vec3(.06); cloth = 0.;
        if (y < .045) cloth = 1.; else if (y < .545 && y > cut.y) { cloth = 1.; wear = pants; } else if ((y >= .545 && y < .805 && ax < .19) || (y > .7 && y < .9 && ax >= .19 && ax < cut.x)) { cloth = 1.; wear = shirt; }
        if (num > 0. && wear == shirt && ax < .14 && y > .62 && y < .76) { float n = floor(num), one = n < 10. ? 1. : 0., X = (vBind.x + (one > 0. ? .045 : .1)) / .09, Y = (y - .62) / .14;   // the number, front and back
          if (one > 0. ? digit(int(n), vec2(X, Y)) > 0. : digit(int(n / 10.), vec2(X, Y)) + digit(int(mod(n, 10.)), vec2(X - 1.25, Y)) > 0.) wear = ink; }
        diffuseColor.rgb = mix(diffuseColor.rgb, wear, cloth);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, cloth * .8));')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .88, cloth);');
  };
  m.customProgramCacheKey = () => 'dressed'; outfits.set(key, m); return m;
}
// Block numbers, drawn like a seven-segment display: each digit lights some of seven bars.
const DIGITS = `float digit(int n, vec2 p) { if (p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1.) return 0.; int m = int[10](63, 6, 91, 79, 102, 109, 125, 7, 127, 111)[n]; float t = .24, on = 0.;
  if (p.y > 1. - t) on += float(m & 1); if (p.x > 1. - t && p.y > .5) on += float(m >> 1 & 1); if (p.x > 1. - t && p.y < .5) on += float(m >> 2 & 1); if (p.y < t) on += float(m >> 3 & 1);
  if (p.x < t && p.y < .5) on += float(m >> 4 & 1); if (p.x < t && p.y > .5) on += float(m >> 5 & 1); if (abs(p.y - .5) < t / 2.) on += float(m >> 6 & 1); return on; }\n`;
const hairMats = HAIR.map(c => mat(c, { roughness: .55, side: THREE.DoubleSide }));

// A rig is one skeleton playing one move. Fans share rigs, and their meshes are bound to it in "detached" mode, so each fan stands where it likes.
const MOVES = { cheer: 'Idle_Loop', wave: 'Idle_Loop', phone: 'Idle_Loop', dance: 'Dance_Loop', yell: 'Idle_Rail_Call', nod: 'Yes' };
const rigs = [];
function rig(kind, move, phase) {
  const root = clone(part(kind)), mixer = new THREE.AnimationMixer(root), action = mixer.clipAction(clip(MOVES[move])).play(); action.time = phase * action.getClip().duration;
  const meshes = []; root.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); }); meshes.sort((a, b) => b.geometry.attributes.position.count - a.geometry.attributes.position.count);
  const bones = Object.fromEntries(meshes[0].skeleton.bones.map(b => [b.name, b])), hair = {};
  for (const h of BODY[kind].hair) { let src; part(h).traverse(o => { if (o.isSkinnedMesh) src = o; }); hair[h] = { geometry: src.geometry, skeleton: new THREE.Skeleton(src.skeleton.bones.map(b => bones[b.name]), src.skeleton.boneInverses) }; }
  const r = { kind, move, phase, root, mixer, bones, body: meshes[0], eyes: root.getObjectByName('Eyes'), brows: root.getObjectByName('Eyebrows'), hair, hop: 0 }; rigs.push(r); return r;
}
// Arm poses on top of the moves: turn a bone so its child points along a direction (in the rig's own space: y up, the figure faces +z).
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3();
function point(bone, child, dir) {
  bone.updateWorldMatrix(true, true); va.setFromMatrixPosition(child.matrixWorld).sub(vb.setFromMatrixPosition(bone.matrixWorld)).normalize();
  qa.setFromUnitVectors(va, dir.normalize()); bone.parent.getWorldQuaternion(qb); bone.quaternion.premultiply(qb).premultiply(qa).premultiply(qb.invert());
}
function arms(r, t) {
  const b = r.bones, k = r.phase * 6.3, s = Math.sin(t * 7 + k);
  const up = (side, lift, reach, bend) => { point(b[`upperarm_${side}`], b[`lowerarm_${side}`], new THREE.Vector3(side === 'l' ? lift : -lift, 1, reach)); point(b[`lowerarm_${side}`], b[`hand_${side}`], new THREE.Vector3(side === 'l' ? bend : -bend, 1, reach + .2)); };
  if (r.move === 'cheer') { up('l', .45 + s * .15, .1, .1 + s * .2); up('r', .45 + s * .15, .1, .1 + s * .2); r.hop = Math.max(0, Math.sin(t * 7 + k)) * .22; }
  if (r.move === 'wave') up('r', .55, .2, .35 * Math.sin(t * 9 + k));
  if (r.move === 'phone') { point(b.upperarm_r, b.lowerarm_r, new THREE.Vector3(-.25, .55, .9)); point(b.lowerarm_r, b.hand_r, new THREE.Vector3(.1, .9, .6)); }
}
// One person: body and hair bound to a rig, standing at x, y, z and turned by turn (0 faces +z).
const ROUND = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 1.4);
function person(r, look, x, y, z, turn) {
  const p = new THREE.Group(), bind = (geometry, skeleton, material) => { const m = new THREE.SkinnedMesh(geometry, material); m.bindMode = THREE.DetachedBindMode; m.bind(skeleton, new THREE.Matrix4()); m.boundingSphere = ROUND; p.add(m); return m; };
  bind(r.body.geometry, r.body.skeleton, look.body); if (look.hair) bind(r.hair[look.hair].geometry, r.hair[look.hair].skeleton, look.hairMat);
  if (look.eyes) { bind(r.eyes.geometry, r.eyes.skeleton, look.eyes); bind(r.brows.geometry, r.brows.skeleton, look.hairMat); }
  if (r.move === 'phone') { const ph = bind(phone(r), r.body.skeleton, mat(0x15171a, { roughness: .3, metalness: .4 })); ph.frustumCulled = false; }
  p.position.set(x, y, z); p.rotation.y = turn; p.userData = { r, y }; return p;
}
// A phone in the right hand: a small box that is skinned to the hand bone, so it moves with whoever holds it.
function phone(r) {
  const i = r.body.skeleton.bones.indexOf(r.bones.hand_r), at = new THREE.Matrix4().copy(r.body.skeleton.boneInverses[i]).invert();
  const g = new THREE.BoxGeometry(.075, .012, .15).translate(-.09, -.03, 0).applyMatrix4(new THREE.Matrix4().extractRotation(at)).applyMatrix4(new THREE.Matrix4().makeTranslation(new THREE.Vector3().setFromMatrixPosition(at)));
  const n = g.attributes.position.count; g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Array(n * 4).fill(0).map((_, k) => k % 4 ? 0 : i), 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Array(n * 4).fill(0).map((_, k) => k % 4 ? 0 : 1), 4));
  return g;
}
let born = 0;
function somebody(kind = pick(['man', 'woman'])) {
  const tone = (born++ * 3 + (rand() * 2 | 0)) % TONES.length, fan = rand() < JERSEY_SHARE, [shirt, ink] = fan ? pick(JERSEYS) : [pick(SHIRTS)], number = fan ? 1 + (rand() * 98 | 0) : 0;   // tones go round evenly
  return { kind, look: { body: dress(kind, tone, shirt, pick(PANTS), fan || rand() < .55 ? .42 : .74, rand() < .2 ? .3 : 0, number, ink), hair: rand() < .9 ? pick(BODY[kind].hair) : null, hairMat: pick(hairMats) } };
}
for (const kind of ['man', 'woman']) for (const [move, n] of [['cheer', 3], ['wave', 2], ['phone', 2], ['dance', 1], ['yell', 1], ['nod', 1]]) for (let i = 0; i < n; i++) rig(kind, move, i / n + rand() * .2);
const rigFor = (kind, moves) => pick(rigs.filter(r => r.kind === kind && moves.includes(r.move)));

const { boat, wheels } = duckBoat(); scene.add(mover(boat));
// Riders on the deck along both rails, and the hero up front with arms up and a gold cup. The cup is generic: a bowl, two handles, a stem.
for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, w = somebody(); boat.add(mover(person(rigFor(w.kind, ['cheer', 'phone', 'wave']), w.look, -4 + (i >> 1) * 1.05, 1.75, s * .72, s > 0 ? .3 : Math.PI - .3))); }
const heroRig = rig('man', 'cheer', .5), hero = person(heroRig, { body: dress('man', 2, 0x0c2340, 0x3a3f47, .42, 0, 1, 0xffffff), hair: 'hair_buzzed', hairMat: hairMats[2], eyes: mat(0xffffff, { map: tex('eye.jpg'), roughness: .3 }) }, 1.65, 1.75, 0, Math.PI / 2);
heroRig.move = 'hero'; boat.add(mover(hero));
const gold = mat(0xe0b23a, { metalness: 1, roughness: .22 }), cup = new THREE.Group();
cup.add(new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [.09, 0], [.09, .02], [.03, .05], [.025, .16], [.05, .19], [.13, .27], [.15, .4], [.14, .41], [0, .3]].map(p => new THREE.Vector2(...p)), 40), gold));
for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(.07, .014, 10, 24, Math.PI), gold); h.position.set(s * .15, .32, 0); h.rotation.z = s * Math.PI / 2; cup.add(h); }
boat.add(mover(cup));

// The crowd, three or four deep behind the curb on both sides, facing the street.
const fans = [];
for (let i = 0; i < FANS; i++) {
  const x = FROM + 4 + (TO - FROM - 2) * rand(), s = i % 2 ? 1 : -1, curb = street.curb(x, s) ?? s * 6, wall = street.wall(x, s), room = wall == null ? 3.5 : Math.min(3.5, Math.abs(wall - curb) - .5);
  if (room < .5) continue; const z = curb + s * (.35 + rand() * room), w = somebody(), f = person(rigFor(w.kind, ['cheer', 'cheer', 'wave', 'phone', 'dance', 'yell', 'nod']), w.look, x, street.height(x, z), z, (s > 0 ? Math.PI : 0) + (rand() - .5) * .8);
  scene.add(mover(f)); fans.push(f);
}

// Confetti and streamers: little paper squares and long ribbons that flutter down around the boat.
const PAPER = 1400, paper = new THREE.InstancedMesh(new THREE.PlaneGeometry(.06, .04), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .4, metalness: .3 }), PAPER);
const RIBBONS = 90, ribbon = new THREE.InstancedMesh(new THREE.PlaneGeometry(.035, .9, 1, 8), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .4, metalness: .2 }), RIBBONS);
const bits = Array.from({ length: PAPER + RIBBONS }, (_, i) => ({ p: new THREE.Vector3((Math.random() - .5) * 30, Math.random() * 11, (Math.random() - .5) * 12), spin: new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6), fall: i < PAPER ? .7 + Math.random() * .6 : .35 + Math.random() * .3 }));
for (const [m, n] of [[paper, PAPER], [ribbon, RIBBONS]]) { for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color(pick([0xffd54a, 0xffffff, 0xd9dde3, 0xffb627, 0x8ec5ff, 0xff8fab]))); m.frustumCulled = false; scene.add(m); }
const one = new THREE.Object3D();

// Speech bubbles: at most three at a time, each fades after a couple of seconds.
const bubbles = Array.from({ length: 3 }, () => { const b = document.createElement('div'); b.className = 'bubble'; b.style.opacity = 0; document.body.append(b); return { b, fan: null, until: 0 }; });
const spot = new THREE.Vector3(), lookAt = camera.lookAt.bind(camera), eye = new THREE.Vector3(), aim = new THREE.Vector3();
camera.lookAt = () => { camera.position.copy(eye); lookAt(aim); };   // the viewer keeps its own camera between the buildings: take it over, as the site's showcases do

// Three ways to watch: ride along (the camera does it all), fly around (keys like the drone template), or stand on the boat.
let mode = 'ride', yaw = Math.PI, pitch = -.1, drag = null; const keys = new Set(), FLY = { w: [1, 0, 0], s: [-1, 0, 0], a: [0, 1, 0], d: [0, -1, 0], e: [0, 0, 1], q: [0, 0, -1] };
document.querySelector('.how').insertAdjacentHTML('afterend', `<nav class="modes"><button data-mode="ride">Ride along</button><button data-mode="fly">Fly around</button><button data-mode="boat">Jump on the boat</button></nav>
  <p class="keys"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move, <kbd>E</kbd><kbd>Q</kbd> up and down, drag to look, <kbd>Shift</kbd> faster, <kbd>R</kbd> ride along.</p>`);
function watch(m) {
  if (m !== 'ride' && mode === 'ride') { const d = aim.clone().sub(eye); yaw = Math.atan2(d.z, d.x); pitch = Math.asin(THREE.MathUtils.clamp(d.normalize().y, -1, 1)); }   // start looking where the ride was looking
  if (m === 'boat') { yaw = 0; pitch = -.05; }
  mode = m; document.querySelectorAll('.modes button').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
}
document.querySelectorAll('.modes button').forEach(b => b.onclick = () => watch(b.dataset.mode)); watch('ride');
addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (k === 'r') return watch('ride'); if (FLY[k] || k === 'shift') { keys.add(k); if (FLY[k] && mode === 'ride') watch('fly'); } });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
const canvas = document.querySelector('canvas');
canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; if (mode === 'ride') watch('fly'); }); addEventListener('pointerup', () => { drag = null; });
addEventListener('pointermove', e => { if (!drag) return; yaw -= (e.clientX - drag[0]) * .004; pitch = THREE.MathUtils.clamp(pitch - (e.clientY - drag[1]) * .004, -1.4, 1.4); drag = [e.clientX, e.clientY]; });

let x = FROM + 14, z = 0, t = 0, said = 0;
street.onFrame(dt => {
  t += dt; x += SPEED * dt; if (x > TO) x = FROM + 4;
  const mid = (street.curb(x + 6, -1) + street.curb(x + 6, 1)) / 2 || 0; z += (mid - z) * Math.min(1, dt); boat.position.set(x, street.height(x, z), z);
  wheels.forEach(w => { w.rotation.z -= SPEED * dt / .56; });
  for (const r of rigs) { r.mixer.update(dt); arms(r, t); r.root.updateMatrixWorld(true); }
  // The hero: both arms straight up, hands together, holding the cup over his head.
  const b = heroRig.bones; for (const side of ['l', 'r']) { point(b[`upperarm_${side}`], b[`lowerarm_${side}`], new THREE.Vector3(side === 'l' ? .2 : -.2, 1, .05 + Math.sin(t * 3) * .05)); point(b[`lowerarm_${side}`], b[`hand_${side}`], new THREE.Vector3(side === 'l' ? -.3 : .3, 1, 0)); }
  heroRig.root.updateMatrixWorld(true); hero.updateMatrixWorld(true);
  cup.position.copy(va.setFromMatrixPosition(b.hand_l.matrixWorld).add(vb.setFromMatrixPosition(b.hand_r.matrixWorld)).multiplyScalar(.5)).applyMatrix4(hero.matrix).setY(cup.position.y + .03); cup.rotation.set(0, Math.sin(t) * .3, 0); cup.scale.setScalar(1.5);
  for (const f of [...fans, ...boat.children.filter(o => o.userData.r)]) f.position.y = f.userData.y + f.userData.r.hop * (Math.abs(f.position.x - x) < 16 || f.parent === boat ? 1 : 0);
  bits.forEach((q, i) => {
    q.p.y -= q.fall * dt; q.p.x += Math.sin(t * 2 + i) * dt * .4 - SPEED * dt * .3; if (q.p.y < 0) { q.p.y = 11; q.p.x = (Math.random() - .5) * 30; }
    one.position.set(x + q.p.x, boat.position.y + q.p.y, z + q.p.z); one.rotation.set(q.spin.x * t, q.spin.y * t, i < PAPER ? q.spin.z * t : Math.sin(t * 3 + i) * .4); one.updateMatrix();
    (i < PAPER ? paper : ribbon).setMatrixAt(i < PAPER ? i : i - PAPER, one.matrix);
  }); paper.instanceMatrix.needsUpdate = ribbon.instanceMatrix.needsUpdate = true;
  // A new cheer from someone near the boat, now and then.
  const free = bubbles.find(q => q.until < t), close = fans.filter(q => q.position.x > x - 2 && q.position.x < x + 9 && !bubbles.some(o => o.fan === q && o.until > t));
  if (free && close.length && t > said + .8) { said = t; free.fan = pick(close); free.until = t + 2.4; free.b.textContent = pick(CHEERS.filter(c => !bubbles.some(o => o.until > t - 1 && o.b.textContent === c))); }
  for (const q of bubbles) {
    if (!q.fan) continue; spot.copy(q.fan.position).setY(q.fan.position.y + 2.1).project(camera);
    q.b.style.opacity = q.until > t && spot.z < 1 ? 1 : 0; q.b.style.transform = `translate(-50%, -100%) translate(${Math.min(innerWidth - 130, Math.max(130, (spot.x + 1) / 2 * innerWidth))}px, ${(1 - spot.y) / 2 * innerHeight}px)`;
  }
  // The camera rides ahead of the boat, low, looking back at it, and slowly pushes in.
  const near = 13 + 6 * (.5 + .5 * Math.cos(t * .15));
  const look = new THREE.Vector3(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch));
  if (mode === 'ride') { eye.lerp(new THREE.Vector3(x + near, boat.position.y + 2.8, z + 1.6), Math.min(1, dt * 2)); aim.lerp(new THREE.Vector3(x - 1, boat.position.y + 2.9, z), Math.min(1, dt * 3)); }
  else if (mode === 'boat') { eye.set(x + .5, boat.position.y + 3.5, z); aim.copy(eye).add(look); }   // on the deck, behind the hero
  else {
    const fast = keys.has('shift') ? 3 : 1, side = new THREE.Vector3(-look.z, 0, look.x).normalize(), flat = new THREE.Vector3(look.x, 0, look.z).normalize();
    for (const k of keys) { const m = FLY[k]; if (m) eye.addScaledVector(flat, m[0] * 8 * fast * dt).addScaledVector(side, -m[1] * 8 * fast * dt).y += m[2] * 5 * fast * dt; }
    eye.x = THREE.MathUtils.clamp(eye.x, -86, 44); eye.y = THREE.MathUtils.clamp(eye.y, street.height(eye.x, eye.z) + 1.2, 70);           // inside the model, above the ground
    eye.z = THREE.MathUtils.clamp(eye.z, eye.y < 12 ? -6.5 : -40, eye.y < 12 ? 6.5 : 40);                                                  // low down, stay between the buildings
    aim.copy(eye).add(look);
  }
  street.follow(x, boat.position.y, z);   // keeps the moving shadows under the boat
  say.textContent = `${HERO} is on parade. ${fans.filter(f => f.position.x < x).length} fans have lost their minds.`;
});
say.textContent = `${HERO} is on parade.`;
