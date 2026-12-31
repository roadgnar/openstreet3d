// Scan my street: watch a real street get laser-scanned, then step inside its real 360 photo.
// Pick a spot, or copy a link to the one you're on. Nothing leaves your browser.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { loadBlock } from 'https://openstreet3d.org/lib/openstreet3d.js';

// CHANGE THIS: the spots, where the LiDAR comes from, how wide a circle to scan (metres) and how long the reveal takes (seconds).
// Each spot is [group, name, lat, lon], and each one sits on a real 360 street photo. Cambridge and the street scan cities have our own
// street-scan LiDAR around it. The last group has the photos but no street scan yet, so the points there are federal aerial LiDAR.
// The first one opens when there is no ?at= link.
const SPOTS = [
  ['Cambridge, Massachusetts', 'Harvard Square', 42.37335, -71.11895],
  ['Cambridge, Massachusetts', 'Kendall Square', 42.36255, -71.0864],
  ['Cambridge, Massachusetts', 'Central Square', 42.3653, -71.1037],
  ['Cambridge, Massachusetts', 'Inman Square', 42.3736, -71.1003],
  ['Cambridge, Massachusetts', 'MIT on Mass Ave', 42.35935, -71.09379],
  ['Cambridge, Massachusetts', 'Porter Square', 42.38852, -71.11891],
  ['Street scans in more cities', 'Tucson, Arizona', 32.22905, -110.96774],
  ['Street scans in more cities', 'Fresno, California', 36.73743, -119.78861],
  ['Street scans in more cities', 'Irvine, California', 33.65007, -117.7449],
  ['Street scans in more cities', 'Long Beach, California', 33.77172, -118.18961],
  ['Street scans in more cities', 'Los Angeles, California', 34.10002, -118.33248],
  ['Street scans in more cities', 'San Diego, California', 32.71373, -117.15746],
  ['Street scans in more cities', 'San Jose, California', 37.33582, -121.89143],
  ['Street scans in more cities', 'Fort Collins, Colorado', 40.58665, -105.07899],
  ['Street scans in more cities', 'Gainesville, Florida', 29.6503, -82.3238],
  ['Street scans in more cities', 'Orlando, Florida', 28.5429, -81.376],
  ['Street scans in more cities', 'Baltimore, Maryland', 39.29842, -76.57941],
  ['Street scans in more cities', 'Newark, New Jersey', 40.72362, -74.16618],
  ['Street scans in more cities', 'Albany, New York', 42.65924, -73.78428],
  ['Street scans in more cities', 'Rochester, New York', 43.14701, -77.58],
  ['Street scans in more cities', 'Oklahoma City, Oklahoma', 35.47197, -97.5189],
  ['Street scans in more cities', 'Memphis, Tennessee', 35.13955, -90.05367],
  ['Street scans in more cities', 'Fort Worth, Texas', 32.74368, -97.25369],
  ['Street scans in more cities', 'Silverdale, Washington', 47.68471, -122.67019],
  ['Street photos, with aerial LiDAR', 'Oakland, California', 37.80598, -122.26801],
  ['Street photos, with aerial LiDAR', 'San Francisco, California', 37.78908, -122.40987],
  ['Street photos, with aerial LiDAR', 'Bridgeport, Connecticut', 41.17555, -73.19231],
  ['Street photos, with aerial LiDAR', 'Hartford, Connecticut', 41.75799, -72.68505],
  ['Street photos, with aerial LiDAR', 'New Haven, Connecticut', 41.31261, -72.94063],
  ['Street photos, with aerial LiDAR', 'Washington, DC', 38.90768, -77.05986],
  ['Street photos, with aerial LiDAR', 'Jacksonville, Florida', 30.32874, -81.65848],
  ['Street photos, with aerial LiDAR', 'Athens, Georgia', 33.95879, -83.3784],
  ['Street photos, with aerial LiDAR', 'Indianapolis, Indiana', 39.77267, -86.15546],
  ['Street photos, with aerial LiDAR', 'New Orleans, Louisiana', 29.95516, -90.068],
  ['Street photos, with aerial LiDAR', 'Worcester, Massachusetts', 42.22751, -71.78076],
  ['Street photos, with aerial LiDAR', 'Lansing, Michigan', 42.73262, -84.55573],
  ['Street photos, with aerial LiDAR', 'Hoboken, New Jersey', 40.73829, -74.03063],
  ['Street photos, with aerial LiDAR', 'Reno, Nevada', 39.5299, -119.81447],
  ['Street photos, with aerial LiDAR', 'Syracuse, New York', 43.04414, -76.16489],
  ['Street photos, with aerial LiDAR', 'Cleveland, Ohio', 41.48349, -81.72127],
  ['Street photos, with aerial LiDAR', 'Norman, Oklahoma', 35.21951, -97.44955],
  ['Street photos, with aerial LiDAR', 'Pittsburgh, Pennsylvania', 40.45679, -80.01242],
  ['Street photos, with aerial LiDAR', 'Knoxville, Tennessee', 35.95803, -83.93832],
  ['Street photos, with aerial LiDAR', 'Nashville, Tennessee', 36.05984, -86.92154],
  ['Street photos, with aerial LiDAR', 'Alexandria, Virginia', 38.80196, -77.04313],
];
const LIDAR = (lat, lon) => `${lat},${lon}`;   // where to load LiDAR. With lidar: 'scan' below, our own street scans stream in where there are any; elsewhere it falls back to federal aerial LiDAR
const TRUE_COLOR = false;                      // true: points settle into their measured color, when the LiDAR has one. street scan LiDAR has none yet
const RADIUS = 120, REVEAL = 8, LAND = 12;   // LAND: how high above the street the dive ends, in metres. The photo is drawn around the camera, so it looks right from there
const API = 'https://openstreet3d.org/v1', $ = s => document.querySelector(s), canvas = $('canvas'), say = $('output');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); renderer.outputColorSpace = THREE.LinearSRGBColorSpace;   // colors stay as measured
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .5, 5000), NIGHT = new THREE.Color(0x02050b); camera.up.set(0, 0, 1); scene.background = NIGHT;
const composer = new EffectComposer(renderer), bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .8, .5, .72);
composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom);

