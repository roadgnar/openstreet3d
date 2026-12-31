// Try an example on this computer. Run: node kit/preview.mjs, then open http://localhost:4321/survey
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { dirname, extname, join, normalize } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), port = +process.env.PORT || 4321, LIVE = 'https://openstreet3d.org';
const type = { '.js': 'text/javascript', '.json': 'application/json', '.geojson': 'application/geo+json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.wasm': 'application/wasm' };
const page = id => `<!doctype html><meta charset="utf-8"><title>${id}</title><link rel="icon" href="${LIVE}/favicon.ico"><style>body{margin:0;font:16px system-ui}canvas{position:fixed;inset:0;width:100vw;height:100vh}.hud{position:fixed;left:16px;top:16px;max-width:320px;padding:14px;background:#fff;border-radius:12px}output{display:block;margin-bottom:10px}</style>
<canvas tabindex="0"></canvas><div class="hud"><output>Loading</output><div class="actions"></div></div>
<script type="module">import('/run/${id}.js').then(() => { document.body.dataset.ready = 1; }, e => { console.error(e); document.querySelector('output').textContent = e.message; });</script>`;
http.createServer(async (q, r) => {
  const path = decodeURIComponent(new URL(q.url, 'http://x').pathname), send = (kind, body) => r.writeHead(200, { 'Content-Type': kind }).end(body);
  try {
    const run = path.match(/^\/run\/([a-z0-9-]+)\.js$/), id = path.match(/^\/([a-z0-9-]+)\/?$/);
    if (run) return send('text/javascript', (await readFile(join(root, 'examples', run[1], 'index.js'), 'utf8')).replaceAll(LIVE + '/', '/'));
    if (id) { await readFile(join(root, 'examples', id[1], 'index.js')); return send('text/html', page(id[1])); }
    const file = normalize(join(root, path.replace(/^\/v1\//, '/data/')));
    if (!['lib', 'data'].some(d => file.startsWith(join(root, d) + '/'))) throw 0;
    send(type[extname(file)] || 'application/octet-stream', await readFile(file));
  } catch { r.writeHead(302, { Location: LIVE + q.url }).end(); }               // anything not in this repo comes from the live site
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/survey`));
