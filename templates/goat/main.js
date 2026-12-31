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
    const text = (str, x, y, size, fill, stroke, lw = 0) => { g.save(); g.translate(X(x), Y(y)); g.scale(PX / PY, 1); g.font = `700 ${size * PY}px "Instrument Sans", "Arial Black", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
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
  const sign = new THREE.MeshStandardMaterial({ map: picture(1024, 96, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = PAINT.accent; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10); g.font = '700 64px "Instrument Sans", "Arial Black", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = PAINT.outline; g.fillText('★  PARADE  ★', w / 2, h / 2 + 3); }), roughness: .5 });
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

// ---- People. Two bodies, five hairstyles and a dozen moves, all shared: each move plays once on its own skeleton and many fans use it.
// The models carry no texture coordinates, so everything on them is painted in code from where each point sits on the body at rest:
// skin, a T-shirt or jersey with a block number, jeans or shorts, sneakers. At rest a body stands with its arms straight out (a T), facing +z.
const part = name => gltf.scenes.find(s => s.name === name), clip = name => gltf.animations.find(a => a.name === name);
const names = new Set(); part('man').traverse(o => names.add(o.name));   // the loader numbers repeated bone names (pelvis_3): undo that, so moves fit every body
const plain = n => names.has(n) ? n : names.has(n.replace(/_\d+$/, '')) ? n.replace(/_\d+$/, '') : n;
gltf.scenes.forEach(s => s.traverse(o => { o.name = plain(o.name); })); gltf.animations.forEach(a => a.tracks.forEach(k => { const [node, ...rest] = k.name.split('.'); k.name = [plain(node), ...rest].join('.'); }));
const HAIRDO = { man: ['hair_simpleparted', 'hair_buzzed', 'hair_buzzed', null], woman: ['hair_long', 'hair_buns', 'hair_simpleparted', 'hair_long'] };
// Skin tones, light to deep. Everyone gets one of these, and they go round evenly.
const TONES = [0xf8dcc8, 0xf0c6a6, 0xe2ae88, 0xcf9a72, 0xb57d55, 0x96603f, 0x7a4a2e, 0x5e3621, 0x4a2a1a, 0x372015];
// Jerseys in a home crowd's colors, with big block numbers and a trim at the collar and cuffs. Plain on purpose: no names or logos.
const JERSEYS = [[0x0c2340, 0xffffff], [0x0c2340, 0xc0c5cc], [0xc8102e, 0xffffff], [0xf4f4f2, 0x0c2340], [0xb8bec6, 0x0c2340]], JERSEY_SHARE = .65;   // [shirt, number]
const SHIRTS = [0x1b4fd1, 0x101418, 0x2a9d58, 0xf2b705, 0x8d99ae, 0xff7b00, 0x264653, 0x7b2d42, 0xe9e4d8, 0x3a3f47], PANTS = [0x2c3e5c, 0x3a5478, 0x22304a, 0x2b2b2b, 0x56657a, 0x7a6a55, 0x1d1f22, 0x6b7a8f];
const SHOES = [[0xf2f2f0, 0xffffff], [0x1a1b1e, 0xf0f0f0], [0x4a3122, 0x2a1d14], [0x0c2340, 0xffffff], [0xc8102e, 0xffffff], [0x9aa3ad, 0xf4f4f4]];   // [upper, sole]
const HAIR = [0x1a1410, 0x2e1f15, 0x4a3020, 0x6e4a2a, 0x8a6a3a, 0xc9a86b, 0xb9b4ad, 0x5a2a17];
const KNITS = [0x0c2340, 0xc8102e, 0xb8bec6, 0xffffff, 0x1d1f22, 0x2a9d58, 0xf2b705];   // hats and scarves: mostly the home colors
const RIM = { value: new THREE.Color(1, .93, .82).multiplyScalar(.45) };   // a soft warm light round everyone's edges, so they stand out from the street

// The rest pose of each body: where its bones sit, and a smoothed copy of its surface. Clothes use the smoothed one, so they hang
// loose over the muscles instead of looking painted on.
const REST = {}, BODY_GEO = {};
for (const kind of ['man', 'woman']) {
  let body; part(kind).traverse(o => { if (o.isSkinnedMesh && (!body || o.geometry.attributes.position.count > body.geometry.attributes.position.count)) body = o; });
  const sk = body.skeleton, idx = n => sk.bones.findIndex(b => b.name === n), at = n => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(sk.boneInverses[idx(n)]).invert());
  const pos = body.geometry.attributes.position, near = (y, w) => { const s = []; for (let i = 0; i < pos.count; i++) if (Math.abs(pos.getY(i) - y) < w && Math.abs(pos.getX(i)) < .14) s.push([pos.getX(i), pos.getZ(i)]); return s; };
  let top = 0; for (let i = 0; i < pos.count; i++) top = Math.max(top, pos.getY(i));
  const neck = at('neck_01'), head = at('Head'), ring = near(neck.y + .04, .015), eyes = part(kind).getObjectByName('Eyes').geometry.attributes.position;
  let ey = 0, ez = -1; for (let i = 0; i < eyes.count; i++) { ey += eyes.getY(i) / eyes.count; ez = Math.max(ez, eyes.getZ(i)); }
  relax(body.geometry); BODY_GEO[kind] = body.geometry;
  REST[kind] = { sk, idx, top, neck, head, eyeY: ey, eyeZ: ez, shoulder: at('upperarm_l').x, elbow: at('lowerarm_l').x, wrist: at('hand_l').x, hand: at('hand_r'),
    hip: at('pelvis').y, knee: at('calf_l').y, ankle: at('foot_l').y, neckR: [Math.max(...ring.map(p => Math.abs(p[0]))), Math.min(...ring.map(p => p[1])), Math.max(...ring.map(p => p[1]))] };
}
// Taubin smoothing (shrink, then grow back) over the whole body at rest, with matching normals, shared across the model's seams.
function relax(geo) {
  const pos = geo.attributes.position, n = pos.count, key = new Map(), id = new Int32Array(n);
  for (let i = 0; i < n; i++) { const k = [pos.getX(i), pos.getY(i), pos.getZ(i)].map(v => Math.round(v * 1e4)).join(); if (!key.has(k)) key.set(k, key.size); id[i] = key.get(k); }
  const m = key.size, P = new Float32Array(m * 3), Q = new Float32Array(m * 3), N = new Float32Array(m * 3), nb = Array.from({ length: m }, () => new Set()), tri = geo.index.array;
  for (let i = 0; i < n; i++) P.set([pos.getX(i), pos.getY(i), pos.getZ(i)], id[i] * 3);
  for (let t = 0; t < tri.length; t += 3) for (let e = 0; e < 3; e++) { const a = id[tri[t + e]], b = id[tri[t + (e + 1) % 3]]; if (a !== b) { nb[a].add(b); nb[b].add(a); } }
  const L = nb.map(s => [...s]);
  for (let it = 0; it < 24; it++) { const f = it % 2 ? -.53 : .5; for (let v = 0; v < m; v++) { const l = L[v]; if (!l.length) { Q.set(P.subarray(v * 3, v * 3 + 3), v * 3); continue; } for (let c = 0; c < 3; c++) { let s = 0; for (const u of l) s += P[u * 3 + c]; Q[v * 3 + c] = P[v * 3 + c] + f * (s / l.length - P[v * 3 + c]); } } P.set(Q); }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let t = 0; t < tri.length; t += 3) { const [a, b, c] = [0, 1, 2].map(e => id[tri[t + e]]); A.fromArray(P, a * 3); B.fromArray(P, b * 3).sub(A); C.fromArray(P, c * 3).sub(A); B.cross(C); for (const v of [a, b, c]) { N[v * 3] += B.x; N[v * 3 + 1] += B.y; N[v * 3 + 2] += B.z; } }
  const sp = new Float32Array(n * 3), sn = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const v = id[i]; sp.set(P.subarray(v * 3, v * 3 + 3), i * 3); A.fromArray(N, v * 3).normalize(); sn.set([A.x, A.y, A.z], i * 3); }
  geo.setAttribute('relaxed', new THREE.Float32BufferAttribute(sp, 3)); geo.setAttribute('relaxedNormal', new THREE.Float32BufferAttribute(sn, 3));
}

// What someone wears, painted on by where each point sits at rest. Regions: 0 skin, 1 shoes, 2 trousers, 3 top.
const WEAR = `uniform vec3 shirt, pants, shoe, sole, trim; uniform vec4 cut, fit, bones;
  // cut: x where the sleeves end (|x|), y where the trousers end (y), z the neckline, w the hem; fit: x top of the shoes, y the shoulder (|x|), z style (0 tee, 1 jersey, 2 jacket, 3 stripes), w number
  float region(vec3 p) {
    float ax = abs(p.x), y = p.y;
    if (y < fit.x) return 1.;
    if (ax > fit.y && y > cut.w + .25) return ax < cut.x ? 3. : 0.;
    float neck = cut.z - (p.z > 0. ? .05 * max(0., 1. - ax / .085) : 0.);
    if (y >= cut.w && y < neck) return 3.;
    if (y < cut.w + .08 && y > cut.y) return 2.;
    return 0.;
  }
  // How far the cloth stands off the body at rest, in metres: changes smoothly, so the hems don't tear.
  float loose(vec3 p) {
    float ax = abs(p.x), y = p.y, ss = smoothstep(cut.w - .08, cut.w, y), torso = .024 * ss * (1. - smoothstep(cut.z - .08, cut.z - .01, y));
    float legs = .026 * (1. - ss) * smoothstep(cut.y - .05, cut.y + .02, y), shoe = .02 * (1. - smoothstep(fit.x - .04, fit.x + .01, y));
    float body = max(torso, max(legs, shoe));
    if (y > cut.w + .25) body = mix(body, .013 * (1. - smoothstep(cut.x - .05, cut.x + .03, ax)), smoothstep(fit.y - .02, fit.y + .08, ax));
    return body;
  }
  float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + 1.), f.x), f.y), f.z); }
