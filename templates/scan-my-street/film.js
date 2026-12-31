// How a street becomes 3D: a 40-second film on Elm Street in Somerville, MA.
// A car with a roof sensor drives out of the dark, its laser builds the street point by point, the camera pulls back to the whole
// point cloud, 360° photos color it in, and the points mold into the finished 3D street, which the car drives into at sunset.
//
// Real data: the LiDAR is the published Davis Square scan (the stretch of Elm Street at Davis Square), and the finished street is
// the published Elm Street model with its photo textures. The model's own block has no published scan, so there its points are
// sampled from the model's surfaces and colored from its photos. The sensor's photo spots are spaced evenly along the drive to show
// how photos are taken: the real photo positions on this street are not public yet.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { openModel } from 'https://openstreet3d.org/lib/model.js';
import { loadBlock } from 'https://openstreet3d.org/lib/openstreet3d.js';

// ---- The beats, in seconds ----
const BEATS = { lidar: 4.6, reveal: 13, photos: 19, mold: 27, sunset: 35, title: 38.6, end: 46 };
const SPEED = 6.2, RANGE = 30, SPIN = 2 * Math.PI * .85;   // car speed in m/s, laser reach in m, how fast the laser turns (radians a second)
const CAPTIONS = [
  [0.9, 4.3, 'Elm Street, Somerville', 'It starts with a drive.', 'A car carries a sensor on its roof down every street.'],
  [5.2, 12.4, 'LiDAR', 'A laser measures everything.', 'It spins and fires over a million pulses a second. Each echo is a distance, and the distances become 3D points.'],
  [13.6, 18.6, 'The point cloud', 'Millions of measured points.', 'Every point is a real spot on the street, accurate to a few centimetres.'],
  [19.6, 26.6, '360° photos', 'A photo every few metres.', 'Cameras in the sensor photograph every direction. Faces and license plates are blurred. The photos give each point its true color.'],
  [27.6, 34.4, 'The 3D street', 'Points and photos become a street.', 'Walls, windows, signs and trees, built from the scan and painted with the photos.'],
];
const MOBILE = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
const REAL_POINTS = MOBILE ? 4e5 : 9e5, MODEL_POINTS = MOBILE ? 1.6e5 : 4.2e5;

// The Davis Square scan is in metres east, north and up from its middle. The model runs x along Elm Street, y up and z across it.
const toModel = (e, n, u) => [-.439165 * e + .898379 * n + 118.555655, u + .4, .898379 * e + .439165 * n + 17.809681];
// The drive: from Davis Square down Elm Street toward the setting sun, along gaps in the parked cars of the real scan.
const ROUTE = [[178, .5], [160, 1], [140, 2], [118, 3.4], [102, 3.2], [92, 4.6], [84, 6.4], [74, 6.4], [64, 4.4], [54, .8], [44, -1.8], [32, -2.1], [-110, -2.1]];

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
const ease = x => (x = clamp(x), x * x * x * (x * (x * 6 - 15) + 10)), inOut = (t, a, b) => ease((t - a) / (b - a));
const s2l = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
const col = (h, k = 1) => new THREE.Color(s2l((h >> 16 & 255) / 255) * k, s2l((h >> 8 & 255) / 255) * k, s2l((h & 255) / 255) * k);   // sRGB hex to linear, without the page's color settings
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const NOISE = /* glsl */`
float fh3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float fn3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(fh3(i),fh3(i+vec3(1,0,0)),f.x),mix(fh3(i+vec3(0,1,0)),fh3(i+vec3(1,1,0)),f.x),f.y),mix(mix(fh3(i+vec3(0,0,1)),fh3(i+vec3(1,0,1)),f.x),mix(fh3(i+vec3(0,1,1)),fh3(i+vec3(1,1,1)),f.x),f.y),f.z);}
uniform vec3 uMoldC; uniform float uMoldR;
// Where the finished street has grown to: positive inside. It spreads from the car, ground first, with a ragged noisy edge.
float moldField(vec3 p){ return uMoldR - length(p.xz - uMoldC.xz) - p.y * 1.7 + (fn3(p * .33) - .5) * 10. + (fn3(p * 1.8) - .5) * 2.4; }
vec3 moldEdge(float f){ f = max(f, 0.); return vec3(.55, .95, 1.2) * 6. * exp(-f * 16.) + vec3(1.3, .72, .28) * 1.6 * exp(-f * 2.2); }
`;

