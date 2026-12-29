// Cut across a street to see its profile, then save it for CAD.
import { openStreet } from 'https://openstreet3d.org/lib/openstreet3d.js';

const street = await openStreet(document.querySelector('canvas'), { distance: 52, pitch: .95, yaw: .85, ceiling: 5 });
const { THREE, scene, block } = street, say = document.querySelector('output');
let ends = [[-14, 12], [16, -10]], profile = [];

const line = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xff3b1f })); line.frustumCulled = false; scene.add(line);
const chart = document.body.appendChild(document.createElement('canvas')); chart.className = 'chart';
const save = document.querySelector('.actions').appendChild(document.createElement('button')); save.textContent = 'Save as DXF';

function cut() {
  const [[ax, ay], [bx, by]] = ends, long = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / long, uy = (by - ay) / long;
  // Keep every point within 30 cm of the line, then take the lowest in each short step: that is the ground.
  const near = [], step = block.info.kind === 'street' ? .1 : .5, low = new Map(), { xyz } = block, wide = block.info.kind === 'street' ? .3 : 1.2;
  for (let i = 0; i < xyz.length; i += 3) {
    const x = xyz[i] - ax, y = xyz[i + 1] - ay, along = x * ux + y * uy; if (along < 0 || along > long || Math.abs(x * uy - y * ux) > wide) continue;
    near.push([along, xyz[i + 2]]); const k = Math.floor(along / step); if (!(low.get(k) <= xyz[i + 2])) low.set(k, xyz[i + 2]);
  }
  profile = [...low].sort((a, b) => a[0] - b[0]).map(([k, z]) => [(k + .5) * step, z])
    .filter(([, z], i, all) => { const near = all.slice(Math.max(0, i - 6), i + 7).map(p => p[1]).sort((a, b) => a - b); return z - near[near.length >> 1] < .3; });   // drop spots where only a pole or a person was seen
  const g = street.grid(); line.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 60 }, (_, i) => { const t = i / 59, x = ax + (bx - ax) * t, y = ay + (by - ay) * t; return new THREE.Vector3(x, y, g.height(x, y) + .3); })), 120, .16, 6);
  draw(near, long); say.textContent = `${(long * 3.28084).toFixed(0)} ft across, cut from ${near.length.toLocaleString()} points. Heights are drawn at double size. Click two spots to cut again.`;
}

function draw(near, long) {
  const k = devicePixelRatio, w = chart.width = chart.clientWidth * k, h = chart.height = chart.clientHeight * k, c = chart.getContext('2d'), pad = 14 * k;
  // Heights are drawn at double size, so curbs are easy to see.
  const zs = profile.map(p => p[1]).sort((a, b) => a - b), base = zs[Math.floor(zs.length * .1)] - .6, up = (w - 2 * pad) / long, at = (d, z) => [pad + d * up, h - pad - (z - base) * up * 2];
  c.fillStyle = getComputedStyle(document.body).color; c.globalAlpha = .7;
  for (const p of near) { const [x, y] = at(...p); if (y > 0) c.fillRect(x, y, 1.6 * k, 1.6 * k); }
  c.globalAlpha = 1; c.strokeStyle = '#ff3b1f'; c.lineWidth = 2.5 * k; c.beginPath(); for (const p of profile) c.lineTo(...at(...p)); c.stroke();
}

// DXF is a plain text drawing format that AutoCAD and Civil 3D open.
save.onclick = () => {
  const rows = profile.slice(1).flatMap((p, i) => ['0', 'LINE', '8', 'GROUND', '10', profile[i][0].toFixed(3), '20', profile[i][1].toFixed(3), '11', p[0].toFixed(3), '21', p[1].toFixed(3)]);
  const text = ['0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', '6', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES', ...rows, '0', 'ENDSEC', '0', 'EOF'].join('\n');
  Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text])), download: 'street-section.dxf' }).click();
};

let first = null;
street.onClick(p => { if (!first) { first = [p.x, p.y]; say.textContent = 'Now click the other side of the street'; } else { ends = [first, [p.x, p.y]]; first = null; cut(); } });
addEventListener('resize', cut); cut();
