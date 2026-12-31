// Pin every sign on a real street (or every pothole you are mad about), then download a CSV for your city.
import * as L from 'https://unpkg.com/leaflet@1.9.4/dist/leaflet-src.esm.js';

// CHANGE THIS: where to start, the first label, and the columns of the CSV.
const START = [42.3655, -71.1037], FIRST_LABEL = 'stop sign';   // Central Square, Cambridge, MA
const row = pin => [pin.photo.id, pin.label, pin.x.toFixed(4), pin.y.toFixed(4), pin.photo.lat, pin.photo.lon, pin.photo.heading ?? '', pin.photo.taken];
const HEADER = ['photo_id', 'label', 'x', 'y', 'photo_lat', 'photo_lon', 'photo_heading', 'taken'];   // x and y: 0 to 1 across and down the photo

const API = 'https://openstreet3d.org/v1', say = document.querySelector('output'), img = document.querySelector('img'), pic = document.querySelector('.pic');
const picture = p => p.files['1080'] ?? p.files.small ?? Object.values(p.files)[0];
const byId = async id => { const r = await fetch(`${API}/photos/${id}`); return r.ok ? (await r.json()).photo : null; };
const step = (id, by) => id.replace(/\d+$/, n => Math.max(1, +n + by));

const map = L.map('map').setView(START, 17);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
const dot = L.circleMarker(START, { radius: 8, color: '#1769ff', fillOpacity: .8 }).addTo(map), marks = L.layerGroup().addTo(map);

say.insertAdjacentHTML('afterend', '<div><button id="csv">Download CSV</button></div>');
let photo = null, label = FIRST_LABEL;
const pins = [];

function show(p) {
  photo = p; img.src = picture(p); dot.setLatLng([p.lat, p.lon]); map.panTo([p.lat, p.lon]);
  pic.querySelectorAll('.pin').forEach(el => el.remove());
  for (const pin of pins.filter(q => q.photo.id === p.id)) draw(pin);
  say.textContent = `${pins.length} pinned so far. Click the photo to pin something. Arrows for the next photo, or click the map.`;
}
function draw(pin) { pic.insertAdjacentHTML('beforeend', `<div class="pin" style="left:${pin.x * 100}%;top:${pin.y * 100}%"><span></span></div>`); pic.lastElementChild.firstChild.textContent = pin.label; }

pic.addEventListener('click', e => {
  if (!photo || e.target !== img) return;
  const r = img.getBoundingClientRect(), name = prompt('What is it?', label);
  if (!name) return;
  label = name;
  const pin = { photo, label, x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  pins.push(pin); draw(pin); L.circleMarker([photo.lat, photo.lon], { radius: 4, color: '#ff3b1f' }).addTo(marks);
  say.textContent = `${pins.length} pinned. ${pins.length >= 10 ? 'You are now legally a surveyor (you are not).' : 'Keep going.'}`;
});

document.querySelector('#csv').onclick = () => {
  const csv = [HEADER, ...pins.map(row)].map(r => r.map(v => `"${String(v).replaceAll('"', '""')}"`).join(',')).join('\n');
  Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: 'pins.csv' }).click();
};

async function look(lat, lon) {
  const found = await fetch(`${API}/photos?at=${lat.toFixed(6)},${lon.toFixed(6)}&radius=500&limit=1&camera=front`).then(r => r.json());
  if (found.error) return say.textContent = found.error.message;
  if (!found.photos?.length) return say.textContent = `${found.note ?? 'No photos here.'} ${/open yet/.test(found.note) ? 'They are on the way. Check back soon.' : 'Click somewhere else on the map.'}`;
  show(found.photos[0]);
}
map.on('click', e => look(e.latlng.lat, e.latlng.lng));
addEventListener('keydown', async e => {
  const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!by || !photo) return;
  const next = await byId(step(photo.id, by));
  if (next) show(next); else say.textContent = 'No more photos this way. Click the map to jump.';
});
look(...START);
