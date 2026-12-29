// GET /v1/find.json?q=416 Broadway, Nashville TN  ->  where that address is.
import { lookup, NO_MATCH } from './_find.mjs'; import { asked, via } from './_asked.mjs';
export default async function find(req, res) {
  const q = String(new URL(req.url, 'http://x').searchParams.get('q') || '').trim().slice(0, 160);
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const send = (code, body, keep = 0) => { res.setHeader('Cache-Control', keep ? `public, max-age=0, s-maxage=${keep}` : 'no-store'); res.statusCode = code; res.end(JSON.stringify(body)); };
  if (q.length < 5) return send(400, { error: { code: 'missing_address', message: 'Add an address, like /v1/find.json?q=416 Broadway, Nashville TN' } });
  let hits; try { hits = await lookup(q); } catch { return send(502, { error: { code: 'search_down', message: 'The address search is not answering. Try again in a minute, or use coordinates.' } }); }
  await asked(via(req), hits.length ? { ...hits[0].hit, street: hits[0].street } : { text: q });
  if (!hits.length) return send(404, { error: { code: 'not_found', message: NO_MATCH } });
  send(200, { query: q, results: hits.map(h => h.hit), source: 'US Census Bureau' }, 60);
}
