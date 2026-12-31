// Click the map to see the real street there, then walk it with the arrow keys. Faces and plates are blurred: no drama.
import * as L from 'https://unpkg.com/leaflet@1.9.4/dist/leaflet-src.esm.js';

// CHANGE THIS: where the map starts, which camera (front, rear or 360), and what to say about each photo.
const START = [42.3655, -71.1037], CAMERA = 'front';   // Central Square, Cambridge, MA
const caption = p => `${p.taken.slice(0, 10)}, facing ${compass(p.heading)}, ${p.meters_away ?? 0} m from your click. Left and right arrows walk the street.`;

const API = 'https://openstreet3d.org/v1', say = document.querySelector('output'), img = document.querySelector('img');
const compass = deg => deg == null ? 'somewhere' : ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][Math.round(deg / 45) % 8];
const picture = p => p.files['1080'] ?? p.files.small ?? Object.values(p.files)[0];

// The nearest photo to a spot, up to 500 m away. The answer has a "note" when there is none.
const nearest = (lat, lon) => fetch(`${API}/photos?at=${lat.toFixed(6)},${lon.toFixed(6)}&radius=500&limit=1&camera=${CAMERA}`).then(r => r.json());
// One photo by id. Ids end in the frame number, so the next photo on the drive is that number plus one.
const byId = async id => { const r = await fetch(`${API}/photos/${id}`); return r.ok ? (await r.json()).photo : null; };
const step = (id, by) => id.replace(/\d+$/, n => Math.max(1, +n + by));

const map = L.map('map').setView(START, 17);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
const dot = L.circleMarker(START, { radius: 8, color: '#1769ff', fillOpacity: .8 }).addTo(map);

let photo = null;
function show(p) {
  photo = p; img.src = picture(p); dot.setLatLng([p.lat, p.lon]);
  if (!map.getBounds().contains([p.lat, p.lon])) map.panTo([p.lat, p.lon]);
  say.textContent = caption(p);
}

async function look(lat, lon) {
  say.textContent = 'Looking for a photo';
  const found = await nearest(lat, lon);
  if (found.error) return say.textContent = found.error.message;
  if (!found.photos?.length) return say.textContent = `${found.note ?? 'No photos here.'} ${/open yet/.test(found.note) ? 'They are on the way. Check back soon.' : 'Click somewhere else on the map.'}`;
  show(found.photos[0]);
}

map.on('click', e => look(e.latlng.lat, e.latlng.lng));
addEventListener('keydown', async e => {
  const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!by || !photo) return;
  const next = await byId(step(photo.id, by));
  if (next) show(next); else say.textContent = 'End of the road. Literally. Click the map to jump somewhere else.';
});
look(...START);
