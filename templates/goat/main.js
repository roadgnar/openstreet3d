// G.O.A.T. Simulator: a duck boat rolls down Elm Street in Somerville, MA, a full 3D model of a real street, and the crowd loses it.
// Parody. Not affiliated with or endorsed by anyone named. Every person here is a generic CC0 figure: nobody's real face or likeness.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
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

// ---- The duck boat: an amphibious WWII-style truck turned tour boat. A boat hull on six big truck wheels, a raked bow with a ribbed ramp
// and a push bar, a canopy roof on posts over open sides, bench seats, a windshield cab up front and a ladder at the stern. All drawn here.
// x is forward, y up, z across (+z is the right-hand side). The paint is a livery of our own: sunny yellow, a teal swoosh, "PARADE" and a 1.
const PAINT = { hull: '#ffc93c', swoosh: '#12a3a0', pin: '#ffffff', accent: '#ff6b4a', bottom: '#1f3b5a', letters: '#ffffff', outline: '#0b5d63' };
const FLOOR = 1.55, ROOF = 3.95, ROWS = [-3.55, -2.7, -1.85, -1, -.15, .7];   // deck height, roof height, the bench rows (their x)
// A smooth line through some points that never overshoots them (monotone cubic): the hull's lines are drawn with it.
function curve(xs, ys) {
  const n = xs.length, d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i])), m = xs.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  return x => { let i = 0; while (i < n - 2 && x > xs[i + 1]) i++; const h = xs[i + 1] - xs[i], t = THREE.MathUtils.clamp((x - xs[i]) / h, 0, 1), t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1]; };
}
// Paint drawn on a canvas in code, no image files: one picture per side of the hull (top half the right side, bottom half the left).
const X0 = -5.05, X1 = 5.35, Y0 = .55, Y1 = 2.15, PX = 2048 / (X1 - X0), PY = 512 / (Y1 - Y0);
const hullUv = (x, y, s) => [s > 0 ? (x - X0) / (X1 - X0) : (X1 - x) / (X1 - X0), (s > 0 ? .5 : 0) + THREE.MathUtils.clamp((y - Y0) / (Y1 - Y0), .002, .998) * .5];
function livery() {
  const c = Object.assign(document.createElement('canvas'), { width: 2048, height: 1024 }), g = c.getContext('2d'), wear = Object.assign(document.createElement('canvas'), { width: 1024, height: 512 }), w = wear.getContext('2d');
  w.fillStyle = 'rgb(80,80,80)'; w.fillRect(0, 0, 1024, 512);   // the roughness map: glossy paint, duller where it's scuffed and grimy
  for (const s of [1, -1]) {
    const top = s > 0 ? 0 : 512, X = x => (s > 0 ? x - X0 : X1 - x) * PX, Y = y => top + (Y1 - y) * PY, band = (y0, y1, color) => { g.fillStyle = color; g.fillRect(0, Y(y1), 2048, Y(y0) - Y(y1)); };
    band(Y0, Y1, PAINT.hull); band(Y0, .98, PAINT.bottom); band(.98, 1.02, PAINT.pin);
    // The swoosh: a teal band between white pinstripes and a thin coral one, rising toward the bow.
    const rise = x => 1.62 + .26 * Math.pow(THREE.MathUtils.clamp((x - X0) / (X1 - X0), 0, 1), 2.2), sweep = (lo, hi, color) => {
      g.fillStyle = color; g.beginPath(); for (let x = X0; x <= X1 + .01; x += .1) g.lineTo(X(x), Y(rise(x) + hi)); for (let x = X1; x >= X0 - .01; x -= .1) g.lineTo(X(x), Y(rise(x) + lo)); g.fill(); };
    sweep(-.13, -.08, PAINT.accent); sweep(-.06, -.035, PAINT.pin); sweep(-.035, .12, PAINT.swoosh); sweep(.12, .145, PAINT.pin);
    // Lettering and a roundel, squeezed to the canvas's own scale so they come out round and upright on the boat.
    const text = (str, x, y, size, fill, stroke, lw = 0) => { g.save(); g.translate(X(x), Y(y)); g.scale(PX / PY, 1); g.font = `900 ${size * PY}px Inter, "Arial Black", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      if ('letterSpacing' in g) g.letterSpacing = `${size * PY * .06}px`; if (lw) { g.lineJoin = 'round'; g.lineWidth = lw * PY; g.strokeStyle = stroke; g.strokeText(str, 0, 0); } g.fillStyle = fill; g.fillText(str, 0, 0); g.restore(); };
    text('PARADE', -.9, 1.3, .34, PAINT.letters, PAINT.outline, .07);
    const round = (x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.ellipse(X(x), Y(y), r * PX, r * PY, 0, 0, 7); g.fill(); };
    round(2.05, 1.3, .27, PAINT.pin); round(2.05, 1.3, .23, PAINT.accent); text('1', 2.05, 1.29, .3, '#fff');
    for (let i = 0; i < 5; i++) star(g, X(-4.3 + i * .34), Y(1.3), .07 * PY, PX / PY);
    // Wear: grime toward the waterline, a few scuffs along the rub rail, specks everywhere. Subtle: a well-kept boat.
    const dirt = g.createLinearGradient(0, Y(1.5), 0, Y(.98)); dirt.addColorStop(0, 'rgba(60,45,30,0)'); dirt.addColorStop(1, 'rgba(60,45,30,.22)'); g.fillStyle = dirt; g.fillRect(0, Y(1.5), 2048, Y(.98) - Y(1.5));
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rand() < .5 ? '40,30,20' : '255,255,255'},${.04 + rand() * .06})`; g.fillRect(rand() * 2048, top + rand() * 512, 1 + rand() * 3, 1 + rand() * 2); }
    for (let i = 0; i < 40; i++) { const x = rand() * 2048, y = Y(1.5 + rand() * .12); g.strokeStyle = `rgba(250,245,235,${.15 + rand() * .2})`; g.lineWidth = 1 + rand() * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8 + rand() * 30, y + (rand() - .5) * 6); g.stroke(); }
    const wy = y => (top + (Y1 - y) * PY) / 2;   // the same places on the half-size roughness map
    for (let i = 0; i < 260; i++) { w.fillStyle = `rgba(200,200,200,${.1 + rand() * .25})`; const x = rand() * 1024, y = rand() < .6 ? wy(.98 + rand() * .5) : top / 2 + rand() * 256; w.beginPath(); w.ellipse(x, y, 2 + rand() * 14, 1 + rand() * 4, 0, 0, 7); w.fill(); }
  }
  const map = new THREE.CanvasTexture(c), rough = new THREE.CanvasTexture(wear); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return { map, rough };
}
function star(g, x, y, r, sx = 1) { g.save(); g.translate(x, y); g.scale(sx, 1); g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .45 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill(); g.restore(); }
// Small canvas pictures: the scalloped valance round the roof, the deck planks, hazard stripes on the push bar.
function picture(w, h, draw, repeat = [1, 1]) { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8; return t; }