export async function playFilm({ root, onDone, onProgress = () => {} }) {
  const $ = s => root.querySelector(s), canvas = $('canvas'), mold = { uMoldC: { value: V() }, uMoldR: { value: -60 } };
  let progressModel = 0, progressScan = 0; const report = () => onProgress(progressModel * .55 + progressScan * .45);
  const [street, block] = await Promise.all([
    openModel(canvas, { fov: 40, progress: p => { progressModel = p; report(); } }),
    loadBlock('davis-square', { max: REAL_POINTS, onProgress: p => { progressScan = p; report(); } }),
  ]);
  const { renderer, scene } = street; renderer.setAnimationLoop(null);
  const base = (await (await fetch('https://openstreet3d.org/v1/models.json')).json()).models.find(m => m.id === 'elm-street').files;   // the same files the library just loaded
  const pixels = async (file, w) => { const img = await createImageBitmap(await (await fetch(new URL(file, base))).blob()); const c = new OffscreenCanvas(w, Math.round(w * img.height / img.width)), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, c.width, c.height); return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; };
  const [fronts, groundPic, mats] = await Promise.all([pixels('fronts.webp', 1100), pixels('ground_c.webp', 800), pixels('mat_color.webp', 1)]);

  // ---- The model: hide it, and let it grow from the car later ----
  const model = [], lights = { sun: null, fill: null }; let dome = null;
  scene.traverse(o => { if (o.isDirectionalLight) lights.sun = o; if (o.isHemisphereLight) lights.fill = o; if ((o.isMesh || o.isInstancedMesh) && o.material) { if (o.renderOrder === -1) dome = o; else model.push(o); } });
  const U = model.find(o => o.material.uniforms?.uMov).material.uniforms, sunPower = lights.sun.intensity, fillPower = lights.fill.intensity;
  for (const m of new Set(model.map(o => o.material))) {
    if (m.isShaderMaterial) {
      m.fragmentShader = m.fragmentShader.replace(/outColor\.rgb = toneMapping\(outColor\.rgb\);/g, '').replace('void main()', `${NOISE}\nvoid main()`).replace(/void main\(\)\s*\{/, 'void main() { float moldF = moldField(vP); if (moldF < 0.) discard;')
        .replace('outColor = vec4(muted(fogged(c)), a);', 'outColor = vec4(muted(fogged(c)) + moldEdge(moldF), a);');
      Object.assign(m.uniforms, mold); m.needsUpdate = true;
    } else {
      const before = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m), at = m.map?.wrapS === THREE.RepeatWrapping ? 'vBark' : 'vWorldP';
      m.onBeforeCompile = (s, r) => { before(s, r); Object.assign(s.uniforms, mold); s.fragmentShader = s.fragmentShader.replace('void main() {', `${NOISE}\nvoid main() { float moldF = moldField(${at}); if (moldF < 0.) discard;`).replace('#include <lights_fragment_begin>', 'totalEmissiveRadiance += moldEdge(moldF);\n#include <lights_fragment_begin>'); };
      m.customProgramCacheKey = () => key() + ' film'; m.needsUpdate = true;
    }
  }
  const domeK = { value: 0 }, fs = dome.material.fragmentShader.replace('outColor.rgb = toneMapping(outColor.rgb);', ''), close = fs.lastIndexOf('}');
  dome.material.fragmentShader = 'uniform float uDomeK;\n' + fs.slice(0, close) + 'outColor.rgb *= uDomeK; outColor.a *= uDomeK;\n}'; dome.material.uniforms.uDomeK = domeK; dome.material.needsUpdate = true;   // the sky fades in over the dark   // the bloom pass tone-maps everything at the end
  const parts = model.filter(o => o.isMesh && !o.isInstancedMesh && o.geometry.index).slice(0, 5);   // wall, far, glass, sign, ground, in the order the library adds them

  // ---- The drive ----
  const route = new THREE.CatmullRomCurve3(ROUTE.map(([x, z]) => V(x, 0, z)), false, 'centripetal', .5), routeLength = route.getLength();
  const realGround = groundGrid(block);
  const groundAt = (x, z) => { const m = street.height(x, z), r = realGround(x, z); return r == null || x < 40 ? m : x > 50 ? r : mix(m, r, (x - 40) / 10); };
  const distance = t => t < 36 ? SPEED * t : SPEED * 36 + SPEED * 4.6 * (1 - Math.pow(1 - clamp((t - 36) / 9.2), 2)) * .9;   // eases to a stop at the end
  const pose = t => { const u = clamp(distance(t) / routeLength, 0, 1), p = route.getPointAt(u), d = route.getTangentAt(u); p.y = groundAt(p.x, p.z); return { p, d: d.setY(0).normalize(), s: distance(t) }; };
  const xToTime = []; for (let t = 0; t <= BEATS.end; t += 1 / 30) xToTime.push([pose(t).p, t]);   // where the car is at each moment, to work out when the laser reaches each point
  const HAT = V(-.25, 1.665, 0), CAPTURES = Array.from({ length: 8 }, (_, i) => BEATS.photos + .6 + i * 1.0);
  const sensorAt = t => { const { p, d } = pose(t); return p.clone().add(V(d.x * HAT.x, HAT.y + .32, d.z * HAT.x)); };

  // ---- The points: the real scan of Davis Square, then points sampled from the model's own block ----
  const points = buildPoints(block, parts, { fronts, groundPic, mats, place: await (await fetch(new URL('place.json', base))).json() });
  const { geometry: pg, count } = points;
  timePoints(pg, xToTime, CAPTURES.map(t => sensorAt(t)), CAPTURES);
  const pu = { uT: { value: 0 }, px: { value: 1 }, uSize: { value: MOBILE ? .07 : .05 }, uFog: { value: .012 }, uFade: { value: 1 }, uAll: { value: 0 }, ...mold };
  const cloud = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: pu, vertexShader: POINT_VS, fragmentShader: POINT_FS }));
  cloud.frustumCulled = false; scene.add(cloud);
  const grid = occupancy(pg.attributes.position.array, count);

  // ---- The car and its sensor ----
  const car = buildCar(); scene.add(car.group);
  const studio = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture; car.studio(studio);   // soft studio reflections for the paint and glass, with no sun in them to flare
  car.group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = !o.material.emissiveOnly; o.layers.enable(3); } });

  // The laser: a fan of beams from the sensor, turning, each one stopped by the first thing it hits. Plus a sheet of light between them.
  const RAYS = 40, TRAIL = 3, beamGeo = new THREE.BufferGeometry(), beamPos = new Float32Array(RAYS * TRAIL * 6), beamCol = new Float32Array(RAYS * TRAIL * 6);
  beamGeo.setAttribute('position', new THREE.BufferAttribute(beamPos, 3)); beamGeo.setAttribute('color', new THREE.BufferAttribute(beamCol, 3));
  const beams = new THREE.LineSegments(beamGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  const sheetGeo = new THREE.BufferGeometry(), sheetPos = new Float32Array(RAYS * 9 * TRAIL), sheetAlpha = new Float32Array(RAYS * 3 * TRAIL);
  sheetGeo.setAttribute('position', new THREE.BufferAttribute(sheetPos, 3)); sheetGeo.setAttribute('glow', new THREE.BufferAttribute(sheetAlpha, 1));
  const sheet = new THREE.Mesh(sheetGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'attribute float glow;varying float g;void main(){g=glow;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float g;void main(){gl_FragColor=vec4(vec3(1.,.16,.32)*g,1.);}' }));
  const hits = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(RAYS * 3), 3)), new THREE.ShaderMaterial({ uniforms: { px: pu.px }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform float px;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(.35*px/-m.z,2.,26.);}', fragmentShader: 'void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.42,.55)*6.*exp(-d*d*28.),1.);}' }));
  for (const o of [beams, sheet, hits]) { o.frustumCulled = false; scene.add(o); }

  // The photos: a flash at the sensor, then a glass sphere holding the 360° view from that spot, left behind as the car drives on.
  const spheres = CAPTURES.map(t => photoSphere(renderer, scene, cloud, pu, sensorAt(t), t));   // the 360° view from each spot, drawn once now
  const flare = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: { k: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float k;varying vec2 v;void main(){float r=length(v*vec2(1.,1.));float c=exp(-r*r*60.)*8.+exp(-r*9.)*1.2+exp(-abs(v.y)*260.)*exp(-abs(v.x)*3.)*3.;gl_FragColor=vec4(vec3(1.,.97,.92)*c*k,1.);}' }));
  flare.renderOrder = 20; scene.add(flare);

  // The dark: a soft floor of light around the car, its headlight pools and beams, and dust in the air.
  const floorU = { uT: pu.uT, k: { value: 1 } }, floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: floorU, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 v;void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float k;varying vec2 v;void main(){float r=length(v);vec2 q=v-vec2(9.5,0.);float pool=exp(-pow(q.x/7.,2.)-pow(q.y/2.6,2.))*1.;vec2 s=v*vec2(1./2.5,1./1.15);float shade=exp(-pow(dot(s,s),2.)*1.6);
      vec3 c=vec3(.05,.08,.13)*exp(-r*.16)+vec3(1.,.85,.62)*pool*.55;c*=1.-shade*.92;gl_FragColor=vec4(c*k,max(exp(-r*.14)*.9,shade*.9)*k);}` }));
  scene.add(floor);
  const coneU = { k: { value: 1 } }, cones = new THREE.Group(); for (const z of [-.62, .62]) { const g = new THREE.ConeGeometry(2.4, 16, 32, 1, true).translate(0, -8, 0).rotateZ(Math.PI / 2).rotateZ(-.07); const c = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: coneU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying float a;varying vec3 n,w;void main(){a=clamp(position.x/16.,0.,1.);vec4 m=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);w=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
    fragmentShader: 'uniform float k;varying float a;varying vec3 n,w;void main(){float f=pow(abs(dot(n,w)),1.6);gl_FragColor=vec4(vec3(1.,.9,.72)*.07*f*pow(1.-a,1.6)*smoothstep(0.,.04,a)*k,1.);}' })); c.position.set(2.05, .76, z); cones.add(c); }
  car.group.add(cones);
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: 2400 * 3 }, (_, i) => i % 3 === 0 ? 100 + Math.random() * 90 : i % 3 === 1 ? Math.random() * 7 : -14 + Math.random() * 30), 3)),
    new THREE.ShaderMaterial({ uniforms: { px: pu.px, k: floorU.k, uT: pu.uT }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'uniform float px,uT;varying float f;void main(){vec3 p=position+vec3(sin(uT*.3+position.z),sin(uT*.21+position.x)*.6,cos(uT*.25+position.y))*.3;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;f=exp(-length(m.xyz)*.06);gl_PointSize=clamp(.025*px/-m.z,1.,3.);}',
      fragmentShader: 'uniform float k;varying float f;void main(){gl_FragColor=vec4(vec3(.55,.7,1.)*f*.5*k,1.);}' }));
  dust.frustumCulled = false; scene.add(dust);

  // The setting sun, low at the end of the street, for the last shot.
  const sunDir = V(-1, .066, .012).normalize(), sunDisc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: { k: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float k;varying vec2 v;void main(){float r=length(v);vec3 c=vec3(1.6,1.05,.55)*(smoothstep(.035,.03,r)*14.+exp(-r*14.)*1.4+exp(-r*5.)*.35)+vec3(1.,.55,.25)*exp(-abs(v.y)*90.)*exp(-abs(v.x)*4.)*.5;gl_FragColor=vec4(c*k,1.);}' }));
  sunDisc.renderOrder = 5; scene.add(sunDisc);

  // Light for the car in the dark: a cool key and a blue rim. At sunset the street's own sun takes over.
  const key = new THREE.DirectionalLight(col(0xdfe8ff), 2.2), rim = new THREE.DirectionalLight(col(0x5aa8ff), 3), keyAt = V(), sunAt = lights.sun.position.clone().sub(lights.sun.target.position).normalize();
  scene.add(key, key.target, rim, rim.target);

  // Shadows of the car on the street, the way the library draws them for anything that moves.
  const shade = new THREE.OrthographicCamera(-9, 9, 9, -9, 1, 130), shadeRT = new THREE.WebGLRenderTarget(1024, 1024, { depthTexture: new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const flat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), toUv = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); shade.layers.set(3);
  U.uMov.value = shadeRT.depthTexture;
  function castShadow(at) {
    shade.position.copy(at).addScaledVector(sunAt, 60); shade.lookAt(at); shade.updateMatrixWorld(); U.uMovM.value.multiplyMatrices(toUv, shade.projectionMatrix).multiply(shade.matrixWorldInverse);
    const env = scene.environment, auto = renderer.shadowMap.autoUpdate; scene.environment = null; scene.overrideMaterial = flat; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(shadeRT); renderer.clear(); renderer.render(scene, shade); renderer.setRenderTarget(null); scene.overrideMaterial = null; scene.environment = env; renderer.shadowMap.autoUpdate = auto;
  }

  // ---- The picture: bloom for the lasers and flashes, then a filmic finish: vignette, a warm grade at sunset, a little grain ----
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 1200), composer = new EffectComposer(renderer), bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), .9, .55, .9);
  const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, warm: { value: 0 }, uT: pu.uT, aspect: { value: 1 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform float warm,uT,aspect;varying vec2 v;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uT*7.)*43758.5453);}
      void main(){vec3 c=texture2D(tDiffuse,v).rgb;vec2 q=(v-.5)*vec2(aspect,1.);float vig=smoothstep(1.25,.35,length(q));c*=mix(.55,1.,vig);
      vec3 w=c*vec3(1.06,.99,.9);w=mix(vec3(dot(w,vec3(.3,.59,.11))),w,1.08);c=mix(c,w,warm);c+=(h(v*1000.)-.5)*.022;gl_FragColor=vec4(c,1.);}` });
  const hp = bloom.materialHighPassFilter; hp.fragmentShader = hp.fragmentShader.replace('0.0, 65504.0 )', '0.0, 6.0 )'); hp.needsUpdate = true;   // a tiny bright highlight glows, but never floods the frame
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(grade);
  renderer.setClearColor(col(0x02040a), 1);
  let fitted = '', scale = 1;   // drops on slower graphics chips so the film stays smooth
  const fit = () => { const w = innerWidth, h = innerHeight, k = Math.min(devicePixelRatio, MOBILE ? 1.5 : 1.25) * scale; renderer.setPixelRatio(k); renderer.setSize(w, h, false); composer.setPixelRatio(k); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); grade.uniforms.aspect.value = w / h; fitted = [w, h, renderer.getPixelRatio()].join(); };
  addEventListener('resize', fit); fit();

  // ---- The camera: a low tracking shot, a crane up to the whole cloud, a slow orbit for the photos and the molding, a chase into the sunset ----
  const shots = [
    [0, t => { const a = inOut(t, 0, 5.4), { p, d } = pose(t), r = V(-d.z, 0, d.x); return { pos: p.clone().addScaledVector(d, mix(6.4, .6, a)).addScaledVector(r, mix(-2.4, -5.6, a)).setY(p.y + mix(.5, 1.15, a)), look: p.clone().addScaledVector(d, mix(.9, .2, a)).setY(p.y + mix(1.05, .95, a)), fov: mix(30, 36, a) }; }],
    [5.6, t => { const a = inOut(t, 5.6, 12.8), { p, d } = pose(t), r = V(-d.z, 0, d.x); return { pos: p.clone().addScaledVector(d, mix(-6.5, -15, a)).addScaledVector(r, mix(-4.5, -11, a)).setY(p.y + mix(2.2, 7.5, a)), look: p.clone().addScaledVector(d, 4).setY(p.y + 1), fov: mix(40, 46, a) }; }],
    [13, t => { const a = inOut(t, 13, 18.8), at = V(62, 0, 10), from = V(118, 112, 150); return { pos: from.clone().add(V(-28 * a, -20 * a, -26 * a)), look: at.clone().add(V(-8 * a, 0, 0)), fov: 40 }; }],
    [19.2, t => { const a = inOut(t, 19.2, 26.8), { p, d } = pose(t), ang = mix(-2.35, -1.55, a), r = 15 - 2 * a, side = V(-d.z, 0, d.x); const o = d.clone().multiplyScalar(Math.cos(ang) * r).addScaledVector(side, Math.sin(ang) * r); return { pos: p.clone().add(o).setY(p.y + 6.5 - a), look: p.clone().addScaledVector(d, 2).setY(p.y + 1.6), fov: 44 }; }],
    [27.2, t => { const a = inOut(t, 27.2, 35.4), { p } = pose(t); return { pos: V(p.x + mix(34, 9, a), p.y + mix(30, 2.4, a ** .8), mix(2.5, .6, a)), look: V(p.x - mix(10, 16, a), p.y + mix(-2, 2.2, a), p.z + mix(-2, -1.4, a)), fov: mix(46, 48, a) }; }],
    [35, t => { const k = Math.min(t, 40.4), a = inOut(t, 35, 41), { p, d } = pose(k), r = V(-d.z, 0, d.x), pos = p.clone().addScaledVector(d, -8.5 - 1.5 * a).addScaledVector(r, mix(-.6, -2.2, a) * wide()).setY(p.y + mix(1.9, 1.45, a)); return { pos, look: pos.clone().addScaledVector(d, 30).addScaledVector(r, mix(-1, -6.5, a) * wide()).setY(pos.y + mix(.2, 1.6, a)), fov: mix(48, 44, a) }; }],
  ];
  const BLEND = [0, 1.6, 2.4, 2.2, 2.6, 1.2];
  const wide = () => clamp((camera.aspect - .56) / 1.04);   // 1 on a wide screen, 0 on a phone held upright
  const fitFov = fov => camera.aspect >= 1.2 ? fov : Math.min(78, 2 * Math.atan(Math.tan(Math.atan(Math.tan(fov * Math.PI / 360) * 1.6) * mix(.62, 1, clamp(camera.aspect - .2))) / camera.aspect) * 360 / Math.PI);   // keep enough of the scene in a tall frame
  function shoot(t) {
    let i = shots.findLastIndex(s => t >= s[0]); i = Math.max(0, i); let s = shots[i][1](t);
    const b = BLEND[i]; if (i > 0 && t < shots[i][0] + b) { const k = ease((t - shots[i][0]) / b), q = shots[i - 1][1](t); s = { pos: q.pos.lerp(s.pos, k), look: q.look.lerp(s.look, k), fov: mix(q.fov, s.fov, k) }; }
    const drift = V(Math.sin(t * .7) * .06 + Math.sin(t * 1.9) * .02, Math.sin(t * .9 + 1) * .04, Math.cos(t * .6) * .05);   // a little life, like a camera on a long arm
    s.pos.add(drift); return s;
  }

  // ---- Captions and the end title ----
  const cap = $('.film-cap'), end = $('.film-end'), line = $('.film-line i');
  let shown = -1, swap = 0;
  function words(t) {
    const i = CAPTIONS.findIndex(([a, b]) => t >= a && t < b);
    if (i !== shown) {   // fade the old caption out, then the new one in
      shown = i; clearTimeout(swap); cap.classList.remove('on');
      if (i >= 0) { const [, , label, head, body] = CAPTIONS[i]; swap = setTimeout(() => { cap.querySelector('small').textContent = label; cap.querySelector('h2').textContent = head; cap.querySelector('p').textContent = body; cap.classList.add('on'); }, cap.textContent.trim() ? 380 : 0); }
    }
    end.classList.toggle('on', t >= BEATS.title); line.style.transform = `scaleX(${clamp(t / BEATS.title)})`;
  }

  // ---- One frame of the film at time t ----
  const fanDir = V(), tmp = V();
  function frame(t) {
    if (fitted !== [innerWidth, innerHeight, renderer.getPixelRatio()].join()) fit();   // the library resizes its canvas too
    const { p, d, s } = pose(t), heading = Math.atan2(-d.z, d.x);
    car.group.position.copy(p); car.group.rotation.set(0, heading, 0);
    const pitch = Math.atan2(groundAt(p.x + d.x * 1.3, p.z + d.z * 1.3) - groundAt(p.x - d.x * 1.3, p.z - d.z * 1.3), 2.6); car.group.rotateZ(pitch);
    car.roll(s); const fan = SPIN * t; car.spin(fan);
    const lit = clamp((t - BEATS.lidar) / .5) * (1 - inOut(t, BEATS.mold, BEATS.mold + 2.5)) * (1 - .55 * inOut(t, BEATS.photos, BEATS.photos + 1.5));   // quieter while the photos take over
    car.glow(1 - .6 * inOut(t, BEATS.mold + 2, BEATS.sunset));

    // The laser: each beam goes out until it meets something, or fades out at its reach.
    const head = car.sensor.getWorldPosition(V()); let n = 0;
    for (let k = 0; k < TRAIL; k++) {
      const a = fan - k * .055, fade = [1, .38, .16][k] * lit;
      for (let i = 0; i < RAYS; i++) {
        const el = mix(-24, 14, i / (RAYS - 1)) * Math.PI / 180; fanDir.set(Math.cos(el) * Math.cos(a), Math.sin(el), Math.cos(el) * Math.sin(a));
        const far = lit > 0 ? grid.march(head, fanDir, RANGE) : 0, hit = far < RANGE; tmp.copy(head).addScaledVector(fanDir, far);
        beamPos.set([head.x, head.y, head.z, tmp.x, tmp.y, tmp.z], n * 6); const c = fade * (hit ? 1 : .5);
        beamCol.set([.45 * c, .05 * c, .11 * c, (hit ? 2.6 : .3) * c, (hit ? .4 : .03) * c, (hit ? .75 : .07) * c], n * 6);   // dim at the sensor, where all the beams overlap
        if (i > 0) { sheetPos.set([head.x, head.y, head.z, ...prev, tmp.x, tmp.y, tmp.z], (k * RAYS + i) * 9); sheetAlpha.set([.05 * fade, .012 * fade, .012 * fade], (k * RAYS + i) * 3); }
        if (k === 0) hits.geometry.attributes.position.setXYZ(i, hit ? tmp.x : 0, hit ? tmp.y : -999, hit ? tmp.z : 0);
        var prev = [tmp.x, tmp.y, tmp.z]; n++;
      }
    }
    beamGeo.attributes.position.needsUpdate = beamGeo.attributes.color.needsUpdate = sheetGeo.attributes.position.needsUpdate = sheetGeo.attributes.glow.needsUpdate = true; hits.geometry.attributes.position.needsUpdate = true;
    beams.visible = sheet.visible = hits.visible = lit > 0;

    // Photos: flash, sphere, color.
    let flash = 0; for (const sp of spheres) flash = Math.max(flash, sp.update(t, camera));
    flare.visible = flash > .01; flare.material.uniforms.k.value = flash; flare.position.copy(head).add(V(0, .05, 0)); flare.quaternion.copy(camera.quaternion); flare.scale.set(4.5, 4.5, 1);

    // The points, the molding and the light.
    pu.uT.value = t; mold.uMoldC.value.copy(pose(BEATS.mold + .3).p); mold.uMoldR.value = mix(-30, 150, inOut(t, BEATS.mold + .5, BEATS.sunset - .6)) + Math.max(0, t - BEATS.sunset + .6) * 70;
    cloud.visible = t > BEATS.lidar && t < BEATS.sunset + .6; const grown = t > BEATS.mold;
    for (const o of model) o.visible = grown; dome.visible = grown; domeK.value = inOut(t, BEATS.mold + 3.5, BEATS.sunset + .5);
    const day = inOut(t, BEATS.mold + 2.5, BEATS.sunset + .5);
    lights.sun.intensity = sunPower * day; lights.fill.intensity = fillPower * mix(.15, 1, day); key.intensity = 2.2 * (1 - day); rim.intensity = 3 * (1 - day);
    keyAt.copy(p); key.position.copy(p).add(V(-6 * d.x + 4 * d.z, 7, -6 * d.z - 4 * d.x)); key.target.position.copy(p); rim.position.copy(p).add(V(-9 * d.x, 3, -9 * d.z).applyAxisAngle(V(0, 1, 0), .9)); rim.target.position.copy(p);
    car.env(mix(.06, .22, day));
    floorU.k.value = 1 - inOut(t, BEATS.lidar + 2, BEATS.reveal + 1); floor.visible = dust.visible = floorU.k.value > 0; floor.position.copy(p).setY(p.y + .01); floor.rotation.y = heading;
    coneU.k.value = 1 - inOut(t, BEATS.mold + .5, BEATS.mold + 4); cones.visible = coneU.k.value > 0;
    bloom.strength = mix(t < BEATS.mold ? .85 : .55, .32, day) + flash * .35; bloom.threshold = mix(t < BEATS.reveal ? .92 : .8, 1.05, day);
    grade.uniforms.warm.value = day; sunDisc.material.uniforms.k.value = inOut(t, BEATS.sunset - 1, BEATS.sunset + 2); sunDisc.visible = t > BEATS.sunset - 1; renderer.toneMappingExposure = mix(1.35, 1.32, day);
    if (grown) castShadow(p);

    const s2 = film.at ? { pos: V(...film.at.pos), look: V(...film.at.look), fov: film.at.fov || 30 } : shoot(t);
    if (film.at?.rel) { car.group.updateMatrixWorld(); s2.pos.applyMatrix4(car.group.matrixWorld); s2.look.applyMatrix4(car.group.matrixWorld); }   // a still framed on the car
    camera.position.copy(s2.pos); camera.lookAt(s2.look); camera.fov = film.at ? s2.fov : fitFov(s2.fov); camera.updateProjectionMatrix();
    sunDisc.position.copy(camera.position).addScaledVector(sunDir, 380); sunDisc.lookAt(camera.position); sunDisc.scale.setScalar(150);
    pu.px.value = renderer.getDrawingBufferSize(new THREE.Vector2()).y / (2 * Math.tan(camera.fov * Math.PI / 360));
    words(t); composer.render();
  }

  // ---- Play, skip, replay ----
  let start = performance.now(), paused = null, done = false, film = {};
  const now = () => paused ?? (performance.now() - start) / 1000;
  let frames = 0, since = performance.now();
  const pace = () => {   // every second, render a little smaller if frames are slow, or sharper again if there is room
    frames++; const spent = performance.now() - since, ms = spent / frames; if (spent < 1000) return;
    const next = ms > 19 ? Math.max(.6, scale - .1) : ms < 14 && scale < 1 ? Math.min(1, scale + .05) : scale; frames = 0; since = performance.now();
    if (next !== scale) { scale = next; fit(); }
  };
  const loop = () => { const t = Math.min(now(), BEATS.end); frame(t); pace(); if (t >= BEATS.end && paused == null) { renderer.setAnimationLoop(null); } };
  const play = () => { done = false; start = performance.now(); paused = null; shown = -1; root.classList.add('playing'); renderer.setAnimationLoop(loop); };
  const finish = () => { if (done) return; done = true; renderer.setAnimationLoop(null); onDone?.(); };
  $('.film-skip').onclick = finish; $('.film-pick').onclick = finish; $('.film-again').onclick = play;
  await renderer.compileAsync(scene, camera); for (const t of [6, 21, 31, 38]) frame(t);
  words(-1);   // draw a frame of each beat once, so nothing compiles mid-film
  play();
  // seek(t) shows one still; set film.at = { pos, look, fov, rel } first to place the camera yourself (rel: in the car's frame).
  film = { play, finish, seek(t) { paused = t; frame(t); }, resume() { start = performance.now() - (paused ?? 0) * 1000; paused = null; renderer.setAnimationLoop(loop); }, close() { renderer.setAnimationLoop(null); renderer.dispose(); renderer.forceContextLoss(); }, points: count };
  window.__film = film; return film;
}

