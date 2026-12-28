// Builds the website into site/dist. Nothing to install. Run: node site/build.mjs
import { readFileSync, writeFileSync, mkdirSync, cpSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const dist = join(here, 'dist');
const need = createRequire(import.meta.url);
const { marked } = need('./vendor/marked.cjs');
const d3 = need('./assets/d3.min.js');
const topo = need('./assets/topojson-client.min.js');

// Change the name or address of the project here.
const NAME = 'OpenStreet3D';
const SITE = 'https://openstreet3d.com';
const REPO = 'https://github.com/roadgnar/openstreet3d';
const SDK = 'https://github.com/roadgnar/cyvl-spatial-sdk';

const read = f => readFileSync(join(root, f), 'utf8');
const json = f => JSON.parse(read(f));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const put = (f, s) => { const p = join(dist, f); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, s); };

const index = json('index.json');
const at = json('site/coordinates.json');
const cities = index.cities.map(c => ({ ...c, state: json(`cities/${c.id.slice(0, 2)}/state.json`).name, at: at[c.id] }));
for (const c of cities) if (!c.at) throw Error(`No coordinates for ${c.id}. Add [longitude, latitude] to site/coordinates.json`);
const soon = cities.filter(c => c.status === 'coming_soon');
const listed = cities.filter(c => c.status !== 'coming_soon');
const kind = c => (c.public_data ? 'ready' : c.status === 'coming_soon' ? 'soon' : '');
const key = '<p class="key"><span class="ready"><i></i>Open scan data today</span><span><i></i>Planned</span><span class="soon"><i></i>Coming soon, open for votes</span></p>';
const vote = c => `<a class="btn line" href="${esc(c.vote)}" data-vote="${c.vote.split('/').pop()}" aria-label="Vote for ${esc(c.name)} on GitHub">Vote</a>`;

function starter(prompt, city) {
  const folder = REPO.split('/').pop();
  const tabs = [
    ['Claude Code', `claude "${prompt}"`],
    ['Codex', `codex "${prompt}"`],
    ['Cursor', prompt],
    ['Any agent', prompt],
    ['By hand', `git clone ${REPO}\ncd ${folder}\npython3 kit/os3d.py ${city ? `new ${city} my-street` : 'next'}`],
  ];
  const heads = tabs.map(([n], i) => `<button role="tab" id="t${i}" aria-controls="p${i}" aria-selected="${!i}" tabindex="${i ? -1 : 0}">${n}</button>`);
  const panels = tabs.map(([, c], i) => `<div class="cmd" role="tabpanel" id="p${i}" aria-labelledby="t${i}"${i ? ' hidden' : ''}><code>${esc(c)}</code><button class="btn" data-copy>Copy</button></div>`);
  return `<div class="start"><div role="tablist" aria-label="Choose your agent">${heads.join('')}</div>${panels.join('')}</div>`;
}

const footer = `<footer><div class="wrap"><div>
<p>Built by <a href="https://cyvl.ai">Cyvl</a> and contributors. Code is MIT. Block data is CC BY 4.0. Outside sources keep their own terms.</p>
<p>${NAME} is an independent project. It is not affiliated with or endorsed by OpenStreetMap, the OpenStreetMap Foundation, or the cities and schools listed.</p>
</div><nav aria-label="Footer"><a href="/cities/">Cities</a><a href="/format/">Format</a><a href="/guide/">Agent guide</a><a href="/llms.txt">llms.txt</a><a href="/index.json">index.json</a><a href="${REPO}">GitHub</a></nav></div></footer>`;

