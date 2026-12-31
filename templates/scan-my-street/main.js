// Scan my street: pick a spot and watch it get scanned. The LiDAR falls into place, the camera dives to the street and the real
// 360 photo dissolves in. Record it as a 9:16 video to post, or copy a link to the spot. Nothing leaves your browser.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { loadBlock } from 'https://openstreet3d.org/lib/openstreet3d.js';

// CHANGE THIS: the spots to offer, where the LiDAR comes from, how wide a circle to scan (metres) and how long the reveal takes (seconds).
const SPOTS = [['Harvard Square', 42.37335, -71.11895], ['Kendall Square', 42.36255, -71.0864], ['Central Square', 42.3653, -71.1037]];
const LIDAR = (lat, lon) => `${lat},${lon}`;   // federal aerial LiDAR, colored from aerial photos. When Cyvl's scan LiDAR streams to pages, point this at it
const TRUE_COLOR = false;                      // true: points settle into their measured color, when the LiDAR has one. Cyvl's scan LiDAR has none yet
const RADIUS = 120, REVEAL = 8, LAND = 12;     // LAND: how high above the street the dive ends, in metres. The photo is drawn around the camera, so it looks right from there
const API = 'https://openstreet3d.org/v1', $ = s => document.querySelector(s), canvas = $('canvas'), say = $('output');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); renderer.outputColorSpace = THREE.LinearSRGBColorSpace;   // colors stay as measured
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .5, 5000), NIGHT = new THREE.Color(0x02050b); camera.up.set(0, 0, 1); scene.background = NIGHT;
const composer = new EffectComposer(renderer), bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .8, .5, .72);
composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom);

// The points. Each one waits for the scan line, falls into place glowing in a color for its height, then calms down. The 360 photo brings the real color.
const u = { sweep: { value: 0 }, settle: { value: 0 }, fade: { value: 1 }, pulse: { value: -9 }, px: { value: 1 }, focus: { value: 300 }, R: { value: RADIUS } };
const ramp = 'vec3 ramp(float h){h=clamp(h,0.,1.);return h<.4?mix(vec3(.05,.15,1.),vec3(0.,.95,1.),h/.4):h<.75?mix(vec3(0.,.95,1.),vec3(1.,.2,.85),(h-.4)/.35):mix(vec3(1.,.2,.85),vec3(1.,.85,.35),(h-.75)/.25);}';
const points = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: u, transparent: true,
  vertexShader: `attribute vec3 tint;uniform float sweep,settle,fade,pulse,px,focus,R;varying vec3 c;varying float a;${ramp}
    void main(){float r=fract(sin(float(gl_VertexID)*12.9898)*43758.55),s=dot(position.xy,vec2(.8,.6))/R,front=mix(-1.4,1.4,sweep);
      float k=clamp((front-s)*5.-r*1.2,0.,1.),edge=exp(-abs(front-s)*16.)+exp(-abs(pulse-s)*12.)*.8;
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

// Where Cyvl's car took 360 photos: a trail of light. The nearest one becomes a sphere around the camera.
const trail = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: 0xbff4ff, size: 7, sizeAttenuation: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
const photo = new THREE.Mesh(new THREE.SphereGeometry(60, 96, 48), new THREE.ShaderMaterial({ uniforms: { map: { value: null }, dissolve: { value: 0 } }, side: THREE.BackSide, depthTest: false, transparent: true,
  vertexShader: 'varying vec2 v;varying vec3 w;void main(){v=uv;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D map;uniform float dissolve;varying vec2 v;varying vec3 w;float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
    float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+1.),f.x),f.y),f.z);}
    void main(){float e=dissolve*1.3-.15-n(w*.09)*.7-n(w*.3)*.3;if(e<0.)discard;gl_FragColor=vec4(texture2D(map,v).rgb+vec3(.2,.85,1.)*smoothstep(.07,0.,e)*1.6,1.);}` }));
photo.scale.x = -1; photo.rotation.order = 'ZXY'; photo.renderOrder = 5; scene.add(trail, photo);

