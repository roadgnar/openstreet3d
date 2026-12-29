// Answers for /v1/cities/... when there is no file there: says what to do next and notes which city was wanted.
import { asked, listed, slug, via } from './_asked.mjs';
export default async function city(req, res) {
  const parts = String(new URL(req.url, 'http://x').searchParams.get('path') || '').split('/').filter(Boolean), st = /^[a-z]{2}$/i.test(parts[0] ?? '') && parts.length > 1 ? parts.shift() : '';
  const want = slug((parts[0] ?? '').replace(/\.(geo)?json$/, '')), c = listed(want), name = c?.name ?? want.replace(/-/g, ' ');
  if (want && want !== 'somerville') await asked(via(req), { city: c?.name ?? want, state: st || c?.id.slice(0, 2) });
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.statusCode = 404;
  res.end(JSON.stringify({ error: { code: 'no_layers', message: want === 'somerville' ? 'No layer by that name. See https://openstreet3d.org/v1/cities/somerville.json' : `No data layers here for ${name || 'that city'}. Its streets still open in 3D: find an address with /v1/find.json, then pass the location to any example. Cities with layers have a "layers" link in /v1/cities.json` } }));
}
