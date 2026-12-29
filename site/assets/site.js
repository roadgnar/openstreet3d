const $ = s => document.querySelector(s), root = document.documentElement;
const top = $('.top'), on = () => top.classList.toggle('on', scrollY > 20); addEventListener('scroll', on, { passive: true }); on();
$('#theme').onclick = () => { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; try { localStorage.theme = root.dataset.theme; } catch {} dispatchEvent(new Event('theme')); };
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-copy]'); if (!b) return;
  const label = b.querySelector('span'), was = b.dataset.was ||= label.textContent, text = $(b.dataset.copy).textContent;
  try { await navigator.clipboard.writeText(text); label.textContent = b.dataset.copy === '#prompt' || b.dataset.copy === '#ask' ? 'Copied. Paste it into your agent' : 'Copied'; }
  catch { const p = $(b.dataset.copy); p.hidden = false; getSelection().selectAllChildren(p); label.textContent = 'Press Ctrl+C to copy'; }
  setTimeout(() => { label.textContent = was; }, 2600);
});
document.querySelectorAll('.tabs').forEach(t => { const all = [...t.children]; all.forEach((b, i) => { b.onclick = () => all.forEach(x => { x.setAttribute('aria-selected', x === b); $('#' + x.getAttribute('aria-controls')).hidden = x !== b; }); b.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = all[(i + d + all.length) % all.length]; n.focus(); n.click(); } }; }); });
document.querySelectorAll('.find').forEach(f => f.addEventListener('submit', async e => {
  e.preventDefault(); const q = f.q.value.trim(), say = f.querySelector('[role=status]'), go = at => { location.href = `/examples/${f.dataset.to}/?at=${at}`; };
  const c = q.match(/^(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)$/); if (c) return go(`${c[1]},${c[2]}`);
  say.textContent = 'Finding that street';
  try { const r = await fetch('/v1/find.json?q=' + encodeURIComponent(q)), j = await r.json(); if (!r.ok) throw Error(j.error.message); say.textContent = `Opening ${j.results[0].address}`; go(j.results[0].at); }
  catch (x) { say.textContent = x instanceof SyntaxError || x instanceof TypeError ? 'The address search is not answering. Try coordinates like 36.1610,-86.7775' : x.message; }
}));