// The points. Each one waits for the scan line, falls into place glowing, then calms down. The 360 photo brings the real color.
// Height colors come from the OpenStreet3D elevation ramp for a black background (ramps.js), and the points add light, as it says.
const u = { sweep: { value: 0 }, settle: { value: 0 }, fade: { value: 1 }, pulse: { value: -9 }, px: { value: 1 }, focus: { value: 300 }, R: { value: RADIUS } };
const DRAWN = 700000, HEIGHT = 32, RAMP = rampTable('elevation', 'dark'), GLOW = '.3';   // HEIGHT: metres from the bottom to the top of the ramp. GLOW: how much light each point adds
const points = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: u, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  vertexShader: `attribute vec3 tint,hc;uniform float sweep,settle,fade,pulse,px,focus,R;varying vec3 c;varying float a;
    void main(){float r=fract(sin(float(gl_VertexID)*12.9898)*43758.55),s=dot(position.xy,vec2(.8,.6))/R,front=mix(-1.4,1.4,sweep);
      float k=clamp((front-s)*5.-r*1.2,0.,1.),edge=exp(-abs(front-s)*16.)+exp(-abs(pulse-s)*12.)*.8;
      vec3 p=position;p.z+=pow(1.-k,2.)*(30.+50.*r);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;
      c=mix(hc*.85,${TRUE_COLOR ? 'tint*.92' : 'hc*.55'},settle)*(1.+edge*1.6);c=mix(c,vec3(.008,.02,.045),smoothstep(focus*.8,focus*2.6,-m.z)*.92);
      a=fade*smoothstep(0.,.25,k)*smoothstep(1.,.88,length(position.xy)/R);gl_PointSize=k<=0.?0.:clamp(.3*px/-m.z,1.,10.)*(1.+edge*.6);}`,
  fragmentShader: `varying vec3 c;varying float a;void main(){vec2 q=gl_PointCoord-.5;float d=dot(q,q);if(d>.25||a<.01)discard;gl_FragColor=vec4(c*(1.-d*1.4)*${GLOW},a);}` }));
points.frustumCulled = false; scene.add(points);

// The scan line: a sheet of light that sweeps across. And a faint grid on the ground, the way a scanner draws it.
const glow = (geo, fragmentShader) => new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fragmentShader,
  vertexShader: 'varying vec2 v;varying vec3 w;void main(){v=uv;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}' }));