function page({ path, file, title, desc, body, scripts = '', listing = true, foot = true, ld }) {
  const url = SITE + path;
  const nav = [['/cities/', 'Cities', ''], ['/format/', 'Format', ''], ['/guide/', 'Agent guide', ' class="opt"']];
  put(file || join(path, 'index.html'), `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="author" content="Cyvl">
${listing ? `<link rel="canonical" href="${url}">` : '<meta name="robots" content="noindex,follow">'}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${NAME}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/assets/share.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="LiDAR scan of Davis Square in Somerville, Massachusetts">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/assets/icon.svg" type="image/svg+xml">
<link rel="alternate" type="text/plain" href="/llms.txt" title="Instructions for AI agents">
<link rel="preload" href="/assets/inter.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/style.css">
<script>try{if(localStorage.theme==='dark')document.documentElement.dataset.theme='dark'}catch{}</script>${ld ? `\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body>
<div class="wrap bar"><a class="logo" href="/">${NAME}</a><nav aria-label="Main">${nav.map(([h, n, c]) => `<a href="${h}"${path === h ? ' aria-current="page"' : ''}${c}>${n}</a>`).join('')}<a href="${REPO}">GitHub</a></nav><button id="theme" aria-label="Switch between light and dark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg></button></div>
${body}
${foot ? footer : ''}
<script src="/assets/site.js" type="module"></script>${scripts}
</body>
</html>
`);
  if (listing) urls.push(url);
}

const urls = [];
mkdirSync(dist, { recursive: true });
cpSync(join(here, 'assets'), join(dist, 'assets'), { recursive: true });

// Figure 2 is drawn from the example block itself, so it always matches the format.
const tiny = json('examples/tiny-block/block.json');
const iso = (x, y, z = 0) => [(x - y) * .82, -(x + y) * .4 - z];
const poly = (pts, fill) => `<polygon points="${pts.map(p => p.map(n => n.toFixed(2)).join(',')).join(' ')}" fill="${fill}" stroke="var(--ink)" stroke-width=".18" stroke-linejoin="round"/>`;
let art = '';
for (const e of [...tiny.elements].sort((a, b) => (b.kind === 'road') - (a.kind === 'road'))) {
  if (e.kind === 'road') art += poly(e.polygon.map(p => iso(...p)), 'var(--fill)');
  else if (e.polygon) {
    const g = e.polygon, h = e.height, sum = w => w[0][0] + w[0][1] + w[1][0] + w[1][1];
    const walls = g.map((p, i) => [p, g[(i + 1) % g.length]]).sort((a, b) => sum(b) - sum(a));
    for (const [a, b] of walls) art += poly([iso(...a), iso(...b), iso(...b, h), iso(...a, h)], 'var(--bg)');
    art += poly(g.map(p => iso(...p, h)), 'var(--fill)');
  } else {
    const [x, y] = e.point, a = iso(x, y), b = iso(x, y, e.height);
    art += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="var(--ink)" stroke-width=".25"/>`;
    art += e.kind === 'tree'
      ? `<circle cx="${b[0]}" cy="${b[1]}" r="2.1" fill="var(--bg)" stroke="var(--ink)" stroke-width=".22" stroke-dasharray=".3 .5" stroke-linecap="round"/>`
      : `<circle cx="${b[0]}" cy="${b[1]}" r=".9" fill="var(--mark)" stroke="#000" stroke-width=".18"/>`;
  }
}
const label = (x, y, z, t, dx) => { const p = iso(x, y, z); return `<text x="${(p[0] + dx).toFixed(2)}" y="${p[1].toFixed(2)}">${t}</text>`; };
art += label(-6, 12, 8.6, 'shop-1', -2) + label(14, 5, 4, 'stop-sign', -3.2) + label(6, 6, 7.7, 'tree-1', -2) + label(-20, 0, -.4, 'main-road', -3.4);
const shop = tiny.elements[0];
const sample = ['{', `  "id": "${shop.id}",`, `  "kind": "${shop.kind}",`, `  "polygon": ${JSON.stringify(shop.polygon).replace(/,(?=\[)/g, ', ')},`, `  "height": ${shop.height},`, `  "basis": "${shop.basis}",`, `  "source": "${shop.source}"`, '}'].join('\n');

const us = json('site/assets/states.json');
const project = d3.geoAlbersUsa().scale(1300).translate([487.5, 305]);
const outline = d3.geoPath();
const map = `<svg class="us" viewBox="0 0 975 612" role="img" aria-label="Map of the United States with ${cities.length} cities marked">${
  topo.feature(us, us.objects.states).features.map(f => `<path d="${outline(f).replace(/\d+\.\d+/g, n => (+n).toFixed(1))}"/>`).join('')}${
  [...cities].sort((a, b) => a.public_data - b.public_data).map(c => { const [x, y] = project(c.at); return `<circle class="${kind(c)}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${c.public_data ? 6.5 : 4.4}" stroke-width="1.4"><title>${esc(c.name)}, ${esc(c.state)}</title></circle>`; }).join('')}</svg>`;
const ballot = ['il/chicago', 'ca/berkeley', 'nj/princeton', 'il/urbana', 'ri/providence', 'ny/ithaca', 'in/west-lafayette', 'hi/honolulu'].map(id => cities.find(c => c.id === id));