// Height of the real ground in the scan, on a 1 m grid in the model's axes. null where the scan has no ground.
function groundGrid(block) {
  const X0 = 30, Z0 = -40, NX = 180, NZ = 100, sum = new Float32Array(NX * NZ), n = new Uint16Array(NX * NZ), { xyz, kind } = block;
  for (let i = 0; i < block.count; i++) { if (kind[i] !== 2) continue; const [x, y, z] = toModel(xyz[i * 3], xyz[i * 3 + 1], xyz[i * 3 + 2]), a = Math.floor(x - X0), b = Math.floor(z - Z0); if (a < 0 || b < 0 || a >= NX || b >= NZ) continue; sum[b * NX + a] += y; n[b * NX + a]++; }
  return (x, z) => { const a = Math.floor(x - X0), b = Math.floor(z - Z0); let s = 0, m = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const c = (b + j) * NX + a + i; if (a + i >= 0 && b + j >= 0 && a + i < NX && b + j < NZ && n[c]) { s += sum[c]; m += n[c]; } } return m ? s / m : null; };
}

// A coarse grid of where there is anything, so the laser beams stop at walls, cars and trees.
function occupancy(pos, count) {
  const X0 = -130, Y0 = -3, Z0 = -70, C = .5, NX = 680, NY = 56, NZ = 330, cells = new Uint8Array(NX * NY * NZ);
  for (let i = 0; i < count; i++) { const a = Math.floor((pos[i * 3] - X0) / C), b = Math.floor((pos[i * 3 + 1] - Y0) / C), c = Math.floor((pos[i * 3 + 2] - Z0) / C); if (a >= 0 && b >= 0 && c >= 0 && a < NX && b < NY && c < NZ) cells[(c * NY + b) * NX + a] = 1; }
  return { march(o, d, max) { for (let s = 1.2; s < max; s += .35) { const a = Math.floor((o.x + d.x * s - X0) / C), b = Math.floor((o.y + d.y * s - Y0) / C), c = Math.floor((o.z + d.z * s - Z0) / C); if (b < 0) return s; if (a >= 0 && c >= 0 && a < NX && b < NY && c < NZ && cells[(c * NY + b) * NX + a]) return s; } return max; } };
}

