// Play a real drive back like a dashcam: your commute at 10x, without the commute. Click the map to start somewhere else.
import * as L from 'https://unpkg.com/leaflet@1.9.4/dist/leaflet-src.esm.js';

// CHANGE THIS: where to start, how many photos a second, and what the passenger says.
const START = [42.3655, -71.1037], FPS = 4;   // Central Square, Cambridge, MA
const CHATTER = ['Are we there yet?', 'Nobody honked. Suspicious.', 'This is a real street. Wave.', 'Faces and plates blurred. Your secrets are safe.', 'Recalculating...', 'Who designed this intersection?'];

const API = 'https://openstreet3d.org/v1', say = document.querySelector('output'), img = document.querySelector('img');
const picture = p => p.files['1080'] ?? p.files.small ?? Object.values(p.files)[0];
const byId = async id => { const r = await fetch(`${API}/photos/${id}`); return r.ok ? (await r.json()).photo : null; };
const step = (id, by) => id.replace(/\d+$/, n => +n + by);

const map = L.map('map').setView(START, 17);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
const dot = L.circleMarker(START, { radius: 8, color: '#1769ff', fillOpacity: .8 }).addTo(map), trail = L.polyline([], { color: '#1769ff' }).addTo(map);

let photo = null, next = null, playing = true, frames = 0, run = 0;
say.insertAdjacentHTML('afterend', '<div style="font-size:13px;color:#555">Space to pause. Click the map to start somewhere else.</div>');

function show(p) {
  photo = p; img.src = picture(p); dot.setLatLng([p.lat, p.lon]); trail.addLatLng([p.lat, p.lon]); map.panTo([p.lat, p.lon], { animate: false });
  frames++;
  say.textContent = `${playing ? 'Playing' : 'Paused'}. ${p.taken.slice(11, 19)} UTC. ${CHATTER[Math.floor(frames / (FPS * 5)) % CHATTER.length]}`;
}

// Fetch the next photo while this one shows, so playback stays smooth.
async function play(id, mine) {
  while (mine === run) {
    if (!playing) { await new Promise(r => setTimeout(r, 200)); continue; }
    const [p] = await Promise.all([next ?? byId(step(id, 1)), new Promise(r => setTimeout(r, 1000 / FPS))]);
    if (mine !== run) return;
    if (!p) return say.textContent = 'End of the drive. The van went home. Click the map for another.';
    show(p); id = p.id; next = byId(step(id, 1));
  }
}

async function start(lat, lon) {
  const mine = ++run; next = null; trail.setLatLngs([]);
  const found = await fetch(`${API}/photos?at=${lat.toFixed(6)},${lon.toFixed(6)}&radius=500&limit=1&camera=front`).then(r => r.json());
  if (found.error) return say.textContent = found.error.message;
  if (!found.photos?.length) return say.textContent = `${found.note ?? 'No photos here.'} ${/open yet/.test(found.note) ? 'They are on the way. Check back soon.' : 'Click somewhere else on the map.'}`;
  show(found.photos[0]); play(found.photos[0].id, mine);
}
map.on('click', e => start(e.latlng.lat, e.latlng.lng));
addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); playing = !playing; if (photo) show(photo); } });
start(...START);
