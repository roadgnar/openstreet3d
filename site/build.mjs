// Builds the website into site/dist. Nothing to install. Run: node site/build.mjs
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..'), dist = join(here, 'dist');

// Change the name or address of the project here.
const NAME = 'OpenStreet3D', SITE = 'https://openstreet3d.org', REPO = 'https://github.com/roadgnar/openstreet3d';
// The docs are a Mintlify site made from docs/. Set DOCS_URL to preview against a local copy.
const DOCS = process.env.DOCS_URL || 'https://docs.openstreet3d.org';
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

// One line icon each. Add more in site/icons.json.
const icon = Object.fromEntries(Object.entries(json('site/icons.json')).map(([k, d]) => [k, `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`]));
// A classic Mac window around anything we mock up.
const bar = middle => `<div class="bar"><span class="lights" aria-hidden="true"><i></i><i></i><i></i></span>${middle}</div>`;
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
function page({ path, file, title, desc, body, scripts = '', listing = true, foot = true, cls = '', image = 'share.jpg', ld, head = '', under = path }) {
  const url = SITE + path, nav = [['/examples/', 'Examples', 'box'], ['/#cities', 'Cities', 'pin'], [DOCS, 'Docs', 'book'], ['/showcase/', 'Showcase', 'image']];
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
<link rel="stylesheet" href="/assets/style.css">${head}
<script>try{if(localStorage.theme==='dark')document.documentElement.dataset.theme='dark'}catch{}</script>${ld ? `\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body class="${cls}">
<header class="top"><a class="logo" href="/">${MARK}<span>${NAME}</span></a><nav aria-label="Main">${nav.map(([h, n, i]) => `<a href="${h}"${h === DOCS ? ` ${NEW}` : under.startsWith(h.replace('#', '')) ? ' aria-current="page"' : ''}>${icon[i]}${n}</a>`).join('')}</nav><div class="end"><button id="theme" aria-label="Switch between day and night">${icon.theme}</button><a class="btn small line gh" href="${REPO}" ${NEW}>${icon.star}<span>Star</span></a></div></header>
${body}
${foot ? `<footer><p>${MARK}Built by <a href="https://cyvl.com" ${NEW}>Cyvl</a> and contributors. Code is MIT and our data is CC BY 4.0. Federal data is public domain.</p><nav aria-label="Footer"><a href="${DOCS}/api" ${NEW}>API</a><a href="${DOCS}/license" ${NEW}>License</a><a href="${DOCS}/contribute" ${NEW}>Contribute</a><a href="/llms.txt">llms.txt</a><a href="${REPO}" ${NEW}>GitHub</a></nav></footer>` : ''}
<script src="/assets/site.js" type="module"></script>${scripts}
<script defer src="/_vercel/insights/script.js"></script>
</body>
</html>
`);
  if (listing) urls.push(url);
}

rmSync(dist, { recursive: true, force: true }); mkdirSync(dist, { recursive: true });
for (const d of ['assets', 'lib', 'v1']) cpSync(join(here, d), join(dist, d), { recursive: true });

// ---- API: plain files, no key ----
put('v1/blocks.json', JSON.stringify({ about: 'Streets you can open in 3D. Any other US street works too: pass "latitude,longitude".', blocks: blocks.map(b => ({ id: b.id, name: b.name, city: b.city, state: b.state, kind: b.kind, captured: b.captured, origin: b.origin, points: b.points, source: b.source, license: b.license, info: `${SITE}/v1/blocks/${b.id}.json`, data: `${SITE}/v1/blocks/${b.id}.bin`, open: `${SITE}/examples/look/?at=${b.id}` })) }, null, 1));
put('v1/cities.json', JSON.stringify({ about: 'Cities on the list. "open" has street data you can download now.', cities: cities.map(c => ({ id: c.id, name: c.name, state: c.state, status: c.public_data ? 'open' : c.status, lat: c.at[1], lon: c.at[0], layers: c.public_data ? `${SITE}/v1/cities/${c.id.split('/')[1]}.json` : undefined })) }, null, 1));
put('v1/cities/somerville.json', JSON.stringify({ id: 'ma/somerville', name: 'Somerville', state: 'Massachusetts', captured: '2025-11', license: 'CC-BY-4.0', credit: `${NAME}, built by Cyvl and contributors`, layers }, null, 1));
put('v1/index.json', JSON.stringify({ name: NAME, key: 'none needed', docs: DOCS, endpoints: { blocks: `${SITE}/v1/blocks.json`, mcp: `${SITE}/mcp`, cities: `${SITE}/v1/cities.json`, somerville: `${SITE}/v1/cities/somerville.json`, find: `${SITE}/v1/find.json?q=416 Broadway, Nashville TN` } }, null, 1));