`;
// Block numbers, drawn like a seven-segment display: each digit lights some of seven bars.
const DIGITS = `float digit(int n, vec2 p) { if (p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1.) return 0.; int m = int[10](63, 6, 91, 79, 102, 109, 125, 7, 127, 111)[n]; float t = .24, on = 0.;
  if (p.y > 1. - t) on += float(m & 1); if (p.x > 1. - t && p.y > .5) on += float(m >> 1 & 1); if (p.x > 1. - t && p.y < .5) on += float(m >> 2 & 1); if (p.y < t) on += float(m >> 3 & 1);
  if (p.x < t && p.y < .5) on += float(m >> 4 & 1); if (p.x < t && p.y > .5) on += float(m >> 5 & 1); if (abs(p.y - .5) < t / 2.) on += float(m >> 6 & 1); return on; }\n`;
const rim = s => s.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uRim * pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.) * .6;');
const outfits = new Map();
// One look: a skin tone, a top (style 0 a tee, 1 a jersey, 2 a jacket, 3 stripes), sleeves (0 to 1, shoulder to wrist), trousers or shorts, shoes.
function dress(kind, { tone, shirt, trim = 0xffffff, style = 0, number = 0, sleeve = .35, pants, shorts = false, shoes = SHOES[0] }) {
  const key = [kind, tone, shirt, trim, style, number, sleeve, pants, shorts, shoes].join(); if (outfits.has(key)) return outfits.get(key);
  const R = REST[kind], m = new THREE.MeshStandardMaterial({ color: TONES[tone], roughness: .5 });
  const u = { shirt: { value: new THREE.Color(shirt) }, pants: { value: new THREE.Color(pants) }, shoe: { value: new THREE.Color(shoes[0]) }, sole: { value: new THREE.Color(shoes[1]) }, trim: { value: new THREE.Color(trim) }, uRim: RIM,
    cut: { value: new THREE.Vector4(sleeve > .9 ? R.wrist + .01 : R.shoulder + (R.wrist - R.shoulder) * sleeve, shorts ? R.knee + .1 : R.ankle - .02, R.neck.y + .035, R.hip + .02) },
    fit: { value: new THREE.Vector4(R.ankle + .04, R.shoulder - .02, style, number) }, bones: { value: new THREE.Vector4(R.top, R.hip, R.neck.y, 0) } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'varying vec3 vBind;attribute vec3 relaxed, relaxedNormal;\n' + WEAR + s.vertexShader
      .replace('#include <beginnormal_vertex>', `float off = loose(position), cl = clamp(off / .012, 0., 1.); vec3 objectNormal = normalize(mix(normal, relaxedNormal, cl));`)
      .replace('#include <begin_vertex>', `vec3 transformed = mix(position, relaxed, cl) + objectNormal * off; vBind = position;`);
    s.fragmentShader = 'varying vec3 vBind;uniform vec3 uRim;\n' + WEAR + DIGITS + rim(s.fragmentShader)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float r = region(vBind), ax = abs(vBind.x), y = vBind.y, cloth = r > 0. ? 1. : 0., grain = noise(vBind * vec3(90., 90., 90.)), big = noise(vBind * 9.);
        vec3 wear = diffuseColor.rgb;
        if (r == 1.) wear = y < .03 ? sole : shoe * (.9 + .15 * grain);
        if (r == 2.) { wear = pants * (.84 + .1 * noise(vBind * vec3(160., 14., 160.)) + .14 * big * step(cut.y, bones.y - .3)); if (y < cut.y + .035) wear *= 1.18; if (ax < .05 && y > cut.w - .2) wear *= .8; }   // jeans: a weave, some fading, a turned-up cuff
        if (r == 3.) {
          wear = shirt * (.95 + .07 * grain);
          if (fit.z == 3. && mod(y, .09) < .045 && ax < cut.x) wear = trim;
          if (fit.z == 2. && ax < .008 && vBind.z > 0.) wear = trim * .5;
          if (fit.z == 1.) {
            float neck = cut.z - (vBind.z > 0. ? .05 * max(0., 1. - ax / .085) : 0.);
            if (y > neck - .018 || (ax > fit.y && ax > cut.x - .025)) wear = trim;
            float lo = cut.w + .32 * (bones.z - cut.w), hi = lo + .2, n = floor(fit.w);
            if (n > 0. && ax < .14 && y > lo && y < hi) { float one = n < 10. ? 1. : 0., X = (vBind.x + (one > 0. ? .045 : .1)) / .09, Y = (y - lo) / (hi - lo);
              if (one > 0. ? digit(int(n), vec2(X, Y)) > 0. : digit(int(n / 10.), vec2(X, Y)) + digit(int(mod(n, 10.)), vec2(X - 1.25, Y)) > 0.) wear = trim; }
          }
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, wear, cloth) * mix(.62, 1., smoothstep(0., .6, y));   // a little darker toward the ground`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, fit.z == 2. && r == 3. ? .45 : r == 1. ? .6 : .92, cloth);');
  };
  m.customProgramCacheKey = () => 'dressed'; outfits.set(key, m); return m;
}