function duckBoat() {
  const boat = new THREE.Group(), add = (geo, m, x = 0, y = 0, z = 0, parent = boat) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const { map, rough } = livery();
  const hullMat = new THREE.MeshPhysicalMaterial({ map, roughnessMap: rough, roughness: 1, metalness: 0, clearcoat: .7, clearcoatRoughness: .18, side: THREE.DoubleSide });
  const paint = new THREE.MeshPhysicalMaterial({ color: PAINT.hull, roughness: .38, clearcoat: .6, clearcoatRoughness: .2, side: THREE.DoubleSide });
  const white = mat(0xf7f6f1, { roughness: .4 }), teal = mat(PAINT.swoosh, { roughness: .35 }), coral = mat(PAINT.accent, { roughness: .45 });
  const steel = mat(0xd5dade, { metalness: 1, roughness: .25 }), chrome = mat(0xffffff, { metalness: 1, roughness: .08 }), dark = mat(0x23272c, { roughness: .6, metalness: .3 }), rubber = mat(0x17181a, { roughness: .92 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xcfe3ee, roughness: .04, metalness: 0, transmission: 0, transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false });
  const tube = (pts, r, m, closed = false, seg = 6) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed), Math.max(8, pts.length * 6), r, seg, closed), m);
  const rod = (a, b, r, m) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), o = add(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 10), m); o.position.copy(A).lerp(B, .5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); return o; };

  // The hull, from stern to bow: at each x, from the keel up, [height, half width] of the keel, the chine, the rub rail and the gunwale.
  // The bottom sweeps up into the bow ramp and the sides pull in to a blunt point, like the real thing.
  const XS = [-5, -4.55, 2.4, 3.3, 4.15, 4.85, 5.3];
  const KEEL = [[.98, .55], [.76, .62], [.76, .62], [.82, .56], [1.05, .44], [1.34, .3], [1.62, .18]], CHINE = [[1.06, 1.17], [.95, 1.22], [.95, 1.22], [1, 1.18], [1.2, 1], [1.42, .72], [1.66, .42]];
  const RUB = [[1.55, 1.25], [1.55, 1.27], [1.55, 1.27], [1.56, 1.24], [1.6, 1.12], [1.66, .88], [1.76, .56]], GUN = [[2.1, 1.24], [2.1, 1.26], [2.1, 1.26], [2.1, 1.23], [2.1, 1.12], [2.08, .9], [2.04, .6]];
  const line = rows => [curve(XS, rows.map(r => r[0])), curve(XS, rows.map(r => r[1]))], L = { k: line(KEEL), c: line(CHINE), r: line(RUB), g: line(GUN) };
  const at = (x, part) => [L[part][0](x), L[part][1](x)], N = 64, xs = Array.from({ length: N + 1 }, (_, i) => XS[0] + (XS[6] - XS[0]) * i / N);
  const parts = [];
  const strip = (a, b, s) => {   // a band of the hull between two of the lines, along its whole length, on side s (0 for the flat bottom)
    const p = [], uv = [], idx = [];
    xs.forEach((x, i) => { const A = at(x, a), B = at(x, b); for (const [y, z] of s ? [[A[0], s * A[1]], [B[0], s * B[1]]] : [[A[0], -A[1]], [A[0], A[1]]]) { p.push(x, y, z); uv.push(...hullUv(x, y, s || 1)); } if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); parts.push(geo);
  };
  strip('k', 'k', 0); for (const s of [-1, 1]) { strip('k', 'c', s); strip('c', 'r', s); strip('r', 'g', s); }
  for (const x of [XS[0], XS[6]]) {   // close the flat stern (the transom) and the blunt tip of the bow
    const ring = ['g', 'r', 'c', 'k'].map(q => at(x, q)), pts = [...ring.map(([y, w]) => [-w, y]), ...ring.reverse().map(([y, w]) => [w, y])];
    const geo = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)))), pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) { const z = pos.getX(i), y = pos.getY(i); pos.setXYZ(i, x, y, z); uv.setXY(i, ...hullUv(x, y, 1)); } geo.computeVertexNormals(); parts.push(geo);
  }
  add(mergeGeometries(parts), hullMat);
  // The foredeck over the bow, gently crowned, with a hatch, a tow eye and cleats.
  { const p = [], uv = [], idx = [], n = 24, m = 8; for (let i = 0; i <= n; i++) { const x = 2.45 + (XS[6] - 2.45) * i / n, [y, w] = at(x, 'g'); for (let j = 0; j <= m; j++) { const z = w * (2 * j / m - 1); p.push(x, y + .05 * (1 - (z / w) ** 2), z); uv.push(x / 4, z / 4); if (i && j) { const k = i * (m + 1) + j; idx.push(k - m - 2, k - 1, k - m - 1, k - 1, k, k - m - 1); } } }
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); add(geo, paint); }
  add(new THREE.BoxGeometry(.7, .06, .8), white, 4.45, 2.16, 0).rotation.z = -.05; for (const s of [-1, 1]) rod([4.25, 2.2, s * .2], [4.65, 2.19, s * .2], .015, steel);
  for (const s of [-1, 1]) { add(new THREE.BoxGeometry(.22, .05, .06), steel, 4.95, 2.1, s * .5); add(new THREE.CylinderGeometry(.035, .045, .08, 10), steel, 4.95, 2.06, s * .5); }
  // The gunwale cap all the way round, a rub rail below it, and the ribs on the bow ramp.
  const loop = (part, lift = 0, out = 0) => { const side = s => xs.filter((_, i) => i % 2 === 0).map(x => { const [y, w] = at(x, part); return [x, y + lift, s * (w + out)]; }); const r = side(1).reverse(); return [...side(-1), [XS[6] + out + .02, at(XS[6], part)[0] + lift, 0], ...r, [XS[0] - out - .02, at(XS[0], part)[0] + lift, 0]]; };
  tube(loop('g', .02, .01), .05, white, true); tube(loop('r', 0, .03), .045, teal, true);
  for (const z of [-.3, -.15, 0, .15, .3]) { const pts = []; for (let x = 3; x <= XS[6] + .001; x += .1) { const [y, w] = at(x, 'k'); if (Math.abs(z) < w - .05) pts.push([x, y - .025, z]); } if (pts.length > 2) tube(pts, .028, paint); }
  // Six big truck wheels: one axle under the bow, two at the back, tucked up under the hull sides.
  const tire = new THREE.LatheGeometry([[.3, -.17], [.47, -.17], [.53, -.155], [.553, -.11], [.56, 0], [.553, .11], [.53, .155], [.47, .17], [.3, .17]].map(p => new THREE.Vector2(...p)), 48).rotateX(Math.PI / 2);
  const lugs = mergeGeometries(Array.from({ length: 30 }, (_, i) => { const a = i / 30 * Math.PI * 2, g = new THREE.BoxGeometry(.075, .035, .12); g.translate(0, .56, i % 2 ? .07 : -.07); g.rotateZ(a); return g; }));
  const rimMat = mat(0xf4f2ea, { roughness: .35, metalness: .2 }), wheels = [];
  for (const x of [3, -1.6, -3.05]) {
    add(new THREE.CylinderGeometry(.07, .07, 2.1, 10).rotateX(Math.PI / 2), dark, x, .56, 0); add(new THREE.BoxGeometry(.35, .3, .35), dark, x, .56, 0);   // axle and differential
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(x, .56, s * 1); boat.add(w); wheels.push(w);
      add(tire, rubber, 0, 0, 0, w); add(lugs, rubber, 0, 0, 0, w); add(new THREE.CylinderGeometry(.31, .31, .26, 32).rotateX(Math.PI / 2), rimMat, 0, 0, 0, w);
      add(new THREE.CylinderGeometry(.13, .15, .08, 24).rotateX(Math.PI / 2), chrome, 0, 0, s * .15, w);
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; add(new THREE.CylinderGeometry(.018, .018, .05, 6).rotateX(Math.PI / 2), chrome, Math.cos(a) * .2, Math.sin(a) * .2, s * .14, w); }
      add(new THREE.CylinderGeometry(.64, .64, .42, 32, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), mat(0x15171a, { roughness: 1, side: THREE.DoubleSide }), x, .56, s * 1);   // the dark wheel arch over it
    }
  }
  // The push bar in front of the bow, in hazard stripes, and two headlights in chrome rings on the bow's shoulders.
  const hazard = new THREE.MeshStandardMaterial({ map: picture(256, 32, (g, w, h) => { g.fillStyle = '#ffc93c'; g.fillRect(0, 0, w, h); g.fillStyle = '#16181b'; for (let x = -h; x < w + h; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, h); g.lineTo(x + 16 + h, 0); g.lineTo(x + h, 0); g.fill(); } }), roughness: .5 });
  add(new THREE.BoxGeometry(.12, .16, 1.8), hazard, 5.58, .95, 0); for (const s of [-1, 1]) { rod([5.56, .95, s * .7], [5.02, 1.4, s * .2], .04, dark); rod([5.56, .95, s * .45], [4.5, 1.08, s * .3], .04, dark); }
  for (const s of [-1, 1]) {
    const lamp = new THREE.Group(); lamp.position.set(4.42, 1.8, s * 1.06); lamp.rotation.y = -s * .35; boat.add(lamp);
    add(new THREE.CylinderGeometry(.12, .1, .14, 24).rotateZ(Math.PI / 2), dark, -.01, 0, 0, lamp); add(new THREE.TorusGeometry(.105, .02, 10, 28).rotateY(Math.PI / 2), chrome, .07, 0, 0, lamp);
    add(new THREE.SphereGeometry(.095, 20, 12, 0, Math.PI).rotateY(Math.PI / 2).scale(.45, 1, 1), mat(0xfffbea, { emissive: 0xfff4d0, emissiveIntensity: .7, roughness: .05 }), .065, 0, 0, lamp);
    add(new THREE.BoxGeometry(.05, .06, .1), mat(0xffa21f, { emissive: 0xff8a00, emissiveIntensity: .5 }), 4.6, 1.62, s * .97);   // turn signal
    // Mirrors on long stalks at the front corners, and a pair of chrome horns.
    rod([4.05, 2.13, s * 1.02], [4.35, 2.75, s * 1.38], .018, steel); add(new THREE.BoxGeometry(.05, .26, .17), dark, 4.37, 2.85, s * 1.42).rotation.y = s * .3;
    add(new THREE.CylinderGeometry(.05, .015, .3, 14, 1, true).rotateZ(-Math.PI / 2), chrome, 2.85, 2.25, s * .3);
  }
  // The deck: planks with a non-slip aisle, white liners inside the hull sides, and a dashboard up front with a wheel and gauges.
  const planks = picture(512, 512, (g, w, h) => { g.fillStyle = '#b9895a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { g.fillStyle = `hsl(${28 + rand() * 8},${38 + rand() * 12}%,${44 + rand() * 10}%)`; g.fillRect(0, i * 32 + 2, w, 29); for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(80,50,25,${rand() * .12})`; g.fillRect(rand() * w, i * 32 + 2 + rand() * 28, 30 + rand() * 80, 1); } g.fillStyle = '#4b3420'; g.fillRect(rand() * w, i * 32, 2, 32); } }, [3.6, 1.2]);
  add(new THREE.BoxGeometry(7.5, .06, 2.42), new THREE.MeshStandardMaterial({ map: planks, roughness: .75 }), -1.2, FLOOR - .03, 0);
  add(new THREE.BoxGeometry(7.5, .01, .7), mat(0x3d4249, { roughness: .95 }), -1.2, FLOOR + .006, 0);   // the rubber aisle mat
  const liner = mat(0xeef0ee, { roughness: .6 }); for (const s of [-1, 1]) add(new THREE.BoxGeometry(7.5, .55, .03), liner, -1.2, FLOOR + .27, s * 1.2); add(new THREE.BoxGeometry(.03, .55, 2.4), liner, -4.95, FLOOR + .27, 0);
  add(new THREE.BoxGeometry(.4, .72, 2.4), mat(0x2c3138, { roughness: .7 }), 2.35, FLOOR + .36, 0);   // dash
  for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(.045, .045, .02, 18).rotateZ(Math.PI / 2), mat(0xf4f4f4, { emissive: 0x9fd7ff, emissiveIntensity: .25 }), 2.14, FLOOR + .6, -.95 + i * .12);
  const wheel = add(new THREE.TorusGeometry(.2, .022, 10, 32), dark, 2.02, FLOOR + .82, -.62); wheel.rotation.y = Math.PI / 2; wheel.rotation.x = .5; rod([2.02, FLOOR + .82, -.62], [2.2, FLOOR + .55, -.62], .025, dark);
  const seat = mat(0x272a30, { roughness: .8 }); add(new THREE.BoxGeometry(.5, .12, .55), seat, 1.65, FLOOR + .45, -.62); add(new THREE.BoxGeometry(.1, .55, .55), seat, 1.38, FLOOR + .75, -.62).rotation.z = .12; add(new THREE.CylinderGeometry(.04, .04, .4, 8), steel, 1.65, FLOOR + .2, -.62);
  // Bench seats in rows facing forward, two to a row with an aisle between: teal vinyl cushions on steel legs.
  const vinyl = mat(PAINT.swoosh, { roughness: .32 }), cushions = [], frames = [];
  for (const x of ROWS) for (const s of [-1, 1]) {
    cushions.push(new THREE.BoxGeometry(.44, .1, .74).translate(x, FLOOR + .45, s * .8), new THREE.BoxGeometry(.08, .44, .74).rotateZ(.14).translate(x - .22, FLOOR + .72, s * .8));
    for (const z of [.48, 1.1]) frames.push(new THREE.CylinderGeometry(.022, .022, .42, 8).translate(x + .12, FLOOR + .2, s * z), new THREE.CylinderGeometry(.022, .022, .42, 8).translate(x - .16, FLOOR + .2, s * z));
    frames.push(new THREE.CylinderGeometry(.018, .018, .74, 8).rotateX(Math.PI / 2).translate(x - .27, FLOOR + .96, s * .8));   // grab rail on the seat back
  }
  add(mergeGeometries(cushions), vinyl); add(mergeGeometries(frames), steel);
  // The windshield: two panes in a white frame, wipers, amber marker lights on top; it reaches up to the roof.
  const front = 2.6;
  add(new THREE.BoxGeometry(.1, .1, 2.5), white, front, 2.27, 0); for (const z of [-1.22, 0, 1.22]) add(new THREE.BoxGeometry(.08, ROOF - 2.3, .07), white, front, (ROOF + 2.3) / 2 - .03, z);
  for (const s of [-1, 1]) { add(new THREE.PlaneGeometry(1.18, ROOF - 2.45).rotateY(Math.PI / 2), glass, front, (ROOF + 2.3) / 2 - .05, s * .61); rod([front + .05, 2.36, s * .25], [front + .05, 2.95, s * .55], .012, dark); }
  // The canopy roof on steel posts, a scalloped valance round its edge, rolled-up side curtains, and rails along the open sides.
  const valance = picture(512, 64, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = PAINT.accent; g.fillRect(0, 6, w, 6); g.fillStyle = PAINT.swoosh; for (let x = 0; x < w; x += 64) { g.beginPath(); g.moveTo(x, 24); g.lineTo(x + 64, 24); g.lineTo(x + 64, h - 12); g.arc(x + 32, h - 12, 32, 0, Math.PI); g.fill(); } g.fillStyle = '#fff'; g.fillRect(0, 24, w, 4); }, [12, 1]);
  const lenRoof = front + .3 - -5.35, midRoof = (front + .3 + -5.35) / 2, fasc = new THREE.MeshStandardMaterial({ map: valance, roughness: .5, side: THREE.DoubleSide });
  const awning = picture(1024, 256, (g, w, h) => { g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, w, h); g.fillStyle = PAINT.swoosh; for (let i = 1; i < 11; i += 2) g.fillRect(0, i * h / 11, w, h / 11); g.fillStyle = PAINT.accent; g.fillRect(0, 0, w, 7); g.fillRect(0, h - 7, w, 7); for (let i = 0; i < 24; i++) { g.fillStyle = `rgba(90,80,60,${rand() * .05})`; g.fillRect(rand() * w, rand() * h, 20 + rand() * 120, 2 + rand() * 6); } });
  add(new THREE.BoxGeometry(lenRoof, .07, 2.76), [white, white, new THREE.MeshStandardMaterial({ map: awning, roughness: .55 }), white, white, white], midRoof, ROOF - .03, 0); add(new THREE.PlaneGeometry(lenRoof, 2.74).rotateX(Math.PI / 2), mat(0xffffff, { map: awning, emissive: 0xffffff, emissiveMap: awning, emissiveIntensity: .32, roughness: .9 }), midRoof, ROOF - .067, 0);   // the sun glowing through the striped canopy for (let x = -5.2; x < front; x += .9) add(new THREE.BoxGeometry(.04, .03, 2.76), mat(0xe4e6e4), x, ROOF + .02, 0);
  for (const s of [-1, 1]) add(new THREE.PlaneGeometry(lenRoof, .24).rotateY(s > 0 ? 0 : Math.PI), fasc, midRoof, ROOF - .14, s * 1.385);
  const sign = new THREE.MeshStandardMaterial({ map: picture(1024, 96, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = PAINT.accent; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10); g.font = '900 64px Inter, "Arial Black", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = PAINT.outline; g.fillText('★  PARADE  ★', w / 2, h / 2 + 3); }), roughness: .5 });
  add(new THREE.PlaneGeometry(2.76, .26).rotateY(Math.PI / 2), sign, front + .3, ROOF - .14, 0); add(new THREE.PlaneGeometry(2.76, .26).rotateY(-Math.PI / 2), white, front + .29, ROOF - .14, 0); add(new THREE.PlaneGeometry(2.76, .26).rotateY(-Math.PI / 2), fasc, -5.35, ROOF - .14, 0);
  const posts = [-5.2, -3.95, -2.4, -.85, .7], curtain = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .3, transparent: true, opacity: .55 });
  for (const s of [-1, 1]) {
    for (const x of posts) add(new THREE.CylinderGeometry(.04, .04, ROOF - 2.1, 12), white, x, (ROOF + 2.1) / 2, s * 1.22);
    for (const y of [2.5, 2.88]) rod([-5.2, y, s * 1.22], [front, y, s * 1.22], .025, steel);
    rod([-5.3, ROOF - .3, s * 1.3], [front + .2, ROOF - .3, s * 1.3], .06, curtain);
  }
  for (const y of [2.5, 2.88]) { rod([-5.2, y, -1.22], [-5.2, y, -.45], .025, steel); rod([-5.2, y, .45], [-5.2, y, 1.22], .025, steel); }
  // The stern: a boarding ladder over the transom, tail lights, a life ring, and the propeller and rudder that work in the water.
  for (const s of [-1, 1]) { rod([-5.05, 2.55, s * .38], [-5.3, .85, s * .38], .03, steel); add(new THREE.BoxGeometry(.1, .14, .16), mat(0xd3132a, { emissive: 0xb00018, emissiveIntensity: .6, roughness: .2 }), -5.03, 1.85, s * .95); }
  for (let i = 0; i < 6; i++) { const y = .95 + i * .3; rod([-5.29 + i * .045, y, -.38], [-5.29 + i * .045, y, .38], .022, steel); }
  for (let i = 0; i < 4; i++) { const ring = add(new THREE.TorusGeometry(.3, .075, 12, 24, Math.PI / 2), i % 2 ? white : coral, -5.08, 1.45, .8); ring.rotation.set(0, Math.PI / 2, i * Math.PI / 2); }
  add(new THREE.CylinderGeometry(.035, .035, .55, 10).rotateZ(Math.PI / 2), steel, -4.75, .72, 0); add(new THREE.BoxGeometry(.24, .34, .03), dark, -5.12, .78, 0);
  const prop = new THREE.Group(); prop.position.set(-4.95, .72, 0); boat.add(prop); add(new THREE.SphereGeometry(.06, 12, 8), mat(0xc9a24a, { metalness: 1, roughness: .3 }), 0, 0, 0, prop);
  for (let i = 0; i < 3; i++) { const b = add(new THREE.BoxGeometry(.03, .22, .1), mat(0xc9a24a, { metalness: 1, roughness: .3 }), 0, 0, 0, prop); b.geometry.translate(0, .12, 0); b.rotation.set(i * Math.PI * 2 / 3, 0, 0); b.rotateY(.5); }
  // Parade dress: bunting under the roof edge, streamers that flutter, a pennant at the stern, balloons, and confetti on the deck.
  const FESTIVE = [0xff6b4a, 0xffc93c, 0x12a3a0, 0xffffff, 0x6ec6ff, 0xff8fb8];
  const flagGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-.09, 0, 0, .09, 0, 0, 0, -.2, 0], 3)); flagGeo.computeVertexNormals();
  const flags = []; for (const s of [-1, 1]) for (let x = -5.15; x < front; x += .24) flags.push([x, s]);
  const bunting = new THREE.InstancedMesh(flagGeo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .6 }), flags.length), one = new THREE.Object3D();
  flags.forEach(([x, s], i) => { const sag = Math.sin(((x + 5.2) / 1.5 % 1) * Math.PI) * .08; one.position.set(x, ROOF - .27 - sag, s * 1.405); one.rotation.set(0, 0, 0); one.updateMatrix(); bunting.setMatrixAt(i, one.matrix); bunting.setColorAt(i, new THREE.Color(FESTIVE[i % 4])); });
  boat.add(bunting);
  const time = { value: 0 }, sway = m => { m.onBeforeCompile = s => { s.uniforms.uTime = time; s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat d = -position.y; float ph = float(gl_InstanceID) * 1.7; transformed.x += sin(uTime * 3.1 + d * 5. + ph) * d * .16; transformed.z += cos(uTime * 2.3 + d * 4. + ph) * d * .1;'); }; return m; };
  const ends = []; for (const s of [-1, 1]) for (const x of posts.concat(front - .05)) ends.push([x, ROOF - .25, s * 1.3]);
  for (const x of [-4.6, -3.2, -1.6, 0, 1.6]) for (const s of [-1, 1]) ends.push([x, 2.88, s * 1.25]);
  const streamers = new THREE.InstancedMesh(new THREE.PlaneGeometry(.05, 1, 1, 10).translate(0, -.5, 0), sway(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .4, metalness: .25 })), ends.length);
  ends.forEach((p, i) => { one.position.set(...p); one.rotation.set(0, rand() * 3, 0); one.scale.set(1, .5 + rand() * .5, 1); one.updateMatrix(); streamers.setMatrixAt(i, one.matrix); streamers.setColorAt(i, new THREE.Color(FESTIVE[i % FESTIVE.length])); });
  streamers.frustumCulled = false; boat.add(streamers); one.scale.set(1, 1, 1);
  const pennant = new THREE.Group(); pennant.position.set(-5.25, ROOF, -1.25); boat.add(pennant); rod([-5.25, ROOF - .1, -1.25], [-5.25, ROOF + 1.1, -1.25], .02, steel);
  const flag = add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 1.05, 0, 0, .65, 0, -.75, .85, 0], 3)), new THREE.MeshStandardMaterial({ color: PAINT.swoosh, side: THREE.DoubleSide, roughness: .6 }), 0, 0, 0, pennant); flag.geometry.computeVertexNormals();
  const balloons = [];
  for (const [x, z] of [[-5.2, 1.25], [front + .05, -1.25], [front + .05, 1.25]]) {
    const bunch = new THREE.Group(); bunch.position.set(x, ROOF, z); boat.add(bunch); balloons.push(bunch);
    for (let i = 0; i < 3; i++) { const tip = new THREE.Vector3((i - 1) * .22, .75 + i % 2 * .22, (rand() - .5) * .25), b = add(new THREE.SphereGeometry(.17, 20, 14), new THREE.MeshPhysicalMaterial({ color: FESTIVE[(i * 2 + balloons.length) % FESTIVE.length], roughness: .15, clearcoat: 1, clearcoatRoughness: .05 }), tip.x, tip.y, tip.z, bunch); b.scale.y = 1.18;
      bunch.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), tip.clone().setY(tip.y - .2)]), new THREE.LineBasicMaterial({ color: 0xdddddd }))); }
  }
  const SPOTS = 520, bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(.05, .035).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .45, metalness: .3 }), SPOTS);
  for (let i = 0; i < SPOTS; i++) {
    const where = rand(), x = where < .62 ? -4.9 + rand() * 7.1 : where < .8 ? 2.7 + rand() * 2.3 : -5.3 + rand() * 7.9, z = (rand() - .5) * (where < .62 ? 2.3 : where < .8 ? 1.6 : 2.6);
    const y = where < .62 ? FLOOR + .012 : where < .8 ? 2.165 - .05 * (z / 1.1) ** 2 : ROOF + .045;
    one.position.set(x, y, z); one.rotation.set(0, rand() * 6, 0); one.updateMatrix(); bits.setMatrixAt(i, one.matrix); bits.setColorAt(i, new THREE.Color(FESTIVE[i % FESTIVE.length]));
  }
  boat.add(bits);
  boat.traverse(o => { if (o.isMesh) o.frustumCulled = o.isInstancedMesh ? false : o.frustumCulled; });
  const tick = (t, speed) => { time.value = t; flag.rotation.y = Math.sin(t * 5) * .25 + .15; balloons.forEach((b, i) => { b.rotation.set(Math.sin(t * 1.3 + i) * .12, 0, Math.sin(t * 1.1 + i * 2) * .1 - speed * .03); }); prop.rotation.x += .02; };
  // Where you can walk on deck: inside the hull, behind the dash, and not through the benches or the driver's seat. [x0, x1, z0, z1]
  const blocks = ROWS.flatMap(x => [[x - .3, x + .24, .42, 1.3], [x - .3, x + .24, -1.3, -.42]]).concat([[1.35, 2.6, -1.3, -.3]]);
  return { boat, wheels, tick, walk: { x0: -4.75, x1: 2, half: 1.02, blocks } };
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

