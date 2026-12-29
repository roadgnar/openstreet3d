// Scan files are too big for git. This downloads them from the live site.
import { readdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const dir = join(dirname(fileURLToPath(import.meta.url)), '../data/blocks');
for (const f of readdirSync(dir).filter(f => f.endsWith('.json'))) {
  const { file } = JSON.parse(readFileSync(join(dir, f))); if (existsSync(join(dir, file))) continue;
  const r = await fetch(`https://openstreet3d.org/v1/blocks/${file}`); if (!r.ok) throw Error(`${r.status} ${file}`); writeFileSync(join(dir, file), Buffer.from(await r.arrayBuffer())); console.log('Got', file);
}