// Everything else on a person goes in one mesh with the body's own skeleton: hair, eyes, brows, a beard, a hat, a scarf, sunglasses and
// whatever they hold up (a phone, a foam finger, a sign). Colors are per point, and the words on signs come from one small picture.
const SIGNS = ['GOAT!', 'G.O.A.T.', '#1 FAN', 'LEGEND', 'THANK YOU!', 'WOW!!', 'MVP', 'HONK!'];
const SIGN_COLORS = [['#ffffff', '#0c2340'], ['#c8102e', '#ffffff'], ['#0c2340', '#ffffff'], ['#ffd23f', '#0c2340']];
await document.fonts.load('700 64px "Instrument Sans"').catch(() => {});   // the lettering on the boat and the signs uses the page's font
const atlas = picture(1024, 1024, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  [...SIGNS, '#1'].forEach((text, i) => { const x = (i % 4) * 256, y = (i / 4 | 0) * 128, [bg, fg] = SIGN_COLORS[i % SIGN_COLORS.length]; g.fillStyle = bg; g.fillRect(x + 4, y + 4, 248, 120);
    g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(x + 12, y + 12, 232, 104); g.fillStyle = fg; g.font = `700 ${text.length > 7 ? 40 : 58}px "Instrument Sans", "Arial Black", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x + 128, y + 68); });
});
const tile = i => [(i % 4) / 4 + .004, 1 - ((i / 4 | 0) + 1) / 8 + .004, (i % 4 + 1) / 4 - .004, 1 - (i / 4 | 0) / 8 - .004];   // [u0, v0, u1, v1]
const kitMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: atlas, roughness: .68, side: THREE.DoubleSide });
kitMat.onBeforeCompile = s => { s.uniforms.uRim = RIM; s.fragmentShader = 'uniform vec3 uRim;\n' + rim(s.fragmentShader); };
// A part from the model (hair, eyes), moved onto the body's skeleton.
function borrowed(kind, src, paint) {
  const R = REST[kind], g = src.geometry, n = g.attributes.position.count, map = src.skeleton.bones.map(b => R.idx(b.name)), Ms = src.skeleton.boneInverses.map((ib, j) => new THREE.Matrix4().copy(R.sk.boneInverses[map[j]]).invert().multiply(ib));
  const p = new Float32Array(n * 3), nn = new Float32Array(n * 3), c = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), v = new THREE.Vector3(), w = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (let i = 0; i < n; i++) {
    let best = 0; for (let k = 0; k < 4; k++) { si[i * 4 + k] = map[g.attributes.skinIndex.getComponent(i, k)]; sw[i * 4 + k] = g.attributes.skinWeight.getComponent(i, k); if (sw[i * 4 + k] > sw[i * 4 + best]) best = k; }
    const M = Ms[g.attributes.skinIndex.getComponent(i, best)]; v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(M); w.fromBufferAttribute(g.attributes.normal, i).applyNormalMatrix(nm.getNormalMatrix(M));
    p.set([v.x, v.y, v.z], i * 3); nn.set([w.x, w.y, w.z], i * 3); c.set(paint(v, i), i * 3);
  }
  const out = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)).setAttribute('normal', new THREE.BufferAttribute(nn, 3)).setAttribute('color', new THREE.BufferAttribute(c, 3))
    .setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2).fill(.002), 2)).setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)).setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  out.setIndex(g.index.clone()); return out;
}
// A part made here, fixed to one bone. uv: [face index range, tile] to print a tile of the atlas on some faces, as a sign does.
function made(kind, geo, bone, color, print) {
  const n = geo.attributes.position.count, c = new THREE.Color(color), i = REST[kind].idx(bone);
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, k) => c.toArray()[k % 3]), 3));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(n * 4).map((_, k) => k % 4 ? 0 : i), 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(n * 4).map((_, k) => k % 4 ? 0 : 1), 4));
  const uv = geo.attributes.uv; for (let k = 0; k < n; k++) { if (print && k >= print[0] && k < print[1]) { const [u0, v0, u1, v1] = tile(print[2]); uv.setXY(k, u0 + uv.getX(k) * (u1 - u0), v0 + uv.getY(k) * (v1 - v0)); } else uv.setXY(k, .002, .002); }
  for (const a of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color', 'skinIndex', 'skinWeight'].includes(a)) geo.deleteAttribute(a);
  return geo;
}
const EYES = [0x3b2414, 0x2a1a10, 0x4a2e1a, 0x5a6e3a, 0x4d6f8f, 0x6b4a2a];
function kit(kind, o) {
  const R = REST[kind], parts = [], hairC = new THREE.Color(o.hair), browC = hairC.clone().multiplyScalar(.7);
  const top = { x: .095, y: R.top + .012, z: [R.neckR[1] - .03, R.eyeZ + .03] };   // the head's outline, hair included
  for (const h of [o.hairdo, o.beard && 'hair_beard'].filter(Boolean)) { let src; part(h).traverse(q => { if (q.isSkinnedMesh) src = q; }); const g = borrowed(kind, src, () => hairC.toArray()); parts.push(g);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > R.eyeY) { top.x = Math.max(top.x, Math.abs(p.getX(i)) + .008); top.y = Math.max(top.y, p.getY(i) + .008); top.z[0] = Math.min(top.z[0], p.getZ(i) - .008); } }
  // Eyes: white, with an iris and a pupil on the front of each eyeball.
  const eye = part(kind).getObjectByName('Eyes'), ep = eye.geometry.attributes.position, mid = [0, 0], cnt = [0, 0], iris = new THREE.Color(o.eyes), d = new THREE.Vector3();
  for (let i = 0; i < ep.count; i++) { const s = ep.getX(i) > 0 ? 1 : 0; mid[s] += ep.getX(i); cnt[s]++; }
  parts.push(borrowed(kind, eye, v => { const s = v.x > 0 ? 1 : 0, f = d.set(v.x - mid[s] / cnt[s], v.y - R.eyeY, v.z - (R.eyeZ - .014)).normalize().z; return f > .93 ? [.02, .015, .012] : f > .78 ? iris.toArray() : [.93, .91, .88]; }));
  parts.push(borrowed(kind, part(kind).getObjectByName('Eyebrows'), () => browC.toArray()));
  const cx = 0, cy = R.eyeY + .03, cz = (top.z[0] + top.z[1]) / 2, rx = top.x + .006, rz = (top.z[1] - top.z[0]) / 2 + .006, ry = top.y - cy + .006;
  if (o.hat === 'beanie') {
    parts.push(made(kind, new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * .5).scale(rx, ry * 1.08, rz).rotateX(-.12).translate(cx, cy, cz), 'Head', o.hatColor));
    parts.push(made(kind, new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).scale(rx + .008, .04, rz + .008).rotateX(-.12).translate(cx, cy + .02, cz), 'Head', o.hatTrim));
    if (o.pom) parts.push(made(kind, new THREE.SphereGeometry(.035, 10, 8).translate(cx, cy + ry * 1.08 + .02, cz - .02), 'Head', o.hatTrim));
  }
  if (o.hat === 'cap') {
    const turn = o.backwards ? Math.PI : 0, crown = new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI * .5).scale(rx, (top.y - cy) * .8 + .01, rz).translate(0, cy + .005, 0);
    const brim = new THREE.CylinderGeometry(1, 1, .008, 20, 1, false, -Math.PI / 2, Math.PI).scale(rx * .92, 1, .1).rotateX(.18).translate(0, cy + .006, rz * .82), button = new THREE.SphereGeometry(.012, 8, 6).translate(0, top.y - .002, 0);
    for (const g of [crown, brim, button]) parts.push(made(kind, g.rotateY(turn).translate(cx, 0, cz), 'Head', g === crown ? o.hatColor : o.hatTrim));
  }
  if (o.shades) { const z = R.eyeZ + .016; for (const s of [-1, 1]) parts.push(made(kind, new THREE.BoxGeometry(.042, .026, .006).translate(s * .032, R.eyeY, z), 'Head', 0x141517)); parts.push(made(kind, new THREE.BoxGeometry(.11, .006, .006).translate(0, R.eyeY + .011, z), 'Head', 0x141517)); }
  if (o.scarf) {   // a knitted scarf wrapped round the neck, in two-color bands
    const [nx, z0, z1] = R.neckR, y = R.neck.y + .015, ring = new THREE.TorusGeometry(1, .034, 8, 24).rotateX(Math.PI / 2), c = ring.attributes.position.count;
    ring.scale(nx + .04, .85, (z1 - z0) / 2 + .04).translate(0, y, (z0 + z1) / 2); parts.push(made(kind, ring, 'neck_01', o.scarf[0]));
    const col = ring.attributes.color; for (let i = 0; i < c; i++) if (Math.floor((Math.atan2(ring.attributes.position.getZ(i) - (z0 + z1) / 2, ring.attributes.position.getX(i)) + 4) * 4) % 2) col.setXYZ(i, ...new THREE.Color(o.scarf[1]).toArray());
  }
  // Held in the right hand. Built upright (y along the raised arm, z toward the boat), then laid along the arm as it rests, out to the side.
  if (o.held) {
    const H = R.hand, place = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1)).setPosition(H.x - .05, H.y, H.z + .02), bits = [];
    if (o.held === 'phone') { bits.push([new THREE.BoxGeometry(.07, .13, .01).translate(0, .03, .03), 0x15171a]); for (const s of [-1, 1]) bits.push([new THREE.PlaneGeometry(.06, .115).rotateY(s < 0 ? Math.PI : 0).translate(0, .03, .03 + s * .0055), 0xd8efff]); }
    if (o.held === 'finger') {   // a big foam finger, #1 on the front
      const g = new THREE.BoxGeometry(.15, .17, .06).translate(0, .07, 0); bits.push([g, o.foam, [16, 24, 8]], [new THREE.CapsuleGeometry(.032, .15, 4, 10).translate(-.035, .27, 0), o.foam], [new THREE.CapsuleGeometry(.026, .05, 4, 8).rotateZ(-1.1).translate(.09, .1, 0), o.foam]);
    }
    if (o.held === 'sign') { bits.push([new THREE.CylinderGeometry(.012, .012, .62, 8).translate(0, .25, 0), 0xc9a876], [new THREE.BoxGeometry(.62, .38, .012).translate(0, .72, 0), 0xffffff, [16, 24, o.sign]]); }
    for (const [g, color, print] of bits) parts.push(made(kind, g.applyMatrix4(place), 'hand_r', color, print));
  }
  return mergeGeometries(parts);
}
// A wardrobe of looks to share: a few dozen per body and per thing held, made when first needed.
const looks = new Map();
function lookFor(kind, held, kid = false) {
  const key = kind + held + kid, pool = looks.get(key) ?? looks.set(key, []).get(key);
  if (pool.length >= (held ? 5 : kid ? 6 : 26)) return pick(pool);
  const hat = rand() < (kid ? .5 : .42) ? (rand() < .55 ? 'beanie' : 'cap') : null, hairdo = hat === 'beanie' && kind === 'man' ? null : pick(HAIRDO[kind]);
  const old = !kid && rand() < .12, o = { hairdo: hat && hairdo === 'hair_buns' ? 'hair_long' : hairdo, beard: kind === 'man' && !kid && rand() < .3, hair: old ? pick([0x9a958e, 0xc4c0b8, 0x6d6d6d]) : pick(HAIR), eyes: pick(EYES),
    hat, hatColor: pick(KNITS), hatTrim: pick(KNITS), pom: rand() < .7, backwards: rand() < .25, shades: !kid && rand() < .12, scarf: rand() < .3 ? [pick(KNITS), pick(KNITS)] : null,
    held, sign: rand() * SIGNS.length | 0, foam: pick([0xc8102e, 0x0c2340, 0xffd23f, 0xf4f4f2]) };
  const g = kit(kind, o); pool.push(g); return g;
}

// A rig is one skeleton playing one move. Fans share rigs, and their meshes are bound to it in "detached" mode, so each fan stands where it likes.
// Fans switch rigs as the boat comes: calm before (chatting, arms folded, on the phone), wild while it passes (cheering, jumping, clapping).
const MOVES = { idle: 'Idle_Loop', talk: 'Idle_Talking_Loop', fold: 'Idle_FoldArms_Loop', nod: 'Yes', ear: 'Idle_TalkingPhone_Loop', cheer: 'Idle_Loop', jump: 'Jump_Loop', clap: 'Idle_Loop',
  wave: 'Idle_Loop', film: 'Idle_Loop', dance: 'Dance_Loop', yell: 'Idle_Rail_Call', pump: 'Idle_Loop', sign: 'Idle_Loop', carry: 'Idle_Loop', sit: 'Sitting_Idle_Loop', sitwave: 'Sitting_Talking_Loop', ride: 'Sitting_Idle_Loop', hero: 'Idle_Loop' };
const rigs = [], lean = new Map();
// Most bones keep still in a move (the fingers, mostly): set those once instead of every frame, so many more moves can play at once.
function trim(name) {
  if (lean.has(name)) return lean.get(name);
  const c = clip(name).clone(), still = [];
  c.tracks = c.tracks.filter(t => { const v = t.values, n = t.getValueSize(); for (let i = n; i < v.length; i++) if (Math.abs(v[i] - v[i % n]) > 1e-5) return true; if (/arm|hand|thigh|calf|foot|Head/.test(t.name)) return true; still.push([t.name, v.slice(0, n)]); return false; });
  lean.set(name, { c, still }); return lean.get(name);
}
function rig(kind, move, phase, kid = false) {
  const root = clone(part(kind)), mixer = new THREE.AnimationMixer(root), { c, still } = trim(MOVES[move]), action = mixer.clipAction(c).play(); action.time = phase * c.duration; action.timeScale = .85 + rand() * .35;
  for (const [track, v] of still) { const [node, key] = track.split('.'), o = root.getObjectByName(node); if (o) o[key].fromArray(v); }
  let body; root.traverse(o => { if (o.isSkinnedMesh && (!body || o.geometry.attributes.position.count > body.geometry.attributes.position.count)) body = o; });
  root.traverse(o => { if (o.isMesh) o.visible = false; }); for (const o of root.children.filter(q => q.isMesh)) root.remove(o);   // only the bones are needed
  const bones = Object.fromEntries(body.skeleton.bones.map(b => [b.name, b]));
  const r = { kind, move, phase, kid, rate: 6 + rand() * 2.5, root, mixer, bones, skeleton: body.skeleton, hop: 0 }; rigs.push(r); return r;
}
// Arm poses on top of the moves: turn a bone so its child points along a direction (in the rig's own space: y up, the figure faces +z).
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3(), vd = new THREE.Vector3();
function point(bone, child, dir) {
  bone.updateWorldMatrix(true, true); va.setFromMatrixPosition(child.matrixWorld).sub(vb.setFromMatrixPosition(bone.matrixWorld)).normalize();
  qa.setFromUnitVectors(va, dir.normalize()); bone.parent.getWorldQuaternion(qb); bone.quaternion.premultiply(qb).premultiply(qa).premultiply(qb.invert());
}
function arms(r, t) {
  const b = r.bones, k = r.phase * 6.3, s = Math.sin(t * r.rate + k), side = q => q === 'l' ? 1 : -1;
  const up = (q, lift, reach, bend) => { point(b[`upperarm_${q}`], b[`lowerarm_${q}`], vd.set(side(q) * lift, 1, reach)); point(b[`lowerarm_${q}`], b[`hand_${q}`], vd.set(side(q) * bend, 1, reach + .2)); };
  const aim = (q, ux, uy, uz, lx, ly, lz) => { point(b[`upperarm_${q}`], b[`lowerarm_${q}`], vd.set(side(q) * ux, uy, uz)); point(b[`lowerarm_${q}`], b[`hand_${q}`], vd.set(side(q) * lx, ly, lz)); };
  r.hop = 0;
  if (r.move === 'cheer') { up('l', .45 + s * .15, .1, .1 + s * .2); up('r', .45 + s * .15, .1, .1 + s * .2); r.hop = Math.max(0, s) * .2; }
  if (r.move === 'jump') { up('l', .7 + s * .2, .15, .3); up('r', .7 + s * .2, .15, .3); }
  if (r.move === 'wave') up('r', .55, .2, .35 * Math.sin(t * 9 + k));
  if (r.move === 'film') aim('r', .25, .55, .9, -.1, .9, .6);
  if (r.move === 'clap') { const c = Math.max(0, Math.sin(t * r.rate * 1.3 + k)); aim('l', .4, -.45, .75, -.8 - c * .45, .55, .4); aim('r', .4, -.45, .75, -.8 - c * .45, .55, .4); }
  if (r.move === 'pump') { up('r', .12 + s * .08, .2, .05); r.hop = Math.max(0, s) * .1; }
  if (r.move === 'sign') { up('r', .15 + Math.sin(t * 2 + k) * .18, .15, .05); aim('l', .5, -.4, .6, -.6, .8, .4); }
  if (r.move === 'carry') { aim('l', .55, .45, .35, -.15, .9, .3); aim('r', .55, .45, .35, -.15, .9, .3); }
  if (r.move === 'ride') { point(b.thigh_l, b.calf_l, vd.set(.55, -.1, .85)); point(b.thigh_r, b.calf_r, vd.set(-.55, -.1, .85)); point(b.calf_l, b.foot_l, vd.set(.15, -1, -.05)); point(b.calf_r, b.foot_r, vd.set(-.15, -1, -.05)); up('l', .5 + s * .2, .1, .2); up('r', .5 + s * .2, .1, .2); }
  if (r.move === 'sitwave') up(r.phase > .5 ? 'l' : 'r', .6, .15, .35 * Math.sin(t * 8 + k));
  if (r.kid) b.Head.scale.setScalar(1.28);   // children: smaller, with bigger heads
}
// One person: a body and everything else, bound to a rig, standing at x, y, z, turned by turn (0 faces +z), and size [height, width].
const ROUND = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 1.4);
function person(r, look, x, y, z, turn, size = [1, 1]) {
  const p = new THREE.Group(), bind = (geometry, material) => { const m = new THREE.SkinnedMesh(geometry, material); m.bindMode = THREE.DetachedBindMode; m.bind(r.skeleton, new THREE.Matrix4()); m.boundingSphere = ROUND; p.add(m); return m; };
  p.userData = { r, y, meshes: [bind(look.geo, look.body), bind(look.kit, kitMat)] };
  p.position.set(x, y, z); p.rotation.y = turn; p.scale.set(size[1], size[0], size[1]); return p;
}
const wearing = (r, p) => { for (const m of p.userData.meshes) m.skeleton = r.skeleton; p.userData.r = r; };
let born = 0;
function somebody(kind = pick(['man', 'woman']), held = null, kid = false) {
  const tone = (born++ * 3 + (rand() * 2 | 0)) % TONES.length, fan = rand() < (kid ? .5 : JERSEY_SHARE), [shirt, trim] = fan ? pick(JERSEYS) : [pick(SHIRTS), pick(KNITS)];
  const style = fan ? 1 : rand() < .25 ? 2 : rand() < .2 ? 3 : 0, cold = style === 2 || rand() < .3;
  const body = dress(kind, { tone, shirt, trim, style, number: fan ? 1 + (rand() * 98 | 0) : 0, sleeve: cold ? 1 : .35, pants: pick(PANTS), shorts: !cold && rand() < .15, shoes: pick(SHOES) });
  return { kind, look: { geo: BODY_GEO[kind], body, kit: lookFor(kind, held, kid) } };
}
const pickRig = (kind, moves, kid = false) => pick(rigs.filter(r => r.kind === kind && r.kid === kid && moves.includes(r.move)));
for (const kind of ['man', 'woman']) {
  for (const [move, n] of [['idle', 2], ['talk', 2], ['fold', 1], ['nod', 1], ['ear', 1], ['cheer', 4], ['jump', 2], ['clap', 3], ['wave', 2], ['film', 2], ['dance', 1], ['yell', 1], ['pump', 2], ['sign', 2], ['carry', 1], ['sit', 1], ['sitwave', 2]]) for (let i = 0; i < n; i++) rig(kind, move, i / n + rand() * .2);
  for (const [move, n] of [['idle', 1], ['cheer', 1], ['jump', 1], ['ride', 1]]) for (let i = 0; i < n; i++) rig(kind, move, rand(), true);
}
for (const r of rigs) { r.mixer.update(0); arms(r, 0); r.root.updateMatrixWorld(true); }
// Who holds what, and the moves they make before and as the boat comes by.
const ROLES = { none: [['idle', 'talk', 'talk', 'fold', 'nod'], ['cheer', 'cheer', 'jump', 'clap', 'clap', 'wave', 'dance', 'yell']], phone: [['ear', 'idle'], ['film']], finger: [['idle'], ['pump']], sign: [['sign'], ['sign']] };

const { boat, wheels, tick, walk } = duckBoat(); scene.add(mover(boat));
// Soft round shadows under everyone's feet, so they stand on the street rather than float over it. One mesh for the whole crowd.
const blob = new THREE.MeshBasicMaterial({ map: picture(64, 64, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(0,0,0,.5)'); r.addColorStop(.5, 'rgba(0,0,0,.28)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }), color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
blob.map.colorSpace = THREE.NoColorSpace;
const feet = [], shadows = (list, parent) => { const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blob, list.length); list.forEach(([x, y, z, r], i) => { dot.position.set(x, y + .02, z); dot.scale.set(r, 1, r); dot.rotation.set(0, 0, 0); dot.updateMatrix(); m.setMatrixAt(i, dot.matrix); }); dot.scale.set(1, 1, 1); m.frustumCulled = false; parent.add(m); };
const dot = new THREE.Object3D();
// Riders: some sit on the benches waving, some stand between them at the rails, and the hero is up on the foredeck with arms up and a gold cup.
const riders = [], deckFeet = [];
for (const [row, s, sit] of [[1, 1, 1], [1, -1, 1], [2, 1, 0], [2, -1, 1], [3, -1, 0], [3, 1, 1], [4, 1, 0], [4, -1, 0], [5, 1, 1], [5, -1, 0]]) {
  const film = !sit && rand() < .3, w = somebody(undefined, film ? 'phone' : null), r = pickRig(w.kind, sit ? ['sit', 'sitwave', 'sitwave'] : film ? ['film'] : ['wave', 'wave', 'cheer', 'clap', 'yell']);
  if (sit) {   // set the hips on the cushion
    const turn = Math.PI / 2, hips = r.bones.pelvis.getWorldPosition(new THREE.Vector3()).applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn), z = s * (.86 + rand() * .1);
    const p = person(r, w.look, ROWS[row] + .02 - hips.x, FLOOR + .6 - hips.y, z - hips.z, turn); boat.add(mover(p));
  } else {
    const x = ROWS[row] + .43, z = s * (.8 + rand() * .2), p = person(r, w.look, x, FLOOR, z, s > 0 ? .3 : Math.PI - .3, [.95 + rand() * .1, .95 + rand() * .15]);
    boat.add(mover(p)); riders.push(p); deckFeet.push([x, FLOOR, z, .7]);
  }
}
const heroRig = rig('man', 'hero', .5), heroLook = { geo: null, body: dress('man', { tone: 2, shirt: 0x0c2340, trim: 0xffffff, style: 1, number: 1, sleeve: .35, pants: 0x3a3f47, shoes: SHOES[0] }), kit: kit('man', { hairdo: 'hair_buzzed', hair: HAIR[2], eyes: EYES[0] }) };
heroLook.geo = BODY_GEO.man; const hero = person(heroRig, heroLook, 3.6, 2.15, 0, Math.PI / 2); boat.add(mover(hero)); deckFeet.push([3.6, 2.15, 0, .8]);   // on the foredeck, in front of the windshield
shadows(deckFeet, boat);
const gold = mat(0xe0b23a, { metalness: 1, roughness: .22 }), cup = new THREE.Group();
cup.add(new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [.09, 0], [.09, .02], [.03, .05], [.025, .16], [.05, .19], [.13, .27], [.15, .4], [.14, .41], [0, .3]].map(p => new THREE.Vector2(...p)), 40), gold));
for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(.07, .014, 10, 24, Math.PI), gold); h.position.set(s * .15, .32, 0); h.rotation.z = s * Math.PI / 2; cup.add(h); }
boat.add(mover(cup));

// The crowd: groups of friends and families along both curbs, thickest at the front, a few children, some on a parent's shoulders.
const fans = [], spots = [];
for (let tries = 0; spots.length < FANS && tries < FANS * 20; tries++) {
  const s = tries % 2 ? 1 : -1, gx = FROM + 4 + (TO - FROM - 6) * rand(), size = 1 + (rand() * rand() * 12 | 0), spread = .5 + size * .22;
  for (let k = 0; k < size && spots.length < FANS; k++) {
    const x = gx + (rand() - .5) * 2 * spread, curb = street.curb(x, s) ?? s * 6, wall = street.wall(x, s), room = wall == null ? 3.5 : Math.min(3.5, Math.abs(wall - curb) - .5);
    if (room < .5) continue; const kid = rand() < .08, z = curb + s * (.35 + (kid ? .3 : Math.pow(rand(), 1.7)) * room);
    if (spots.some(q => Math.hypot(q.x - x, q.z - z) < .58)) continue; spots.push({ x, z, s, kid, gx });
  }
}
for (const { x, z, s, kid, gx } of spots) {
  const held = kid ? null : (q => q < .14 ? 'phone' : q < .2 ? 'finger' : q < .245 ? 'sign' : null)(rand()), carry = !kid && !held && rand() < .03, w = somebody(undefined, held, kid), role = ROLES[held ?? 'none'];
  const calm = carry ? pickRig(w.kind, ['carry']) : kid ? pickRig(w.kind, ['idle'], true) : pickRig(w.kind, role[0]), hype = carry ? calm : kid ? pickRig(w.kind, ['cheer', 'jump'], true) : pickRig(w.kind, role[1]);
  const base = s > 0 ? Math.PI : 0, chat = THREE.MathUtils.clamp((gx - x) * .6, -.9, .9) * (calm.move === 'talk' ? 1 : .3), size = kid ? [.52 + rand() * .12, 1] : [.92 + rand() * .15, .94 + rand() * .2];
  const f = person(calm, w.look, x, street.height(x, z), z, base - s * chat + (rand() - .5) * .3, size);
  Object.assign(f.userData, { calm, hype, base, rest: f.rotation.y }); scene.add(mover(f)); fans.push(f); feet.push([x, f.userData.y, z, kid ? .45 : .75 * size[1]]);
  if (carry) {   // a child up on the shoulders, legs either side of the head
    const c = somebody(undefined, null, true), kr = pickRig(c.kind, ['ride'], true), head = calm.bones.Head.getWorldPosition(new THREE.Vector3()), hips = kr.bones.pelvis.getWorldPosition(new THREE.Vector3()), k = .58 / size[0];
    const child = person(kr, c.look, head.x - hips.x * k, head.y - .02 - hips.y * k, head.z - .12 - hips.z * k, 0, [k, k]); child.userData.y = child.position.y; f.add(child);
  }
}
shadows(feet, scene);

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

// Two ways to watch. WALK THE STREET: you're a fan at the curb, at eye height. W A S D or the arrows walk, drag looks around,
// and you can't walk through buildings, other fans or the boat. RIDE THE BOAT puts you on the deck: the same keys walk the deck as it rolls.
// On a phone, a stick in the corner walks and a drag looks.
const keys = new Set(), EYE = 1.65;   // eye height, in metres
let onBoat = false, yaw = Math.PI - .25, pitch = -.02, drag = null, shown = 0, stroll = 0;   // you start at the curb, looking back up the street at the boat coming
const GO = { arrowup: 1, w: 1, arrowdown: -1, s: -1 }, TURN = { arrowleft: -1, a: -1, arrowright: 1, d: 1 };
const on = { x: 0, z: 0 }, joy = [0, 0];   // where you stand on the deck (the boat's own x and z), and the phone stick
const me = { x: FROM + 36, z: 0 }; me.z = (street.curb(me.x, -1) ?? -6) + .6;   // where you stand on the street: just off the curb, in front of the crowd
camera.fov = 66; camera.updateProjectionMatrix();   // a wide view, like your own eyes
const ride = document.querySelector('.ride'), count = document.querySelector('.bug b'), hint = document.querySelector('.hint'), stick = document.querySelector('.stick');
const coarse = matchMedia('(pointer: coarse)').matches; let hintTimer;
const tell = text => { hint.textContent = text; hint.classList.remove('gone'); clearTimeout(hintTimer); hintTimer = setTimeout(() => hint.classList.add('gone'), 6000); };
const walkHint = () => tell(coarse ? 'Stick to walk · drag to look' : 'WASD to walk · drag to look');
function board(now) {
  onBoat = now; ride.setAttribute('aria-pressed', now); ride.textContent = now ? 'Walk the street' : 'Ride the boat'; walkHint();
  if (now) { on.x = walk.x0 + .4; on.z = 0; yaw = 0; pitch = -.08; }   // at the back of the deck, looking forward over the riders
  else { me.x = boat.position.x + 7; me.z = (street.curb(me.x, -1) ?? -6) + .6; yaw = Math.PI - .25; pitch = -.02; }   // off the boat, to the curb just ahead of it
}
ride.onclick = () => board(!onBoat);
addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (GO[k] || TURN[k] || k === 'shift') { keys.add(k); e.preventDefault(); } });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
const canvas = document.querySelector('canvas');
canvas.addEventListener('pointerdown', e => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; }); addEventListener('pointerup', e => { if (drag?.id === e.pointerId) drag = null; });
addEventListener('pointermove', e => { if (drag?.id !== e.pointerId) return; yaw += (e.clientX - drag.x) * .004; pitch = THREE.MathUtils.clamp(pitch - (e.clientY - drag.y) * .004, -1.3, 1.2); drag.x = e.clientX; drag.y = e.clientY; });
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
// Walking the street: stay between the buildings and inside the model, step round the other fans, and get out of the boat's way.
function walkStreet(dx, dz) {
  me.x = THREE.MathUtils.clamp(me.x + dx, FROM - 20, TO + 10); me.z += dz;
  for (let k = 0; k < 3; k++) {
    const lo = street.wall(me.x, -1), hi = street.wall(me.x, 1); me.z = THREE.MathUtils.clamp(me.z, (lo ?? -9) + .35, (hi ?? 9) - .35);
    for (const f of fans) { const ox = me.x - f.position.x; if (Math.abs(ox) > .6) continue; const oz = me.z - f.position.z, l = Math.hypot(ox, oz), r = .4; if (l < r) { const g = l ? r / l : 1; me.x = f.position.x + (l ? ox * g : r); me.z = f.position.z + oz * g; } }
    const bx = me.x - boat.position.x, bz = me.z - boat.position.z;   // the boat's footprint, plus a little room: it nudges you aside as it passes
    if (bx > walk.x0 - .6 && bx < 4.6 && Math.abs(bz) < 1.75) me.z = boat.position.z + (bz < 0 ? -1.75 : 1.75);
  }
}
const deckEye = new THREE.Vector3(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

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
  // Fans near the boat go wild and turn to watch it; the rest chat among themselves, and calm down again once it has passed.
  for (const f of fans) {
    const u = f.userData, d = f.position.x - x, wild = d > -26 && d < 16, r = wild ? u.hype : u.calm; if (r !== u.r) wearing(r, f);
    const face = wild ? u.base + THREE.MathUtils.clamp(wrap(Math.atan2(x + 2 - f.position.x, z - f.position.z) - u.base), -1.1, 1.1) : u.rest;
    f.rotation.y += wrap(face - f.rotation.y) * Math.min(1, dt * 2.5); f.position.y = u.y + r.hop;
  }
  for (const p of riders) p.position.y = p.userData.y + p.userData.r.hop;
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
  // The camera: your eyes, walking the street or the deck as the boat rolls along.
  const look = new THREE.Vector3(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch));
  let ahead = -joy[1], side = joy[0]; for (const k of keys) { ahead += GO[k] ?? 0; side += TURN[k] ?? 0; }
  const l = Math.hypot(ahead, side), pace = (keys.has('shift') ? 2.6 : 1.4) * dt / Math.max(1, l), fx = Math.cos(yaw), fz = Math.sin(yaw);   // right is (-sin, cos) of where you look
  const sx = (ahead * fx - side * fz) * pace, sz = (ahead * fz + side * fx) * pace; if (l > .05) stroll += dt * 9;
  if (onBoat) {
    if (l > .05) step(sx, sz);
    eye.copy(boat.localToWorld(deckEye.set(on.x, FLOOR + EYE + Math.sin(stroll) * .025, on.z)));
  } else {
    walkStreet(sx, sz);
    eye.set(me.x, street.height(me.x, me.z) + EYE + Math.sin(stroll) * .03, me.z);
  }
  aim.copy(eye).add(look);
  street.follow(x, boat.position.y, z);   // keeps the moving shadows under the boat
  const cheering = fans.filter(f => f.position.x < x + 9).length; shown += (cheering - shown) * Math.min(1, dt * 4); count.textContent = Math.round(shown);   // fans the boat has reached
});
say.hidden = true; document.body.classList.add('ready');