const cite = `@misc{openstreet3d,
  title  = {${NAME}: Open 3D Data for American Streets},
  author = {{Cyvl} and {${NAME} contributors}},
  year   = {2026},
  url    = {${SITE}}
}`;
const DESC = 'Turn real streets into open 3D data, one block at a time. Pick a block you know and build it with Claude Code, Codex, Cursor or any coding agent.';
const cyvl = { '@type': 'Organization', name: 'Cyvl', url: 'https://cyvl.ai' };

page({
  path: '/', title: `${NAME}: America's streets in 3D, built in the open`, desc: DESC,
  ld: { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebSite', name: NAME, url: SITE, description: DESC, publisher: cyvl },
    { '@type': 'SoftwareSourceCode', name: NAME, codeRepository: REPO, license: 'https://opensource.org/license/mit', programmingLanguage: 'Python', creator: cyvl },
  ] },
  scripts: '<script src="/assets/scan.js" type="module"></script>',
  body: `<main>
<div class="wrap hero"><h1>America’s streets in 3D, built in the open</h1><p>Pick a block you know. Your coding agent helps you turn it into open 3D data that anyone can use, check and improve.</p></div>
<div class="wrap hero-start">${starter(`Clone ${REPO}, read AGENTS.md, and help me build a block near my school.`)}</div>
<figure class="scan"><canvas id="scan" tabindex="0" role="img" aria-label="Interactive LiDAR scan of Davis Square. Drag or use the arrow keys to turn it."></canvas><figcaption class="wrap"><b>Figure 1.</b> Davis Square in Somerville, Massachusetts. Real LiDAR points from one drive on November 21, 2025. Drag to look around. Scan © Cyvl.</figcaption></figure>

<section class="wrap"><h2>A street you can read</h2>
<p class="lead">Each block is one small text file. People can review it, agents can edit it, and Git remembers every change.</p>
<div class="two"><figure><svg class="plan" viewBox="-29 -20 60 35" role="img" aria-label="Line drawing of the example block">${art}</svg><figcaption><b>Figure 2.</b> The example block, drawn from its own file. Its values are made up to show the format.</figcaption></figure><div class="code"><pre><code>${esc(sample)}</code></pre></div></div>
<dl class="basis"><div><dt>Measured</dt><dd>Taken from a scan or a survey.</dd></div><div><dt>Traced</dt><dd>Drawn from a photo or a map that allows reuse.</dd></div><div><dt>Inferred</dt><dd>An estimate, and labeled as one.</dd></div></dl>
<p class="lead">Every object says how we know it and where it came from. <a href="/format/">Read the format</a>.</p></section>

<section class="wrap"><h2>Start with a real scan</h2>
<p class="lead">Somerville’s street photos, LiDAR, signs and pavement are open to download now. You don’t need an account or a key.</p>
<div class="two top"><div class="code"><button class="btn" data-copy="#c1">Copy</button><pre class="fold"><code id="c1">pip install "cyvl[viz] @ git+${SDK}"</code></pre></div><div class="code"><button class="btn" data-copy="#c2">Copy</button><pre><code id="c2">import cyvl

scene = cyvl.load_scene("somerville")
frame = scene.nearest_frame(-71.1218, 42.3967)
frame.open_viewer()</code></pre></div></div>
<div class="more"><a class="btn line" href="${SDK}">Open the Python tools</a><a class="btn line" href="/cities/ma/somerville/">Build in Somerville</a></div></section>

<section class="wrap"><h2>Which city should we scan next?</h2>
<p class="lead">${listed.length} cities are planned and ${soon.length} more are coming soon. The ones with the most votes move to the front. No block is finished yet, so yours could be the first.</p>
${map}${key}
<ul class="ballot">${ballot.map(c => `<li><div><b>${esc(c.name)}</b><span>${esc(c.schools.join(', '))}</span></div>${vote(c)}</li>`).join('')}</ul>
<div class="more"><a class="btn" href="/cities/">See all ${cities.length} cities</a><a class="btn line" href="${REPO}/issues/new?template=request-a-city.yml">Ask for another city</a></div></section>

<section class="wrap"><h2>Use it in your research</h2>
<p class="lead">Block data is free for any use with credit. If it helps your paper or class project, cite it.</p>
<div class="code cite"><button class="btn" data-copy="#cite">Copy</button><pre><code id="cite">${esc(cite)}</code></pre></div></section>
</main>`,
});

