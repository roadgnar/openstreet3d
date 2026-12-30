// Scan files are too big for git. This downloads them from the live site.
import { readdirSync, readFileSync, lstatSync, writeFileSync, realpathSync, renameSync, unlinkSync } from 'node:fs'; import { dirname, join, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
const rm = p => { try { unlinkSync(p); } catch {} };
const dir = join(dirname(fileURLToPath(import.meta.url)), '../data/blocks');

// Where a block's scan goes: `<id>.bin` next to `<id>.json`, or null if it's already there (a link counts, and is left alone).
export function target(dir, json, file) {
  const id = json.replace(/\.json$/, ''), path = resolve(dir, String(file));
  if (!/^[a-z0-9-]+\.bin$/.test(file) || file !== `${id}.bin` || dirname(path) !== resolve(dir)) throw Error(`${json}: bad file ${JSON.stringify(file)}, expected "${id}.bin"`);
  let s; try { s = lstatSync(path); } catch (e) { if (e.code === 'ENOENT') return path; throw e; }
  if (!s.isFile() && !s.isSymbolicLink()) throw Error(`${json}: ${file} exists but is not a file`);
  return null;
}

// Download each missing scan to a .part file first, so a failed download never leaves a short file behind.
export async function get(dir) {
  for (const f of readdirSync(dir).filter(f => f.endsWith('.json'))) {
    let file; try { ({ file } = JSON.parse(readFileSync(join(dir, f)))); } catch (e) { throw Error(`${f}: ${e.message}`); }
    const path = target(dir, f, file); if (!path) continue; const part = `${path}.part`;
    const r = await fetch(`https://openstreet3d.org/v1/blocks/${file}`); if (!r.ok) throw Error(`${f}: ${r.status} getting ${file}`);
    const data = Buffer.from(await r.arrayBuffer()); rm(part);
    try { writeFileSync(part, data, { flag: 'wx' }); renameSync(part, path); } catch (e) { rm(part); throw e; }
    console.log('Got', file);
  }
}

const main = () => { try { return realpathSync(process.argv[1]) === fileURLToPath(import.meta.url); } catch { return false; } };
if (main()) await get(dir).catch(e => { console.error(e.message); process.exit(1); });