// ---- Home ----
const DESC = 'Real streets in 3D, measured from LiDAR and street photos. Free and open source. Design, survey and simulate on the street as it stands today.';
const cyvl = { '@type': 'Organization', name: 'Cyvl', url: 'https://cyvl.com' };
const pic = { robot: 'robot', flood: 'drop', antenna: 'antenna', drive: 'car', section: 'cut', repairs: 'wrench', ramps: 'ramp', measure: 'ruler', look: 'eye' };
const shot = e => `<a class="ex" href="/examples/${e.id}/"><b>${icon[pic[e.id]]}${esc(e.name)}</b><span>${esc(e.say)}</span></a>`;
const search = (to, label = 'Open') => `<form class="find" data-to="${to}">${icon.search}<input type="search" name="q" placeholder="416 Broadway, Nashville TN" aria-label="Street address" autocomplete="off" required><button class="btn">${icon.play}${label}</button><p role="status"></p></form>`;
const uses = json('site/uses.json');
const use = u => `<article class="use" id="${u.id}"><div><h3>${esc(u.name)}</h3><p class="swap">${esc(u.swap)}</p><p>${esc(u.text)}</p><ul>${u.points.map(x => `<li>${icon.check}${esc(x)}</li>`).join('')}</ul><p class="state">In development${u.try ? `<a class="btn small line" href="${u.try}">${icon.play}Run the starter code</a>` : ''}</p></div>
<figure class="win">${bar(`<b>${esc(u.ask)}</b>`)}<img src="/assets/use-${u.id}.webp" width="1800" height="1125" loading="lazy" alt="${esc(u.alt)}"><figcaption>${esc(u.answer)}</figcaption></figure></article>`;
const term = {
  agent: ['Agent', PROMPT, `<b>&rsaquo;</b> Help me build something on a real American street with OpenStreet3D.

  <i>1.</i> Read <u>${SITE}/llms.txt</u>
  <i>2.</i> Ask me what I want to build, and which street or address to use.
  <i>3.</i> Start from the closest example at <u>${SITE}/examples/</u>
     and get it running on that street.
  <i>4.</i> Show me it working, then help me make it mine.`],
  mcp: ['MCP', `claude mcp add --transport http openstreet3d ${SITE}/mcp`, `<b>$</b> claude mcp add --transport http openstreet3d <u>${SITE}/mcp</u>
<b>$</b> claude

<b>&rsaquo;</b> Which cities in Texas have street data?
<b>&rsaquo;</b> Where are the curb ramps near Davis Square, and which have no warning dots?
<b>&rsaquo;</b> Get me the code for the flood example and run it on my street.

<s># works with any agent that speaks MCP, no key needed</s>`],
  api: ['API', `curl "${SITE}/v1/cities.json"
curl "${SITE}/v1/cities/somerville/signs.geojson"
curl "${SITE}/v1/find.json?q=416+Broadway+Nashville+TN"`, `<b>$</b> curl <u>"${SITE}/v1/cities.json"</u>             <s># every city</s>
<b>$</b> curl <u>"${SITE}/v1/cities/somerville/signs.geojson"</u>
<b>$</b> curl <u>"${SITE}/v1/find.json?q=416+Broadway+Nashville+TN"</u>

{ "address": "416 BROADWAY, NASHVILLE, TN, 37203",
  "lat": 36.160786, "lon": -86.777887 }`],
  python: ['Python', `pip install "openstreet3d @ git+${REPO}#subdirectory=sdk"

import openstreet3d as os3d
street = os3d.open("416 Broadway, Nashville TN")
street.save("broadway.laz")`, `<b>$</b> pip install <u>"openstreet3d @ git+${REPO}#subdirectory=sdk"</u>
<b>$</b> python

<b>&gt;&gt;&gt;</b> <em>import</em> openstreet3d <em>as</em> os3d
<b>&gt;&gt;&gt;</b> street = os3d.open(<u>"416 Broadway, Nashville TN"</u>)
<b>&gt;&gt;&gt;</b> len(street)
<s>350540</s>
<b>&gt;&gt;&gt;</b> street.save(<u>"broadway.laz"</u>)     <s># opens in QGIS and CloudCompare</s>`],
};
const github = (cls = 'line', label = 'View on GitHub') => `<a class="btn ${cls}" href="${REPO}" ${NEW}>${icon.github}<span>${label}</span></a>`;

