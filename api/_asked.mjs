// Which places people look up, so the most wanted ones can be added first.
// Kept: street name, city, state, a location rounded to about 1 km, and which tool asked. Never the house number or who asked.
import { createRequire } from 'node:module'; import { randomUUID } from 'node:crypto';
const need = createRequire(import.meta.url), index = need('../index.json'), at = need('../site/coordinates.json');
const cities = index.cities.filter(c => c.status !== 'coming_soon').map(c => ({ id: c.id, name: c.name, lon: at[c.id][0], lat: at[c.id][1] }));
export const slug = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const km = (c, lat, lon) => Math.hypot((c.lon - lon) * 111.32 * Math.cos(lat * Math.PI / 180), (c.lat - lat) * 110.54);
// A place counts as supported by name, or when it is within 12 km of a supported city, so Astoria counts as New York.
export const supported = ({ city, state, lat, lon }) => cities.some(c => c.id === `${slug(state)}/${slug(city)}` || (Number.isFinite(lat) && km(c, lat, lon) < 12));
export const listed = name => cities.find(c => c.id.split('/')[1] === slug(name) || slug(c.name) === slug(name));
export const via = req => { const h = req.headers, ua = String(h['user-agent'] ?? ''); return h['x-via'] === 'mcp' ? 'mcp' : /openstreet3d-python/.test(ua) ? 'python' : /openstreet3d\.org/.test(h.referer ?? '') ? 'site' : /mozilla/i.test(ua) ? 'browser' : 'api'; };
// The whole record is in the file name, so a listing is a report. See site/asked.mjs.
export async function asked(tool, { city, state, street, lat, lon, text }) {
  const known = city ? supported({ city, state, lat, lon }) : false, spot = Number.isFinite(lat) ? `${lat.toFixed(2)},${lon.toFixed(2)}` : '-';
  const place = city ? [slug(state) || '-', slug(city) || '-', slug(street) || '-'] : ['-', '-', slug(String(text ?? '').replace(/\d+/g, ' ')) || '-'];
  const name = ['asked', new Date().toISOString().slice(0, 10), city ? known ? 'supported' : 'new' : 'no-match', ...place, spot, tool, randomUUID().slice(0, 8)].join('/');
  try { const { put } = await import('@vercel/blob'); await put(name, '1', { access: 'private', contentType: 'text/plain', abortSignal: AbortSignal.timeout(1500) }); }
  catch (e) { console.log('asked', name, e.message); }                     // a lookup never fails because the count did
}
