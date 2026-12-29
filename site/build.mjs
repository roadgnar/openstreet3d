// Builds the website into site/dist. Nothing to install. Run: node site/build.mjs
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, readdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..'), dist = join(here, 'dist');
const { marked } = createRequire(import.meta.url)('./vendor/marked.cjs');

// Change the name or address of the project here.
const NAME = 'OpenStreet3D', SITE = 'https://openstreet3d.org', REPO = 'https://github.com/roadgnar/openstreet3d';
const NEW = 'target="_blank" rel="noopener"';

const read = f => readFileSync(join(root, f), 'utf8'), json = f => JSON.parse(read(f));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const put = (f, s) => { const p = join(dist, f); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, s); };
const num = n => n.toLocaleString('en-US');

const index = json('index.json'), at = json('site/coordinates.json');
const cities = index.cities.map(c => ({ ...c, state: json(`cities/${c.id.slice(0, 2)}/state.json`).name, at: at[c.id] }));
for (const c of cities) if (!c.at) throw Error(`No coordinates for ${c.id}. Add [longitude, latitude] to site/coordinates.json`);
const examples = json('examples/examples.json'), layers = json('site/v1/cities/somerville/layers.json');
const blocks = readdirSync(join(here, 'v1/blocks')).filter(f => f.endsWith('.json')).map(f => json(`site/v1/blocks/${f}`)).sort((a, b) => (b.kind === 'street') - (a.kind === 'street') || a.city.localeCompare(b.city));
const showcase = json('showcase/projects.json');

const icon = {
  star: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="8.5" y="8.5" width="12" height="12" rx="3"/><path d="M15.500 4.500a2 2 0 0 0-2-1h-7a3 3 0 0 0-3 3v7a2 2 0 0 0 1 2"/></svg>',
};
const MARK = '<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><use href="/assets/icon.svg#i"/></svg>';
const copy = (id, label, cls = '') => `<button class="btn ${cls}" data-copy="#${id}">${icon.copy}<span>${label}</span></button>`;
const star = (cls = 'line') => `<a class="btn ${cls}" href="${REPO}" ${NEW}>${icon.star}<span>Star on GitHub</span></a>`;

// Prompts people paste into a coding agent.
const PROMPT = `Help me build something on a real American street with OpenStreet3D.

1. Read ${SITE}/llms.txt
2. Ask me what I want to build, and which street or address to use.
3. Start from the closest example at ${SITE}/examples/ and get it running on that street.
4. Show me it working, then help me make it mine.`;
const move = e => `Take the "${e.name}" example from OpenStreet3D and run it on a street I choose.

1. Read ${SITE}/llms.txt and ${SITE}/examples/${e.id}/index.js
2. Ask me for an address or a city.${e.any ? `
3. Get its coordinates from ${SITE}/v1/find.json?q=ADDRESS
4. Make a small web page with that code, and pass { at: "latitude,longitude" } to openStreet.
5. Show me it running, then help me make it mine.` : `
3. Check ${SITE}/v1/cities.json. This example needs street data that only some cities have today.
4. If my city has it, swap the city in the data address. If not, help me load the city's own open data in the same shape.
5. Show me it running, then help me make it mine.`}`;