// The real points of Davis Square, plus points sampled over the model's own block: walls and storefronts colored from its photos,
// the ground from its ground photo, the blocks around it, and the trees where the real ones stand.
function buildPoints(block, parts, { fronts, groundPic, mats, place }) {
  const real = block.count, est = real + MODEL_POINTS + 80000, pos = new Float32Array(est * 3), rgb = new Uint8Array(est * 3); let n = 0;
  const put = (x, y, z, r, g, b) => { if (n >= est) return; pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z; rgb[n * 3] = r; rgb[n * 3 + 1] = g; rgb[n * 3 + 2] = b; n++; };
  for (let i = 0; i < real; i++) { const [x, y, z] = toModel(block.xyz[i * 3], block.xyz[i * 3 + 1], block.xyz[i * 3 + 2]); put(x, y, z, block.rgb[i * 3], block.rgb[i * 3 + 1], block.rgb[i * 3 + 2]); }
  const pick = (img, u, v) => { const i = (Math.min(img.h - 1, Math.max(0, Math.floor(v * img.h))) * img.w + Math.min(img.w - 1, Math.max(0, Math.floor(u * img.w)))) * 4; return [img.d[i], img.d[i + 1], img.d[i + 2]]; };
  const mat = Array.from({ length: 12 }, (_, i) => [0, 1, 2].map(k => mats.d[(Math.min(mats.h - 1, Math.floor((i + .5) / 12 * mats.h)) * mats.w) * 4 + k] / 255));
  const lin = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, srgb = c => 255 * (c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055);
  const photo = (x, y, side) => { const half = x >= -22 ? 1 : 0, u = (x + 88) / 66, row = (side > 1.5 ? 2 : 0) + half, yy = y < .95 ? .95 + (.95 - y) * .45 : y, v = clamp((14.45 - yy) / 15, .001, .999); return pick(fronts, clamp(u - half, .0004, .9996), (v + row) / 4); };
  const [wall, far, glass, sign, ground] = parts, budget = { wall: .34, far: .22, glass: .02, sign: .02, ground: .4 };
  for (const [name, g] of Object.entries({ wall, far, glass, sign, ground })) {
    const P = g.geometry.attributes.position.array, I = g.geometry.index.array, C = g.geometry.attributes.col?.array, L = g.geometry.attributes.lay?.array, tris = I.length / 3, area = new Float32Array(tris); let total = 0;
    const keep = (x, z) => x > -112 && x < 45 && Math.abs(z) < (name === 'far' ? 60 : 30);
    for (let t = 0; t < tris; t++) { const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3; if (!keep((P[a] + P[b] + P[c]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3)) continue; const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; area[t] = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; total += area[t]; }
    const per = MODEL_POINTS * budget[name] / total;
    for (let t = 0; t < tris; t++) {
      let m = area[t] * per; m = Math.floor(m) + (Math.random() < m % 1 ? 1 : 0); if (!m) continue;
      const ia = I[t * 3], ib = I[t * 3 + 1], ic = I[t * 3 + 2];
      for (let k = 0; k < m; k++) {
        let u = Math.random(), v = Math.random(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v;
        const x = P[ia * 3] * w + P[ib * 3] * u + P[ic * 3] * v, y = P[ia * 3 + 1] * w + P[ib * 3 + 1] * u + P[ic * 3 + 1] * v, z = P[ia * 3 + 2] * w + P[ib * 3 + 2] * u + P[ic * 3 + 2] * v;
        let c;
        if (name === 'ground') { const half = x >= -22 ? 1 : 0, gx = (z + 12) / 48, gy = (x + 90) / 68; c = pick(groundPic, clamp(gx, .0003, .4997) + half * .5, clamp(gy - half, .0002, .9998)); }
        else {
          const lay0 = L ? L[ia * 2] : 0, side = L ? L[ia * 2 + 1] : 0, tidy = side > 2.5;
          if (name === 'glass') c = photo(x, y, side).map(q => q * .55);
          else if (side < -.5) c = [38, 40, 44];
          else if (side > .5 && !tidy && name !== 'far') c = photo(x, y, side);
          else { const m3 = mat[Math.max(0, Math.min(11, lay0 | 0))]; c = [0, 1, 2].map(q => srgb(Math.min(1, (C ? C[ia * 3 + q] : .6) * lin(m3[q]) * 3))); }
        }
        put(x + (Math.random() - .5) * .03, y + (Math.random() - .5) * .03, z + (Math.random() - .5) * .03, c[0], c[1], c[2]);
      }
    }
  }
  // Trees: a loose crown and a trunk where each real tree stands. The model's tree shapes are stock, so a soft cloud reads truer.
  for (const [x, z, h] of place.trees) {
    if (x > 45 || x < -112) continue;
    const cy = h * .66, rw = h * .34, rh = h * .3;
    for (let k = 0; k < (MOBILE ? 1200 : 3200); k++) { const a = Math.random() * 6.283, e = Math.acos(2 * Math.random() - 1), r = Math.cbrt(.35 + .65 * Math.random()); const px = Math.sin(e) * Math.cos(a), pz = Math.sin(e) * Math.sin(a), py = Math.cos(e); const j = .85 + .3 * Math.sin(a * 3 + e * 5); put(x + px * rw * r * j, cy + py * rh * r * j, z + pz * rw * r * j, 70 + Math.random() * 40, 88 + Math.random() * 40, 42 + Math.random() * 25); }
    for (let k = 0; k < 220; k++) { const a = Math.random() * 6.283; put(x + Math.cos(a) * .16, Math.random() * cy, z + Math.sin(a) * .16, 92, 80, 68); }
  }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, n * 3), 3)); geometry.setAttribute('tint', new THREE.BufferAttribute(rgb.subarray(0, n * 3), 3, true));
  geometry.userData.real = real; return { geometry, count: n };
}

