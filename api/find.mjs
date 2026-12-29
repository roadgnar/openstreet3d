// GET /v1/find.json?q=416 Broadway, Nashville TN  ->  where that address is.
// The answer comes from the US Census Bureau's public address search. Nothing is stored.
export default async function find(req, res) {
  const q = String(new URL(req.url, 'http://x').searchParams.get('q') || '').trim().slice(0, 160);
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const send = (code, body, keep = 0) => { res.setHeader('Cache-Control', keep ? `public, s-maxage=${keep}` : 'no-store'); res.statusCode = code; res.end(JSON.stringify(body)); };
  if (q.length < 5) return send(400, { error: { code: 'missing_address', message: 'Add an address, like /v1/find.json?q=416 Broadway, Nashville TN' } });
  try {
    const u = `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?benchmark=Public_AR_Current&format=json&address=${encodeURIComponent(q)}`;
    const r = await fetch(u, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw Error(r.status);
    const hits = (await r.json()).result.addressMatches.slice(0, 5).map(m => ({ address: m.matchedAddress, lat: +m.coordinates.y.toFixed(6), lon: +m.coordinates.x.toFixed(6), at: `${m.coordinates.y.toFixed(5)},${m.coordinates.x.toFixed(5)}` }));
    if (!hits.length) return send(404, { error: { code: 'not_found', message: 'No match. Use a street number, a street, a city and a state.' } }, 3600);
    send(200, { query: q, results: hits, source: 'US Census Bureau' }, 604800);
  } catch { send(502, { error: { code: 'search_down', message: 'The address search is not answering. Try again in a minute, or use coordinates.' } }); }
}