const urls = [];
function page({ path, file, title, desc, body, scripts = '', listing = true, foot = true, cls = '', image = 'share.jpg', ld, under = path }) {
  const url = SITE + path, nav = [['/examples/', 'Examples'], ['/cities/', 'Cities'], ['/docs/', 'Docs'], ['/showcase/', 'Showcase']];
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
<meta property="og:image" content="${SITE}/assets/${image}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/assets/icon.svg" type="image/svg+xml">
<link rel="alternate" type="text/plain" href="/llms.txt" title="Instructions for AI agents">
<link rel="preload" href="/assets/inter.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/style.css">
<script>try{if(localStorage.theme==='dark')document.documentElement.dataset.theme='dark'}catch{}</script>${ld ? `\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body class="${cls}">
<header class="top"><a class="logo" href="/">${MARK}<span>${NAME}</span></a><nav aria-label="Main">${nav.map(([h, n]) => `<a href="${h}"${under.startsWith(h) ? ' aria-current="page"' : ''}>${n}</a>`).join('')}</nav><div class="end"><button id="theme" aria-label="Switch between day and night"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.500a8.500 8.500 0 0 1 0 17z" fill="currentColor"/></svg></button><a class="gh" href="${REPO}" ${NEW}>${icon.star}<span>Star</span></a></div></header>
${body}
${foot ? `<footer><p>${MARK}Built by <a href="https://cyvl.ai" ${NEW}>Cyvl</a> and contributors. Code is MIT and our data is CC BY 4.0. Federal data is public domain.</p><nav aria-label="Footer"><a href="/docs/api/">API</a><a href="/docs/license/">License</a><a href="/guide/">Contribute</a><a href="/llms.txt">llms.txt</a><a href="${REPO}" ${NEW}>GitHub</a></nav></footer>` : ''}
<script src="/assets/site.js" type="module"></script>${scripts}
</body>
</html>
`);
  if (listing) urls.push(url);
}

rmSync(dist, { recursive: true, force: true }); mkdirSync(dist, { recursive: true });
for (const d of ['assets', 'lib', 'v1']) cpSync(join(here, d), join(dist, d), { recursive: true });

// ---- API: plain files, no key ----
put('v1/blocks.json', JSON.stringify({ about: 'Streets you can open in 3D. Any other US street works too: pass "latitude,longitude".', blocks: blocks.map(b => ({ id: b.id, name: b.name, city: b.city, state: b.state, kind: b.kind, captured: b.captured, origin: b.origin, points: b.points, source: b.source, license: b.license, info: `${SITE}/v1/blocks/${b.id}.json`, data: `${SITE}/v1/blocks/${b.id}.bin`, open: `${SITE}/examples/look/?at=${b.id}` })) }, null, 1));
put('v1/cities.json', JSON.stringify({ about: 'Cities on the list. "open" has street data you can download now.', cities: cities.map(c => ({ id: c.id, name: c.name, state: c.state, status: c.public_data ? 'open' : c.status, lat: c.at[1], lon: c.at[0], vote: c.vote || undefined, layers: c.public_data ? `${SITE}/v1/cities/${c.id.split('/')[1]}.json` : undefined })) }, null, 1));
put('v1/cities/somerville.json', JSON.stringify({ id: 'ma/somerville', name: 'Somerville', state: 'Massachusetts', captured: '2025-11', license: 'CC-BY-4.0', credit: `${NAME}, built by Cyvl and contributors`, layers }, null, 1));
put('v1/index.json', JSON.stringify({ name: NAME, key: 'none needed', docs: `${SITE}/docs/`, endpoints: { blocks: `${SITE}/v1/blocks.json`, cities: `${SITE}/v1/cities.json`, somerville: `${SITE}/v1/cities/somerville.json`, find: `${SITE}/v1/find.json?q=416 Broadway, Nashville TN` } }, null, 1));