await document.fonts.load('900 64px Inter').catch(() => {});   // the lettering on the boat uses the page's font
const { boat, wheels, tick, walk } = duckBoat(); scene.add(mover(boat));
// Riders standing between the benches, waving at the crowd over the rails, and the hero up on the foredeck with arms up and a gold cup.
const riders = [];
for (const [row, s] of [[2, 1], [2, -1], [3, -1], [4, 1], [4, -1], [5, 1], [5, -1]]) { const w = somebody(), x = ROWS[row] + .43, z = s * (.78 + rand() * .2), p = person(rigFor(w.kind, ['wave', 'wave', 'cheer', 'phone']), w.look, x, FLOOR, z, s > 0 ? .25 : Math.PI - .25); boat.add(mover(p)); riders.push(p); }
const heroRig = rig('man', 'cheer', .5), hero = person(heroRig, { body: dress('man', 2, 0x0c2340, 0x3a3f47, .42, 0, 1, 0xffffff), hair: 'hair_buzzed', hairMat: hairMats[2], eyes: mat(0xffffff, { map: tex('eye.jpg'), roughness: .3 }) }, 3.6, 2.15, 0, Math.PI / 2);   // on the foredeck, in front of the windshield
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

// Fly above the parade with the arrow keys (or W A S D), E and Q or Page Up and Page Down for height, drag to look.
// RIDE THE BOAT puts you on the deck: W A S D or the arrows walk, drag looks around, and on a phone a stick in the corner walks.
const keys = new Set(), EYE = 1.65, FOV = [camera.fov, 66];   // eye height above the deck, in metres; a wider view on deck, like your own eyes
let onBoat = false, yaw = 0, pitch = -.85, drag = null, shown = 0, touched = false, stroll = 0;   // until someone flies, the camera glides above the boat
const GO = { arrowup: 1, w: 1, arrowdown: -1, s: -1 }, TURN = { arrowleft: -1, a: -1, arrowright: 1, d: 1 }, RISE = { e: 1, pageup: 1, q: -1, pagedown: -1 };
const on = { x: 0, z: 0 }, joy = [0, 0];   // where you stand on the deck (the boat's own x and z), and the phone stick
eye.set(FROM - 2, 30, 0); aim.set(FROM + 24, 0, 0);   // start high over the start of the route, looking down at about 50 degrees
const ride = document.querySelector('.ride'), count = document.querySelector('.bug b'), hint = document.querySelector('.hint'), stick = document.querySelector('.stick');
const coarse = matchMedia('(pointer: coarse)').matches; let hintTimer;
const tell = text => { hint.textContent = text; hint.classList.remove('gone'); clearTimeout(hintTimer); hintTimer = setTimeout(() => hint.classList.add('gone'), 6000); };
function board(now) {
  onBoat = now; ride.setAttribute('aria-pressed', now); ride.textContent = now ? 'Fly above' : 'Ride the boat'; document.body.classList.toggle('deck', now); camera.fov = FOV[now ? 1 : 0]; camera.updateProjectionMatrix();
  if (now) { on.x = walk.x0 + .4; on.z = 0; yaw = 0; pitch = -.08; tell(coarse ? 'Stick to walk · drag to look' : 'WASD to walk · drag to look'); }   // at the back of the deck, looking forward over the riders
  else { eye.set(boat.position.x - 16, 24, boat.position.z); yaw = 0; pitch = -.85; tell(coarse ? 'Drag to look' : '↑↓←→ to fly'); }
}
ride.onclick = () => board(!onBoat);
addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (GO[k] || TURN[k] || RISE[k] || k === 'shift') { keys.add(k); touched = true; e.preventDefault(); } });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
const canvas = document.querySelector('canvas');
canvas.addEventListener('pointerdown', e => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; touched = true; }); addEventListener('pointerup', e => { if (drag?.id === e.pointerId) drag = null; });
addEventListener('pointermove', e => { if (drag?.id !== e.pointerId) return; yaw += (e.clientX - drag.x) * .004; pitch = THREE.MathUtils.clamp(pitch - (e.clientY - drag.y) * .004, -1.5, 1.2); drag.x = e.clientX; drag.y = e.clientY; });
// The stick: push the knob and you walk that way, relative to where you look.
const knob = stick.querySelector('i'), move = e => { const r = stick.getBoundingClientRect(), R = r.width / 2, dx = e.clientX - r.left - R, dy = e.clientY - r.top - R, l = Math.min(1, Math.hypot(dx, dy) / R) / (Math.hypot(dx, dy) / R || 1);
  joy[0] = dx / R * l; joy[1] = dy / R * l; knob.style.transform = `translate(${joy[0] * R * .6}px, ${joy[1] * R * .6}px)`; };
