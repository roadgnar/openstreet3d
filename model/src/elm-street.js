// Elm Street was built by hand before there was one set of files for every street. This file is all the library knows about it:
// the older file names, the numbers other streets keep in block.json, and its drawn fronts. When Elm Street is rebuilt, delete this file and its lines in index.js.
import { HEAD, VERT } from './shaders.js';

const files = {
  shapes: 'models.json', shapeBin: 'models.bin.gz', street: 'street.json', streetBin: 'street.bin.gz', place: 'place.json', light: 'light.json', skyInfo: 'sky.json', records: 'conditions.json',
  color: 'mat_color.webp', relief: 'mat_relief.webp', ash: 'leaf_ash.webp', aspen: 'leaf_aspen.webp', oak: 'leaf_oak.webp', bark: 'bark.jpg', map: 'ground_map.png', paint: 'paint.png', signs: 'signs.webp', walk: 'walk.png',
  wallLight: 'lm_walls_gold.webp', groundLight: 'lm_ground_gold.webp', pano: 'pano_gold.jpg', ground: 'ground_c.webp', fronts: 'fronts.webp', sky: 'sky_gold.jpg'
};
const block = { box: [-90, -12, 136, 24], walk: [-156, -16], tall: [.002, -.4], pano: [-66, 22], lift: [0, 0], own: [0, 1], grain: 1, view: { sky: 'gold', sunColor: [1, .72, .44], fog: [.86, .74, .6], fogK: .0042 } };
// where the camera looks at, where it stands, and the part you can click and walk on: x from, x to, z from, z to
const room = { at: [-82, 38, -7, 7], eye: [-88, 45, -6.9, 6.9], box: [-86, 44, -9, 9] };

const SURF = /* glsl */`
in vec3 vCol; in vec2 vUv, vLm; flat in vec2 vLay; uniform sampler2D uFronts; out vec4 outColor;
vec3 photo(float side) {
  float half_ = step(-22., vP.x), u = (vP.x + 88.) / 66., row = (side > 1.5 ? 2. : 0.) + half_, y = vP.y < .95 ? .95 + (.95 - vP.y) * .45 : vP.y, v = clamp((14.45 - y) / 15., .001, .999); // the lowest metre of the photos is full of passing cars, so mirror what is just above
  vec2 g = vec2(u, v / 4.); return textureGrad(uFronts, vec2(clamp(u - half_, .0004, .9996), (v + row) / 4.), dFdx(g), dFdy(g)).rgb;
}`;
const wall = { vertexShader: VERT, fragmentShader: HEAD + SURF + /* glsl */`
void main() {
  vec3 Ng = normalize(vN), V = normalize(cameraPosition - vP), light = calm(behind(lin(texture(uLm, vLm).rgb) * uLmK, Ng), .5);
  if (vLay.y < -.5) {
    // Windows on the plain buildings: a frame, two sashes, some blinds, a dim room and the street reflected in the glass.
    vec2 q = vUv; float id = hash(floor(dot(floor(vP * vec3(.55, .3, .55)), vec3(1., 57., 113.)))), aa = fwidth(q.y) + .004;
    float bar = max(smoothstep(.024 + aa, .024, abs(q.y - .5)), max(smoothstep(.05 + aa, .05, min(q.x, 1. - q.x)), smoothstep(.035 + aa, .035, min(q.y, 1. - q.y))));
    float blind = step(1. - (.12 + .62 * id * id), q.y); vec3 room = mix(vec3(.05, .052, .055), vec3(.42, .40, .36) * (.86 + .14 * step(.5, fract(q.y * 26.))), blind * .8);
    float fr = .10 + .7 * pow(1. - max(dot(Ng, V), 0.), 4.); vec3 pane = room * light + mirror(reflect(-V, Ng), .1) * fr;
    FINISH(mix(pane, vec3(.5, .49, .46) * light, bar), 1.) return;
  }
  vec3 rel = lin(texture(uColor, vec3(vUv, vLay.x)).rgb) * 3., nr = texture(uSurf, vec3(vUv, vLay.x)).rgb;
  vec3 T = abs(Ng.x) > .7 ? vec3(0, 0, 1) : vec3(1, 0, 0), B = abs(Ng.y) > .7 ? vec3(0, 0, 1) : vec3(0, 1, 0);
  bool pic = vLay.y > .5 && vLay.y < 2.5; vec3 N = normalize(Ng + (T * (nr.r * 2. - 1.) + B * (nr.g * 2. - 1.)) * (pic ? 1. : 1.15));
  vec3 albedo = vCol * rel;
  // close to the pavement our photos show passing cars, so the plain material takes over there
  if (pic) albedo = mix(photo(vLay.y) * mix(1., clamp(dot(rel, vec3(.333)), .35, 1.7), .42), albedo, smoothstep(1.0, .5, vP.y) * .85);
  vec3 c = albedo * relight(light, Ng, N);
  float fr = (.03 + .3 * pow(1. - max(dot(Ng, V), 0.), 5.)) * (1. - nr.b * .8) * (1. - step(.7, Ng.y));
  c += mirror(reflect(-V, Ng), .8) * fr * min(dot(light, vec3(.333)) / uAmb, 1.);
  FINISH(c, 1.)
}` };
// Glass: our photo of that window, with the street reflected on top.
const glass = { vertexShader: VERT, fragmentShader: HEAD + SURF + /* glsl */`
void main() {
  vec3 Ng = normalize(vN), V = normalize(cameraPosition - vP), light = calm(lin(texture(uLm, vLm).rgb) * uLmK, .5), p = photo(vLay.y);
  vec3 seen = p * mix(light * .55 + uAmb * .45, light, .35) + p * p * uAmb * .5, wob = vec3(sin(vP.y * 2.1 + vP.x * .7), sin(vP.x * 1.7), 0.) * .006;
  float fr = .05 + .75 * pow(1. - max(dot(Ng, V), 0.), 4.);
  FINISH(seen * (1. - fr) + mirror(normalize(reflect(-V, Ng) + wob), .04) * (fr + .07) * .9, 1.)
}` };

export const ELM = {
  name: 'elm-street', eye: [-58, 3, .3], look: [-44, .3, .5], files, block, room, shaders: { wall, glass },
  // its trees stand on the level and are of four kinds, with three pictures of leaves
  trees: (F, tex) => { F.place.ground = F.place.trees.map(([x]) => (x > -90 && x < 46 ? 0 : -.1)); const ash = tex(F.ash); return [ash, ash, tex(F.aspen), ash]; },
  road: height => (x, z) => height(x, z) < -.035,
  wall: ({ curb, free }) => (x, side) => { const v = [], c = curb(x, side); if (c == null) return null; for (let d = -2; d <= 2; d += .2) { let best = 9, at = 0; for (let k = 2.4; k < 4.6; k += .05) { const f = free(x + d, c + side * k); if (f < best - .001) { best = f; at = c + side * k; } } if (best < .06) v.push(at); } v.sort((a, b) => a - b); return v.length > 6 ? v[v.length >> 1] : null; }
};