// ---- Home ----
const DESC = 'LiDAR, street photos, and road conditions found by computer vision. Captured on the ground, free to build on, ready for your coding agent.';
const cyvl = { '@type': 'Organization', name: 'Cyvl', url: 'https://cyvl.ai' };
const shot = e => `<a class="ex" href="/examples/${e.id}/"><img src="/assets/ex/${e.id}.webp" width="960" height="600" loading="lazy" alt="${esc(e.name)}, running on a real street"><b>${esc(e.name)}</b><span>${esc(e.say)}</span></a>`;
const CODE = {
  browser: `<canvas style="width:100%;height:100vh"></canvas>
<script type="module">
  import { openStreet } from '${SITE}/lib/openstreet3d.js'

  await openStreet(document.querySelector('canvas'), {
    at: '36.16105,-86.77755',   // any US latitude and longitude
    spin: true
  })
</script>`,
  python: `# pip install "openstreet3d @ git+${REPO}#subdirectory=sdk"
import openstreet3d as os3d

street = os3d.open("416 Broadway, Nashville TN")
print(len(street), "points, tallest", round(street.xyz[:, 2].max()), "m")
street.save("broadway.ply")          # Blender, CloudCompare, CAD

ramps = os3d.layer("somerville", "ramps")
print(sum(r["warning_dots"] == "No" for r in ramps), "ramps to fix")`,
  api: `curl "${SITE}/v1/find.json?q=416+Broadway+Nashville+TN"
curl "${SITE}/v1/blocks.json"
curl "${SITE}/v1/cities/somerville/signs.geojson"`,
};
const spots = blocks.map(b => `<a href="/examples/look/?at=${b.id}"><b>${esc(b.name)}</b><span>${esc(b.city)}</span></a>`).join('');
const search = (to, label = 'Open it in 3D') => `<form class="find" data-to="${to}"><input type="search" name="q" placeholder="416 Broadway, Nashville TN" aria-label="Street address" autocomplete="off" required><button class="btn">${label}</button><p role="status"></p></form>`;

page({
  path: '/', title: `${NAME}: open 3D data for real city streets`, desc: DESC, cls: 'home',
  ld: { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebSite', name: NAME, url: SITE, description: DESC, publisher: cyvl },
    { '@type': 'Dataset', name: `${NAME}: Somerville, Massachusetts`, description: 'Street LiDAR, road condition scores, signs, ramps, crosswalks and trees.', url: `${SITE}/v1/cities/somerville.json`, license: 'https://creativecommons.org/licenses/by/4.0/', creator: cyvl, isAccessibleForFree: true },
    { '@type': 'SoftwareSourceCode', name: NAME, codeRepository: REPO, license: 'https://opensource.org/license/mit', programmingLanguage: ['JavaScript', 'Python'], creator: cyvl } ] },
  scripts: '<script src="/assets/home.js" type="module"></script>',
  body: `<main>
<section class="hero"><picture><source media="(max-width:760px)" srcset="/assets/hero-tall.webp"><img src="/assets/hero.webp" alt="" fetchpriority="high"></picture><canvas id="street" role="img" aria-label="Davis Square in Somerville, rising from a flat map into 3D. Drag to look around."></canvas>
<div class="say"><h1>Open 3D data for real city streets</h1><p>${DESC}</p>
<div class="acts">${copy('prompt', 'Copy prompt for your agent')}${star('white')}</div><pre id="prompt" hidden>${esc(PROMPT)}</pre></div>
<p class="where">Davis Square, Somerville</p></section>

<section class="wide"><header><h2>See it run, then take the code</h2><p>Every example is one short file on a real street.</p></header>
<div class="gallery">${examples.slice(0, 6).map(shot).join('')}</div>
<p class="acts"><a class="btn" href="/examples/">See all ${examples.length} examples</a></p></section>

<section class="yours"><div><h2>Now do it on your street</h2><p>Type almost any US address. It opens right here in your browser, with no account and no key.</p>${search('look')}<div class="spots">${spots}</div></div></section>

<section class="wide code"><header><h2>Three ways in</h2><p>Paste one of these and you have a street.</p></header>
<div class="tabs" role="tablist">${[['browser', 'In a web page'], ['python', 'In Python'], ['api', 'From anywhere']].map(([k, n], i) => `<button role="tab" id="t-${k}" aria-controls="c-${k}" aria-selected="${!i}">${n}</button>`).join('')}</div>
${Object.entries(CODE).map(([k, c], i) => `<div class="pane" id="c-${k}" role="tabpanel" aria-labelledby="t-${k}"${i ? ' hidden' : ''}><pre><code id="k-${k}">${esc(c)}</code></pre>${copy('k-' + k, 'Copy', 'small')}</div>`).join('')}</section>

<section class="wide data"><header><h2>What is open today</h2><p>We start with Somerville, Massachusetts. Click any row to get the file.</p></header>
<div class="rows">${Object.entries(layers).map(([k, l]) => `<a href="/v1/cities/somerville/${k}.geojson"><b>${k[0].toUpperCase() + k.slice(1)}</b><span>${esc(l.about)}</span><i>${num(l.count)}</i></a>`).join('')}</div>
<p class="note">Everywhere else in the US, shapes come from free federal aerial surveys. Our street scans add the storefronts, signs, curbs and road surface that planes cannot see. More cities are on the way. <a href="/cities/">Vote for yours</a></p></section>

<section class="ask"><h2>Building something? Show us</h2><p>Games, robots, class projects, half working experiments. We put the good ones on the front page.</p><div class="acts"><a class="btn" href="${REPO}/issues/new?template=show-your-project.yml" ${NEW}>Share your project</a>${star()}</div></section>
</main>`,
});

