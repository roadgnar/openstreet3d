// Make it rain and watch where water collects. Water only ever flows to a lower neighbor.
import { openStreet } from 'https://openstreet3d.org/lib/openstreet3d.js';

const street = await openStreet(document.querySelector('canvas'), { distance: 95, pitch: .7, yaw: 2.6 });
const { THREE, scene } = street, say = document.querySelector('output'), { n, cell, R, ground, blocked, center } = street.grid(1);
const water = new Float32Array(n * n), open = Uint8Array.from(ground, (_, c) => { const [x, y] = center(c); return !blocked[c] && x * x + y * y < R * R * .9 ? 1 : 0; });

// One sheet of water that sits on the ground and only shows where it is deep enough.
const pos = new Float32Array(n * n * 3), deep = new Float32Array(n * n), faces = [];
for (let c = 0; c < n * n; c++) { const [x, y] = center(c); pos.set([x, y, ground[c]], c * 3); if (c % n < n - 1 && c < n * (n - 1)) faces.push(c, c + 1, c + n + 1, c, c + n + 1, c + n); }
const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.BufferAttribute(pos, 3)); shape.setAttribute('deep', new THREE.BufferAttribute(deep, 1)); shape.setIndex(faces);
const sheet = new THREE.Mesh(shape, new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
  vertexShader: 'attribute float deep;varying float d;varying vec3 p;void main(){d=deep;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying float d;varying vec3 p;void main(){float a=smoothstep(.015,.10,d);if(a<.02)discard;gl_FragColor=vec4(mix(vec3(.33,.62,.86),vec3(.04,.22,.52),smoothstep(.03,.5,d)),a*.86);}' }));
sheet.frustumCulled = false; scene.add(sheet);

let fallen = 0, storm = 4;                                          // inches so far, and inches in the storm
const next = document.querySelector('.actions').appendChild(document.createElement('button')); next.textContent = 'Rain again';
next.onclick = () => { water.fill(0); fallen = 0; };

function flow() {
  if (fallen < storm) { fallen += .02; for (let c = 0; c < water.length; c++) if (open[c]) water[c] += .02 * .0254; }
  for (let c = n; c < water.length - n; c++) {
    if (water[c] < 1e-5) continue;
    if (!open[c]) { water[c] = 0; continue; }                       // water leaves at the edge of the block
    const level = ground[c] + water[c]; let low = c, best = level;
    for (const d of [c - 1, c + 1, c - n, c + n, c - n - 1, c - n + 1, c + n - 1, c + n + 1]) if (!blocked[d] && ground[d] + water[d] < best) { best = ground[d] + water[d]; low = d; }
    if (low !== c) { const m = Math.min(water[c], (level - best) / 2); water[c] -= m; water[low] += m; }
  }
}

let shown = 0;
street.onFrame((dt, t) => {
  for (let i = 0; i < 3; i++) flow();
  const wet = []; for (let c = 0; c < water.length; c++) { deep[c] += (water[c] - deep[c]) * .2; pos[c * 3 + 2] = ground[c] + deep[c] + .04; if (open[c] && deep[c] > .03) wet.push(deep[c]); }
  shape.attributes.position.needsUpdate = shape.attributes.deep.needsUpdate = true;
  if (t - shown > .25) { shown = t; wet.sort((a, b) => a - b); say.textContent = `${fallen.toFixed(1)} in of rain. A typical puddle is ${((wet[wet.length >> 1] || 0) * 39.37).toFixed(0)} in deep. No storm drains in this sketch.`; }
});
