// openModel(canvas) opens a full 3D street in the browser. x runs along the street, z across it, y is up. Everything is in metres.
import * as THREE from 'three';
import * as SH from './shaders.js';
import { plant } from './plants.js';
import { ELM } from './elm-street.js';

const V3 = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LOOK = { sun: [-138, 27], sunPower: 5, exposure: 1.45, leaf: [.5, .5, .13] };   // late afternoon. The rest of the light is in block.json
// What the library reads from a street's model/ folder, next to block.json. Every street has the same files.
const FILES = {
  shapes: 'models.json', shapeBin: 'models.bin', locusts: 'locust.json', locustBin: 'locust.bin', street: 'street.json', streetBin: 'street.bin', place: 'place.json', light: 'light.json', skyInfo: 'sky.json', records: 'conditions.json',
  color: 'mat_color.jpg', color2: 'mat_color2.jpg', relief: 'mat_relief.jpg', relief2: 'mat_relief2.jpg', oak: 'leaf_oak.webp', locust: 'leaf_locust.webp', bark: 'bark.jpg', map: 'ground_map.png', paint: 'paint.png', signs: 'signs.webp', walk: 'walk.png',
  wallLight: 'lm_walls_gold.jpg', groundLight: 'lm_ground_gold.jpg', pano: 'pano_gold.jpg', ground: 'ground_c.jpg', fronts: 'near.webp'
};
const TYPES = { float32: Float32Array, uint32: Uint32Array, uint16: Uint16Array, int16: Int16Array, int8: Int8Array };

function tex(img, { srgb = true, repeat = false, aniso = 8, mips = true } = {}) {
  const t = new THREE.Texture(img); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; t.generateMipmaps = mips;
  t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter; if (!mips) t.magFilter = THREE.NearestFilter;
  t.anisotropy = aniso; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}
function stack(...sheets) {
  const rows = sheets.filter(Boolean).flatMap(img => Array.from({ length: img.height / 512 }, (_, i) => [img, i])), n = rows.length, c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(512 * 512 * 4 * n);
  rows.forEach(([img, row], i) => { g.drawImage(img, 0, -512 * row); data.set(g.getImageData(0, 0, 512, 512).data, 512 * 512 * 4 * i); });
  const t = new THREE.DataArrayTexture(data, 512, 512, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
function pack(index, buffer, name) {
  const g = new THREE.BufferGeometry();
  for (const [k, e] of Object.entries(index[name])) { if (!Array.isArray(e)) continue; let a = new TYPES[e[2]](buffer, e[0], e[1]); if (e[3]) a = Float32Array.from(a, q => q * e[3]); if (k === 'index') g.setIndex(new THREE.BufferAttribute(a, 1)); else g.setAttribute(k, new THREE.BufferAttribute(a, k === 'uv' || k === 'lm' || k === 'lay' ? 2 : 3)); }
  return g;
}
// Light from the street around you, for anything you add to the scene.
function surroundings(renderer, img, gain) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, img.height / 3, img.width, img.height / 3, 0, 0, 512, 256);
  const px = g.getImageData(0, 0, 512, 256).data, out = new Float32Array(512 * 256 * 4);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 512; x++) { const i = (y * 512 + x) * 4, o = ((255 - y) * 512 + (x + 384) % 512) * 4, q = [0, 1, 2].map(k => (px[i + k] / 255) ** 2.2 * gain), m = q[0] * .3 + q[1] * .55 + q[2] * .15; for (let k = 0; k < 3; k++) out[o + k] = q[k] + (m * [1.04, 1, .93][k] - q[k]) * .75; out[o + 3] = 1; }
  const t = new THREE.DataTexture(out, 512, 256, THREE.RGBAFormat, THREE.FloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  const p = new THREE.PMREMGenerator(renderer), e = p.fromEquirectangular(t); t.dispose(); p.dispose(); return e.texture;
}