// When each point appears and when it takes its color. The laser turns as the car drives, so a point appears the moment the beam
// first sweeps over it within reach. Points the car never comes near appear in one wave as the camera pulls back.
function timePoints(g, track, cams, camTimes) {
  const P = g.attributes.position.array, n = P.length / 3, tScan = new Float32Array(n), tColor = new Float32Array(n), xs = track.map(q => q[0].x);
  const waveFrom = track[Math.round(BEATS.reveal * 30)][0];
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; let t = Infinity;
    // the first moment the car is within reach, found by stepping along the track (it only ever moves forward)
    let lo = 0, hi = xs.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (xs[m] > x + RANGE) lo = m + 1; else hi = m; }
    for (let k = lo; k < xs.length && xs[k] > x - RANGE; k += 2) { const q = track[k][0], dx = x - q.x, dz = z - q.z; if (dx * dx + dz * dz < RANGE * RANGE && Math.abs(y - q.y - 2) < 18) { const at = Math.max(track[k][1], BEATS.lidar); const phi = Math.atan2(dz, dx); t = at + (((phi - SPIN * at) % 6.2832) + 6.2832) % 6.2832 / SPIN; break; } }
    if (!(t < BEATS.reveal + .4)) t = BEATS.reveal + .6 + Math.hypot(x - waveFrom.x, z - waveFrom.z) / 70 + Math.random() * .4;
    tScan[i] = t;
    let c = Infinity; for (let k = 0; k < cams.length; k++) { const d = Math.hypot(x - cams[k].x, y - cams[k].y, z - cams[k].z); c = Math.min(c, camTimes[k] + .05 + d / 16); }
    tColor[i] = c;
  }
  g.setAttribute('tScan', new THREE.BufferAttribute(tScan, 1)); g.setAttribute('tColor', new THREE.BufferAttribute(tColor, 1));
}

