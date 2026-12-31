// Scan my street: see how a street gets captured, watch it get laser-scanned, then step inside its real 360 photo.
// Pick a spot from the places that have street photos, or copy a link to the one you're on. Nothing leaves your browser.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { loadBlock } from 'https://openstreet3d.org/lib/openstreet3d.js';

// CHANGE THIS: named spots, where the LiDAR comes from, how wide a circle to scan (metres) and how long the reveal takes (seconds).
// Only places with real street photos are offered: the list comes from the live scans at /v1/scans.json. A spot here shows up under
// its city when it falls inside a live scan; a city with no named spot gets one at the middle of its scan.
const SPOTS = [['Harvard Square', 42.37335, -71.11895], ['Kendall Square', 42.36255, -71.0864], ['Central Square', 42.3653, -71.1037], ['Inman Square', 42.3736, -71.1003], ['MIT on Mass Ave', 42.35935, -71.09379], ['Porter Square', 42.38852, -71.11891]];
const LIDAR = (lat, lon) => `${lat},${lon}`;   // federal aerial LiDAR. When street-level scan LiDAR streams to pages, point this at it
const TRUE_COLOR = false;                      // true: points settle into their measured color, when the LiDAR has one. street scan LiDAR has none yet
const RADIUS = 120, REVEAL = 8, LAND = 12, TOUR = 22;   // TOUR: how long the how-it's-captured walkthrough runs, in seconds     // LAND: how high above the street the dive ends, in metres. The photo is drawn around the camera, so it looks right from there
const API = 'https://openstreet3d.org/v1', $ = s => document.querySelector(s), canvas = $('canvas'), say = $('output');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); renderer.outputColorSpace = THREE.LinearSRGBColorSpace;   // colors stay as measured
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .5, 5000), NIGHT = new THREE.Color(0x02050b); camera.up.set(0, 0, 1); scene.background = NIGHT;
const composer = new EffectComposer(renderer), bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .8, .5, .72);
composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom);

// The points. Each one waits for the scan line, falls into place glowing in a color for its height, then calms down. The 360 photo brings the real color.
const u = { drive: { value: 0 }, along: { value: -1e9 }, carA: { value: new THREE.Vector2() }, carD: { value: new THREE.Vector2(1, 0) }, sweep: { value: 0 }, settle: { value: 0 }, fade: { value: 1 }, pulse: { value: -9 }, px: { value: 1 }, focus: { value: 300 }, R: { value: RADIUS } };
const ramp = 'vec3 ramp(float h){h=clamp(h,0.,1.);return h<.4?mix(vec3(.05,.15,1.),vec3(0.,.95,1.),h/.4):h<.75?mix(vec3(0.,.95,1.),vec3(1.,.2,.85),(h-.4)/.35):mix(vec3(1.,.2,.85),vec3(1.,.85,.35),(h-.75)/.25);}';
const points = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: u, transparent: true,
  vertexShader: `attribute vec3 tint;uniform float sweep,settle,fade,pulse,px,focus,R,drive,along;uniform vec2 carA,carD;varying vec3 c;varying float a;${ramp}
    void main(){float r=fract(sin(float(gl_VertexID)*12.9898)*43758.55),s=dot(position.xy,vec2(.8,.6))/R,front=mix(-1.4,1.4,sweep);
      float k=clamp((front-s)*5.-r*1.2,0.,1.),edge=exp(-abs(front-s)*16.)+exp(-abs(pulse-s)*12.)*.8;
      if(drive>.5){vec2 q=position.xy-carA;float pr=dot(q,carD);k=clamp((along-pr)*.5-r*1.5,0.,1.)*step(abs(dot(q,vec2(-carD.y,carD.x))),34.)*step(-80.,pr);edge=exp(-abs(along-pr)*.3)*.9;}   // the walkthrough: points appear behind the car
      vec3 p=position;p.z+=pow(1.-k,2.)*(30.+50.*r);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;
      c=mix(ramp(position.z/32.)*.85,${TRUE_COLOR ? 'tint*.92' : 'ramp(position.z/32.)*.55'},settle)*(1.+edge*1.6);c=mix(c,vec3(.008,.02,.045),smoothstep(focus*.8,focus*2.6,-m.z)*.92);
      a=fade*smoothstep(0.,.25,k)*smoothstep(1.,.88,length(position.xy)/R);gl_PointSize=k<=0.?0.:clamp(.3*px/-m.z,1.,10.)*(1.+edge*.6);}`,
  fragmentShader: 'varying vec3 c;varying float a;void main(){vec2 q=gl_PointCoord-.5;float d=dot(q,q);if(d>.25||a<.01)discard;gl_FragColor=vec4(c*(1.-d*1.4),a);}' }));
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

