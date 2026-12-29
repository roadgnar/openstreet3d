// Hand-written shaders for the street. Light is worked out ahead of time and stored in pictures, so phones only have to look it up.
export const BASE = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DArray;
uniform vec3 uSun, uSunColor, uFog; uniform float uSunPower, uFogK, uPhoto, uRelief, uRich, uAmb, uPanoK, uLmK;
uniform sampler2D uPano, uLm; uniform sampler2DArray uColor, uSurf; uniform highp sampler2D uMov; uniform mat4 uMovM;
in vec3 vP, vN;
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
float hash(float n) { return fract(sin(mod(n, 1000.) * 12.9898) * 43758.5453); }
`;
const FOG = /* glsl */`vec3 fogged(vec3 c) { float d = length(vP - cameraPosition); return mix(c, uFog, .92 * (1. - exp(-pow(d * uFogK, 1.5)))); }
`;
const REFLECT = /* glsl */`// Reflections: three all-round pictures along the block, bent to line up with the opposite wall.
vec3 look(vec3 hit, float cx, float row, float lod) {
  vec3 q = normalize(hit - vec3(cx, 2.2, 0.));
  vec2 st = vec2(fract(atan(q.z, q.x) / 6.2831853 + .75), clamp(.5 - asin(clamp(q.y, -1., 1.)) / 3.14159265, .012, .988));
  return textureLod(uPano, vec2(st.x, (st.y + row) / 3.), lod).rgb;
}
vec3 mirror(vec3 d, float rough) {
  float k = clamp((9. - vP.z * sign(d.z)) / max(abs(d.z), .02), .5, 60.);
  vec3 h = vP + d * k; float f = clamp((h.x + 66.) / 44., 0., 2.); float i = min(floor(f), 1.); float w = smoothstep(.3, .7, f - i); float lod = rough * 6.;
  return lin(mix(look(h, i * 44. - 66., i, lod), look(h, i * 44. - 22., i + 1., lod), w)) * uPanoK;
}
`;
export const LIGHT = /* glsl */`// Give flat stored sunlight some texture where the sun really lands.
vec3 relight(vec3 light, vec3 Ng, vec3 N) {
  float lum = max(light.r, max(light.g, light.b)), ng = max(dot(Ng, uSun), 0.);
  float lit = uSunPower > 0. ? smoothstep(uAmb * 1.2, uAmb * 2.4, lum) * step(.02, ng) : 0.;
  float r = clamp(max(dot(N, uSun), 0.) / (ng + .08) * 1.08, .15, 2.);
  return light * mix(1. + (N.y - Ng.y) * .55, r, lit);
}
// People and vehicles block the sun. They can only take away light that the sun actually puts there.
vec3 behind(vec3 light, vec3 n) {
  vec3 q = (uMovM * vec4(vP + n * .02, 1.)).xyz; if (uSunPower <= 0. || min(q.x, min(q.y, q.z)) < 0. || max(q.x, max(q.y, q.z)) > 1.) return light;
  float s = 0.; for (int i = 0; i < 8; i++) { float a = float(i) * 2.4, r = sqrt(float(i) + .5) * .00062; s += step(texture(uMov, q.xy + vec2(cos(a), sin(a)) * r).r, q.z - .0012); }
  vec2 e = min(q.xy, 1. - q.xy); s *= .125 * smoothstep(0., .06, min(e.x, e.y)); float lum = dot(light, vec3(.3, .55, .15)); return light * mix(vec3(1.), min(vec3(1.), vec3(.94, .97, 1.) * uAmb * 1.02 / max(lum, .001)), s);
}
// Shade outdoors is blue by the numbers, but eyes and cameras correct for it. This does the same.
vec3 calm(vec3 l, float k) { float g = dot(l, vec3(.3, .55, .15)); float shade = 1. - smoothstep(uAmb * 1.5, uAmb * 3., g); return mix(l, vec3(g) * vec3(1.03, 1., .96), k * shade); }
uniform float uCond;
vec3 muted(vec3 c) { float g = dot(c, vec3(.3, .58, .12)); return mix(c, vec3(g) * vec3(.80, .88, 1.0) * .62, uCond * .86); }
#define FINISH(c, a) outColor = vec4(muted(fogged(c)), a); outColor.rgb = toneMapping(outColor.rgb); outColor = linearToOutputTexel(outColor);
`;
const HEAD = BASE + FOG + REFLECT + LIGHT;
export const VERT = /* glsl */`
in vec2 lm; in vec3 col; in vec2 lay; out vec3 vP, vN, vCol; out vec2 vUv, vLm; flat out vec2 vLay;
void main() { vP = position; vN = normal; vCol = col; vUv = uv; vLm = lm; vLay = lay; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const SURF = /* glsl */`
in vec3 vCol; in vec2 vUv, vLm; flat in vec2 vLay; uniform sampler2D uFronts; out vec4 outColor;
vec3 photo(float side) {
  float half_ = step(-22., vP.x), u = (vP.x + 88.) / 66., row = (side > 1.5 ? 2. : 0.) + half_, y = vP.y < .95 ? .95 + (.95 - vP.y) * .45 : vP.y, v = clamp((14.45 - y) / 15., .001, .999); // the lowest metre of the photos is full of passing cars, so mirror what is just above
  vec2 g = vec2(u, v / 4.); return textureGrad(uFronts, vec2(clamp(u - half_, .0004, .9996), (v + row) / 4.), dFdx(g), dFdy(g)).rgb;
}`;
export const wall = { vertexShader: VERT, fragmentShader: HEAD + SURF + /* glsl */`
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
  bool tidy = vLay.y > 2.5; float side = tidy ? vLay.y - 2. : vLay.y, ph = step(.5, vLay.y) * uPhoto * (tidy ? 1. - uRich : 1.); vec3 N = normalize(Ng + (T * (nr.r * 2. - 1.) + B * (nr.g * 2. - 1.)) * mix(1.15, uRelief, ph));
  vec3 albedo = vCol * rel;
  if (ph > .5) {
    float det = clamp(dot(rel, vec3(.333)), .35, 1.7);
    // close to the pavement our photos show passing cars, so the plain material takes over there
    albedo = mix(photo(side) * mix(1., det, uRelief * .42), albedo, smoothstep(1.0, .5, vP.y) * .85);
  }
  vec3 c = albedo * relight(light, Ng, N);
  float fr = (.03 + .3 * pow(1. - max(dot(Ng, V), 0.), 5.)) * (1. - nr.b * .8) * (1. - step(.7, Ng.y));
  c += mirror(reflect(-V, Ng), .8) * fr * min(dot(light, vec3(.333)) / uAmb, 1.);
  FINISH(c, 1.)
}` };
// Glass: a room behind it, or our photo of that window, with the street reflected on top.
export const glass = { vertexShader: VERT, fragmentShader: HEAD + SURF + /* glsl */`
float cellId;
vec3 goods(float a, float b) {
  vec2 q = vec2(a * 4.2, b * 2.6), id = floor(q), f = fract(q); float r = hash(id.x + id.y * 57. + cellId * 131. + 500.);
  vec3 g = mix(vec3(.3, .24, .18), vec3(hash(r * 91.), hash(r * 37.), hash(r * 63.)) * .5 + .1, .5) * step(f.y, .45 + r * .4) * step(.08, f.x);
  return mix(g, vec3(.16, .11, .07), step(.9, f.y));
}
void main() {
  vec3 Ng = normalize(vN), V = normalize(cameraPosition - vP), d = -V, light = calm(lin(texture(uLm, vLm).rgb) * uLmK, .5), seen;
  if (uPhoto > .5) { vec3 p = photo(vLay.y); seen = p * mix(light * .55 + uAmb * .45, light, .35) + p * p * uAmb * .5 * uRich; }
  else {
    float up = step(1., vCol.z), y0 = up * 4.05, tall = mix(3.15, 3.4, up), wide = mix(5.2, 4., up), cell = floor((vP.x - vCol.x) / wide), x0 = vCol.x + cell * wide; cellId = cell + vCol.x * 7.13 + up * 31. + vLay.y * 77.;
    float into = max(abs(d.z), .05), tb = 5. / into, tx = ((d.x > 0. ? x0 + wide : x0) - vP.x) / (abs(d.x) < .001 ? .001 : d.x), ty = ((d.y > 0. ? y0 + tall : y0) - vP.y) / (abs(d.y) < .001 ? .001 : d.y), t = min(tb, min(tx, ty));
    vec3 h = vP + d * t; float z = t * into, r = hash(cellId), hy = h.y - y0; vec3 paint = mix(vec3(.62, .5, .36), vec3(.5, .55, .58), r) * .8;
    if (ty <= min(tb, tx)) { if (d.y > 0.) { float zz = fract(z / 1.7); seen = vec3(.25, .24, .22) + vec3(1., .86, .66) * 2.6 * step(.62, fract((h.x - x0) / 1.3)) * step(.35, zz) * step(zz, .8); } else seen = vec3(.26, .19, .13) * (.7 + .12 * step(.5, fract(h.x * 3.2))); }
    else if (tx < tb) seen = mix(paint * .55, goods(z, hy), step(hy, 2.1) * step(.35, r) * (1. - up));
    else seen = mix(paint * .7, goods(h.x - x0, hy), step(hy, 2.2) * (1. - up));
    seen *= exp(-z * .16) * mix(.4, .26, up);
  }
  vec3 wob = vec3(sin(vP.y * 2.1 + vP.x * .7), sin(vP.x * 1.7), 0.) * .006; float fr = .05 + .75 * pow(1. - max(dot(Ng, V), 0.), 4.);
  FINISH(seen * (1. - fr) + mirror(normalize(reflect(d, Ng) + wob), .04) * (fr + .07) * mix(1., .4 + .5 * uRich, uPhoto), 1.)
}` };
export const words = { vertexShader: VERT, fragmentShader: HEAD + SURF + /* glsl */`uniform sampler2D uWords;
void main() { float a = texture(uWords, vec2(vUv.x, 1. - vUv.y)).r; FINISH(vCol * lin(texture(uLm, vLm).rgb) * uLmK, a) }` };
export const ground = { vertexShader: /* glsl */`out vec3 vP, vN; void main() { vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, fragmentShader: HEAD + /* glsl */`
uniform sampler2D uGround, uMap, uPaint; out vec4 outColor;
void main() {
  float half_ = step(-22., vP.x); vec2 g = vec2((vP.z + 12.) / 48., (vP.x + 90.) / 68.), st = vec2(clamp(g.x, .0003, .4997) + half_ * .5, clamp(g.y - half_, .0002, .9998));
  vec3 map = textureLod(uMap, st, 0.).rgb, img = textureGrad(uGround, st, dFdx(g), dFdy(g)).rgb; float reg = floor(map.r * 5.1 + .5), road = step(reg, .5), brick = (reg == 2. || reg == 4.) ? 1. : 0.;
  float layer = road > .5 ? 9. : brick > .5 ? 11. : 3., size = road > .5 ? 1.25 : brick > .5 ? 1.6 : 2.4; vec2 q = vP.xz / size, dx = dFdx(vP.xz) / 1.6, dy = dFdy(vP.xz) / 1.6; if (brick > .5) { q = q.yx; dx = dx.yx; dy = dy.yx; }
  vec3 rel = lin(textureGrad(uColor, vec3(q, layer), dx, dy).rgb) * 3., nr = textureGrad(uSurf, vec3(q, layer), dx, dy).rgb;
  float near = smoothstep(26., 4., length(vP - cameraPosition)); vec3 N = normalize(vec3((nr.r * 2. - 1.) * .9, 1., (1. - nr.g * 2.) * .9)), up = vec3(0, 1, 0);
  vec3 albedo = img * mix(1., clamp(dot(rel, vec3(.333)), .45, 1.6), near * mix(.35, .6, max(uRich, road))) * (1. - map.b * .25);
  // paint is stored as distance to its edge, so it stays sharp right under your feet
  float edge = (textureGrad(uPaint, st, dFdx(g), dFdy(g)).r - .5) * .48, soft = max(length(fwidth(vP.xz)) * .6, .006), grit = dot(rel, vec3(.333));
  float worn = smoothstep(.28, .62, grit * .55 + .35 * texture(uColor, vec3(vP.xz / 7.3, 9.)).g + .02);
  albedo = mix(albedo, vec3(.60, .60, .575) * mix(1., clamp(grit, .7, 1.25), near * .5), smoothstep(-soft, soft, edge) * mix(.55, .94, worn));
  vec3 light = lin(texture(uLm, vec2((vP.x + 90.) / 136., (vP.z + 12.) / 24.)).rgb) * uLmK; light = calm(behind(light, up), .72); vec3 c = albedo * relight(light, up, normalize(mix(up, N, near * .8 + .2)));
  FINISH(c, 1.)
}` };
export const sky = { vertexShader: /* glsl */`out vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`, fragmentShader: /* glsl */`
precision highp float; in vec3 vD; uniform sampler2D uSky; uniform float uTurn, uGain; uniform vec3 uFog; uniform float uCond; out vec4 outColor;
void main() { vec3 d = normalize(vD); float a = atan(d.z, d.x) / 6.2831853; vec2 st = vec2(fract(a + uTurn), clamp((1. - asin(clamp(d.y, -1., 1.)) / 1.5707963) / 1.0234, 0., .985));
  vec3 c = textureLod(uSky, st, 0.).rgb * uGain; outColor = vec4(mix(c, uFog, .85 * smoothstep(.16, -.01, d.y)), 1.); { float g = dot(outColor.rgb, vec3(.3, .58, .12)); outColor.rgb = mix(outColor.rgb, vec3(g) * vec3(.80, .88, 1.) * .62, uCond * .86); } outColor.rgb = toneMapping(outColor.rgb); outColor = linearToOutputTexel(outColor); }` };

// Street signs: a printed face, a plain metal back, and the two flashing lamps on the crossing lights.
export const sign = { vertexShader: VERT, fragmentShader: HEAD + SURF + /* glsl */`uniform sampler2D uSigns; uniform float uTime;
void main() {
  vec3 Ng = normalize(vN), V = normalize(cameraPosition - vP), light = calm(lin(texture(uLm, vLm).rgb) * uLmK, .6); float dull = dot(light, vec3(.3, .55, .15));
  if (vLay.x > 1.5) { float t = fract(uTime * .75), k = vLay.y < 1.5 ? step(t, .08) + step(.16, t) * step(t, .24) : step(.42, t) * step(t, .50) + step(.58, t) * step(t, .66); vec2 q = abs(fract(vUv * vec2(6., 2.)) - .5); float bead = smoothstep(.5, .2, length(q)); FINISH(mix(vec3(.30, .19, .05) * light, vec3(6., 2.9, .35) * (.4 + bead), k), 1.) return; }
  if (vLay.x > .5) { vec3 c = vCol * light * (.9 + .1 * sin(vP.y * 90.)); c += mirror(reflect(-V, Ng), .7) * .12 * min(dull / uAmb, 1.); FINISH(c, 1.) return; }
  vec3 face = lin(texture(uSigns, vUv).rgb);
  // sign film is bright by design, so it holds up in the shade
  vec3 c = face * mix(light, vec3(max(dull, uAmb * .95)), .45) * .95; c += mirror(reflect(-V, Ng), .5) * .025; FINISH(c, 1.)
}` };