stick.addEventListener('pointerdown', e => { stick.setPointerCapture(e.pointerId); move(e); e.stopPropagation(); }); stick.addEventListener('pointermove', e => { if (stick.hasPointerCapture(e.pointerId)) move(e); });
for (const end of ['pointerup', 'pointercancel']) stick.addEventListener(end, () => { joy[0] = joy[1] = 0; knob.style.transform = ''; });
hintTimer = setTimeout(() => hint.classList.add('gone'), 6000);
// Walking on deck: stay inside the hull and behind the dash, step round the benches, the riders and the hero.
const around = [...riders, hero].map(p => ({ p, r: p === hero ? .6 : .4 }));
function step(dx, dz) {
  on.x += dx; on.z += dz;
  for (let k = 0; k < 3; k++) {
    on.x = THREE.MathUtils.clamp(on.x, walk.x0, walk.x1); on.z = THREE.MathUtils.clamp(on.z, -walk.half, walk.half);
    for (const [a, b, c, d] of walk.blocks) { const R = .22; if (on.x > a - R && on.x < b + R && on.z > c - R && on.z < d + R) { const out = [a - R - on.x, b + R - on.x, c - R - on.z, d + R - on.z], i = out.reduce((best, v, j) => Math.abs(v) < Math.abs(out[best]) ? j : best, 0); if (i < 2) on.x += out[i]; else on.z += out[i]; } }
    for (const { p, r } of around) { const ox = on.x - p.position.x, oz = on.z - p.position.z, l = Math.hypot(ox, oz); if (l < r) { const f = l ? r / l : 1; on.x = p.position.x + (l ? ox * f : -r); on.z = p.position.z + oz * f; } }
  }
}
const deckEye = new THREE.Vector3();