// The map is drawn once, here, from the city list. Names in `side` are always shown, the rest on hover.
const need = createRequire(import.meta.url), d3 = need('./vendor/d3.min.js'), topo = need('./vendor/topojson-client.min.js'), us = json('site/vendor/states.json');
const albers = d3.geoAlbersUsa().scale(1300).translate([487.5, 305]), scanned = cities.filter(c => c.status !== 'coming_soon').sort((a, b) => a.name.localeCompare(b.name));
const side = { 'wa/seattle': -1, 'ca/san-francisco': -1, 'ca/los-angeles': -1, 'ca/san-diego': -1, 'ny/new-york-city': 1, 'ma/boston': 1, 'pa/philadelphia': 1, 'dc/washington': 1, 'fl/miami': 1, 'ga/atlanta': 1, 'tn/nashville': 1, 'tx/austin': -1, 'la/new-orleans': 1, 'co/denver': 1, 'nv/las-vegas': 1, 'mn/minneapolis': -1, 'mo/st-louis': -1, 'id/boise': 1, 'nc/charlotte': 1, 'az/phoenix': 1 };
const st2 = c => c.id.slice(0, 2).toUpperCase();
const chart = `<div class="map"><svg viewBox="0 0 975 610" role="group" aria-label="Map of ${scanned.length} US cities">
<defs><radialGradient id="dot" cx=".5" cy=".95" r=".95"><stop offset="0" stop-color="#a6e3ff"/><stop offset=".5" stop-color="#2f80f2"/><stop offset="1" stop-color="#1150cc"/></radialGradient></defs>
<path class="land" d="${d3.geoPath().digits(1)(topo.merge(us, us.objects.states.geometries))}"/><path class="edge" d="${d3.geoPath().digits(1)(topo.mesh(us, us.objects.states, (a, b) => a !== b))}"/>
${scanned.map(c => { const [x, y] = albers(c.at).map(v => +v.toFixed(1)), s = side[c.id]; return `<a href="/cities/${c.id}/" data-x="${x}" data-y="${y}" data-n="${esc(c.name)}, ${st2(c)}" data-s="${c.public_data ? 'Data ready to download' : 'Street model on the way'}" aria-label="${esc(c.name)}, ${st2(c)}"><circle cx="${x}" cy="${y}" r="5"/>${s ? `<text x="${x + s * (c.id === 'ga/atlanta' ? 4 : 10)}" y="${y + (c.id === 'ga/atlanta' ? 13 : 4.5)}"${s < 0 ? ' text-anchor="end"' : ''}>${esc(c.name.replace(' City', '').replace('Washington', 'Washington DC'))}</text>` : ''}</a>`; }).join('\n')}</svg><p id="tip" hidden><b></b><span></span></p></div>`;

