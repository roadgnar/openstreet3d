// Point anywhere near a city and it lights up, so small dots in busy areas are easy to hit.
const map = document.querySelector('.map'), svg = map.querySelector('svg'), tip = document.querySelector('#tip');
const all = [...svg.querySelectorAll('a')].map(el => ({ el, x: +el.dataset.x, y: +el.dataset.y })); let now;
const show = c => {
  if (c === now) return; now?.el.classList.remove('on'); now = c; tip.hidden = !c; svg.classList.toggle('hot', !!c); if (!c) return;
  c.el.classList.add('on'); tip.children[0].textContent = c.el.dataset.n; tip.children[1].textContent = c.el.dataset.s;
  const k = svg.clientWidth / 975, w = tip.offsetWidth / 2 + 4;
  tip.style.left = Math.max(w, Math.min(map.clientWidth - w, c.x * k)) + 'px'; tip.style.top = c.y * k + 'px';
};
const near = e => {
  const b = svg.getBoundingClientRect(), k = 975 / b.width, x = (e.clientX - b.left) * k, y = (e.clientY - b.top) * k;
  const best = all.reduce((m, c) => { const d = Math.hypot(c.x - x, c.y - y); return d < m.d ? { c, d } : m; }, { d: Math.max(34, 26 * k) }); return best.c;
};
svg.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') show(near(e)); });
svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') show(); });
// The first tap on a phone names the city. A second tap opens it.
svg.addEventListener('click', e => { if (!e.detail) return; e.preventDefault(); const c = near(e), again = c && c === now; show(c); if (c && (again || e.pointerType === 'mouse')) location.href = c.el.getAttribute('href'); });
all.forEach(c => { c.el.addEventListener('focus', () => { if (c.el.matches(':focus-visible')) show(c); }); c.el.addEventListener('blur', () => show()); });