// name opens a street that is on this site. url opens one from anywhere: the address of its model/ folder. With neither you get Elm Street.
export async function openModel(canvas, { name = ELM.name, url, eye, look, fov = 56, progress = () => {} } = {}) {
  const base = url ? new URL(String(url).replace(/\/?$/, '/'), document.baseURI) : new URL(`../v1/models/${name}/`, import.meta.url), mobile = matchMedia('(pointer: coarse)').matches, old = !url && name === ELM.name && ELM;
  let got = 0, total = 0, waiting = 0;
  const open = async file => { const r = await fetch(new URL(file, base)); if (!r.ok) throw Error(r.status === 404 && file === first ? `There is no street at ${base}` : `${file} did not load. Check your connection and try again.`); return r; }, first = old ? 'model.json' : 'block.json';
  const about = await (await open(first)).json(), block = old ? old.block : about, info = old ? about : { place: block.sub, length_m: Math.round(block.edge[1] - block.edge[0]), units: 'metres', axes: 'x along the street, y up, z across it', ...block };
  const get = async file => {
    waiting++; const r = await open(file); waiting--; total += +r.headers.get('content-length');
    const parts = [], reader = r.body.getReader(); for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; const all = info.bytes || (!waiting && total); if (all) progress(Math.min(1, got / all)); }
    const blob = new Blob(parts); return file.endsWith('.gz') ? new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))) : new Response(blob);
  };
  const load = async f => { const r = await get(f); return f.endsWith('.json') ? r.json() : /\.(bin|gz)$/.test(f) ? r.arrayBuffer() : createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); };
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  if (!old) canvas.style.background = '#000';                                              // the edges of leaves are see-through, and a white page would sparkle in them
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const F = {}, files = old ? old.files : { ...FILES, sky: `sky_${block.view.sky}.jpg`, ...(mobile && { fronts: 'near_s.webp' }) }; await Promise.all(Object.entries(files).map(async ([k, f]) => { F[k] = await load(f); }));
  const leaves = old ? old.trees(F, tex) : Array(7).fill(tex(F.locust), 4), { light, records } = F; renderer.toneMappingExposure = LOOK.exposure * (light.exp_gold ?? 1);

  // ---- Where the ground is, and how far the nearest obstacle is ----
  // walk.png has 10 cm cells: red is the free room, green the height above the street's own slope, blue the room to the walls, with its lowest bit on for road.
  const W = F.walk.width, H = F.walk.height, [X0, Z0] = block.walk, [unit, low] = block.tall, wc = document.createElement('canvas'); wc.width = W; wc.height = H; const wg = wc.getContext('2d', { willReadFrequently: true }); wg.drawImage(F.walk, 0, 0); const px = wg.getImageData(0, 0, W, H).data;
  const read = (x, z, k) => { const u = clamp((x - X0) / .1 - .5, 0, W - 1.001), v = clamp((z - Z0) / .1 - .5, 0, H - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, o = (j * W + i) * 4 + k; return (px[o] * (1 - a) + px[o + 4] * a) * (1 - b) + (px[o + W * 4] * (1 - a) + px[o + W * 4 + 4] * a) * b; };
  const along = (q, x) => { let i = 0; while (i < q.length - 2 && q[i + 1][0] < x) i++; const [a, b] = q[i], [c, d] = q[i + 1]; return b + (d - b) * clamp((x - a) / (c - a), 0, 1); };
  const hill = block.slope_sides, grade = hill ? (x, z) => { const k = clamp((z - hill.t[0]) / (hill.t[1] - hill.t[0]), 0, 1), e = k * k * (3 - 2 * k); return along(hill.L, x) * (1 - e) + along(hill.R, x) * e; } : () => 0;
  const level = (x, z) => read(x, z, 1) * unit + low, height = (x, z) => level(x, z) + grade(x, z), free = (x, z) => read(x, z, 0) * .01, reach = old ? 9 : 24;
  const road = old ? old.road(height) : (x, z) => !!(px[(clamp(Math.floor((z - Z0) / .1), 0, H - 1) * W + clamp(Math.floor((x - X0) / .1), 0, W - 1)) * 4 + 2] & 1);
  const curb = (x, side) => { let t = 0, n = 0; for (let d = -2; d <= 2; d += .5) { let z = 0; if (!road(x + d, z)) continue; while (Math.abs(z) < reach && road(x + d, z)) z += side * .05; if (Math.abs(z) < reach) { t += z; n++; } } return n ? t / n : null; };
  const wall = old ? old.wall({ curb, free }) : (x, side) => { const v = [], c = curb(x, side); if (c == null) return null; for (let d = -2; d <= 2; d += .2) for (let k = 0; k < 16; k += .05) if (read(x + d, c + side * k, 2) * .02 < .05) { v.push(c + side * k); break; } v.sort((a, b) => a - b); return v.length > 10 ? v[v.length >> 1] : null; };
  const room = old ? old.room : (() => {      // how far you can look and walk: up to the ends of the street and the walls on both sides
    const [a, b] = block.edge, side = s => { const v = []; for (let x = a + 3; x < b - 3; x += 4) { const w = wall(x, s); if (w != null) v.push(Math.abs(w)); } v.sort((p, q) => p - q); return s * (v[v.length >> 2] ?? 9); }, l = side(-1), r = side(1);
    return { at: [a + 4, b - 4, l + 2, r - 2], eye: [a, b, l + 2, r - 2], box: [a, b, l, r] };
  })();
  const start = room.box[0] + (room.box[1] - room.box[0]) * .3; eye ??= old ? old.eye : [start, height(start, .3) + 3, .3]; look ??= old ? old.look : [eye[0] + 14, height(eye[0] + 14, .5) + .3, .5];

  // ---- The street ----
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(fov, 1, .08, 900), u = value => ({ value });
  const view = block.view, [az, el] = LOOK.sun.map(q => q * Math.PI / 180), sunAt = new V3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
  const moving = new THREE.WebGLRenderTarget(1024, 1024, { depthTexture: new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const skyT = tex(F.sky, { aniso: 1 }); skyT.wrapS = THREE.RepeatWrapping;
  const tint = c => new THREE.Color().setRGB(...c), [pano0, pano2] = block.pano;      // where the first and the last of the three reflection pictures were taken
  const U = {
    uSun: u(sunAt), uSunColor: u(tint(view.sunColor)), uFog: u(tint(view.fog)), uSunPower: u(LOOK.sunPower), uFogK: u(view.fogK), uAmb: u(light.amb_gold), uPanoK: u(light.pano_gold), uPano: u(tex(F.pano, { srgb: false, aniso: 1 })), uPanoX: u(new THREE.Vector2(pano0, (pano2 - pano0) / 2)), uLift: u(new THREE.Vector2(...block.lift)), uOwn: u(new THREE.Vector2(...block.own)), uBox: u(new THREE.Vector4(...block.box)), uGrain: u(block.grain),
    uColor: u(stack(F.color, F.color2)), uSurf: u(stack(F.relief, F.relief2)), uFronts: u(tex(F.fronts)), uGround: u(tex(F.ground, { aniso: 16 })), uMap: u(tex(F.map, { srgb: false, mips: false, aniso: 1 })), uPaint: u(tex(F.paint, { srgb: false })), uSigns: u(tex(F.signs, { srgb: false, aniso: 16 })),
    uSky: u(skyT), uTurn: u(F.skyInfo[view.sky].sun_u - az / (2 * Math.PI) + 2), uGain: u(1), uLeaf: u(tint(LOOK.leaf)), uCond: u(0), uTime: u(0), uMov: u(moving.depthTexture), uMovM: u(new THREE.Matrix4()), uHill: u(hill ? 1 : 0)
  };
  const wallLight = { uLm: u(tex(F.wallLight, { srgb: false, aniso: 4 })), uLmK: u(light.walls_gold) }, roadLight = { uLm: u(tex(F.groundLight, { srgb: false })), uLmK: u(light.ground_gold) };
  const shader = (sh, extra, opt = {}) => new THREE.ShaderMaterial({ ...sh, glslVersion: THREE.GLSL3, uniforms: { ...U, ...extra }, ...opt }), wallM = shader(old ? old.shaders.wall : SH.wall, wallLight);
  for (const [k, m] of [['wall', wallM], ['far', wallM], ...(old ? [['glass', shader(old.shaders.glass, wallLight)]] : []), ['sign', shader(SH.sign, wallLight, { side: THREE.DoubleSide })], ['ground', shader(SH.ground, roadLight)]]) { const o = new THREE.Mesh(pack(F.street, F.streetBin, k), m); o.matrixAutoUpdate = false; o.castShadow = k === 'wall' || k === 'far' || k === 'sign'; scene.add(o); }
  plant({ scene, U, mute: s => { s.uniforms.uCond = U.uCond; }, shape: k => (k.startsWith('locust') ? pack(F.locusts, F.locustBin, k) : pack(F.shapes, F.shapeBin, k)), place: F.place, leaves, bush: tex(F.oak), bark: tex(F.bark, { repeat: true }) });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 24), shader(SH.sky, {}, { side: THREE.BackSide, depthWrite: false })); dome.renderOrder = -1; dome.frustumCulled = false; scene.add(dome);
  const sun = new THREE.DirectionalLight(tint(view.sunColor), LOOK.sunPower), midX = block.box[0] + block.box[2] / 2, half = block.box[2] / 2 + 4; sun.castShadow = true; sun.shadow.mapSize.setScalar(mobile ? 2048 : 4096); Object.assign(sun.shadow.camera, { left: -half, right: half, top: 60, bottom: -60, near: 1, far: 260 }); Object.assign(sun.shadow, { bias: -.0006, normalBias: .05, autoUpdate: false, needsUpdate: true });
  sun.position.copy(sunAt).multiplyScalar(120).add(new V3(midX, 0, 0)); sun.target.position.set(midX, 0, 0); const fill = new THREE.HemisphereLight(0xffffff, 0x55504a, light.amb_gold * Math.PI * .4); fill.color.setRGB(1, 1, .94); scene.add(sun, sun.target, fill); sun.layers.enable(3); fill.layers.enable(3);
  scene.environment = surroundings(renderer, F.pano, U.uPanoK.value);

  // Shadows of things that move. Put a mesh on layer 3 to give it one.
  const shade = new THREE.OrthographicCamera(-15, 15, 15, -15, 1, 130), flat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), toUv = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); shade.layers.set(3);
  function castMoving(x, z) {
    const y = grade(x, z); shade.position.set(x, y, z).addScaledVector(sunAt, 60); shade.lookAt(x, y, z); shade.updateMatrixWorld(); U.uMovM.value.multiplyMatrices(toUv, shade.projectionMatrix).multiply(shade.matrixWorldInverse);
    const due = sun.shadow.needsUpdate, env = scene.environment; sun.shadow.needsUpdate = false; scene.environment = null; scene.overrideMaterial = flat; renderer.setRenderTarget(moving); renderer.clear(); renderer.render(scene, shade); renderer.setRenderTarget(null); scene.overrideMaterial = null; scene.environment = env; sun.shadow.needsUpdate = due;
  }

  // ---- Drawing on the street ----
  const drawn = new THREE.Group(), labels = new Set(), sheet = document.createElement('div'); scene.add(drawn); sheet.className = 'os3d-labels'; sheet.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none'; canvas.after(sheet);
  const ink = (rgb, alpha, blend) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide, toneMapped: false, ...(blend ? { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor } : {}), uniforms: { c: u(new THREE.Vector4(...rgb, alpha)) }, vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec4 c;void main(){gl_FragColor=c;}' });
  const rgb = c => { const q = new THREE.Color(c); q.convertLinearToSRGB(); return [q.r, q.g, q.b]; };
  const style = ({ color = '#1769ff', alpha = 1, paint = false } = {}) => ink(rgb(color), alpha, paint);
  const add = (pos, idx, m, order) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const q = new THREE.Mesh(g, m); q.renderOrder = 50 + order; q.frustumCulled = false; drawn.add(q); touch(); return q; };
  const lay = (x, z) => Math.min(0, level(x, z)) + grade(x, z);
  // A band along the street between two edges. An edge is a number or a function of x. paint: true keeps the road's own texture.
  function band(x0, x1, za, zb, o = {}) { const nx = Math.max(1, Math.ceil(Math.abs(x1 - x0) / .5)), nz = 6, p = [], id = [], f = z => typeof z === 'function' ? z : () => z, A = f(za), B = f(zb); for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const x = x0 + (x1 - x0) * i / nx, z = A(x) + (B(x) - A(x)) * j / nz; p.push(x, (o.level ?? lay(x, z)) + .012, z); if (i < nx && j < nz) { const k = i * (nz + 1) + j; id.push(k, k + 1, k + nz + 1, k + 1, k + nz + 2, k + nz + 1); } } return add(p, id, style(o), o.order ?? 1); }
  // Lines on the ground. Takes one list of [x, z] points, or many lists.
  function line(lists, o = {}) { const p = [], id = [], w = (o.width ?? .08) / 2; for (const pts of typeof lists[0][0] === 'number' ? [lists] : lists) { const at = p.length / 3; pts.forEach((q, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w, nz = (b[0] - a[0]) / l * w, y = height(q[0], q[1]) + (o.up ?? .03); p.push(q[0] + nx, y, q[1] + nz, q[0] - nx, y, q[1] - nz); if (i) { const k = at + i * 2; id.push(k - 2, k - 1, k, k - 1, k + 1, k); } }); } return add(p, id, style(o), o.order ?? 3); }
  // Filled shapes on the ground, from rings of [x, z] points.
  function area(rings, o = {}) { const p = [], id = []; for (const r of typeof rings[0][0] === 'number' ? [rings] : rings) { if (r.length < 3) continue; const at = p.length / 3; for (const [x, z] of r) p.push(x, height(x, z) + .02, z); for (const t of THREE.ShapeUtils.triangulateShape(r.map(q => new THREE.Vector2(q[0], q[1])), [])) id.push(...t.map(i => i + at)); } return add(p, id, style(o), o.order ?? 2); }
  // A straight measuring line in the air between two [x, y, z] points, with its length in feet.
  function measure(a, b, { color = '#ffffff', text } = {}) { const A = new V3(...a), B = new V3(...b), L = A.distanceTo(B), m = new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false }), bar = (p, q, r) => { const g = new THREE.CylinderGeometry(r, r, p.distanceTo(q), 8), o = new THREE.Mesh(g, m); o.position.copy(p).lerp(q, .5); o.quaternion.setFromUnitVectors(new V3(0, 1, 0), q.clone().sub(p).normalize()); drawn.add(o); }; bar(A, B, .014); for (const e of [A, B]) bar(new V3(e.x, height(e.x, e.z), e.z), e.clone().add(new V3(0, .08, 0)), .01); label(A.clone().lerp(B, .5), text ?? `${Math.round(L * 3.28084)} ft`); touch(); return L; }
  function label(at, text) { const e = document.createElement('span'); e.textContent = text; e.style.cssText = 'position:absolute;left:0;top:0;padding:4px 9px;border-radius:7px;background:#fff;color:#000;font:600 15px/1.2 Inter,system-ui,sans-serif;white-space:nowrap;box-shadow:0 1px 5px rgba(0,0,0,.3);will-change:transform'; sheet.append(e); const l = { e, at: at.isVector3 ? at : new V3(...at) }; labels.add(l); touch(); return l; }
  function clear() { for (const o of [...drawn.children]) { o.traverse(q => { q.geometry?.dispose(); }); drawn.remove(o); } for (const l of labels) l.e.remove(); labels.clear(); touch(); }

  // ---- Looking around: drag to turn, scroll to zoom, arrow keys to move ----
  const cam = { at: new V3(...look), yaw: 0, tilt: 0, far: 10 }, eyeV = new V3(...eye).sub(cam.at); cam.far = eyeV.length(); cam.yaw = Math.atan2(eyeV.x, eyeV.z); cam.tilt = Math.asin(eyeV.y / cam.far);
  let dirty = 3, last = 0, shadeAt = [look[0], 0], movers = false; const touch = () => { dirty = 2; }, loops = new Set(), clicks = new Set(), keys = new Set(), touches = new Map(); let pinch = 0, moved = 0, held = -1e9;
  function aim() {
    const [a0, a1, b0, b1] = room.at, [x0, x1, z0, z1] = room.eye; cam.at.x = clamp(cam.at.x, a0, a1); cam.at.z = clamp(cam.at.z, b0, b1); cam.tilt = clamp(cam.tilt, -.05, 1.35); cam.far = clamp(cam.far, 1.6, 34);
    const d = new V3(Math.sin(cam.yaw) * Math.cos(cam.tilt), Math.sin(cam.tilt), Math.cos(cam.yaw) * Math.cos(cam.tilt)); let f = cam.far;
    if (Math.abs(d.z) > 1e-3) { const q = ((d.z > 0 ? z1 : z0) - cam.at.z) / d.z; if (q > 0) f = Math.min(f, q); } if (Math.abs(d.x) > 1e-3) f = Math.min(f, ((d.x > 0 ? x1 : x0) - cam.at.x) / d.x);   // stay between the buildings
    camera.position.copy(cam.at).addScaledVector(d, Math.max(1.2, f)); camera.position.y = Math.max(camera.position.y, height(camera.position.x, camera.position.z) + .45); camera.lookAt(cam.at);
  }
  const ndc = e => { const r = canvas.getBoundingClientRect(); return new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); }, ray = new THREE.Raycaster();
  function spot(e) { ray.setFromCamera(ndc(e), camera); const { origin: o, direction: d } = ray.ray; if (d.y > -.01) return null; const on = t => [o.x + d.x * t, o.z + d.z * t], [x0, x1, z0, z1] = room.box; let y = grade(o.x, o.z) - .1, t = 0, p; for (let i = 0; i < 4; i++) { const s = grade(...on(t + 1)) - grade(...on(t)); t = (y - o.y - s * t) / (d.y - s); p = on(t); y = height(...p); } return p[1] > z0 - 1 && p[1] < z1 + 1 && p[0] > x0 && p[0] < x1 ? p : null; }
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 1) moved = 0; pinch = 0; canvas.style.cursor = 'grabbing'; });
  canvas.addEventListener('pointermove', e => {
    const t = touches.get(e.pointerId); if (!t) return; const dx = e.clientX - t[0], dy = e.clientY - t[1]; t[0] = e.clientX; t[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (touches.size === 2) { const [a, b] = [...touches.values()], l = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) cam.far *= pinch / l; pinch = l; slide(dx * .5, dy * .5); }
    else if (e.buttons === 2 || e.shiftKey) slide(dx, dy); else { cam.yaw -= dx * .005; cam.tilt += dy * .004; } held = performance.now(); touch();
  });
  const go = (x, y) => { const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), was = grade(cam.at.x, cam.at.z); cam.at.x += x * c + y * s; cam.at.z += -x * s + y * c; cam.at.y += grade(cam.at.x, cam.at.z) - was; }, slide = (dx, dy) => go(-dx * cam.far * .0016, -dy * cam.far * .0016);   // moving about follows the slope
  const up = e => { if (!touches.delete(e.pointerId)) return; canvas.style.cursor = ''; if (moved < 7 && e.type === 'pointerup' && !touches.size) { const p = spot(e); if (p) for (const f of clicks) f(...p); } }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('contextmenu', e => e.preventDefault()); canvas.addEventListener('wheel', e => { e.preventDefault(); cam.far *= Math.exp(clamp(e.deltaY, -90, 90) * .0022); touch(); }, { passive: false });
  const MOVE = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };
  addEventListener('keydown', e => { if (MOVE[e.key] && !e.metaKey && !e.ctrlKey && !/^(INPUT|TEXTAREA|BUTTON)$/.test(document.activeElement?.tagName)) { keys.add(e.key); e.preventDefault(); } }); addEventListener('keyup', e => keys.delete(e.key)); addEventListener('blur', () => keys.clear());

  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? Math.min(78, fov * 1.35) : fov; camera.updateProjectionMatrix(); touch(); };
  new ResizeObserver(size).observe(canvas); size();
  const v = new V3();
  function draw() {
    aim(); if (movers || dirty) castMoving(...shadeAt); renderer.render(scene, camera); const w = canvas.clientWidth, h = canvas.clientHeight;
    for (const l of labels) { v.copy(l.at).project(camera); const on = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1; l.e.style.display = on ? '' : 'none'; if (on) l.e.style.transform = `translate(${((v.x + 1) / 2 * w).toFixed(1)}px,${((1 - v.y) / 2 * h).toFixed(1)}px) translate(-50%,-50%)`; }
  }
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; if (document.hidden) return;
    for (const k of keys) { go(MOVE[k][0] * dt * 9, MOVE[k][1] * dt * 9); touch(); }
    for (const f of loops) if (f(dt) !== false) touch(); if (dirty > 0) { dirty--; draw(); }                  // nothing moves, nothing is drawn
  }
  await renderer.compileAsync(scene, camera); draw(); renderer.setAnimationLoop(frame); progress(1);

  return {
    THREE, scene, camera, renderer, info, records,
    height, free, road, curb, wall,                                                         // ask the street
    grade, box: room.box,                                                                  // the height of its own slope, 0 where it is flat, and how far it goes: x from, x to, z from, z to
    band, line, area, measure, label, clear,                                               // draw on it
    onClick: f => { clicks.add(f); return () => clicks.delete(f); }, onFrame: f => { loops.add(f); return () => loops.delete(f); }, redraw: touch,
    view(e, l) { const d = new V3(...e).sub(cam.at.set(...l)); cam.far = d.length(); cam.yaw = Math.atan2(d.x, d.z); cam.tilt = Math.asin(d.y / cam.far); touch(); },
    // Keep something in view. With a heading, the camera stays behind it until the person turns the view.
    follow(x, y, z, heading) { cam.at.set(x, y, z); shadeAt = [x, z]; movers = true; if (heading != null && performance.now() - held > 6000) { const want = Math.atan2(-Math.cos(heading), Math.sin(heading)) + .22; cam.yaw += Math.atan2(Math.sin(want - cam.yaw), Math.cos(want - cam.yaw)) * .025; cam.tilt += (.36 - cam.tilt) * .03; } touch(); },
  };
}

