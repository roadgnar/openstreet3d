// A local copy of the live site. Run: node site/build.mjs && node site/dev.mjs
import http from 'node:http'; import { existsSync } from 'node:fs'; import { readFile } from 'node:fs/promises'; import { extname, join, normalize, dirname } from 'node:path'; import { fileURLToPath } from 'node:url'; import find from '../api/find.mjs'; import city from '../api/city.mjs';
process.env.MCP_DATA ||= `http://127.0.0.1:${process.env.PORT || 4320}`; const { default: mcp } = await import('../api/mcp.mjs');
const dist = join(dirname(fileURLToPath(import.meta.url)), 'dist'), port = +process.env.PORT || 4320, type = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.geojson': 'application/geo+json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' };
http.createServer(async (q, r) => {
  const path = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (path === '/v1/find.json') return find(q, r); if (path === '/mcp') return mcp(q, r);
  const file = normalize(join(dist, path.endsWith('/') ? path + 'index.html' : path)); if (!file.startsWith(dist)) return r.writeHead(403).end();
  if (path.startsWith('/v1/cities/') && !existsSync(file)) { q.url = '/api/city?path=' + encodeURIComponent(path.slice(11)); return city(q, r); }
  try { const b = await readFile(file); r.writeHead(200, { 'Content-Type': type[extname(file)] || 'application/octet-stream', 'Access-Control-Allow-Origin': '*' }).end(b); } catch { r.writeHead(404, { 'Content-Type': 'text/html' }).end(await readFile(join(dist, '404.html')).catch(() => 'Not found')); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