const POINT_VS = /* glsl */`attribute vec3 tint; attribute float tScan, tColor;
uniform float uT, px, uSize, uFog, uAll; varying vec3 vC; varying float vSq;
${NOISE}
vec3 ramp(float h){ h = clamp(h, 0., 1.); return h < .45 ? mix(vec3(.004,.012,.16), vec3(0.,.36,1.), h/.45) : h < .78 ? mix(vec3(0.,.36,1.), vec3(0.,.95,.95), (h-.45)/.33) : mix(vec3(0.,.95,.95), vec3(1.,.78,.08), (h-.78)/.22); }
void main(){
  float age = uAll > .5 ? 99. : uT - tScan; if (age < 0.) { gl_Position = vec4(2.,2.,2.,1.); gl_PointSize = 0.; return; }
  vec3 p = position, t = tint; float lum = dot(t, vec3(.3,.59,.11)), hot = exp(-age * 4.5);
  vec3 c = ramp(pow(lum, 1.35) * 1.25 + .06) * (.55 + .45 * smoothstep(-1., 8., p.y));     // like LiDAR intensity: paint and bright fronts burn yellow
  float ca = uAll > .5 ? 99. : uT - tColor; vec3 truth = pow(t, vec3(2.2)); truth = max(mix(vec3(dot(truth, vec3(.3,.59,.11))), truth, 1.5), 0.) * .6;
  c = mix(c, truth, smoothstep(0., .45, ca)) + vec3(1., .96, .88) * .9 * exp(-abs(ca) * 9.) * step(-.08, ca);
  c += vec3(.75, .95, 1.3) * hot * 1.4;
  float f = uAll > .5 || uMoldR < -25. ? -99. : moldField(p), pre = smoothstep(-6., 0., f), gone = smoothstep(0., 1.6, f);   // becoming the model: snap to a lattice, glow, shrink away
  p = mix(p, (floor(p / .3) + .5) * .3, pre * pre);
  c = mix(c, vec3(1.2, .8, .42), pre * .3) + vec3(.6, .95, 1.3) * exp(-abs(f) * 2.5) * pre * .5;
  vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m;
  c *= exp(-max(0., -m.z - 40.) * uFog);
  vC = c; vSq = pre;
  gl_PointSize = gone >= 1. ? 0. : clamp(uSize * px / -m.z * (1. + hot * .8 + pre * .35) * (1. - gone), 1., 6.);
}`;
const POINT_FS = /* glsl */`varying vec3 vC; varying float vSq; void main(){ vec2 q = abs(gl_PointCoord - .5); float r = mix(length(q), max(q.x, q.y), vSq); if (r > .5) discard; gl_FragColor = vec4(vC, 1.); }`;

// One photo spot: a flash, then a sphere showing the 360° view from there (rendered from the colored points), which shrinks to a bead.
function photoSphere(renderer, scene, cloud, pu, at, t0) {
  const target = new THREE.WebGLCubeRenderTarget(MOBILE ? 128 : 256, { type: THREE.HalfFloatType }), cam = new THREE.CubeCamera(.3, 400, target); cam.position.copy(at);
  const shown = []; scene.traverse(o => { if (o.visible && o !== scene && o !== cloud && (o.isMesh || o.isPoints || o.isLine)) { o.visible = false; shown.push(o); } });
  const was = [pu.uAll.value, pu.px.value]; pu.uAll.value = 1; pu.px.value = target.width / 2; cam.update(renderer, scene); [pu.uAll.value, pu.px.value] = was; for (const o of shown) o.visible = true;
  const u = { cube: { value: target.texture }, k: { value: 0 }, bead: { value: 0 } };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 n,w,d;void main(){n=normalize(position);vec4 m=modelViewMatrix*vec4(position,1.);w=normalize(normalMatrix*normal);d=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
    fragmentShader: `uniform samplerCube cube;uniform float k,bead;varying vec3 n,w,d;void main(){float fr=1.-abs(dot(w,d));vec3 pic=textureCube(cube,vec3(-n.x,n.y,n.z)).rgb*1.25;
      float lat=abs(fract(asin(n.y)/3.1416*12.+.5)-.5),lon=abs(fract(atan(n.z,n.x)/3.1416*12.+.5)-.5);float grid=smoothstep(.03,0.,min(lat,lon))*.35;
      vec3 c=pic*(.35+.65*fr)+vec3(.8,.95,1.2)*(pow(fr,3.)*1.4+grid*.5);c=mix(c,vec3(1.2,1.5,2.)*2.,bead);
      gl_FragColor=vec4(c*k,mix(.28+.6*pow(fr,1.5),1.,bead)*k);}` }));
  ball.position.copy(at); ball.renderOrder = 10; ball.visible = false; scene.add(ball);
  return { update(t) {
    const a = t - t0; if (a < 0 || t > BEATS.sunset) { ball.visible = false; return 0; }
    const grow = 1 - Math.pow(1 - clamp(a / .45), 3), shrink = inOut(a, 1.25, 2.1), fadeOut = 1 - inOut(t, BEATS.mold + 2, BEATS.mold + 5);
    ball.visible = true; ball.scale.setScalar(mix(.05, 1.7, grow) * mix(1, .09, shrink)); u.k.value = fadeOut; u.bead.value = shrink;
    return Math.exp(-a * 9) * (a < .5 ? 1 : 0);
  } };
}