// ---- Examples ----
page({
  path: '/examples/', title: `Examples: ${NAME}`, desc: 'Working programs on real streets. Run one, read the code, then point it at your own city.',
  body: `<main class="wide"><header class="head"><h1>Examples</h1><p>They all start in Somerville. Open one and move it to your own street in a click.</p></header><div class="gallery all">${examples.map(shot).join('')}</div>
<p class="note">Made one of your own? <a href="${REPO}/issues/new?template=show-your-project.yml" ${NEW}>Share it</a> and we may add it here.</p></main>`,
});
for (const e of examples) {
  const code = read(`examples/${e.id}/index.js`).trimEnd();
  put(`examples/${e.id}/index.js`, code + '\n');
  put(`examples/${e.id}/run.js`, code.replaceAll(SITE + '/', '/'));       // the same file, pointed at this copy of the site
  const others = blocks.map(b => `<a href="?at=${b.id}" data-at="${b.id}"><b>${esc(b.name)}</b><span>${esc(b.city)}</span></a>`).join('');
  page({
    path: `/examples/${e.id}/`, title: `${e.name}: ${NAME}`, desc: `${e.say} Run it, read the code, and move it to your own street.`, foot: false, cls: 'run', image: `ex/${e.id}.jpg`,
    scripts: `<script src="/assets/run.js" type="module" data-example="${e.id}"></script>`,
    body: `<main><canvas tabindex="0" aria-label="${esc(e.name)}"></canvas>
<div class="hud"><h1>${esc(e.name)}</h1><output>Loading the street</output><p class="src"></p><div class="actions"><button class="main" data-open="move">${e.any ? 'Use another street' : 'Use another city'}</button><button data-open="code">Code</button></div></div>
<aside id="code" hidden><header><h2>index.js</h2><button data-close aria-label="Close">Close</button></header><pre><code id="source">${esc(code)}</code></pre><footer>${copy('source', 'Copy code')}<a class="btn line" href="${REPO}/blob/main/examples/${e.id}/index.js" ${NEW}>Open on GitHub</a></footer></aside>
<aside id="move" hidden><header><h2>${e.any ? 'Pick a street' : 'Take it to another city'}</h2><button data-close aria-label="Close">Close</button></header>
${e.any ? `${search(e.id, 'Go')}<div class="spots">${others}</div>` : '<p>This one needs street data that only a scan from the ground can give. Somerville has it now. Vote for your city, or use the prompt below with your city\'s own open data.</p><p><a class="btn" href="/cities/">Find your city</a></p>'}
<h3>Or have your agent do it</h3><pre id="ask">${esc(move(e))}</pre><footer>${copy('ask', 'Copy prompt')}</footer></aside></main>`,
  });
}