let spot = null, t0 = 0, recording = null, ticket = 0;
const ease = x => (x = Math.min(1, Math.max(0, x)), x * x * (3 - 2 * x)), orbit = (yaw, dist, pitch, at = new THREE.Vector3()) => new THREE.Vector3(Math.cos(yaw), Math.sin(yaw), 0).multiplyScalar(dist * Math.cos(pitch)).add(at).setZ(at.z + dist * Math.sin(pitch));

async function go(name, lat, lon) {
  const me = ++ticket; history.replaceState(null, '', `?at=${lat.toFixed(5)},${lon.toFixed(5)}&name=${encodeURIComponent(name)}`); spot = null;
  $('.title h1').textContent = name; $('.title p').textContent = `${lat.toFixed(5)}° N, ${Math.abs(lon).toFixed(5)}° W`; $('.title small').textContent = 'Downloading LiDAR'; t0 = performance.now() / 1000; u.sweep.value = 0;
  const shots = fetch(`${API}/photos?at=${lat},${lon}&radius=${RADIUS}&limit=200&camera=360`).then(r => r.json()).catch(() => ({}));
  const block = await loadBlock(LIDAR(lat, lon), { radius: RADIUS, onProgress: p => { say.textContent = `Downloading the LiDAR, ${Math.round(p * 100)}%`; } });
  if (me !== ticket) return;
  const g = points.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(block.xyz, 3)).setAttribute('tint', new THREE.BufferAttribute(block.rgb, 3, true));
  if (TRUE_COLOR) block.color.then(() => { g.attributes.tint.needsUpdate = true; });
  const ground = block.grid(), list = (await shots).photos ?? [], hero = list[0];
  trail.geometry = new THREE.BufferGeometry().setFromPoints(list.map(p => { const [x, y] = block.toLocal(p.lon, p.lat); return new THREE.Vector3(x, y, ground.height(x, y) + .6); }));
  spot = { name, lat, lon, count: block.count, when: hero?.taken ?? block.info.captured, hero, ready: false };
  if (hero) {
    const [x, y] = block.toLocal(hero.lon, hero.lat); spot.face = (90 - hero.heading) * Math.PI / 180;
    spot.at = new THREE.Vector3(x, y, ground.height(x, y) + LAND);
    const img = await fetch(hero.files.full).then(r => r.blob()).then(b => createImageBitmap(b, { resizeWidth: Math.min(8192, renderer.capabilities.maxTextureSize), imageOrientation: 'flipY' }));
    const tex = new THREE.Texture(img); tex.flipY = false; tex.anisotropy = 8; tex.needsUpdate = true; photo.material.uniforms.map.value = tex;
    photo.rotation.set(Math.PI / 2, 0, Math.PI / 2 - hero.heading * Math.PI / 180 + Math.PI); spot.ready = true;
  }
  if (me === ticket) start();
}
function start() { t0 = performance.now() / 1000; say.textContent = spot.hero ? 'Scanning. Then down to the street, into the real photo.' : 'Scanning. No street photos here yet, so this is the LiDAR alone.'; }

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

