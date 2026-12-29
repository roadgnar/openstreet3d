// Runs an example page: the panels, and a still picture until the street is ready.
const $ = s => document.querySelector(s), id = document.querySelector('[data-example]').dataset.example, q = new URLSearchParams(location.search);
document.addEventListener('click', e => { const o = e.target.closest('[data-open]'), c = e.target.closest('[data-close]'); if (o) for (const a of document.querySelectorAll('aside')) a.hidden = a.id !== o.dataset.open || !a.hidden; if (c) c.closest('aside').hidden = true; });
addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('aside').forEach(a => { a.hidden = true; }); });
if (q.get('bare')) document.body.classList.add('bare');
try { await import(`/examples/${id}/run.js`); $('.still').classList.add('gone'); document.body.dataset.ready = 1; }
catch (e) { console.error(e); $('output').textContent = /webgl/i.test(e.message) ? 'This browser cannot draw 3D. Try a recent version of Chrome, Safari or Firefox.' : e.message || 'The street did not load. Try again.'; document.body.dataset.ready = 'off'; }