let spot = null, t0 = 0, ticket = 0, touring = false, toured = false;
const ease = x => (x = Math.min(1, Math.max(0, x)), x * x * (3 - 2 * x)), orbit = (yaw, dist, pitch, at = new THREE.Vector3()) => new THREE.Vector3(Math.cos(yaw), Math.sin(yaw), 0).multiplyScalar(dist * Math.cos(pitch)).add(at).setZ(at.z + dist * Math.sin(pitch));

async function go(name, lat, lon) {
  const me = ++ticket; if (touring) start(); document.querySelectorAll('.spots button').forEach(b => b.classList.toggle('on', b.textContent === name)); step(2); history.replaceState(null, '', `?at=${lat.toFixed(5)},${lon.toFixed(5)}&name=${encodeURIComponent(name)}`); spot = null;
  $('.title h1').textContent = name; $('.title p').textContent = `${lat.toFixed(5)}° N, ${Math.abs(lon).toFixed(5)}° W`; $('.title small').textContent = 'Downloading LiDAR'; t0 = performance.now() / 1000; u.sweep.value = 0;
  const shots = fetch(`${API}/photos?at=${lat},${lon}&radius=${RADIUS}&limit=200&camera=360`).then(r => r.json()).catch(() => ({}));
  const block = await loadBlock(LIDAR(lat, lon), { radius: RADIUS, onProgress: p => { say.textContent = `${note}Downloading the LiDAR, ${Math.round(p * 100)}%`; } });
  if (me !== ticket) return;
  const g = points.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(block.xyz, 3)).setAttribute('tint', new THREE.BufferAttribute(block.rgb, 3, true));
  if (TRUE_COLOR) block.color.then(() => { g.attributes.tint.needsUpdate = true; });
  const ground = block.grid(), list = (await shots).photos ?? [], hero = list[0];
  trail.geometry = new THREE.BufferGeometry().setFromPoints(list.map(p => { const [x, y] = block.toLocal(p.lon, p.lat); return new THREE.Vector3(x, y, ground.height(x, y) + .6); }));
  spot = { name, lat, lon, ground, xyz: block.xyz, count: block.count, when: hero?.taken ?? block.info.captured, hero, ready: false };
  if (hero) {
    const [x, y] = block.toLocal(hero.lon, hero.lat); spot.face = (90 - hero.heading) * Math.PI / 180;
    spot.at = new THREE.Vector3(x, y, ground.height(x, y) + LAND);
    const img = await fetch(hero.files.full).then(r => r.blob()).then(b => createImageBitmap(b, { resizeWidth: Math.min(8192, renderer.capabilities.maxTextureSize), imageOrientation: 'flipY' }));
    const tex = new THREE.Texture(img); tex.flipY = false; tex.anisotropy = 8; tex.needsUpdate = true; photo.material.uniforms.map.value = tex;
    photo.rotation.set(Math.PI / 2, 0, Math.PI / 2 - hero.heading * Math.PI / 180 + Math.PI); spot.ready = true;
  }
  if (me === ticket) spot.hero && !toured ? tour() : start();
}
let note = '';   // said once, before the next reveal
function start() { touring = false; u.drive.value = 0; car.visible = beams.visible = frames.visible = false; $('.caption').hidden = true; $('.skip').hidden = true; t0 = performance.now() / 1000; step(2); say.textContent = note + (spot.hero ? 'A laser scan from the air builds the block point by point. Then the camera drops to the street, into a real 360 photo.' : 'No street photo right here, so this is the laser scan alone.'); note = ''; }
// The three steps along the top of the panel: the one you're on lights up.
function step(n) { if (n > 3) n = 4; document.querySelectorAll('.steps li').forEach((li, i) => { li.className = i + 1 < n ? 'done' : i + 1 === n ? 'on' : ''; }); document.body.dataset.step = n; }

