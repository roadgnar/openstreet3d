// Trees, bushes and flowers.
import * as THREE from 'three';

const VARY = 'varying vec3 vLocal; varying float vEach; varying vec3 vWorldP;';
// in the city, trees fade into the same haze as the houses. Elm Street has no such edge, and uFar stays 0 there.
const haze = (s, at) => { s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFar, uFogK; uniform vec3 uFog;').replace('#include <tonemapping_fragment>', `if (uFar > 0.) { float far_ = length(${at} - cameraPosition); gl_FragColor.rgb = mix(gl_FragColor.rgb, uFog, max(.92 * (1. - exp(-pow(far_ * uFogK, 1.5))), smoothstep(uFar * .62, uFar, far_))); }\n#include <tonemapping_fragment>`); };
function leafMaterial(U, mute, map, kind) {
  const m = new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0.55, alphaTest: 0.35, alphaToCoverage: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uLeaf: U.uLeaf, uSunW: U.uSun, uSunC: U.uSunColor, uSunP: U.uSunPower, uHill: U.uHill, uFar: U.uFar, uFog: U.uFog, uFogK: U.uFogK });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VARY} varying float vFoot; uniform float uHill;`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(mix(normal, normalize((position - vec3(0., .5, 0.)) * vec3(1., 1.2, 1.)), .72));')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vLocal = position; float leafNo = float(gl_VertexID / 4); vEach = fract(sin(mod(leafNo, 977.) * 12.9898) * 43758.5453) * .75 + .62 + .22 * fract(float(gl_InstanceID) * .618); vWorldP = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz; vFoot = instanceMatrix[3].y * uHill;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${VARY} uniform vec3 uLeaf, uSunW, uSunC; uniform float uSunP; varying float vFoot;`)
      .replace('#include <color_fragment>', `float lum = dot(diffuseColor.rgb, vec3(.3, .6, .1)); float inner = smoothstep(.12, .62, length((vLocal - vec3(0., .62, 0.)) * vec3(1., 1.15, 1.)));
        diffuseColor.rgb = mix(diffuseColor.rgb * vec3(.95, 1., .8), uLeaf * lum * 2.1, .72) * vEach * (inner * .72 + .28);`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <emissivemap_fragment>', `float back = .03 + .42 * pow(max(dot(normalize(vWorldP - cameraPosition), uSunW), 0.), 2.5); totalEmissiveRadiance += uLeaf * vec3(1.05, 1.1, .5) * uSunC * uSunP * back * smoothstep(.2, .55, length(vLocal - vec3(0., .6, 0.))) * lum * .55;`);
    if (kind === 'blossom') s.fragmentShader = s.fragmentShader.replace('vec3 normal = normalize(vNormal);', `float bud = fract(vEach * 57.3); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.85, .10, .26), vec3(.95, .42, .52), fract(bud * 7.)) * (.55 + lum), step(.42, bud));\nvec3 normal = normalize(vNormal);`);
    // street trees are trimmed so people and signs fit underneath
    if (kind === 'tree') s.fragmentShader = s.fragmentShader.replace('float lum = dot(', 'if (vWorldP.y - vFoot < 1.6 + 1.9 * vEach) discard; float lum = dot(');
    haze(s, 'vWorldP'); mute(s);
  };
  m.customProgramCacheKey = () => `leaf ${kind}`;
  return m;
}

export function makePlants({ scene, U, mute, shape, maps, bark, mobile }) {
  const leafM = maps.map((t, i) => leafMaterial(U, mute, t, i < 4 ? 'tree' : 'bush'));
  const barkM = new THREE.MeshStandardMaterial({ map: bark, roughness: 0.95, color: 0xa89a8c }); barkM.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uHill: U.uHill, uFar: U.uFar, uFog: U.uFog, uFogK: U.uFogK });
    // no bare branches hanging at head height
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTrim; varying vec3 vBark; uniform float uHill;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBark = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz; vTrim = vec2(vBark.y - instanceMatrix[3].y * uHill, length(position.xz) * length(instanceMatrix[0].xyz));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vTrim; varying vec3 vBark;').replace('#include <color_fragment>', '#include <color_fragment>\nif (vTrim.x < 3.3 && vTrim.y > .55 + max(0., vTrim.x - 2.) * .5) discard;');
    haze(s, 'vBark'); mute(s);
  };

  const geo = {}; const G = (k) => (geo[k] ??= shape(k)); const mtx = new THREE.Matrix4(); const UP = new THREE.Vector3(0, 1, 0); const quat = new THREE.Quaternion(); const none = new THREE.Quaternion();
  const put = (m, i, x, y, z, w, h, r) => { mtx.compose(new THREE.Vector3(x, y, z), r ? quat.setFromAxisAngle(UP, r) : none, new THREE.Vector3(w, h, w)); m.setMatrixAt(i, mtx); };
  // the trees of Elm Street, all of them, whole
  function elm(place, blossomMap) {
    const made = [];
    for (let k = 0; k < 4; k++) {
      const list = place.trees.filter((t) => t[3] === k); const leaf = new THREE.InstancedMesh(G(`tree${k}_leaf`), leafM[k], list.length); const wood = new THREE.InstancedMesh(G(`tree${k}_wood`), barkM, list.length);
      list.forEach(([x, z, h], i) => { const y = x > -90 && x < 46 ? 0 : -0.1; put(leaf, i, x, y, z, h * 0.84, h); put(wood, i, x, y, z, h * 0.84, h); }); for (const m of [leaf, wood]) { m.castShadow = m.receiveShadow = true; made.push(m); }
    }
    const bushes = new THREE.InstancedMesh(G('bush_leaf'), leafM[4], place.bush.length); place.bush.forEach(([x, y, z, s, r], i) => put(bushes, i, x, y, z, s, s, r));
    const bloomM = leafMaterial(U, mute, blossomMap, 'blossom'); const blooms = new THREE.InstancedMesh(G('bush_leaf'), bloomM, place.flowers.length); place.flowers.forEach(([x, y, z, s, r], i) => put(blooms, i, x, y, z, s, s * 0.8, r));
    blooms.receiveShadow = bushes.receiveShadow = true; made.push(blooms, bushes); for (const m of made) { m.frustumCulled = false; scene.add(m); }
    return () => { for (const m of made) { m.removeFromParent(); m.dispose(); } };
  }
  return { elm };
}