// ---- Showcase ----
page({
  path: '/showcase/', title: `Showcase: ${NAME}`, desc: 'What people are building on open 3D streets.',
  body: `<main class="wide"><header class="head"><h1>Showcase</h1><p>What people are building on open 3D streets.</p></header>
${showcase.length ? `<div class="gallery all">${showcase.map(p => `<a class="ex" href="${esc(p.url)}" ${NEW}><img src="${esc(p.image)}" width="960" height="600" loading="lazy" alt=""><b>${esc(p.name)}</b><span>${esc(p.say)} By ${esc(p.by)}.</span></a>`).join('')}</div>` : `<div class="empty"><h2>The first spot is open</h2><p>Send a link and a picture. It can be a game, a class project, a robot test or something half finished. We read every one and add it here.</p></div>`}
<p class="acts"><a class="btn" href="${REPO}/issues/new?template=show-your-project.yml" ${NEW}>Share your project</a><a class="btn line" href="/examples/">Start from an example</a></p></main>`,
});

// ---- Cities ----
const listed = cities.filter(c => c.status !== 'coming_soon'), soon = cities.filter(c => c.status === 'coming_soon');
page({
  path: '/cities/', title: `Cities: ${NAME}`, desc: `Find your city among ${cities.length} on the list, open its data, or vote for where to scan next.`, foot: false, cls: 'atlas',
  scripts: '<script src="/assets/d3.min.js"></script><script src="/assets/topojson-client.min.js"></script><script src="/assets/map.js"></script>',
  body: `<main><div class="stage"><svg viewBox="-85 -10 1130 630" role="img" aria-label="Map of cities"><g></g></svg><div id="sign"></div></div>
<aside><h1>Cities</h1><input id="q" type="search" placeholder="Search a city, state or school" aria-label="Search a city, state or school"><p id="count">Loading cities</p>
<div id="list"><noscript>${cities.map(c => `<a href="/cities/${c.id}/">${esc(c.name)}, ${esc(c.state)}</a><br>`).join('')}</noscript></div>
<p class="note">City missing? <a href="${REPO}/issues/new?template=request-a-city.yml" ${NEW}>Ask us to map it</a></p></aside>
<div class="key"><span class="ready"><i></i>Open now</span><span><i></i>Next</span><span class="soon"><i></i>Vote for it</span></div>
<div class="zoom"><button data-k="1.8" aria-label="Zoom in">+</button><button data-k=".55" aria-label="Zoom out">&minus;</button><button data-k="0" aria-label="Whole country">All</button></div></main>`,
});
for (const c of cities) {
  const open = c.public_data, wait = c.status === 'coming_soon', st = c.id.slice(0, 2).toUpperCase(), here2 = blocks.filter(b => b.city === c.name && b.state === st);
  const say = open ? 'Our first open city. Street LiDAR, photos, road scores, signs, ramps and more.' : wait ? 'We have not scanned this one yet. Your vote moves it up the list.' : 'On our list for street scans. The aerial version works today.';
  page({
    path: `/cities/${c.id}/`, title: `${c.name}, ${st} in 3D: ${NAME}`, desc: `Open ${c.name}, ${c.state} in 3D. ${say}`, listing: Boolean(open || here2.length),
    body: `<main class="doc"><h1>${esc(c.name)}, ${st}</h1><p class="lead">${esc(say)}</p>
<p class="acts"><a class="btn" href="/examples/look/?at=${here2[0]?.id || `${c.at[1]},${c.at[0]}`}">Open ${esc(c.name)} in 3D</a>${wait && c.vote ? `<a class="btn line" href="${esc(c.vote)}" ${NEW}>Vote for ${esc(c.name)}</a>` : ''}${open ? `<a class="btn line" href="/v1/cities/${c.id.split('/')[1]}.json">Get the data</a>` : ''}</p>
<h2>Run an example here</h2><div class="gallery all">${examples.filter(e => e.any || open).slice(0, 6).map(e => shot(e).replace(`/examples/${e.id}/"`, `/examples/${e.id}/?at=${here2[0]?.id || `${c.at[1]},${c.at[0]}`}"`)).join('')}</div>
${c.schools.length ? `<p class="note">Near ${esc(c.schools.join(', '))}.</p>` : ''}</main>`,
  });
}

