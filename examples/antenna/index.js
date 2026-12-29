// Put an antenna on a corner and see which parts of the street it can reach.
import { openStreet } from 'https://openstreet3d.org/lib/openstreet3d.js';

const street = await openStreet(document.querySelector('canvas'), { distance: 100, pitch: .75, yaw: 2.6, ceiling: 14 });
const { THREE, scene, block, original } = street, say = document.querySelector('output'), g = street.grid(1), tall = 9;   // metres above the ground

const mast = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: .5 });
const pole = new THREE.Mesh(new THREE.CylinderGeometry(.11, .16, tall), steel); pole.rotation.x = Math.PI / 2; pole.position.z = tall / 2; mast.add(pole);
for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(.18, .5, 1.5), new THREE.MeshStandardMaterial({ color: 0xffffff })); p.position.set(Math.cos(i * 2.094) * .45, Math.sin(i * 2.094) * .45, tall); p.rotation.z = i * 2.094; mast.add(p); }
scene.add(mast);

// Walk a straight line from the antenna to a spot. Anything taller than the line blocks it.
function reaches(ax, ay, az, x, y, z) {
  const far = Math.hypot(x - ax, y - ay), steps = Math.ceil(far / g.cell);
  for (let i = 2; i < steps - 1; i++) { const t = i / steps, c = g.at(ax + (x - ax) * t, ay + (y - ay) * t); if (c >= 0 && g.top[c] > az + (z - az) * t) return false; }
  return true;
}

function place(x, y) {
  const base = g.height(x, y), az = base + tall, seen = new Uint8Array(g.n * g.n); mast.position.set(x, y, base);
  let yes = 0, all = 0;
  for (let c = 0; c < seen.length; c++) { const [cx, cy] = g.center(c); if (Math.hypot(cx, cy) > g.R) continue; seen[c] = reaches(x, y, az, cx, cy, g.ground[c] + 1.5) ? 1 : 0; if (!g.blocked[c]) { all++; yes += seen[c]; } }
  // Tint what a phone at head height would get: blue is a clear line, gray is not.
  const tint = (i, px, py) => { const c = g.at(px, py), r = original[i * 3], q = original[i * 3 + 1], b = original[i * 3 + 2], l = (r + q + b) / 3; return seen[c] ? [l * .32 + 10, l * .62 + 60, Math.min(255, l * .5 + 150)] : [l * .62 + 30, l * .62 + 30, l * .64 + 32]; };
  street.paint(tint);
  say.textContent = `Clear line to ${Math.round(yes / all * 100)}% of open ground from ${Math.round(tall * 3.28)} ft up. Click to move the antenna.`;
}

street.surface.visible = true;
street.onClick(p => place(p.x, p.y));
await block.color; place(6, -4);
