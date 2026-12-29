const $ = s => document.querySelector(s), side = $('#side'), menu = $('#menu'), seek = $('#seek'), hits = $('#hits'), nav = side.querySelector('nav');
menu.onclick = () => menu.setAttribute('aria-expanded', side.classList.toggle('on'));
const now = side.querySelector('[aria-current]'); if (now && now.offsetTop > side.clientHeight - 60) side.scrollTop = now.offsetTop - 200;
const said = (b, t, was) => { b.textContent = t; setTimeout(() => { b.textContent = was; }, 1800); };
document.querySelectorAll('.copy').forEach(b => { b.onclick = async () => { try { await navigator.clipboard.writeText(b.nextElementSibling.textContent.trimEnd()); said(b, 'Copied', 'Copy'); } catch { getSelection().selectAllChildren(b.nextElementSibling); said(b, 'Selected', 'Copy'); } }; });
const whole = $('#copypage'); if (whole) whole.onclick = async () => { const s = whole.querySelector('span'); try { await navigator.clipboard.writeText(await (await fetch(whole.dataset.md)).text()); said(s, 'Copied', 'Copy page'); } catch { location.href = whole.dataset.md; } };

// Search every page in the browser.
let pages; const safe = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
seek.onfocus = () => { pages ||= fetch('/docs/search.json').then(r => r.json()); };
seek.oninput = async () => {
  const q = seek.value.trim().toLowerCase(), parts = q.split(/\s+/); hits.hidden = !q; nav.hidden = !!q; if (!q) return;
  const all = await (pages ||= fetch('/docs/search.json').then(r => r.json())); if (seek.value.trim().toLowerCase() !== q) return;
  const found = all.map(p => { const t = p.t.toLowerCase(), x = p.x.toLowerCase(); return { p, s: parts.every(w => t.includes(w) || x.includes(w)) ? parts.reduce((n, w) => n + (t.includes(w) ? 20 : 0) + Math.min(6, x.split(w).length - 1), 0) : 0, i: Math.max(0, x.indexOf(parts[0])) }; }).filter(f => f.s).sort((a, b) => b.s - a.s).slice(0, 7);
  hits.innerHTML = found.length ? found.map(({ p, i }) => `<a href="${p.u}"><b>${safe(p.t)}</b><span>${safe(p.x.slice(Math.max(0, i - 24), i))}<mark>${safe(p.x.slice(i, i + parts[0].length))}</mark>${safe(p.x.slice(i + parts[0].length, i + 64))}</span></a>`).join('') : '<p>Nothing found. Try a simpler word.</p>';
};
seek.onkeydown = e => { if (e.key === 'Enter') hits.querySelector('a')?.click(); if (e.key === 'Escape') { seek.value = ''; seek.oninput(); } };
addEventListener('keydown', e => { if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !e.target.matches('input'))) { e.preventDefault(); side.classList.add('on'); seek.focus(); } });

const links = new Map([...document.querySelectorAll('.toc a')].map(a => [a.hash.slice(1), a]));
const watch = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting && links.has(e.target.id)) { links.forEach(a => a.classList.remove('on')); links.get(e.target.id).classList.add('on'); } }, { rootMargin: '-80px 0px -70% 0px' });
document.querySelectorAll('.doc h2[id]').forEach(h => watch.observe(h));