// The shot, second by second: a high orbit while the scan sweeps, a dive to the street, then the photo dissolves in and the camera pans.
function shoot(t) {
  const look = new THREE.Vector3(), hero = spot?.hero && spot.ready, top = orbit(-2.3 + t * .05, 330 - t * 14, 1.02);
  let pos = top, fov = 50, dissolve = 0;
  u.sweep.value = ease((t - .3) / (REVEAL * .4)) * 1.02; u.settle.value = ease((t - REVEAL * .4) / (REVEAL * .2)); u.pulse.value = t > 16 ? ((t - 16) % 7) / 2.5 * 2.8 - 1.4 : -9;
  if (!spot) return { pos: orbit(t * .05, 330, 1.02), look, fov, dissolve };
  const dive = ease((t - REVEAL * .42) / (REVEAL * .38));
  if (hero) {
    const out = ease((t - REVEAL - 9) / 3), up = ease((t - REVEAL * .52) / (REVEAL * .33)), turn = spot.face + Math.max(0, t - REVEAL * .8) * .07;   // look down at the street on the way in, then up as the photo appears
    const ahead = new THREE.Vector3(Math.cos(turn), Math.sin(turn), 0).multiplyScalar(30).add(spot.at).setZ(spot.at.z + 3 - 30 * (1 - up));
    const via = top.clone().lerp(spot.at, .55).setZ(spot.at.z + 60 * (1 - dive)), a = top.clone().lerp(via, dive), b = via.clone().lerp(spot.at, dive);
    pos = a.lerp(b, dive); look.lerpVectors(new THREE.Vector3(), ahead, ease((t - REVEAL * .45) / (REVEAL * .35))); fov = 50 + 12 * dive - 6 * ease((t - REVEAL) / 9);
    dissolve = ease((t - REVEAL * .55) / (REVEAL * .33)) * (1 - out);
    if (out > 0) { pos = pos.lerp(orbit(spot.face + Math.PI + (t - REVEAL - 9) * .05, 150, .62), out); look.lerp(new THREE.Vector3(), out); fov += (45 - fov) * out; }
  } else { pos = top.lerp(orbit(-2.3 + t * .05, 170, .72), dive); fov = 50 - 6 * dive; }   // no photo: settle into a slow orbit, high enough to clear tall buildings
  return { pos, look, fov, dissolve };
}

// How it's captured: a short walkthrough on the real street before the scan. A mapping car drives past the photo spot, its laser
// builds the points behind it, its cameras take 360 photos along the way, and then the whole block gets scanned.
const sunlight = new THREE.DirectionalLight(0xffffff, 2); sunlight.position.set(-30, -20, 60); scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x1a2230, 1.8), sunlight);
const car = new THREE.Group(), spin = new THREE.Group(), part = (geo, color, x, y, z, o = {}, to = car) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: .4, metalness: .3, ...o })); m.position.set(x, y, z); to.add(m); return m; };
part(new THREE.BoxGeometry(4.5, 1.85, .75), 0xaab5c1, 0, 0, .75); part(new THREE.BoxGeometry(2.5, 1.7, .62), 0x1d2836, -.25, 0, 1.43, { roughness: .1 });            // body and glass cabin
part(new THREE.BoxGeometry(2.5, 1.72, .06), 0xaab5c1, -.25, 0, 1.76);                                                                                                // roof
for (const x of [-1.45, 1.45]) for (const y of [-.93, .93]) part(new THREE.CylinderGeometry(.36, .36, .26, 24), 0x111418, x, y, .36, { roughness: .9 });                  // wheels
for (const y of [-.6, .6]) { part(new THREE.BoxGeometry(.08, .1, .1), 0xfff3d0, 2.26, y, .85, { emissive: 0xfff3d0, emissiveIntensity: .8 }); part(new THREE.BoxGeometry(.06, .1, .1), 0xff2030, -2.26, y, .85, { emissive: 0xff2030, emissiveIntensity: .8 }); }
// The sensor pod: two roof bars, a rounded dome like a hard hat, camera lenses around its rim, and a laser head spinning on top.
for (const x of [-.9, .4]) part(new THREE.BoxGeometry(.08, 1.6, .06), 0x2a2f36, x, 0, 1.82);
part(new THREE.SphereGeometry(.42, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.25, 1, .9), 0xc9d1da, -.25, 0, 1.86, { roughness: .25 });
part(new THREE.CylinderGeometry(.54, .54, .06, 32).rotateX(Math.PI / 2), 0xc9d1da, -.25, 0, 1.87);                                                                           // the brim
for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; part(new THREE.SphereGeometry(.06, 12, 8), 0x05080c, -.25 + Math.cos(a) * .48, Math.sin(a) * .39, 2.0, { roughness: .05, metalness: .9 }); }
spin.position.set(-.25, 0, 2.27); car.add(spin); part(new THREE.CylinderGeometry(.13, .13, .16, 24).rotateX(Math.PI / 2), 0x1b1f25, 0, 0, 0, {}, spin);
part(new THREE.BoxGeometry(.05, .2, .06), 0x3fd8ff, .12, 0, 0, { emissive: 0x3fd8ff, emissiveIntensity: 3 }, spin);
car.visible = false; scene.add(car);
const BEAMS = 48, beams = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(BEAMS * 6), 3)), new THREE.LineBasicMaterial({ color: 0xff3b6b, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }));
beams.frustumCulled = false; beams.visible = false; scene.add(beams);
// Photo spots: a small frame where each 360 photo was taken. It flashes as the car passes.
const frames = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: 'uniform float along,px;uniform vec2 carA,carD;varying float f;void main(){float d=along-dot(position.xy-carA,carD);f=step(0.,d)*(1.+exp(-d*.7)*4.);vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=f<=0.?0.:clamp((.7+exp(-d*.7)*2.)*px/-m.z,5.,36.);}',
  fragmentShader: 'varying float f;void main(){vec2 q=abs(gl_PointCoord-.5);float r=max(q.x,q.y);if(r>.5||(r<.38&&f<2.))discard;gl_FragColor=vec4(vec3(1.,.95,.8)*min(f,3.),1.);}' }));
