// Scan files are too big for git. This downloads them from the live site.
import { readdirSync, readFileSync, lstatSync, writeFileSync, realpathSync } from 'node:fs'; import { dirname, join, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
const dir = join(dirname(fileURLToPath(import.meta.url)), '../data/blocks');

// Where a block's scan goes: `<id>.bin` next to `<id>.json`, a plain file, or null if it's already there.
export function target(dir, json, file) {
  const id = json.replace(/\.json$/, ''), path = resolve(dir, String(file));
  if (!/^[a-z0-9-]+\.bin$/.test(file) || file !== `${id}.bin` || dirname(path) !== resolve(dir)) throw Error(`${json}: bad file ${JSON.stringify(file)}, expected "${id}.bin"`);
  let s; try { s = lstatSync(path); } catch { return path; }
  if (!s.isFile()) throw Error(`${json}: ${file} exists but is not a plain file`);
  return null;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) try {
  for (const f of readdirSync(dir).filter(f => f.endsWith('.json'))) {
    const { file } = JSON.parse(readFileSync(join(dir, f))), path = target(dir, f, file); if (!path) continue;
    const r = await fetch(`https://openstreet3d.org/v1/blocks/${file}`); if (!r.ok) throw Error(`${r.status} ${file}`); writeFileSync(path, Buffer.from(await r.arrayBuffer()), { flag: 'wx' }); console.log('Got', file);
  }
} catch (e) { console.error(e.message); process.exit(1); }
