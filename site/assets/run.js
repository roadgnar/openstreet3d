const $ = s => document.querySelector(s), out = $('output'), q = new URLSearchParams(location.search), id = document.currentScript?.dataset.example || document.querySelector('[data-example]').dataset.example;
document.addEventListener('click', e => {
  const o = e.target.closest('[data-open]'), c = e.target.closest('[data-close]');
  if (o) for (const a of document.querySelectorAll('aside')) a.hidden = a.id !== o.dataset.open || !a.hidden;
  if (c) c.closest('aside').hidden = true;
});
addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('aside').forEach(a => { a.hidden = true; }); });
const at = q.get('at') || 'davis-square'; document.querySelectorAll('[data-at]').forEach(a => a.classList.toggle('on', a.dataset.at === at));
if (q.get('bare')) document.body.classList.add('bare');
if (q.get('code')) $('#code').hidden = false;
if (/^-?\d/.test(at)) out.textContent = 'Building this street from public LiDAR. It takes about 10 seconds.';
const src = $('.src'), credit = at === 'davis-square' ? 'Davis Square, Somerville. Cyvl street scan, with roofs from US Geological Survey LiDAR.' : 'Shape from US Geological Survey LiDAR, color from USDA aerial photos. Walls between roof and ground are filled in.';
try { await import(`/examples/${id}/run.js`); src.textContent = id === 'repairs' ? 'Cyvl road survey, November 2025' : credit; document.body.dataset.ready = 1; }
catch (e) { console.error(e); out.textContent = e.message || 'This street did not load. Try another one.'; $('#move').hidden = false; document.body.dataset.ready = 'off'; }