page({
  path: '/', title: `${NAME}: real streets in 3D, free and open source`, desc: DESC, cls: 'home', head: '<noscript><style>.hero.opening .say{opacity:1}.hero .intro,.hero .flat{display:none}</style></noscript>',
  ld: { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebSite', name: NAME, url: SITE, description: DESC, publisher: cyvl },
    { '@type': 'Dataset', name: NAME, description: 'Street LiDAR, photos and measured 3D models of US city streets.', url: `${SITE}/v1/index.json`, license: 'https://creativecommons.org/licenses/by/4.0/', creator: cyvl, isAccessibleForFree: true },
    { '@type': 'SoftwareSourceCode', name: NAME, codeRepository: REPO, license: 'https://opensource.org/license/mit', programmingLanguage: ['JavaScript', 'Python'], creator: cyvl } ] },
  scripts: '<script src="/assets/home.js" type="module"></script><script src="/assets/map.js" type="module"></script>',
  body: `<main>
<section class="hero opening"><video class="loop" muted loop playsinline preload="auto" poster="/assets/hero.webp" aria-label="Moving down a real street in 3D"><source media="(max-width:860px)" src="/assets/hero-small.mp4" type="video/mp4"><source src="/assets/hero.mp4" type="video/mp4"></video>
<video class="intro" autoplay muted playsinline preload="auto" poster="/assets/map.webp" aria-hidden="true"><source media="(max-width:860px)" src="/assets/intro-small.mp4" type="video/mp4"><source src="/assets/intro.mp4" type="video/mp4"></video>
<p class="flat" aria-hidden="true">The world isn't 2D.</p>
<div class="say"><h1>Finally, do anything on a real street in 3D.</h1><p>Free and open source.</p>
<div class="acts">${copy('prompt', 'Copy prompt for your agent')}${github()}</div><pre id="prompt" hidden>${esc(PROMPT)}</pre></div></section>

<section class="in uses"><header><h2>What it replaces</h2><p>Engineers, surveyors and city crews buy separate software and measure the same street over and over. With OpenStreet3D they all work from one measured model, and AI does the drafting.</p></header>
${uses.map(use).join('\n')}</section>

<section class="in cities" id="cities"><header><h2>Cities</h2><p>We have scanned streets in ${scanned.length} cities. The 3D models go up as they finish.</p></header>
${chart}
<div class="under"><details><summary>See the list</summary><p>${scanned.map(c => `<a href="/cities/${c.id}/">${esc(c.name)}</a>`).join('')}</p></details><p>Need a city we don't have? <a href="${REPO}/issues/new?template=request-a-city.yml" ${NEW}>Ask us</a>, or <a href="${DOCS}/contribute" ${NEW}>add it yourself</a>.</p></div></section>

<section class="in start"><header><h2>Get started</h2><p>No key and no account.</p></header>
<div class="win term">${bar(`<div class="tabs" role="tablist">${Object.entries(term).map(([k, [n]], i) => `<button role="tab" id="t-${k}" aria-controls="c-${k}" aria-selected="${!i}">${n}</button>`).join('')}</div>`)}
${Object.entries(term).map(([k, [, plain, html]], i) => `<div class="pane" id="c-${k}" role="tabpanel" aria-labelledby="t-${k}"${i ? ' hidden' : ''}><pre tabindex="0"><code>${html}</code></pre><pre id="k-${k}" hidden>${esc(plain)}</pre>${copy('k-' + k, 'Copy', 'small')}</div>`).join('')}</div>
<div class="yours"><h3>Open your own street</h3>${search('look')}</div></section>

<section class="in qa"><h2>Questions people ask</h2><div>
<h3>Is it really free?</h3><p>Yes. The code is MIT and our data is CC BY 4.0. Use it for paid work, just credit it.</p>
<h3>How is it different from Google Maps?</h3><p>You can download the data, take measurements from it and use it in your own software. Google Maps does not allow that.</p>
<h3>Can I open it in Civil 3D, Revit or QGIS?</h3><p>Yes. QGIS opens LAS and LAZ files directly. For Civil 3D and Revit, save a LAS and bring it in through ReCap.</p>
<h3>Can I stamp drawings from it?</h3><p>No. Use it for planning, concepts and quantities. A licensed surveyor still needs to check it before you build. We <a href="${DOCS}/accuracy" ${NEW}>publish how we check accuracy</a>.</p>
<h3>Who makes it?</h3><p><a href="https://cyvl.com" ${NEW}>Cyvl</a> scans the streets and started the project. Anyone can contribute.</p></div></section>

<section class="in last"><div><h2>Build something on a real street.</h2><div class="acts">${copy('prompt', 'Copy prompt for your agent')}<a class="btn line" href="${DOCS}" ${NEW}>${icon.book}Read the docs</a></div></div></section>
</main>`,
});