// Shortest safe route between two [x, z] spots. room is how much space it needs around it, in metres.
export function findPath(street, from, to, { room = .36 } = {}) {
  const c = .1, [X0, x1, Z0, z1] = street.box, nx = Math.round((x1 - X0) / c), nz = Math.round((z1 - Z0) / c), id = (i, j) => i * nz + j, cost = new Float64Array(nx * nz).fill(1e9), back = new Int32Array(nx * nz).fill(-1), cell = ([x, z]) => [Math.round((x - X0) / c), Math.round((z - Z0) / c)], level = (x, z) => street.height(x, z) - street.grade(x, z);
  const S = cell(from), G = cell(to), goal = id(...G), heap = [[0, id(...S)]]; if (G[0] < 0 || G[1] < 0 || G[0] >= nx || G[1] >= nz) return null; cost[id(...S)] = 0;
  const pop = () => { let b = 0; const t = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; for (;;) { let l = b * 2 + 1; if (l >= heap.length) break; if (l + 1 < heap.length && heap[l + 1][0] < heap[l][0]) l++; if (heap[l][0] >= heap[b][0]) break; [heap[l], heap[b]] = [heap[b], heap[l]]; b = l; } } return t; }, push = q => { heap.push(q); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  while (heap.length) { const [d, k] = pop(); if (d > cost[k]) continue; if (k === goal) break; const i = Math.floor(k / nz), j = k % nz, hh = level(X0 + i * c, Z0 + j * c); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= nx || q >= nz) continue; const x = X0 + p * c, z = Z0 + q * c, f = street.free(x, z); if (f < room) continue; const h = level(x, z), nd = d + Math.hypot(a, b) * (street.road(x, z) ? 2.2 : 1) * (1 + Math.max(0, .9 - f) * 2.5) + Math.abs(h - hh) * 160; if (nd < cost[id(p, q)]) { cost[id(p, q)] = nd; back[id(p, q)] = k; push([nd, id(p, q)]); } } }
  if (cost[goal] >= 1e9) return null; const raw = []; for (let k = goal; k >= 0; k = back[k]) raw.push([X0 + Math.floor(k / nz) * c, Z0 + (k % nz) * c]); raw.reverse();
  return raw.map((_, i) => { let x = 0, z = 0, m = 0; for (let d = -9; d <= 9; d++) { const q = raw[i + d]; if (q) { x += q[0]; z += q[1]; m++; } } return [x / m, z / m]; });
}

// A drawing file that AutoCAD and Civil 3D open. lines is a list of [layer, x1, y1, x2, y2], words a list of [layer, x, y, size, text].
export function dxf(lines, words = []) {
  const n = v => v.toFixed(4), out = ['0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', '6', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES', ...lines.flatMap(([l, a, b, c, d]) => ['0', 'LINE', '8', l, '10', n(a), '20', n(b), '11', n(c), '21', n(d)]), ...words.flatMap(([l, x, y, s, t]) => ['0', 'TEXT', '8', l, '10', n(x), '20', n(y), '40', n(s), '1', t]), '0', 'ENDSEC', '0', 'EOF'];
  return out.join('\n');
}
export function save(text, name) { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text])), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