const sheet = glow(new THREE.PlaneGeometry(RADIUS * 2.4, 90).rotateX(Math.PI / 2).rotateZ(Math.atan2(.8, -.6)), 'uniform float sweep;varying vec2 v;void main(){float f=pow(1.-v.y,3.)*smoothstep(0.,.25,v.x)*smoothstep(1.,.75,v.x)*sin(3.1416*clamp(sweep*1.1,0.,1.));gl_FragColor=vec4(vec3(.1,.8,1.)*f*.9,1.);}');
const grid = glow(new THREE.PlaneGeometry(RADIUS * 3, RADIUS * 3), 'uniform float R,settle;varying vec3 w;void main(){vec2 g=abs(fract(w.xy/10.)-.5);float l=smoothstep(.47,.5,max(g.x,g.y))*smoothstep(R*1.4,R*.3,length(w.xy));gl_FragColor=vec4(vec3(.05,.35,.6)*l*(1.-settle*.6),1.);}');
scene.add(sheet, grid);

// Where the mapping car took 360 photos: a trail of light. The nearest one becomes a sphere around the camera.
const trail = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xbff4ff, size: 7, sizeAttenuation: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
const photo = new THREE.Mesh(new THREE.SphereGeometry(60, 96, 48), new THREE.ShaderMaterial({ uniforms: { map: { value: null }, dissolve: { value: 0 } }, side: THREE.BackSide, depthTest: false, transparent: true,
  vertexShader: 'varying vec2 v;varying vec3 w;void main(){v=uv;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D map;uniform float dissolve;varying vec2 v;varying vec3 w;float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
    float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+1.),f.x),f.y),f.z);}
    void main(){float e=dissolve*1.3-.15-n(w*.09)*.7-n(w*.3)*.3;if(e<0.)discard;gl_FragColor=vec4(texture2D(map,v).rgb+vec3(.2,.85,1.)*smoothstep(.07,0.,e)*1.6,1.);}` }));
photo.scale.x = -1; photo.rotation.order = 'ZXY'; photo.renderOrder = 5; scene.add(trail, photo);

let spot = null, live = false, t0 = 0, spin = 0, ticket = 0;   // spin: how far the camera has circled before this reveal, so starting it never jumps
 const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;   // with reduced motion, it holds still on the photo
const ease = x => (x = Math.min(1, Math.max(0, x)), x * x * (3 - 2 * x)), orbit = (yaw, dist, pitch, at = new THREE.Vector3()) => new THREE.Vector3(Math.cos(yaw), Math.sin(yaw), 0).multiplyScalar(dist * Math.cos(pitch)).add(at).setZ(at.z + dist * Math.sin(pitch));

async function go(group, name, lat, lon) {
  const me = ++ticket; document.querySelectorAll('.spots button').forEach(b => b.classList.toggle('on', b.textContent === name)); step(1); history.replaceState(null, '', `?at=${lat.toFixed(5)},${lon.toFixed(5)}&name=${encodeURIComponent(name)}`); spot = null; live = false;
  $('.title h1').textContent = name; $('.title small').dataset.group = group; $('.title p').textContent = `${lat.toFixed(5)}° N, ${Math.abs(lon).toFixed(5)}° W`; $('.title small').textContent = 'Downloading LiDAR'; spin += (performance.now() / 1000 - t0) * .05; t0 = performance.now() / 1000; u.sweep.value = 0;
  const shots = fetch(`${API}/photos?at=${lat},${lon}&radius=${RADIUS}&limit=200&camera=360`).then(r => r.json()).catch(() => ({}));
  const block = await loadBlock(LIDAR(lat, lon), { radius: RADIUS, lidar: 'scan', onProgress: p => { say.textContent = `${note}Downloading the LiDAR, ${Math.round(p * 100)}%`; } });
  if (me !== ticket) return;
  // Draw at most DRAWN points, an even sample of the scan, so the reveal stays smooth. The caption still counts them all.
  const n = Math.min(block.count, DRAWN), every = block.count / n, xyz = new Float32Array(n * 3), rgb = new Uint8Array(n * 3), hc = new Uint8Array(n * 3);
  for (let i = 0; i < n; i++) { const j = (i * every | 0) * 3; for (let q = 0; q < 3; q++) { xyz[i * 3 + q] = block.xyz[j + q]; rgb[i * 3 + q] = block.rgb[j + q]; }
    const k = Math.min(255, Math.max(0, xyz[i * 3 + 2] / HEIGHT * 255)) << 2; hc[i * 3] = RAMP[k]; hc[i * 3 + 1] = RAMP[k + 1]; hc[i * 3 + 2] = RAMP[k + 2]; }   // each point's height color
  const g = points.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(xyz, 3)).setAttribute('tint', new THREE.BufferAttribute(rgb, 3, true));
  g.setAttribute('hc', new THREE.BufferAttribute(hc, 3, true));
  if (TRUE_COLOR) block.color.then(() => { for (let i = 0; i < n * 3; i++) rgb[i] = block.rgb[(i / 3 * every | 0) * 3 + i % 3]; g.attributes.tint.needsUpdate = true; });
  const ground = block.grid(), list = (await shots).photos ?? [], hero = list[0];
  trail.geometry = new THREE.BufferGeometry().setFromPoints(list.map(p => { const [x, y] = block.toLocal(p.lon, p.lat); return new THREE.Vector3(x, y, ground.height(x, y) + .6); }));
  spot = { name, lat, lon, ground, xyz: block.xyz, count: block.count, when: hero?.taken ?? block.info.captured, hero, ready: false, aerial: /Geological Survey/.test(block.info.source ?? '') };   // aerial: no street scan here, so the points came from the air
  if (hero) {
    const [x, y] = block.toLocal(hero.lon, hero.lat); spot.face = (90 - hero.heading) * Math.PI / 180;
    spot.at = new THREE.Vector3(x, y, ground.height(x, y) + LAND);
    const img = await fetch(hero.files.full).then(r => r.blob()).then(b => createImageBitmap(b, { resizeWidth: Math.min(4096, renderer.capabilities.maxTextureSize), imageOrientation: 'flipY' }));
    const tex = new THREE.Texture(img); tex.flipY = false; tex.anisotropy = 8; tex.needsUpdate = true; photo.material.uniforms.map.value = tex;
    photo.rotation.set(Math.PI / 2, 0, Math.PI / 2 - hero.heading * Math.PI / 180 + Math.PI); renderer.initTexture(tex); spot.ready = true;   // send it to the graphics card now, not mid-dive
  }
  if (me === ticket) start();
}
let note = '';   // said once, before the next reveal
function start() { const now = performance.now() / 1000; spin += (now - t0) * .05; t0 = now; live = true; step(1); say.textContent = note + (spot.hero ? 'A laser scan from the air builds the block point by point. Then the camera drops to the street, into a real 360 photo.' : 'No street photo right here, so this is the laser scan alone.'); note = ''; }
// The two steps along the top of the panel: the one you're on lights up.
function step(n) { if (n > 2) n = 3; document.querySelectorAll('.steps li').forEach((li, i) => { li.className = i + 1 < n ? 'done' : i + 1 === n ? 'on' : ''; }); document.body.dataset.step = n; }

// The shot, second by second: a high orbit while the scan sweeps, a dive to the street, then the photo dissolves in and the camera pans.
function shoot(t) {
  const look = new THREE.Vector3(), hero = spot?.hero && spot.ready, top = orbit(-2.3 + spin + t * .05, 330 - (live ? t * 14 : 0), 1.02);
  let pos = top, fov = 50, dissolve = 0;
  if (!live) { u.sweep.value = u.settle.value = 0; u.pulse.value = -9; return { pos: top, look, fov, dissolve }; }   // loading: circle slowly over an empty grid until the scan and its photo are in
  u.sweep.value = ease((t - .3) / (REVEAL * .4)) * 1.02; u.settle.value = ease((t - REVEAL * .4) / (REVEAL * .2)); u.pulse.value = t > 16 ? ((t - 16) % 7) / 2.5 * 2.8 - 1.4 : -9;
  const dive = ease((t - REVEAL * .42) / (REVEAL * .38));
  if (hero) {
    const out = ease((t - REVEAL - 9) / 3), up = ease((t - REVEAL * .42) / (REVEAL * .13)), turn = spot.face + Math.max(0, t - REVEAL * .8) * .07;   // look down at the street on the way in, then level before the photo appears
    const ahead = new THREE.Vector3(Math.cos(turn), Math.sin(turn), 0).multiplyScalar(30).add(spot.at).setZ(spot.at.z + 3 - 30 * (1 - up));
    const via = top.clone().lerp(spot.at, .55).setZ(spot.at.z + 60 * (1 - dive)), a = top.clone().lerp(via, dive), b = via.clone().lerp(spot.at, dive);
    pos = a.lerp(b, dive); look.lerpVectors(new THREE.Vector3(), ahead, ease((t - REVEAL * .45) / (REVEAL * .35))); fov = 50 + 12 * dive - 6 * ease((t - REVEAL) / 9);
    dissolve = ease((t - REVEAL * .55) / (REVEAL * .33)) * (1 - out);
    if (out > 0) { pos = pos.lerp(orbit(spot.face + Math.PI + (t - REVEAL - 9) * .05, 150, .62), out); look.lerp(new THREE.Vector3(), out); fov += (45 - fov) * out; }
  } else { pos = top.lerp(orbit(-2.3 + spin + t * .05, 170, .72), dive); fov = 50 - 6 * dive; }   // no photo: settle into a slow orbit, high enough to clear tall buildings
  return { pos, look, fov, dissolve };
}

function fit() {
  const [w, h, k] = [innerWidth, innerHeight, Math.min(devicePixelRatio, 1.5)];
  renderer.setPixelRatio(k); renderer.setSize(w, h, false); composer.setPixelRatio(k); composer.setSize(w, h); camera.aspect = w / h;
}
addEventListener('resize', fit); fit();
const draw = ms => {
  const t = calm ? REVEAL * 1.6 : ms / 1000 - t0, s = shoot(t); camera.position.copy(s.pos); camera.lookAt(s.look); camera.fov = s.fov; camera.updateProjectionMatrix();
  u.px.value = renderer.getDrawingBufferSize(new THREE.Vector2()).y / (2 * Math.tan(s.fov * Math.PI / 360)); u.focus.value = Math.max(70, s.pos.distanceTo(s.look));
  photo.position.copy(camera.position); photo.material.uniforms.dissolve.value = s.dissolve;   // the photo is a sky around the camera, so it looks right from anywhere
  photo.visible = s.dissolve > 0; u.fade.value = 1 - ease((s.dissolve - .6) / .4); bloom.strength = (.45 - .25 * u.settle.value) * (1 - s.dissolve);
  trail.material.opacity = (.55 + .45 * Math.sin(t * 4)) * u.settle.value * (1 - s.dissolve); sheet.position.set(.8, .6, 0).multiplyScalar((u.sweep.value * 2.8 - 1.4) * RADIUS).setZ(40);
  if (spot && live) {   // a caption for each part of the reveal
    const when = isNaN(new Date(spot.when)) ? '' : new Date(spot.when).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    $('.title small').textContent = s.dissolve > .5 ? `Real street photo${when ? ', ' + when : ''}` : spot.hero && t > REVEAL * .42 ? 'Diving to street level' : `${spot.aerial ? 'Aerial laser scan' : 'Laser scan'}: ${Math.round(spot.count * Math.min(1, u.sweep.value)).toLocaleString()} points`;
    if (s.dissolve > .5 && document.body.dataset.step === '1') { step(2); say.textContent = 'You are inside the real 360 photo of this street. Pick another spot to scan.'; }
  }
  composer.render();
};
renderer.setAnimationLoop(draw);

// The picker: the spots, grouped.
const groups = new Map(); for (const p of SPOTS) groups.set(p[0], [...(groups.get(p[0]) ?? []), p]);
for (const [name, list] of groups) {
  const box = Object.assign(document.createElement('div'), { className: 'city' }); box.append(Object.assign(document.createElement('b'), { textContent: name }));
  for (const p of list) box.append(Object.assign(document.createElement('button'), { type: 'button', className: 'btn clear small', textContent: p[1], onclick: () => go(...p) }));
  $('.spots').append(box);
}
$('.replay').onclick = () => spot && start();
$('.link').onclick = () => navigator.clipboard.writeText(location.href).then(() => { say.textContent = 'Link copied. It opens this spot.'; });
// A link with ?at= opens the nearest spot, and says so when it's far from the link.
const asked = new URLSearchParams(location.search).get('at')?.split(',').map(Number), far = ([, , a, b]) => Math.hypot(a - asked[0], (b - asked[1]) * .74) * 111e3;
if (asked?.length === 2 && asked.every(Number.isFinite)) {
  const near = SPOTS.reduce((a, p) => far(p) < far(a) ? p : a); if (far(near) > 150) note = 'No street photos at that link yet, so this is the nearest spot that has them. '; go(...near);
} else go(...SPOTS[0]);