// ---- The car: a compact crossover, made from curves. x forward, y up, z to the right ----
function buildCar() {
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  const paint = new THREE.MeshPhysicalMaterial({ color: col(0x1d3043), metalness: .35, roughness: .4, clearcoat: 1, clearcoatRoughness: .16 });
  const glass = new THREE.MeshPhysicalMaterial({ color: col(0x0a0e13), metalness: .3, roughness: .14, clearcoat: 1, clearcoatRoughness: .14 });
  const trim = new THREE.MeshStandardMaterial({ color: col(0x0e1013), roughness: .78, metalness: .1 }), gloss = new THREE.MeshPhysicalMaterial({ color: col(0x07080a), roughness: .25, clearcoat: 1, clearcoatRoughness: .2 });
  const rubber = new THREE.MeshStandardMaterial({ color: col(0x121315), roughness: .92 }), alloy = new THREE.MeshStandardMaterial({ color: col(0x5c6168), metalness: 1, roughness: .32 });
  const lamp = c => { const m = new THREE.MeshBasicMaterial({ color: c }); m.emissiveOnly = true; return m; };
  const head = lamp(new THREE.Color(4, 3.9, 3.5)), tail = lamp(new THREE.Color(5.5, .12, .08)), redLens = new THREE.MeshPhysicalMaterial({ color: col(0x4a0508), roughness: .2, clearcoat: 1, clearcoatRoughness: .2 });
  const all = [paint, glass, trim, gloss, alloy];
  const add = (geo, m, x = 0, y = 0, z = 0, to = body) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); to.add(o); return o; };
  const extrude = (shape, depth, bevel, { width = d => 1 } = {}) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * .55, bevelSegments: 6, curveSegments: 40 }).translate(0, 0, -depth / 2);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * width(p.getX(i), p.getY(i), p.getZ(i))); g.computeVertexNormals(); return g;
  };
  const sm = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
  // The body is lofted: a rounded cross-section at each step along the car, its width, top and bottom following the car's lines.
  const loft = (xs, section, m, open = false) => {
    const pos = [], idx = [], M = section(xs[0]).length; for (const x of xs) for (const [z, y] of section(x)) pos.push(x, y, z);
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < M - (open ? 1 : 0); j++) { const a = i * M + j, b = i * M + (j + 1) % M, c = a + M, d = b + M; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return add(g, m);
  };
  const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * (1 - Math.cos(Math.PI * i / n)) / 2);
  const F = 2.19, R = -2.19, AX = [1.33, -1.32], ARCH = .445;
  const half = x => .915 * (1 - .1 * sm(1.2, F, x) ** 2) * (1 - .055 * sm(-1.5, R, x) ** 2);
  const top = x => x > .82 ? 1.03 - .15 * ((x - .82) / 1.37) ** 1.35 : x < -1.95 ? 1.045 - .1 * ((-1.95 - x) / .24) : 1.045;
  const bottom = x => { let y = mix(.4, .33, sm(-2.1, -1.6, x)) + .03 * sm(1.7, 2.1, x); for (const a of AX) { const d = Math.abs(x - a); if (d < ARCH) y = Math.max(y, .356 + Math.sqrt(ARCH * ARCH - d * d)); } return y; };
  const NS = 72, sup = (c, p) => Math.sign(c) * Math.abs(c) ** p;
  loft(steps(R, F, 150), x => {
    const end = x > F - .2 ? Math.sqrt(Math.max(0, 1 - ((x - (F - .2)) / .2) ** 2)) : x < R + .16 ? Math.sqrt(Math.max(0, 1 - ((R + .16 - x) / .16) ** 2)) : 1;
    const yt = top(x), yb = bottom(x), yc = (yt + yb) / 2, hh = (yt - yb) / 2 * end, zh = half(x) * (.8 + .2 * end);
    return Array.from({ length: NS }, (_, j) => { const a = j / NS * Math.PI * 2, y = yc + hh * sup(Math.sin(a), .42); const bulge = 1 + .035 * (1 - ((y - .66) / .42) ** 2); return [zh * sup(Math.cos(a), .32) * bulge, y]; });
  }, paint);
  // The glass: windshield, side windows and hatch in one tinted shell, under a floating roof in the body color.
  const roofY = x => x > 0 ? 1.0 + .555 * (1 - (1 - clamp((.88 - x) / .88)) ** 2.1) : x > -1.56 ? 1.578 - .028 * ((x + .62) / .95) ** 2 : 1.548 - .5 * ((-1.56 - x) / .42) ** 1.55;
  const glassSection = (x, grow = 0, from = 0, to = 1) => { const base = 1.0, h = roofY(x) - base, zb = half(x) - .07; return Array.from({ length: 41 }, (_, j) => { const a = (from + (to - from) * j / 40) * Math.PI, v = sup(Math.sin(a), .3); const y = base + (h + grow) * v, z = (zb + grow) * sup(Math.cos(a), .38) * (1 - .2 * v * v); return [z, y]; }); };
  loft(steps(-1.98, .88, 110), x => glassSection(x), glass, true);
  loft(steps(-1.62, -.04, 60), x => glassSection(x, .014, .3, .7), paint, true);
  for (const a of AX) { const l = add(new THREE.CylinderGeometry(ARCH - .01, ARCH - .01, 1.66, 32, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI), trim, a, .356, 0); l.material = new THREE.MeshStandardMaterial({ color: col(0x050506), roughness: 1, side: THREE.BackSide }); }
  // Rails, mirrors, cladding, grille, lamps.
  for (const z of [-.6, .6]) { add(new THREE.BoxGeometry(1.6, .035, .04), trim, -.85, 1.64, z); for (const x of [-1.5, -.2]) add(new THREE.BoxGeometry(.06, .05, .05), trim, x, 1.615, z); }
  for (const x of [-.95, .15]) add(new THREE.BoxGeometry(.05, .03, 1.2), trim, x - .25, 1.66, 0);
  for (const z of [-1, 1]) { const m = add(new THREE.SphereGeometry(.1, 20, 12).scale(1, .62, 1.05), paint, .58, 1.12, z * .98); add(new THREE.BoxGeometry(.05, .04, .16), trim, .6, 1.06, z * .93); m.scale.z = .9; }
  for (const [x, z] of [[1.33, 1], [1.33, -1], [-1.32, 1], [-1.32, -1]]) { const a = add(new THREE.TorusGeometry(.47, .04, 8, 40, Math.PI * 1.08).rotateZ(-.04), trim, x, .37, z * .86); a.scale.z = 2.2; }
  for (const z of [-1, 1]) add(new THREE.BoxGeometry(1.75, .1, .05), trim, 0, .4, z * .9);
  add(new THREE.BoxGeometry(.06, .2, .9), gloss, 2.2, .58, 0); add(new THREE.BoxGeometry(.05, .08, 1.5), trim, 2.17, .4, 0); add(new THREE.BoxGeometry(.05, .1, 1.5), trim, -2.17, .45, 0);
  for (const z of [-1, 1]) { const h = add(new THREE.BoxGeometry(.08, .045, .36), head, 2.1, .79, z * .6); h.rotation.y = -z * .32; const d = add(new THREE.BoxGeometry(.09, .11, .3), gloss, 2.07, .73, z * .6); d.rotation.y = -z * .32; }
  add(new THREE.BoxGeometry(.04, .04, 1.36), tail, -2.165, .97, 0); for (const z of [-1, 1]) { const t = add(new THREE.BoxGeometry(.06, .13, .24), redLens, -2.13, .93, z * .7); t.rotation.y = z * .3; add(new THREE.BoxGeometry(.065, .03, .22), tail, -2.135, .95, z * .7).rotation.y = z * .3; }
  add(new THREE.BoxGeometry(.03, .13, .4), gloss, -2.2, .66, 0); add(new THREE.BoxGeometry(.03, .13, .4), gloss, 2.225, .5, 0);
  // Wheels: tire, five-spoke alloy, brake disc. They turn with the distance driven.
  const wheels = [], tire = new THREE.LatheGeometry([[.24, -.115], [.31, -.118], [.345, -.1], [.355, -.06], [.356, 0], [.355, .06], [.345, .1], [.31, .118], [.24, .115]].map(([x, y]) => new THREE.Vector2(x, y)), 48).rotateX(Math.PI / 2);
  const dish = new THREE.LatheGeometry([[.0, .1], [.06, .1], [.2, .085], [.235, .07], [.245, .03], [.24, -.08]].map(([x, y]) => new THREE.Vector2(x, y)), 48).rotateX(Math.PI / 2);
  for (const [x, z] of [[1.33, 1], [1.33, -1], [-1.32, 1], [-1.32, -1]]) {
    const w = new THREE.Group(); w.position.set(x, .356, z * .79); body.add(w); add(tire, rubber, 0, 0, 0, w);
    const rim = new THREE.Group(); rim.scale.z = z; w.add(rim); add(new THREE.CylinderGeometry(.2, .2, .02, 32).rotateX(Math.PI / 2), alloy, 0, 0, -.02, rim).material = trim;
    for (let k = 0; k < 5; k++) { const sp = add(new THREE.BoxGeometry(.2, .045, .03), alloy, 0, 0, .085, rim); sp.geometry.translate(.11, 0, 0); sp.rotation.z = k * Math.PI * 2 / 5; }
    add(new THREE.TorusGeometry(.225, .018, 8, 40), alloy, 0, 0, .075, rim); add(new THREE.CylinderGeometry(.045, .045, .03, 16).rotateX(Math.PI / 2), gloss, 0, 0, .1, rim); add(new THREE.CylinderGeometry(.16, .16, .02, 24).rotateX(Math.PI / 2), alloy, 0, 0, -.06, rim);
    wheels.push(w);
  }
  const hat = buildHardHat(); hat.group.position.set(-.25, 1.665, 0); body.add(hat.group);
  return { group, sensor: hat.sensor, roll(s) { for (const w of wheels) w.rotation.z = -s / .356; }, studio(tex) { for (const m of [...all, ...hat.materials]) m.envMap = tex; }, spin: hat.spin, glow(k) { head.color.setRGB(4 * k, 3.9 * k, 3.5 * k); }, env(k) { for (const m of [...all, ...hat.materials]) m.envMapIntensity = k; } };
}

