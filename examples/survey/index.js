// Measure a street from your desk. Click the road to cut a section there, then save it for CAD.
import { openModel, dxf, save } from 'https://openstreet3d.org/lib/model.js';

const canvas = document.querySelector('canvas'), say = document.querySelector('output');
const street = await openModel(canvas, { eye: [-58.5, 2.9, .3], look: [-46, .4, .5], progress: p => { say.textContent = `Loading Elm Street, ${Math.round(p * 100)}%`; } });
const feet = m => Math.round(m * 3.28084), panel = document.querySelector('main').appendChild(document.createElement('div')); panel.className = 'panel';
let cut;

function section(x) {
  x = Math.max(-78, Math.min(-30, x));
  const left = street.curb(x, -1), right = street.curb(x, 1), wallL = street.wall(x, -1), wallR = street.wall(x, 1); if (left == null || right == null) return;
  const from = wallL ?? left - 2, to = wallR ?? right + 2, ground = []; for (let z = from; z <= to; z += .1) ground.push([z, street.height(x, z)]);
  cut = { x, left, right, wallL, wallR, from, to, ground };

  street.clear();
  street.line([-1, 1].map(side => { const p = []; for (let a = x - 14; a <= x + 14; a += .5) { const c = street.curb(a, side); if (c != null) p.push([a, c]); } return p; }), { color: '#ffffff', width: .05 });
  street.line(ground.map(([z]) => [x, z]), { color: '#1769ff', width: .1, order: 4 });
  street.measure([x, 1.15, left], [x, 1.15, right]);
  if (wallL != null) street.measure([x, 1.15, wallL], [x, 1.15, left]);
  if (wallR != null) street.measure([x, 1.15, right], [x, 1.15, wallR]);

  const walks = [wallL != null && feet(left - wallL), wallR != null && feet(wallR - right)].filter(Boolean);
  say.textContent = `${feet(right - left)} feet from curb to curb${walks.length === 2 ? (walks[0] === walks[1] ? `, with ${walks[0]} feet of sidewalk on each side` : `, with ${walks[0]} feet of sidewalk on the left and ${walks[1]} on the right`) : ''}. Click the road to measure another spot.`;
  drawing();
}

// The same section as a flat drawing, true to scale.
function drawing() {
  const { left, right, wallL, wallR, from, to, ground } = cut, W = panel.clientWidth, H = panel.clientHeight, k = Math.min((W - 60) / (to - from + 2), 80), X = z => W / 2 + (z - (from + to) / 2) * k, base = H - 52, Y = y => base - y * k;
  const part = (a, b, name) => `<path d="M${X(a)} ${H - 22}H${X(b)}M${X(a)} ${H - 28}v12M${X(b)} ${H - 28}v12"/><text x="${(X(a) + X(b)) / 2}" y="${H - 5}">${name} ${feet(b - a)} ft</text>`;
  const house = (z, d) => z == null ? '' : `<rect class="house" x="${d < 0 ? X(z) - 400 : X(z)}" y="-10" width="400" height="${Y(ground[d < 0 ? 0 : ground.length - 1][1]) + 10}"/>`;
  panel.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Cross section of the street">${house(wallL, -1)}${house(wallR, 1)}<path class="ground" d="M${X(from) - 400} ${Y(ground[0][1])}${ground.map(([z, y]) => `L${X(z).toFixed(1)} ${Y(y).toFixed(1)}`).join('')}H${X(to) + 400}V${H - 36}H${X(from) - 400}Z"/><g class="dims">${wallL == null ? '' : part(wallL, left, W < 600 ? '' : 'Sidewalk')}${part(left, right, 'Curb to curb')}${wallR == null ? '' : part(right, wallR, W < 600 ? '' : 'Sidewalk')}</g></svg>`;
}

const button = document.querySelector('.actions').appendChild(document.createElement('button')); button.className = 'btn small'; button.textContent = 'Save for CAD';
button.onclick = () => { const { ground, left, right } = cut; save(dxf([...ground.slice(1).map((p, i) => ['GROUND', ...ground[i], ...p]), ['WIDTH', left, 1, right, 1]], [['WIDTH', (left + right) / 2 - 1, 1.1, .3, `${feet(right - left)} ft`]]), 'elm-street-section.dxf'); };
street.onClick(x => section(x)); addEventListener('resize', drawing);
section(-47);
