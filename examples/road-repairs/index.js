// Find the damage on a road, measure it and write the work order.
import { openModel, save } from 'https://openstreet3d.org/lib/model.js';

const say = document.querySelector('output');
const street = await openModel(document.querySelector('canvas'), { eye: [-66.5, 4.6, .7], look: [-53, -.4, .55], fov: 60, progress: p => { say.textContent = `Loading Elm Street, ${Math.round(p * 100)}%`; } });
const ring = r => r.concat([r[0]]), long = r => ring(r).reduce((s, p, i, a) => s + (i ? Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) : 0), 0) / 2;
const size = r => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2, inside = (r, x, z) => r.reduce((on, p, i) => { const q = r[(i + r.length - 1) % r.length]; return (p[1] > z) !== (q[1] > z) && x < (q[0] - p[0]) * (z - p[1]) / (q[1] - p[1]) + p[0] ? !on : on; }, false);
const all = street.records.filter(r => (r.k === 'crack' || r.k === 'damage') && r.g).map(r => ({ kind: r.k, name: r.n, how: r.w, rings: r.g, feet: r.g.reduce((s, g) => s + long(g), 0) * 3.28084, area: r.g.reduce((s, g) => s + size(g), 0) * 10.7639, at: r.g[0].reduce((s, p) => [s[0] + p[0] / r.g[0].length, s[1] + p[1] / r.g[0].length], [0, 0]) }));
const total = (list, k) => Math.round(list.reduce((s, r) => s + r[k], 0)).toLocaleString(), small = v => (v < 1 ? 'under 1' : String(Math.round(v)));
const show = { crack: true, damage: true }; let picked;

function draw() {
  street.clear(); const list = all.filter(r => show[r.kind]);
  for (const [kind, color] of [['damage', '#ffc21f'], ['crack', '#ff6a1a']]) { const rings = list.filter(r => r.kind === kind).flatMap(r => r.rings); if (!rings.length) continue; if (kind === 'damage') street.area(rings, { color, alpha: .38 }); street.line(rings.map(ring), { color, width: .045, up: .022 }); }
  if (picked && show[picked.kind]) { street.area(picked.rings, { color: '#1769ff', alpha: .75, order: 5 }); street.line(picked.rings.map(ring), { color: '#ffffff', width: .05, order: 6 }); street.label([picked.at[0], .3, picked.at[1]], `${picked.name}, ${measure(picked)}`); }
  const cracks = list.filter(r => r.kind === 'crack'), spots = list.filter(r => r.kind === 'damage');
  say.textContent = picked ? `${picked.name}. ${picked.how}. ${measure(picked)}.` : [cracks.length && `${cracks.length} cracks, ${total(cracks, 'feet')} feet in total.`, spots.length && `${spots.length} damaged spots, ${total(spots, 'area')} square feet.`, 'Click one to see its size.'].filter(Boolean).join(' ');
}
const measure = r => (r.kind === 'crack' ? `${small(r.feet)} ft` : `${small(r.area)} sq ft`);

const actions = document.querySelector('.actions'), add = (text, cls, press) => { const b = actions.appendChild(document.createElement('button')); b.textContent = text; b.className = `btn small ${cls}`; b.onclick = () => press(b); return b; };
for (const [kind, text] of [['crack', 'Cracks'], ['damage', 'Damaged spots']]) add(text, '', b => { show[kind] = !show[kind]; picked = null; b.classList.toggle('line', !show[kind]); b.setAttribute('aria-pressed', show[kind]); draw(); }).setAttribute('aria-pressed', true);
add('Save work order', 'line', () => save(['item,type,severity,length_ft,area_sqft,feet_along_street,side', ...all.filter(r => show[r.kind]).map((r, i) => [i + 1, r.name, r.how, r.kind === 'crack' ? r.feet.toFixed(1) : '', r.kind === 'damage' ? r.area.toFixed(1) : '', Math.round((r.at[0] + 86) * 3.28084), r.at[1] < 0 ? 'left' : 'right'].join(','))].join('\n'), 'elm-street-work-order.csv'));
street.onClick((x, z) => { const near = all.filter(r => show[r.kind]).map(r => [r.rings.some(g => inside(g, x, z)) ? 0 : Math.min(...r.rings.flat().map(p => Math.hypot(p[0] - x, p[1] - z))), r]).sort((a, b) => a[0] - b[0])[0]; picked = near && near[0] < .35 ? near[1] : null; draw(); });
draw();
