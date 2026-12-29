// POST /mcp  ->  the public data for coding agents, over the Model Context Protocol. No key needed.
import { lookup, NO_MATCH } from './_find.mjs'; import { asked } from './_asked.mjs';
const SITE = process.env.MCP_DATA || 'https://openstreet3d.org', VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'];
const text = { type: 'string' }, number = { type: 'number' };
const tool = (name, description, properties = {}, required = []) => ({ name, description, inputSchema: { type: 'object', properties, required }, annotations: { readOnlyHint: true, openWorldHint: false } });
const TOOLS = [
  tool('find_address', 'Turn a US street address into latitude and longitude. Pass "at" from the answer to openStreet or an example.', { address: { ...text, description: '416 Broadway, Nashville TN' } }, ['address']),
  tool('list_cities', 'Cities in OpenStreet3D and whether each is supported. A city with a "layers" link also has city data. Streets in any US city open in 3D.', { state: { ...text, description: 'Full state name, such as Texas' }, supported: { type: 'boolean' } }),
  tool('list_streets', 'Streets that are ready to open in 3D, with scan date, source, license and file links.'),
  tool('list_layers', 'Data layers in a city, such as signs, ramps and pavement, with counts.', { city: { ...text, description: 'somerville' } }, ['city']),
  tool('get_layer', 'Items from one city layer as GeoJSON. Give lat and lon to get the nearest first.', { city: text, layer: { ...text, description: 'signs, ramps, pavement, trees and more. See list_layers.' }, lat: number, lon: number, radius: { ...number, description: 'Metres around lat and lon. Default 200' }, limit: { ...number, description: '1 to 200. Default 50' } }, ['city', 'layer']),
  tool('get_example', 'Working example code to start from. Leave out the name to see every example.', { name: { ...text, description: 'robot, flood, section, look and more' } }),
];
class Say extends Error {}
const get = async (path, as = 'json') => {
  const r = await fetch(SITE + path, { headers: { 'x-via': 'mcp' }, signal: AbortSignal.timeout(9000) });
  if (r.ok) return r[as]();
  if (path.startsWith('/v1/cities/') && r.status === 404) throw new Say((await r.json().catch(() => null))?.error?.message ?? 'No data layers for that city.');
  throw new Say(r.status === 404 ? 'Nothing by that name.' : 'The data is not answering. Try again in a minute.');
};
const slug = s => { const v = String(s ?? '').trim().toLowerCase().replace(/\s+/g, '-'); if (!/^[a-z0-9-]{1,60}$/.test(v)) throw new Say('Use a plain name with letters, numbers and hyphens.'); return v; };
const spots = g => g.type === 'Point' ? [g.coordinates] : g.coordinates.flat(g.type === 'LineString' ? 0 : g.type.startsWith('Multi') && g.type !== 'MultiLineString' && g.type !== 'MultiPoint' ? 2 : g.type === 'MultiPoint' ? 0 : 1);
const run = {
  async find_address(a) {
    const q = String(a.address ?? '').trim().slice(0, 160); if (q.length < 5) throw new Say('Pass a full address, like 416 Broadway, Nashville TN.');
    let hits; try { hits = await lookup(q); } catch { throw new Say('The address search is not answering. Try again in a minute, or use coordinates.'); }
    await asked('mcp', hits.length ? { ...hits[0].hit, street: hits[0].street } : { text: q });
    if (!hits.length) throw new Say(NO_MATCH);
    return { query: q, results: hits.map(h => h.hit), source: 'US Census Bureau' };
  },
  async list_cities(a) { const all = (await get('/v1/cities.json')).cities, q = String(a.state ?? '').trim().toLowerCase(); return all.filter(c => (!q || c.state.toLowerCase() === q || c.id.startsWith(q + '/')) && (typeof a.supported !== 'boolean' || c.supported === a.supported)); },
  async list_streets() { const [full, lidar] = await Promise.all([get('/v1/models.json'), get('/v1/blocks.json')]); return { full_3d: full.models, lidar: lidar.blocks, note: 'full_3d streets open with /lib/model.js. Any other US street opens as LiDAR: pass "latitude,longitude" to /lib/openstreet3d.js.' }; },
  list_layers: a => get(`/v1/cities/${slug(a.city)}.json`),
  async get_layer(a) {
    const all = (await get(`/v1/cities/${slug(a.city)}/${slug(a.layer)}.geojson`)).features;
    const limit = Math.min(200, Math.max(1, Math.round(+a.limit || 50))), near = Number.isFinite(a.lat) && Number.isFinite(a.lon), kx = 111320 * Math.cos(a.lat * Math.PI / 180), radius = +a.radius || 200;
    const far = near ? all.map(f => ({ f, d: Math.min(...spots(f.geometry).map(([x, y]) => Math.hypot((x - a.lon) * kx, (y - a.lat) * 110540))) })).sort((p, q) => p.d - q.d) : [];
    const hits = near ? far.filter(h => h.d <= radius).map(h => ({ ...h.f, properties: { ...h.f.properties, metres_away: Math.round(h.d) } })) : all;
    return { type: 'FeatureCollection', found: hits.length, returned: Math.min(limit, hits.length), note: near && !hits.length && far.length ? `Nothing within ${radius} metres. The nearest is ${Math.round(far[0].d)} metres away, so try a bigger radius.` : undefined, license: 'CC-BY-4.0', credit: 'OpenStreet3D, built by Cyvl and contributors', features: hits.slice(0, limit) };
  },
  async get_example(a) { const all = await get('/examples/examples.json'); if (!a.name) return all; const id = slug(a.name); if (!all.some(e => e.id === id)) throw new Say(`No example by that name. Try one of: ${all.map(e => e.id).join(', ')}`); return get(`/examples/${id}/index.js`, 'text'); },
};
async function answer(m) {
  const { id, method, params = {} } = m ?? {}, ok = result => ({ jsonrpc: '2.0', id, result }), no = (code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
  if (m?.jsonrpc !== '2.0' || typeof method !== 'string') return no(-32600, 'Send a JSON-RPC 2.0 request.');
  if (id === undefined) return null;                                       // a notification, nothing to say back
  if (method === 'ping') return ok({});
  if (method === 'initialize') return ok({ protocolVersion: VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : VERSIONS[0], capabilities: { tools: {} }, serverInfo: { name: 'openstreet3d', title: 'OpenStreet3D', version: '0.1.0' }, instructions: `Open 3D data for real US streets. Start with list_cities or find_address, then get_example for working code. More: ${SITE}/llms.txt` });
  if (method === 'tools/list') return ok({ tools: TOOLS });
  if (method !== 'tools/call') return no(-32601, `No method called ${method}.`);
  if (!Object.hasOwn(run, params.name)) return no(-32602, `No tool called ${params.name}.`);
  try { const out = await run[params.name](params.arguments ?? {}); return ok({ content: [{ type: 'text', text: typeof out === 'string' ? out : JSON.stringify(out) }] }); }
  catch (e) { return ok({ isError: true, content: [{ type: 'text', text: e instanceof Say ? e.message : 'The data is not answering. Try again in a minute.' }] }); }
}
export default async function mcp(req, res) {
  for (const [k, v] of [['Access-Control-Allow-Origin', '*'], ['Access-Control-Allow-Methods', 'POST, OPTIONS'], ['Access-Control-Allow-Headers', 'Content-Type, Accept, Authorization, Mcp-Session-Id, MCP-Protocol-Version'], ['Cache-Control', 'no-store']]) res.setHeader(k, v);
  const send = (code, body) => { res.statusCode = code; if (body) res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(body && JSON.stringify(body)); };
  if (req.method === 'OPTIONS') return send(204);
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST, OPTIONS'); return send(405, { error: `This is an MCP server. Add it to your agent: claude mcp add --transport http openstreet3d ${SITE}/mcp` }); }
  let m; try { m = req.body; if (m === undefined) { let s = ''; for await (const c of req) if ((s += c).length > 1e5) throw Error('too big'); m = s; } if (typeof m === 'string' || Buffer.isBuffer(m)) m = JSON.parse(m); } catch { return send(400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'That is not valid JSON.' } }); }
  const out = Array.isArray(m) ? (await Promise.all(m.slice(0, 20).map(answer))).filter(Boolean) : await answer(m);
  return !out || out.length === 0 ? send(202) : send(200, out);
}