page({
  path: '/cities/', title: `Cities: ${NAME}`, desc: `Find your city among ${cities.length} on the list, build a block, or vote for where to scan next.`, foot: false,
  scripts: '<script src="/assets/d3.min.js"></script><script src="/assets/topojson-client.min.js"></script><script src="/assets/map.js"></script>',
  body: `<main class="atlas"><aside><header><h1>Cities</h1><p id="count">Loading cities</p><input id="q" type="search" placeholder="Search city, state or school" aria-label="Search city, state or school"></header>
<div id="list"><noscript>${cities.map(c => `<a href="/cities/${c.id}/">${esc(c.name)}, ${esc(c.state)}</a><br>`).join('')}</noscript></div>
<p class="ask">City missing? <a href="${REPO}/issues/new?template=request-a-city.yml">Ask us to map it</a></p></aside>
<div class="stage"><svg viewBox="-85 -10 1130 630" role="img" aria-label="Map of planned and coming soon cities"><g></g></svg><div id="sign"></div>${key}
<div class="zoom"><button class="btn line" data-k="1.8" aria-label="Zoom in">+</button><button class="btn line" data-k=".55" aria-label="Zoom out">&minus;</button><button class="btn line" data-k="0">Whole country</button></div></div></main>`,
});

for (const c of cities) {
  const open = c.public_data, wait = c.status === 'coming_soon', st = c.id.slice(0, 2).toUpperCase();
  const say = open ? `${c.name} is the best place to start. Its street photos, LiDAR and street layers are already open.`
    : wait ? `${c.name} is coming soon. Vote to move it up the list, or start a block today with open public data.`
    : c.blocks.length ? `Blocks in ${c.name}, built in the open. Improve one or start another.`
    : `${c.name} is on our list and no block has been built yet. Start one today with open public data.`;
  const blocks = c.blocks.map(b => `<a href="${REPO}/tree/main/cities/${c.id}/blocks/${b.id}">${esc(b.name)}</a>, ${esc(b.status)}`).join('<br>') || 'None yet';
  page({
    path: `/cities/${c.id}/`, title: `${c.name}, ${st} in 3D: ${NAME}`, desc: say,
    listing: Boolean(open || c.blocks.length), // pages without data or blocks stay out of search
    body: `<main class="wrap doc city"><h1>${esc(c.name)}, ${st}</h1><p class="lead">${esc(say)}</p>
${starter(`Clone ${REPO}, read AGENTS.md, and help me build a block in ${c.name}, ${c.state}.`, c.id)}
<dl class="facts"><dt>Status</dt><dd>${open ? 'Open scan data today' : wait ? 'Coming soon' : c.status === 'planned' ? 'Planned' : 'In progress'}</dd><dt>Blocks</dt><dd>${blocks}</dd>${c.schools.length ? `<dt>Schools</dt><dd>${esc(c.schools.join(', '))}</dd>` : ''}</dl>
<div class="more">${wait && c.vote ? `<a class="btn" href="${esc(c.vote)}">Vote for ${esc(c.name)}</a>` : ''}${open ? `<a class="btn" href="${SDK}">Get the scan data</a>` : ''}<a class="btn line" href="/cities/#${c.id}">See it on the map</a></div></main>`,
  });
}

const relink = (s, dir) => s.replace(/\]\((?!https?:|#)([^)]+)\)/g, (_, h) => {
  const p = join(dir, h);
  return `](${p === 'spec/README.md' ? '/format/' : p === 'AGENTS.md' ? '/guide/' : `${REPO}/blob/main/${p}`})`;
});
for (const [file, dir, path, title, desc] of [
  ['spec/README.md', 'spec', '/format/', 'Block format', 'The open file format for one city block: every field, unit and rule.'],
  ['AGENTS.md', '', '/guide/', 'Agent guide', 'Instructions a coding agent follows to build a city block in open 3D.'],
]) page({ path, title: `${title}: ${NAME}`, desc, body: `<main class="wrap doc">${marked.parse(relink(read(file), dir))}</main>` });

page({ path: '/404', file: '404.html', title: `Page not found: ${NAME}`, desc: 'This page does not exist.', listing: false, body: '<main class="wrap doc"><h1>No street here</h1><p class="lead">This page does not exist. <a href="/cities/">Find a city</a> or <a href="/">go to the start</a>.</p></main>' });

put('map.json', JSON.stringify(cities.map(({ id, name, state, status, schools, public_data, vote, at }) => ({ id, name, state, status, schools, public_data, vote, at }))));
for (const f of ['index.json', 'llms.txt', 'AGENTS.md']) cpSync(join(root, f), join(dist, f));
put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u => `<url><loc>${u}</loc></url>`).join('')}</urlset>\n`);
put('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`Built ${cities.length} city pages, ${urls.length} pages in the sitemap`);
