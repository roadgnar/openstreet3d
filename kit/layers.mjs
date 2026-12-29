// Rewrites the field tables in docs/layers.mdx from the data itself. Run: node kit/layers.mjs, or add --check to only compare.
import { readFileSync, writeFileSync } from 'node:fs'; import { dirname, join } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), read = f => readFileSync(join(root, f), 'utf8'), json = f => JSON.parse(read(f));
const SITE = 'https://openstreet3d.org', num = n => n.toLocaleString('en-US'), layers = json('data/cities/somerville/layers.json');
const fields = Object.entries(layers).map(([k, l]) => {
  const all = json(`data/cities/somerville/${k}.geojson`).features, seen = {};
  for (const f of all) for (const [n, v] of Object.entries(f.properties)) { const s = seen[n] ||= { n: 0, v: new Map() }; if (v !== null && v !== '') { s.n++; s.v.set(v, (s.v.get(v) || 0) + 1); } }
  const rows = Object.entries(seen).filter(([, s]) => s.n).map(([n, s]) => { const top = [...s.v].sort((a, b) => b[1] - a[1]), nums = top.every(t => typeof t[0] === 'number');
    const eg = nums ? `${num(top.reduce((m, t) => Math.min(m, t[0]), Infinity))} to ${num(top.reduce((m, t) => Math.max(m, t[0]), -Infinity))}` : /^https?:/.test(top[0][0]) ? 'Link to the street photo' : top.slice(0, top.length > 12 ? 3 : 5).map(t => String(t[0]).replace(/\|/g, '/')).join(', ') + (top.length > 5 ? ', and more' : '');
    return `| \`${n}\` | ${eg} | ${s.n === all.length ? 'All' : s.n / all.length < .01 ? 'Under 1%' : Math.min(99, Math.round(s.n / all.length * 100)) + '%'} |`; });
  return `## ${k}\n\n${l.about}${l.about.endsWith('.') ? '' : '.'} ${num(l.count)} items. [Get the file](${SITE}/v1/cities/somerville/${k}.geojson)\n\n| Field | Values | Filled in |\n| --- | --- | --- |\n${rows.join('\n')}\n`;
}).join('\n');
const table = read('docs/layers.mdx'), made = table.replace(/(fields:start \*\/\}\n)[\s\S]*?(\{\/\* fields:end)/, (_, a, b) => `${a}\n${fields}\n${b}`);
if (made === table) console.log('Field tables match the data');
else if (process.argv.includes('--check')) { console.error('The field tables in docs/layers.mdx are out of date. Run: node kit/layers.mjs'); process.exit(1); }
else { writeFileSync(join(root, 'docs/layers.mdx'), made); console.log('Updated docs/layers.mdx'); }