// ---- The roof sensor: a hi-vis hard hat with a LiDAR on its crown and cameras around its shell, on a black roof mount ----
function buildHardHat() {
  const group = new THREE.Group(), shellM = new THREE.MeshPhysicalMaterial({ color: col(0xbedc00), emissive: col(0xc8e600, .05), roughness: .5, clearcoat: .25, clearcoatRoughness: .3 });
  const black = new THREE.MeshStandardMaterial({ color: col(0x0c0d0f), roughness: .62, metalness: 0 }), satin = new THREE.MeshPhysicalMaterial({ color: col(0x101113), roughness: .35, clearcoat: .6, clearcoatRoughness: .25 });
  const window_ = new THREE.MeshPhysicalMaterial({ color: col(0x05070b), metalness: .4, roughness: .15, clearcoat: 1, clearcoatRoughness: .15, transparent: true, opacity: .62 }), lensM = new THREE.MeshPhysicalMaterial({ color: col(0x0a1020), metalness: .7, roughness: .18, clearcoat: 1, clearcoatRoughness: .18 });
  const under = new THREE.MeshStandardMaterial({ color: col(0x2a2c2e), roughness: .8 });
  const add = (geo, m, x = 0, y = 0, z = 0, to = group) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); to.add(o); return o; };
  // The shell: a lathe profile from the crown down to the brim, stretched front to back, with a longer bill at the front,
  // a raised ridge over the crown and two smaller ribs beside it, like the hat it is.
  const prof = [[0, .226], [.058, .226], [.068, .222], [.077, .215], [.09, .205], [.103, .19], [.115, .175], [.127, .155], [.137, .135], [.144, .11], [.149, .085], [.151, .06], [.152, .04], [.152, .03], [.155, .022], [.16, .016], [.165, .011], [.168, .007], [.17, .003], [.17, 0], [.165, -.003], [.156, -.001], [.15, .004], [.147, .01]];
  const shell = new THREE.LatheGeometry(prof.reverse().map(([x, y]) => new THREE.Vector2(x, y)), 128), p = shell.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const r = Math.hypot(x, z), c = r ? x / r : 0, brim = clamp((r - .153) / .017), front = Math.max(0, c) ** 2.2, back = Math.max(0, -c);
    const out = 1 + brim * (front * .3 - back * .04); x *= 1.1 * out; z *= .97 * (1 + brim * front * .1);
    y -= brim * front * .016; y += brim * back * .006;
    const top = clamp((y - .12) / .08); y += top * (.011 * Math.exp(-((z / .02) ** 2)) + .005 * Math.exp(-(((Math.abs(z) - .06) / .011) ** 2)));
    p.setXYZ(i, x, y, z);
  }
  shell.computeVertexNormals(); add(shell, shellM);
  add(new THREE.CircleGeometry(.15, 48).rotateX(Math.PI / 2).scale(1.12, 1, .97), under, 0, .006, 0);
  // Cameras: one in a raised boss at the front, one at the back and one on each side, for 360° photos.
  // Cameras: the main one in a raised boss at the front just under the plate, small ones on the sides and back, for 360° photos.
  for (const [a, lift, k] of [[0, .196, 1], [Math.PI / 2, .203, .62], [Math.PI, .203, .62], [-Math.PI / 2, .203, .62]]) {
    const r = lift > .2 ? .088 : .095, n = V(Math.cos(a) * 1.1, .5, Math.sin(a) * .97).normalize(), at = V(Math.cos(a) * r * 1.1, lift, Math.sin(a) * r * .97), out = d => at.clone().addScaledVector(n, d * k);
    if (k === 1) { const boss = add(new THREE.SphereGeometry(.026, 24, 16).scale(1.15, 1, .5), shellM, at.x, at.y, at.z); boss.lookAt(at.clone().add(n)); }
    const ring = add(new THREE.CylinderGeometry(.017 * k, .018 * k, .012 * k, 28).rotateX(Math.PI / 2), satin, ...out(.008).toArray()); ring.lookAt(out(2));
    const glassL = add(new THREE.SphereGeometry(.0095 * k, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), lensM, ...out(.013).toArray()); glassL.lookAt(out(2));
  }
  // The crown: a flat black plate, a collar with its cable port, then the LiDAR: a black can with a dark window band and a cap.
  add(new THREE.CylinderGeometry(.064, .066, .007, 48), black, 0, .2265, 0);
  add(new THREE.CylinderGeometry(.047, .055, .03, 48), black, 0, .244, 0); add(new THREE.CylinderGeometry(.009, .009, .016, 12).rotateX(Math.PI / 2), black, 0, .247, .05);
  add(new THREE.CylinderGeometry(.0445, .0445, .012, 48), black, 0, .264, 0);
  const rotor = new THREE.Group(); rotor.position.y = .294; group.add(rotor);
  add(new THREE.CylinderGeometry(.034, .034, .048, 24), black, 0, 0, 0, rotor);
  for (let k = 0; k < 14; k++) { const f = add(new THREE.BoxGeometry(.004, .046, .012), satin, 0, 0, 0, rotor); f.position.set(Math.cos(k / 14 * 6.283) * .037, 0, Math.sin(k / 14 * 6.283) * .037); f.rotation.y = -k / 14 * 6.283; }
  const emitter = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, .5, 1.2) }); add(new THREE.BoxGeometry(.003, .03, .006), emitter, .0395, 0, 0, rotor);
  add(new THREE.CylinderGeometry(.0428, .0428, .05, 48, 1, true), window_, 0, .294, 0);
  add(new THREE.CylinderGeometry(.0438, .0438, .024, 48), satin, 0, .331, 0); add(new THREE.TorusGeometry(.0432, .0018, 6, 48).rotateX(Math.PI / 2), black, 0, .343, 0);
  // The mount: a black bracket under the hat on two legs, clamped to the roof bars.
  add(new THREE.BoxGeometry(.11, .03, .09), black, 0, -.012, 0);
  for (const s of [-1, 1]) { const leg = add(new THREE.CylinderGeometry(.009, .012, .05, 10), black, s * .045, -.04, 0); leg.rotation.z = s * .5; add(new THREE.CylinderGeometry(.022, .026, .014, 20), black, s * .065, -.062, 0); }
  const sensor = new THREE.Object3D(); sensor.position.y = .294; group.add(sensor);
  group.scale.setScalar(1.1);
  return { group, sensor, spin(a) { rotor.rotation.y = -a; }, materials: [shellM, black, satin, window_, lensM] };
}