frames.frustumCulled = false; frames.visible = false; scene.add(frames);
const BEATS = [[0, 'The car', 'A mapping car drives the street with a sensor pod on its roof.'],
  [4.5, 'LiDAR', 'A spinning laser fires pulses all around and times each echo. Every echo is one distance, and millions of them become 3D points.'],
  [11, '360° photos', 'Cameras on the pod take a photo in every direction every few metres. Faces and license plates are blurred.'],
  [17, 'Put together', 'Each photo knows exactly where it was taken, so it lines up with the points. That is how you can step inside the street.']];
function tour() {
  toured = touring = true; t0 = performance.now() / 1000; step(1); u.sweep.value = 0; u.settle.value = 0; u.drive.value = 1; car.visible = beams.visible = true; $('.skip').hidden = false; $('.caption').hidden = false;
  const d = new THREE.Vector2(Math.cos(spot.face), Math.sin(spot.face)); u.carD.value.copy(d); u.carA.value.set(spot.at.x, spot.at.y);
  frames.geometry = trail.geometry; say.textContent = 'First, how a street like this gets captured.';
}
function walk(t) {
  if (t > TOUR) { start(); return shoot(0); }
  const d = u.carD.value, s = -60 + 110 * ease(t / (TOUR - 4.5)) , g = spot.ground, x = spot.at.x + d.x * s, y = spot.at.y + d.y * s, z = g.height(x, y);
  u.along.value = s; car.position.set(x, y, z); car.rotation.z = Math.atan2(d.y, d.x); spin.rotation.z = t * 25; frames.visible = t > BEATS[2][0];
  const beat = BEATS.findLast(b => t >= b[0]) ?? BEATS[0]; $('.caption b').textContent = beat[1]; $('.caption span').textContent = beat[2];
  const head = new THREE.Vector3(-.25, 0, 2.27).applyEuler(car.rotation).add(car.position), p = beams.geometry.attributes.position, xyz = spot.xyz;   // laser beams to points near the car
  beams.visible = t > BEATS[1][0] && t < BEATS[3][0];
  for (let i = 0, n = 0; i < 900 && n < BEAMS; i++) { const k = (Math.random() * xyz.length / 3 | 0) * 3; if (Math.hypot(xyz[k] - x, xyz[k + 1] - y) > 30) continue; p.setXYZ(n * 2, head.x, head.y, head.z); p.setXYZ(n * 2 + 1, xyz[k], xyz[k + 1], xyz[k + 2]); n++; }
  p.needsUpdate = true;
  const side = new THREE.Vector3(-d.y, d.x, 0), at = car.position.clone(), lift = ease((t - BEATS[3][0]) / (TOUR - BEATS[3][0]));   // the camera: beside the car, pulling back for the LiDAR, then up and away
  const back = 9 + 22 * ease((t - 4) / 6) - 10 * ease((t - 11) / 3), high = 3 + 14 * ease((t - 4) / 6) - 8 * ease((t - 11) / 3);
  const near = at.clone().addScaledVector(side, back).addScaledVector(new THREE.Vector3(d.x, d.y, 0), -back * .6).setZ(z + high), pos = near.lerp(orbit(-2.3, 330, 1.02), lift);
  return { pos, look: at.setZ(z + 1).lerp(new THREE.Vector3(), lift), fov: 50, dissolve: 0 };
}