// ---- Docs ----
const guide = json('docs/nav.json').flatMap(([group, items]) => items.map(([id, name, file, at]) => ({ group, id, name, file: file || `docs/${id}.md`, path: at || (id === 'introduction' ? '/docs/' : `/docs/${id}/`) })));
const relink = (s, dir) => s.replace(/\]\((?!https?:|#|\/)([^)#]+)(#[^)]*)?\)/g, (_, h, hash = '') => { const p = join(dir, h), g = guide.find(g => g.file === p); return `](${g ? g.path : p === 'docs/README.md' ? '/docs/' : `${REPO}/blob/main/${p}`}${hash})`; }).replaceAll(`](${SITE}/`, '](/');
// The field tables come from the data itself, so they cannot drift from it.
const fields = Object.entries(layers).map(([k, l]) => {
  const all = json(`site/v1/cities/somerville/${k}.geojson`).features, seen = {};
  for (const f of all) for (const [n, v] of Object.entries(f.properties)) { const s = seen[n] ||= { n: 0, v: new Map() }; if (v !== null && v !== '') { s.n++; s.v.set(v, (s.v.get(v) || 0) + 1); } }
  const rows = Object.entries(seen).filter(([, s]) => s.n).map(([n, s]) => { const top = [...s.v].sort((a, b) => b[1] - a[1]), nums = top.every(t => typeof t[0] === 'number');
    const eg = nums ? `${num(top.reduce((m, t) => Math.min(m, t[0]), Infinity))} to ${num(top.reduce((m, t) => Math.max(m, t[0]), -Infinity))}` : /^https?:/.test(top[0][0]) ? 'Link to the street photo' : top.slice(0, top.length > 12 ? 3 : 5).map(t => String(t[0]).replace(/\|/g, '/')).join(', ') + (top.length > 5 ? ', and more' : '');
    return `| \`${n}\` | ${eg} | ${s.n === all.length ? 'All' : s.n / all.length < .01 ? 'Under 1%' : Math.min(99, Math.round(s.n / all.length * 100)) + '%'} |`; });
  return `## ${k}\n\n${l.about}${l.about.endsWith('.') ? '' : '.'} ${num(l.count)} items. [Get the file](/v1/cities/somerville/${k}.geojson)\n\n| Field | Values | Filled in |\n| --- | --- | --- |\n${rows.join('\n')}\n`;
}).join('\n');
const slug = s => s.toLowerCase().replace(/<[^>]+>|&[a-z#0-9]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const side = now => `<aside class="side" id="side"><div class="seek"><input type="search" id="seek" placeholder="Search the docs" aria-label="Search the docs" autocomplete="off"><div id="hits" hidden></div></div><nav aria-label="Docs">${[...new Set(guide.map(g => g.group))].map(n => `<h2>${n}</h2>${guide.filter(g => g.group === n).map(g => `<a href="${g.path}"${g === now ? ' aria-current="page"' : ''}>${esc(g.name)}</a>`).join('')}`).join('')}</nav></aside>`;
const words = [];
guide.forEach((g, i) => {
  const text = relink(read(g.file).replace('<!-- fields -->', () => fields), dirname(g.file) === '.' ? '' : dirname(g.file)), toc = [], used = new Set();
  const lead = text.split('\n').find((l, n) => n && l && !/^[#>|`\-[]/.test(l)) || '', plain = lead.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*`]/g, '');
  const html = marked.parse(text).replace(/<(h[23])>(.*?)<\/\1>/g, (_, h, t) => { let id = slug(t); while (used.has(id)) id += '-2'; used.add(id); if (h === 'h2') toc.push([id, t]); return `<${h} id="${id}"><a href="#${id}">${t}</a></${h}>`; })
    .replace(/<pre>/g, '<div class="snip"><button class="copy" aria-label="Copy this code">Copy</button><pre>').replace(/<\/pre>/g, '</pre></div>').replace(/<table>/g, '<div class="table"><table>').replace(/<\/table>/g, '</table></div>').replace(/<tr>\n<th><\/th>/g, '<tr>\n<td></td>')
    .replace(/<h1>(.*?)<\/h1>/, (_, t) => `<div class="title"><h1>${t}</h1><button class="btn line small" id="copypage" data-md="/docs/${g.id}.md">${icon.copy}<span>Copy page</span></button></div>`)
    .replace(/<ul>(?=\s*<li><strong><a)/, '<ul class="picks">');
  put(`docs/${g.id}.md`, text);
  words.push({ t: g.name, g: g.group, u: g.path, x: text.replace(/```[a-z]*|[`*|#]|\]\([^)]*\)|\[|---/g, ' ').replace(/\s+/g, ' ') });
  const link = (o, rel, w) => o ? `<a href="${o.path}" rel="${rel}"><span>${w}</span>${esc(o.name)}</a>` : '<i></i>';
  page({ path: g.path, title: `${g.name}: ${NAME} docs`, desc: plain || g.name, cls: 'docs', scripts: '<script src="/assets/docs.js" type="module"></script>', under: '/docs/',
    body: `<main class="book"><button class="btn line small" id="menu" aria-expanded="false" aria-controls="side">All docs pages</button>${side(g)}<article class="doc">${html}<div class="turn">${link(guide[i - 1], 'prev', 'Before this')}${link(guide[i + 1], 'next', 'Next')}</div></article><aside class="toc">${toc.length > 1 ? `<h2>On this page</h2>${toc.map(([id, t]) => `<a href="#${id}">${t}</a>`).join('')}` : ''}</aside></main>` });
});
put('docs/search.json', JSON.stringify(words));
page({ path: '/v1/', title: `API: ${NAME}`, desc: 'Plain web addresses for every block and layer. No key needed.', body: `<main class="doc"><h1>API</h1><p class="lead">Plain web addresses. No key, no account.</p><table><tr><th>Address</th><th>What you get</th></tr>${[['/v1/blocks.json', 'Streets ready to open'], ['/v1/cities.json', 'Every city and its status'], ['/v1/cities/somerville.json', 'Data layers in Somerville'], ['/v1/cities/somerville/signs.geojson', 'One layer, as GeoJSON'], ['/v1/find.json?q=416 Broadway, Nashville TN', 'Where an address is']].map(([u, d]) => `<tr><td><a href="${esc(encodeURI(u))}">${esc(u)}</a></td><td>${d}</td></tr>`).join('')}</table><p><a href="/docs/api/">Read the API docs</a></p></main>` });
page({ path: '/404', file: '404.html', title: `Page not found: ${NAME}`, desc: 'This page does not exist.', listing: false, body: '<main class="doc"><h1>No street here</h1><p class="lead">This page does not exist.</p><p class="acts"><a class="btn" href="/examples/">See the examples</a><a class="btn line" href="/">Go to the start</a></p></main>' });

put('map.json', JSON.stringify(cities.map(({ id, name, state, status, schools, public_data, vote, at }) => ({ id, name, state, status, schools, public_data, vote, at }))));
cpSync(join(root, 'examples/examples.json'), join(dist, 'examples/examples.json'));
for (const f of ['index.json', 'AGENTS.md']) cpSync(join(root, f), join(dist, f));
put('llms.txt', read('llms.txt').trimEnd() + '\n\n## Docs pages\n\n' + guide.map(g => `- [${g.name}](${SITE}/docs/${g.id}.md)`).join('\n') + '\n');
put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u => `<url><loc>${u}</loc></url>`).join('')}</urlset>\n`);
put('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
const gone = blocks.filter(b => !existsSync(join(here, 'v1/blocks', b.file)));
if (gone.length) console.log(`Missing scan files for ${gone.map(b => b.id).join(', ')}. Run: node site/get-blocks.mjs`);
console.log(`Built ${urls.length} pages, ${examples.length} examples, ${blocks.length} blocks`);