// ---- Examples ----
page({
  path: '/examples/', title: `Examples: ${NAME}`, desc: 'Working tools on real streets. Run one, read the code, then move it to your own city.', cls: 'home',
  body: `<main class="in uses top0"><header><h1>Examples</h1><p>Tools we are building on real streets. Each one will run in your browser, with code you can copy and point at your own city.</p></header>${uses.map(use).join('\n')}
<section class="starter"><header><h2>Starter code</h2><p>Short files that run on raw LiDAR today.</p></header><div class="list">${examples.map(shot).join('')}</div></section></main>`,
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
<div class="hud"><h1>${esc(e.name)}</h1><output>Loading the street</output><p class="src"></p><div class="actions"><button class="btn small" data-open="move">${icon.pin}${e.any ? 'Use another street' : 'Use another city'}</button><button class="btn small line" data-open="code">${icon.code}Code</button></div></div>
<aside id="code" hidden><header><h2>index.js</h2><button data-close aria-label="Close">Close</button></header><pre><code id="source">${esc(code)}</code></pre><footer>${copy('source', 'Copy code')}<a class="btn line" href="${REPO}/blob/main/examples/${e.id}/index.js" ${NEW}>Open on GitHub</a></footer></aside>
<aside id="move" hidden><header><h2>${e.any ? 'Pick a street' : 'Take it to another city'}</h2><button data-close aria-label="Close">Close</button></header>
${e.any ? `${search(e.id, 'Go')}<div class="spots">${others}</div>` : '<p>This one needs street data that only a scan from the ground can give. Not every city has one yet. Use the prompt below to run it on your city\'s own open data.</p>'}
<h3>Or have your agent do it</h3><pre id="ask">${esc(move(e))}</pre><footer>${copy('ask', 'Copy prompt')}</footer></aside></main>`,
  });
}

// ---- Showcase ----
page({
  path: '/showcase/', title: `Showcase: ${NAME}`, desc: 'What people are building on open 3D streets.',
  body: `<main class="wide"><header class="head"><h1>Showcase</h1><p>What people are building on open 3D streets.</p></header>
${showcase.length ? `<div class="gallery all">${showcase.map(p => `<a class="ex" href="${esc(p.url)}" ${NEW}><img src="${esc(p.image)}" width="960" height="600" loading="lazy" alt=""><b>${esc(p.name)}</b><span>${esc(p.say)} By ${esc(p.by)}.</span></a>`).join('')}</div>` : `<div class="empty"><h2>The first spot is open</h2><p>Send a link and a picture. It can be a game, a class project, a robot test or something half finished. We read every one and add it here.</p></div>`}
<p class="acts"><a class="btn" href="${REPO}/issues/new?template=show-your-project.yml" ${NEW}>${icon.image}Share your project</a><a class="btn line" href="/examples/">${icon.box}Start from an example</a></p></main>`,
});

// ---- Cities ----
for (const c of cities) {
  const open = c.public_data, wait = c.status === 'coming_soon', st = c.id.slice(0, 2).toUpperCase(), here2 = blocks.filter(b => b.city === c.name && b.state === st);
  const say = open ? 'Street LiDAR and photos are ready to download.' : wait ? 'Not scanned yet. The aerial version works today.' : 'The street model is on the way. The aerial version works today.';
  page({
    path: `/cities/${c.id}/`, title: `${c.name}, ${st} in 3D: ${NAME}`, desc: `Open ${c.name}, ${c.state} in 3D. ${say}`, listing: Boolean(open || here2.length),
    body: `<main class="doc"><h1>${esc(c.name)}, ${st}</h1><p class="lead">${esc(say)}</p>
<p class="acts"><a class="btn" href="/examples/look/?at=${here2[0]?.id || `${c.at[1]},${c.at[0]}`}">${icon.eye}Open ${esc(c.name)} in 3D</a>${open ? `<a class="btn line" href="/v1/cities/${c.id.split('/')[1]}.json">${icon.download}Get the data</a>` : ''}</p>
<h2>Run an example here</h2><div class="list">${examples.filter(e => e.any || open).slice(0, 6).map(e => shot(e).replace(`/examples/${e.id}/"`, `/examples/${e.id}/?at=${here2[0]?.id || `${c.at[1]},${c.at[0]}`}"`)).join('')}</div>
${c.schools.length ? `<p class="note">Near ${esc(c.schools.join(', '))}.</p>` : ''}</main>`,
  });
}

// ---- Docs ----
// The field tables come from the data itself, so they cannot drift from it.
const fields = Object.entries(layers).map(([k, l]) => {
  const all = json(`site/v1/cities/somerville/${k}.geojson`).features, seen = {};
  for (const f of all) for (const [n, v] of Object.entries(f.properties)) { const s = seen[n] ||= { n: 0, v: new Map() }; if (v !== null && v !== '') { s.n++; s.v.set(v, (s.v.get(v) || 0) + 1); } }
  const rows = Object.entries(seen).filter(([, s]) => s.n).map(([n, s]) => { const top = [...s.v].sort((a, b) => b[1] - a[1]), nums = top.every(t => typeof t[0] === 'number');
    const eg = nums ? `${num(top.reduce((m, t) => Math.min(m, t[0]), Infinity))} to ${num(top.reduce((m, t) => Math.max(m, t[0]), -Infinity))}` : /^https?:/.test(top[0][0]) ? 'Link to the street photo' : top.slice(0, top.length > 12 ? 3 : 5).map(t => String(t[0]).replace(/\|/g, '/')).join(', ') + (top.length > 5 ? ', and more' : '');
    return `| \`${n}\` | ${eg} | ${s.n === all.length ? 'All' : s.n / all.length < .01 ? 'Under 1%' : Math.min(99, Math.round(s.n / all.length * 100)) + '%'} |`; });
  return `## ${k}\n\n${l.about}${l.about.endsWith('.') ? '' : '.'} ${num(l.count)} items. [Get the file](${SITE}/v1/cities/somerville/${k}.geojson)\n\n| Field | Values | Filled in |\n| --- | --- | --- |\n${rows.join('\n')}\n`;
}).join('\n');
const table = read('docs/layers.mdx'), made = table.replace(/(fields:start \*\/\}\n)[\s\S]*?(\{\/\* fields:end)/, (_, a, b) => `${a}\n${fields}\n${b}`);
if (made !== table) writeFileSync(join(root, 'docs/layers.mdx'), made);
page({ path: '/v1/', title: `API: ${NAME}`, desc: 'Plain web addresses for every block and layer. No key needed.', body: `<main class="doc"><h1>API</h1><p class="lead">Plain web addresses. No key, no account.</p><table><tr><th>Address</th><th>What you get</th></tr>${[['/v1/blocks.json', 'Streets ready to open'], ['/v1/cities.json', 'Every city and its status'], ['/v1/cities/somerville.json', 'Data layers in Somerville'], ['/v1/cities/somerville/signs.geojson', 'One layer, as GeoJSON'], ['/v1/find.json?q=416 Broadway, Nashville TN', 'Where an address is'], ['/mcp', 'The same data for coding agents, over MCP']].map(([u, d]) => `<tr><td><a href="${esc(encodeURI(u))}">${esc(u)}</a></td><td>${d}</td></tr>`).join('')}</table><p><a href="${DOCS}/api" ${NEW}>Read the API docs</a></p></main>` });
page({ path: '/404', file: '404.html', title: `Page not found: ${NAME}`, desc: 'This page does not exist.', listing: false, body: '<main class="doc"><h1>No street here</h1><p class="lead">This page does not exist.</p><p class="acts"><a class="btn" href="/examples/">See the examples</a><a class="btn line" href="/">Go to the start</a></p></main>' });

cpSync(join(root, 'examples/examples.json'), join(dist, 'examples/examples.json'));
for (const f of ['index.json', 'AGENTS.md']) cpSync(join(root, f), join(dist, f));
put('llms.txt', read('llms.txt').trimEnd() + `\n- [Every docs page](${DOCS}/llms.txt)\n`);
put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u => `<url><loc>${u}</loc></url>`).join('')}</urlset>\n`);
put('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
const gone = blocks.filter(b => !existsSync(join(here, 'v1/blocks', b.file)));
if (gone.length) console.log(`Missing scan files for ${gone.map(b => b.id).join(', ')}. Run: node site/get-blocks.mjs`);
console.log(`Built ${urls.length} pages, ${examples.length} examples, ${blocks.length} blocks`);
