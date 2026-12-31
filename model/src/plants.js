// Trees, bushes and flowers.
import * as THREE from 'three';

const VARY = 'varying vec3 vLocal; varying float vEach; varying vec3 vWorldP;';
function leafMaterial(U, mute, map, kind) {
  const m = new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0.55, alphaTest: 0.35, alphaToCoverage: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uLeaf: U.uLeaf, uSunW: U.uSun, uSunC: U.uSunColor, uSunP: U.uSunPower, uHill: U.uHill });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VARY} varying float vFoot; uniform float uHill;`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(mix(normal, normalize((position - vec3(0., .5, 0.)) * vec3(1., 1.2, 1.)), .72));')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vLocal = position; float leafNo = float(gl_VertexID / 4); vEach = fract(sin(mod(leafNo, 977.) * 12.9898) * 43758.5453) * .75 + .62 + .22 * fract(float(gl_InstanceID) * .618); vWorldP = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz; vFoot = instanceMatrix[3].y * uHill;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${VARY} uniform vec3 uLeaf, uSunW, uSunC; uniform float uSunP; varying float vFoot;`)
      .replace('#include <color_fragment>', `float lum = dot(diffuseColor.rgb, vec3(.3, .6, .1)); float inner = smoothstep(.12, .62, length((vLocal - vec3(0., .62, 0.)) * vec3(1., 1.15, 1.)));
        diffuseColor.rgb = mix(diffuseColor.rgb * vec3(.95, 1., .8), uLeaf * lum * 2.1, .72) * vEach * (inner * .72 + .28);`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <emissivemap_fragment>', `float back = .03 + .42 * pow(max(dot(normalize(vWorldP - cameraPosition), uSunW), 0.), 2.5); totalEmissiveRadiance += uLeaf * vec3(1.05, 1.1, .5) * uSunC * uSunP * back * smoothstep(.2, .55, length(vLocal - vec3(0., .6, 0.))) * lum * .55;`);
    if (kind === 'blossom') s.fragmentShader = s.fragmentShader.replace('vec3 normal = normalize(vNormal);', `float bud = fract(vEach * 57.3); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.85, .10, .26), vec3(.95, .42, .52), fract(bud * 7.)) * (.55 + lum), step(.42, bud));\nvec3 normal = normalize(vNormal);`);
    // honey locust leaves are a fresher green and let more light through
    if (kind === 'locust') s.fragmentShader = s.fragmentShader.replace('uLeaf * lum * 2.1, .72)', 'uLeaf * vec3(.80, 1.10, 1.05) * lum * 2.3, .62)').replace('(inner * .72 + .28)', '(inner * .55 + .45)').replace('float back = .03 + .42', 'float back = .06 + .50');
    // street trees are trimmed so people and signs fit underneath
    if (kind === 'tree') s.fragmentShader = s.fragmentShader.replace('float lum = dot(', 'if (vWorldP.y - vFoot < 1.6 + 1.9 * vEach) discard; float lum = dot(');
    mute(s);
  };
  m.customProgramCacheKey = () => `leaf ${kind}`;
  return m;
}

// the kinds of tree in place.json. New streets have locusts, Elm Street has the first four
const KINDS = ['tree0', 'tree1', 'tree2', 'tree3', 'locust0', 'locust1', 'locust2'];

// leaves: a picture for each kind of tree. bush: the one for bushes and flowers
export function plant({ scene, U, mute, shape, place, leaves, bush, bark }) {
  const barkM = new THREE.MeshStandardMaterial({ map: bark, roughness: 0.95, color: 0xa89a8c }); barkM.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uHill: U.uHill });
    // no bare branches hanging at head height
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTrim; varying float vTall; varying vec3 vBark; uniform float uHill;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTall = length(instanceMatrix[1].xyz); vBark = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz; vTrim = vec2(vBark.y - instanceMatrix[3].y * uHill, length(position.xz) * length(instanceMatrix[0].xyz));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vTrim; varying float vTall; varying vec3 vBark;').replace('#include <color_fragment>', '#include <color_fragment>\nif (vTrim.x < 3.3 && vTall > 5. && vTrim.y > .55 + max(0., vTrim.x - 2.) * .5) discard;');
    mute(s);
  };

  const made = [], mtx = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), quat = new THREE.Quaternion();
  const put = (m, i, x, y, z, w, h, r) => m.setMatrixAt(i, mtx.compose(new THREE.Vector3(x, y, z), quat.setFromAxisAngle(UP, r), new THREE.Vector3(w, h, w)));
  const many = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.receiveShadow = true; o.frustumCulled = false; made.push(o); return o; };
  const trees = place.trees.map((t, i) => [...t.slice(0, 6), place.ground?.[i] ?? 0]), skin = new Map();
  KINDS.forEach((kind, k) => {
    const list = trees.filter(t => t[3] === k); if (!list.length || !leaves[k]) return;
    if (!skin.has(leaves[k])) skin.set(leaves[k], leafMaterial(U, mute, leaves[k], k > 3 ? 'locust' : 'tree'));
    const leaf = many(shape(`${kind}_leaf`), skin.get(leaves[k]), list.length), wood = many(shape(`${kind}_wood`), barkM, list.length); leaf.castShadow = wood.castShadow = true;
    list.forEach((t, i) => { const y = t.pop(), [x, z, h, , w = h * .84, r = 0] = t; put(wood, i, x, y, z, w, h, r); if (h < 5) put(leaf, i, x, y - 50, z, .01, .01, 0); else put(leaf, i, x, y, z, w, h, r); });   // very young trees stand bare
  });
  const low = shape('bush_leaf'), blooms = many(low, leafMaterial(U, mute, bush, 'blossom'), place.flowers.length), bushes = many(low, leafMaterial(U, mute, bush, 'bush'), place.bush.length);
  place.flowers.forEach(([x, y, z, s, r], i) => put(blooms, i, x, y, z, s, s * .8, r)); place.bush.forEach(([x, y, z, s, r], i) => put(bushes, i, x, y, z, s, s, r));
  for (const m of made) if (m.count) scene.add(m);
}