function fit() {
  const [w, h, k] = recording ? [1080, 1920, 1] : [innerWidth, innerHeight, Math.min(devicePixelRatio, 2)];
  renderer.setPixelRatio(k); renderer.setSize(w, h, false); composer.setPixelRatio(k); composer.setSize(w, h); camera.aspect = w / h; canvas.classList.toggle('rec', !!recording);
}
addEventListener('resize', fit); fit();
renderer.setAnimationLoop(ms => {
  const t = ms / 1000 - t0, s = shoot(t); camera.position.copy(s.pos); camera.lookAt(s.look); camera.fov = s.fov; camera.updateProjectionMatrix();
  u.px.value = renderer.getDrawingBufferSize(new THREE.Vector2()).y / (2 * Math.tan(s.fov * Math.PI / 360)); u.focus.value = Math.max(70, s.pos.distanceTo(s.look));
  photo.position.copy(camera.position); photo.material.uniforms.dissolve.value = s.dissolve;   // the photo is a sky around the camera, so it looks right from anywhere
  photo.visible = s.dissolve > 0; u.fade.value = 1 - ease((s.dissolve - .6) / .4); bloom.strength = (.8 - .4 * u.settle.value) * (1 - s.dissolve);
  trail.material.opacity = (.55 + .45 * Math.sin(t * 4)) * u.settle.value * (1 - s.dissolve); sheet.position.set(.8, .6, 0).multiplyScalar((u.sweep.value * 2.8 - 1.4) * RADIUS).setZ(40);
  if (spot) { $('.title small').textContent = u.settle.value < 1 ? `Scanning ${Math.round(spot.count * Math.min(1, u.sweep.value)).toLocaleString()} points` : `${(spot.count / 1e6).toFixed(1)}M points, ${isNaN(new Date(spot.when)) ? 'aerial LiDAR' : 'scanned ' + new Date(spot.when).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`; }
  composer.render();
  if (recording) recording(t);
});

// Recording: the same reveal, drawn into a 1080 x 1920 frame with the place and a small watermark, saved as a video file on your device.
async function record() {
  if (!spot || recording) return;
  const out = Object.assign(document.createElement('canvas'), { width: 1080, height: 1920 }), g = out.getContext('2d'), parts = [];
  const type = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m));
  const rec = new MediaRecorder(out.captureStream(30), { mimeType: type, videoBitsPerSecond: 14e6 }); rec.ondataavailable = e => parts.push(e.data);
  recording = t => {
    g.drawImage(canvas, 0, 0, 1080, 1920); const shade = g.createLinearGradient(0, 1440, 0, 1920); shade.addColorStop(0, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,.7)'); g.fillStyle = shade; g.fillRect(0, 1440, 1080, 480); g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
    g.font = '700 84px Inter, system-ui, sans-serif'; g.fillText(spot.name, 72, 1700); g.font = '500 38px Inter, system-ui, sans-serif'; g.fillStyle = '#9fdcff'; g.fillText($('.title small').textContent, 72, 1766);
    g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '600 34px Inter, system-ui, sans-serif'; g.fillText('openstreet3d.org', 72, 1840);
    if (t > REVEAL + 6) { recording = null; rec.stop(); fit(); }
  };
  fit(); rec.start(); start(); say.textContent = 'Recording. Keep this tab in front.';
  await new Promise(r => { rec.onstop = r; });
  const file = new File(parts, `${spot.name.replace(/\W+/g, '-').toLowerCase()}-scan.${type.includes('mp4') ? 'mp4' : 'webm'}`, { type });
  if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: spot.name }).catch(() => {});
  else Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name }).click();
  say.textContent = `Saved ${file.name}. Post it!`;
}

for (const [name, lat, lon] of SPOTS) $('.spots').append(Object.assign(document.createElement('button'), { type: 'button', textContent: name, onclick: () => go(name, lat, lon) }));
$('.replay').onclick = () => spot && start(); $('.record').onclick = record;
$('.link').onclick = () => navigator.clipboard.writeText(location.href).then(() => { say.textContent = 'Link copied. It opens this spot.'; });
$('form').onsubmit = async e => {
  e.preventDefault(); const q = e.target.q.value.trim(); if (!q) return; say.textContent = `Finding ${q}`;
  const r = (await fetch(`${API}/find.json?q=${encodeURIComponent(q)}`).then(r => r.json())).results?.[0];
  if (!r) return say.textContent = `Couldn't find ${q}. Try a street address with the city and state.`;
  say.textContent = r.scans?.length ? 'Cyvl has street photos here.' : 'No street photos here yet: LiDAR only.'; go(q, r.lat, r.lon);
};
const asked = new URLSearchParams(location.search), at = asked.get('at')?.split(',').map(Number);
at?.length === 2 && at.every(Number.isFinite) ? go(asked.get('name') || 'My street', ...at) : go(...SPOTS[0]);