function fit() {
  const [w, h, k] = [innerWidth, innerHeight, Math.min(devicePixelRatio, 2)];
  renderer.setPixelRatio(k); renderer.setSize(w, h, false); composer.setPixelRatio(k); composer.setSize(w, h); camera.aspect = w / h;
}
addEventListener('resize', fit); fit();
renderer.setAnimationLoop(ms => {
  const t = ms / 1000 - t0, s = touring ? walk(t) : shoot(t); camera.position.copy(s.pos); camera.lookAt(s.look); camera.fov = s.fov; camera.updateProjectionMatrix();
  u.px.value = renderer.getDrawingBufferSize(new THREE.Vector2()).y / (2 * Math.tan(s.fov * Math.PI / 360)); u.focus.value = Math.max(70, s.pos.distanceTo(s.look));
  photo.position.copy(camera.position); photo.material.uniforms.dissolve.value = s.dissolve;   // the photo is a sky around the camera, so it looks right from anywhere
  photo.visible = s.dissolve > 0; u.fade.value = 1 - ease((s.dissolve - .6) / .4); bloom.strength = touring ? .3 : (.8 - .4 * u.settle.value) * (1 - s.dissolve);
  trail.material.opacity = (.55 + .45 * Math.sin(t * 4)) * u.settle.value * (1 - s.dissolve); sheet.position.set(.8, .6, 0).multiplyScalar((u.sweep.value * 2.8 - 1.4) * RADIUS).setZ(40);
  if (spot) {   // a caption for each part of the reveal
    const when = isNaN(new Date(spot.when)) ? '' : new Date(spot.when).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    $('.title small').textContent = touring ? 'How it\'s captured' : s.dissolve > .5 ? `Real street photo${when ? ', ' + when : ''}` : spot.hero && t > REVEAL * .42 ? 'Diving to street level' : `Laser scan: ${Math.round(spot.count * Math.min(1, u.sweep.value)).toLocaleString()} points`;
    if (!touring && s.dissolve > .5 && document.body.dataset.step === '2') { step(3); say.textContent = 'You are inside the real 360 photo of this street. Pick another spot to scan.'; }
  }
  composer.render();
});

// The picker: live scans grouped by city, with the named spots inside them.
const scans = (await fetch(`${API}/scans.json`).then(r => r.json()).catch(() => ({}))).scans ?? [{ city: 'Cambridge', state: 'Massachusetts', bounds: [-71.17, 42.34, -71.06, 42.41] }];
const inside = (b, lat, lon) => lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3], cities = new Map(), places = [];
for (const c of scans) cities.set(`${c.city}, ${c.state}`, [...(cities.get(`${c.city}, ${c.state}`) ?? []), c]);
for (const [city, list] of cities) {
  let here = SPOTS.filter(([name, lat, lon]) => list.some(c => inside(c.bounds, lat, lon)) && !places.some(p => p[0] === name));
  if (!here.length) { const b = list.reduce((a, c) => (c.photos ?? 0) > (a.photos ?? 0) ? c : a).bounds; here = [[list[0].city, (b[1] + b[3]) / 2, (b[0] + b[2]) / 2]]; }   // a new city: its middle
  places.push(...here); const group = Object.assign(document.createElement('div'), { className: 'city' }); group.append(Object.assign(document.createElement('b'), { textContent: city }));
  for (const [name, lat, lon] of here) group.append(Object.assign(document.createElement('button'), { type: 'button', textContent: name, onclick: () => go(name, lat, lon) }));
  $('.spots').append(group);
}
$('.replay').onclick = () => spot && start(); $('.how').onclick = () => spot?.hero && tour(); $('.skip').onclick = () => spot && start();
$('.link').onclick = () => navigator.clipboard.writeText(location.href).then(() => { say.textContent = 'Link copied. It opens this spot.'; });
// A link with ?at= opens that spot. Anywhere else opens the nearest spot in the list, and says so.
const asked = new URLSearchParams(location.search).get('at')?.split(',').map(Number), far = ([, a, b]) => Math.hypot(a - asked[0], (b - asked[1]) * .74) * 111e3;
if (asked?.length === 2 && asked.every(Number.isFinite)) {
  const near = places.reduce((a, p) => far(p) < far(a) ? p : a); go(...near);
  if (far(near) > 150) note = `No street photos at that link yet, so this is the nearest spot that has them. `;
} else go(...places[0]);
