// What places are people asking for? Run: node site/asked.mjs [days]
// Needs the Vercel tool, signed in to the team that owns the site. Only maintainers can read this.
import { execFileSync } from 'node:child_process'; import { readFileSync } from 'node:fs';
const days = +process.argv[2] || 7, count = {}; let total = 0;
for (let d = 0; d < days; d++) {
  const day = new Date(Date.now() - d * 864e5).toISOString().slice(0, 10); let cursor;
  do {
    const out = JSON.parse(execFileSync(process.env.VERCEL || 'vercel', ['blob', 'list', '--prefix', `asked/${day}/`, '--limit', '1000', '--json', ...(cursor ? ['--cursor', cursor] : [])], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
    for (const b of out.blobs) { const [, , kind, st, city, street, , tool] = b.pathname.split('/'); const k = `${kind}\t${city === '-' ? street : `${city}, ${st.toUpperCase()}`}`; const c = count[k] ||= { n: 0, streets: {}, tools: {} }; c.n++; total++; c.streets[street] = (c.streets[street] || 0) + 1; c.tools[tool] = (c.tools[tool] || 0) + 1; }
    cursor = out.hasMore ? out.cursor : null;
  } while (cursor);
}
const top = o => Object.entries(o).filter(([k]) => k !== '-').sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k} ${n}`).join(', ');
console.log(`${total} lookups in ${days} days`);
for (const [kind, title] of [['new', 'Not supported yet'], ['supported', 'Supported'], ['no-match', 'No address found']]) {
  const rows = Object.entries(count).filter(([k]) => k.startsWith(kind + '\t')).sort((a, b) => b[1].n - a[1].n).slice(0, 25); if (rows.length) console.log(`\n${title}`);
  for (const [k, c] of rows) console.log(`${String(c.n).padStart(5)}  ${k.split('\t')[1].padEnd(28)} ${top(c.streets).padEnd(50)} ${top(c.tools)}`);
}
