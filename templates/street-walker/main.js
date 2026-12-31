// Walk a real street in 3D, then step into its 360 photos. Click inside a photo to pin what you see onto the LiDAR.
import { openStreet } from 'https://openstreet3d.org/lib/openstreet3d.js';

// CHANGE THIS: where to start (latitude, longitude), how many photos to show, and how tall the camera stood.
const START = [42.3655, -71.1037], PHOTOS = 80, CAMERA_HEIGHT = 2.4;   // Central Square, Cambridge, MA. Metres
// The API gives each photo's place and heading. Two honest approximations: the camera's height above the ground is not in it, so CAMERA_HEIGHT
// stands in, and the middle of each 360 photo is taken to face its heading. The 3D is the library's LiDAR at that spot: the scan's own
// LiDAR (/v1/lidar) is in 1 GB LAZ files that a page can't read in pieces yet, so this uses federal aerial LiDAR of the same street.

const API = 'https://openstreet3d.org/v1', canvas = document.querySelector('canvas'), say = document.querySelector('output'), card = document.querySelector('.card');
const near = (lat, lon) => fetch(`${API}/photos?at=${lat},${lon}&radius=500&limit=${PHOTOS}&camera=360`).then(r => r.json());
const byId = async id => { const r = await fetch(`${API}/photos/${id}`); return r.ok ? (await r.json()).photo : null; };
const step = (id, by) => id.replace(/\d+$/, n => +n + by);   // ids end in the frame number, so the next photo is that number plus one

let found = await near(...START);
if (!found.photos?.length) {   // nothing at START: jump into the middle of the first live scan, from /v1/scans.json
  const b = (await fetch(`${API}/scans.json`).then(r => r.json())).scans?.find(s => s.photos)?.bounds;
  if (b) found = await near((b[1] + b[3]) / 2, (b[0] + b[2]) / 2);
}
const photos = found.photos ?? [], first = photos[0];
const street = await openStreet(canvas, { at: `${first?.lat ?? START[0]},${first?.lon ?? START[1]}`, distance: 45, pitch: .42, size: .8, solid: false, onProgress: p => { say.textContent = `Loading the LiDAR, ${Math.round(p * 100)}%`; } });
const { THREE, scene, camera, controls, block } = street, grid = street.grid();
if (!first) {   // no photos here yet: say so plainly, over the 3D street
  card.hidden = false; card.querySelector('h2').textContent = /open yet/.test(found.note) ? 'Cambridge street photos switch on soon' : 'No street photos near here';
  card.querySelector('p').textContent = `${found.note ?? found.error?.message ?? ''} Reload this page once they're live. Until then, drag to look around the LiDAR.`;
  say.textContent = 'Waiting for photos.';
  throw Object.assign(Error('Waiting for photos.'), { quiet: true });
}

// Each photo is a glowing dot where the camera stood.
const place = p => { const [x, y] = block.toLocal(p.lon, p.lat); return new THREE.Vector3(x, y, grid.height(x, y) + CAMERA_HEIGHT); };
const glow = new THREE.MeshBasicMaterial({ color: 0x1f6bff, transparent: true, opacity: .9 }), dots = new THREE.Group(); scene.add(dots);
const mark = p => { const d = new THREE.Mesh(new THREE.SphereGeometry(.35, 20, 14), glow); d.position.copy(place(p)); d.userData.photo = p; dots.add(d); return d; };
photos.forEach(mark);

// The 360 photo, as a sphere around the camera that fades in. Its middle faces the photo's heading (degrees clockwise from north).
const loader = new THREE.TextureLoader().setCrossOrigin('anonymous');
const sphere = new THREE.Mesh(new THREE.SphereGeometry(40, 64, 32), new THREE.MeshBasicMaterial({ side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false, depthTest: false }));
sphere.scale.x = -1; sphere.rotation.order = 'ZXY'; sphere.renderOrder = 5; scene.add(sphere);
const pins = new THREE.Group(), rows = [['photo_id', 'label', 'lat', 'lon', 'height_above_ground_m']]; scene.add(pins);

let here = null, fade = 0, fly = null;
async function enter(p) {
  here = p; card.hidden = true; const at = place(p); fly = { from: camera.position.clone(), to: at, t: 0 };
  const tex = await loader.loadAsync(p.files['4k'] ?? p.files['1080'] ?? Object.values(p.files)[0]); tex.colorSpace = THREE.SRGBColorSpace;
  if (here !== p) return; sphere.material.map?.dispose(); sphere.material.map = tex; sphere.material.needsUpdate = true;
  sphere.position.copy(at); sphere.rotation.set(Math.PI / 2, 0, Math.PI / 2 - (p.heading ?? 0) * Math.PI / 180 + Math.PI);
  say.textContent = `${p.taken.slice(0, 10)}. Drag to look around, click a sign to pin it.`;
}
function leave() { here = null; controls.minDistance = 4; controls.target.set(camera.position.x, camera.position.y + 20, grid.height(0, 0)); say.textContent = 'Click a blue dot to step into its photo.'; }

const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
street.onClick((point, e) => {
  if (here && fade > .9) {   // inside a photo: the LiDAR point along this line of sight is the thing you clicked
    const label = prompt('What is it?', 'stop sign'); if (!label) return;
    const pin = new THREE.Mesh(new THREE.SphereGeometry(.18, 16, 12), new THREE.MeshBasicMaterial({ color: 0xf0392b, depthTest: false })); pin.position.copy(point); pin.renderOrder = 9; pins.add(pin);
    const [lon, lat] = block.toLonLat(point.x, point.y); rows.push([here.id, label, lat.toFixed(7), lon.toFixed(7), (point.z - grid.height(point.x, point.y)).toFixed(2)]);
    return say.innerHTML = `${rows.length - 1} pinned. <a href="${URL.createObjectURL(new Blob([rows.map(r => r.join(',')).join('\n')], { type: 'text/csv' }))}" download="pins.csv">Download the CSV</a>`;
  }
  const r = canvas.getBoundingClientRect(); mouse.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(mouse, camera);
  const hit = ray.intersectObjects(dots.children)[0]; if (hit) enter(hit.object.userData.photo);
});
addEventListener('keydown', async e => {
  if (e.key === 'Escape') return leave();
  const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!by || !here) return;
  const next = photos.find(p => p.id === step(here.id, by)) ?? await byId(step(here.id, by));
  if (next) { if (!photos.includes(next)) { photos.push(next); mark(next); } enter(next); } else say.textContent = 'End of this drive. Press Esc to step out.';
});

street.onFrame(dt => {
  if (fly && fly.t < 1) {   // glide to the photo, then look out from where the camera stood
    fly.t = Math.min(1, fly.t + dt * .8); const k = fly.t * fly.t * (3 - 2 * fly.t);
    camera.position.lerpVectors(fly.from, fly.to, k); controls.minDistance = .01;
    const ahead = new THREE.Vector3(Math.sin((here?.heading ?? 0) * Math.PI / 180), Math.cos((here?.heading ?? 0) * Math.PI / 180), 0).multiplyScalar(.1);
    controls.target.copy(camera.position).add(ahead);
  }
  fade += ((here && fly?.t >= 1 && sphere.material.map ? 1 : 0) - fade) * Math.min(1, dt * 3); sphere.material.opacity = fade; sphere.visible = fade > .01; dots.visible = fade < .5;
});
say.textContent = `${found.found} photos near here. Click a blue dot to step into its photo.`;