let x = FROM + 14, z = 0, t = 0, said = 0;
street.onFrame(dt => {
  t += dt; x += SPEED * dt; if (x > TO) x = FROM + 4;
  const mid = (street.curb(x + 6, -1) + street.curb(x + 6, 1)) / 2 || 0; z += (mid - z) * Math.min(1, dt); boat.position.set(x, street.height(x, z), z);
  wheels.forEach(w => { w.rotation.z -= SPEED * dt / .56; }); tick(t, SPEED);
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
  // The camera: walking on the deck as the boat rolls along, or flying where the keys take it.
  const look = new THREE.Vector3(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch));
  if (onBoat) {
    let ahead = -joy[1], side = joy[0]; for (const k of keys) { ahead += GO[k] ?? 0; side += TURN[k] ?? 0; }
    const l = Math.hypot(ahead, side), pace = (keys.has('shift') ? 2.6 : 1.4) * dt / Math.max(1, l), fx = Math.cos(yaw), fz = Math.sin(yaw);   // right is (-sin, cos) of where you look
    if (l > .05) { step((ahead * fx - side * fz) * pace, (ahead * fz + side * fx) * pace); stroll += dt * 9; }
    eye.copy(boat.localToWorld(deckEye.set(on.x, FLOOR + EYE + Math.sin(stroll) * .025, on.z))); aim.copy(eye).add(look);
  }
  else if (!touched) { eye.lerp(new THREE.Vector3(x - 20, boat.position.y + 24, z), Math.min(1, dt * 1.5)); aim.copy(eye).add(look); }
  else {
    const fast = keys.has('shift') ? 3 : 1, flat = new THREE.Vector3(look.x, 0, look.z).normalize(); let go = 0, rise = 0;
    for (const k of keys) { go += GO[k] ?? 0; yaw += (TURN[k] ?? 0) * 1.4 * dt; rise += RISE[k] ?? 0; }
    eye.addScaledVector(flat, go * 14 * fast * dt).y += rise * 8 * fast * dt;
    eye.x = THREE.MathUtils.clamp(eye.x, -86, 44); eye.y = THREE.MathUtils.clamp(eye.y, street.height(eye.x, eye.z) + 1.2, 80);           // inside the model, above the ground
    eye.z = THREE.MathUtils.clamp(eye.z, eye.y < 12 ? -6.5 : -40, eye.y < 12 ? 6.5 : 40);                                                  // low down, stay between the buildings
    aim.copy(eye).add(look);
  }
  street.follow(x, boat.position.y, z);   // keeps the moving shadows under the boat
  const cheering = fans.filter(f => f.position.x < x + 9).length; shown += (cheering - shown) * Math.min(1, dt * 4); count.textContent = Math.round(shown);   // fans the boat has reached
});
say.hidden = true; document.body.classList.add('ready');
