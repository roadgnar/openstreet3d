// OpenStreet3D point cloud colors. ramp('intensity', t, 'dark') returns [r, g, b], t from 0 to 1.
// Stops are blended in OKLab, so steps look even. Each ramp has a version for dark and for light backgrounds.
(function (root) {
  const RAMPS = {
    intensity: { dark: ['#0f3fff', '#1a80ff', '#18cfd6', '#3fdc78', '#b9e83c', '#ffc92c', '#ff7420', '#f2261a'], light: ['#0b74f2', '#008fd6', '#00998f', '#12964a', '#6d8a00', '#c07f00', '#e04800', '#c4160c'] },
    elevation: { dark: ['#2f45d8', '#1b7cf0', '#17aad2', '#33cb98', '#8fe25f', '#e6f07a', '#fffce0'], light: ['#8fd0ff', '#45aef0', '#138fc0', '#0b7580', '#125c4c', '#1c4224', '#1a260a'] },
    'white-hot': { dark: ['#000000', '#ffffff'], light: ['#000000', '#ffffff'] },
    'black-hot': { dark: ['#ffffff', '#000000'], light: ['#ffffff', '#000000'] }
  };
  // How to draw a cloud on each background. On black, points add light. On white, they build up like ink.
  const CLOUD_STYLE = {
    dark: { background: '#000000', blend: 'add', gray: 'white-hot', exposure: .85, crease: 1.1, pointMeters: .15 },
    light: { background: '#ffffff', blend: 'multiply', gray: 'black-hot', exposure: 1.6, crease: .55, pointMeters: .15 }
  };
  // Labels, not amounts. Safe for red and green color blindness in every pair.
  const CLASSES = {
    dark: { Ground: '#eef0f3', Building: '#71a6f6', Vegetation: '#7bf762', 'Pole, sign': '#d6950e', Vehicle: '#c10a00', Person: '#b904c5' },
    light: { Ground: '#2c3036', Building: '#0b1cb7', Vegetation: '#32a874', 'Pole, sign': '#c08100', Vehicle: '#ad3021', Person: '#d53cbf' }
  };
  const lin = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, gam = c => c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055;
  const lab = h => { const [r, g, b] = [1, 3, 5].map(i => lin(parseInt(h.substr(i, 2), 16) / 255)); const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
  const rgb = ([L, a, b]) => { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(c => Math.round(255 * gam(Math.min(1, Math.max(0, c))))); };
  const cache = {};
  const ramp = (name, t, ground = 'dark') => { const k = name + ground, S = cache[k] ??= RAMPS[name][ground].map(lab), x = Math.min(1, Math.max(0, t)) * (S.length - 1), i = Math.min(S.length - 2, Math.floor(x)); return rgb(S[i].map((v, j) => v + (S[i + 1][j] - v) * (x - i))); };
  // 256 x RGBA bytes, ready for a texture
  const rampTable = (name, ground) => { const a = new Uint8Array(1024); for (let i = 0; i < 256; i++) a.set([...ramp(name, i / 255, ground), 255], i * 4); return a; };
  const rampCSS = (name, ground, n = 17) => `linear-gradient(90deg,${Array.from({ length: n }, (_, i) => `rgb(${ramp(name, i / (n - 1), ground)})`).join(',')})`;
  // Which intensity gets which part of the ramp: [value, t]. Measured on OpenStreet3D scans, 0 to 255.
  // Asphalt stays blue, walls land near green, lane paint and signs are red. For another sensor, change the values.
  const STREET = [[0, 0], [4, .07], [7, .19], [10, .42], [13, .6], [17, .88], [21, 1]];
  const log = Math.log1p;
  const streetT = v => { for (let i = 1; i < STREET.length; i++) { const [a, s] = STREET[i - 1], [b, t] = STREET[i]; if (v <= b) return s + (t - s) * (log(v) - log(a)) / (log(b) - log(a)); } return 1; };
  // Plain log scale up to a high percentile. Better for the black and white ramps, where the road needs to stay visible.
  const logT = (v, p99) => Math.min(1, log(v) / log(p99));
  // 256 x RGBA, one color per intensity value: color = table[intensity]
  const intensityTable = (name, ground, scale = streetT) => { const a = new Uint8Array(1024); for (let v = 0; v < 256; v++) a.set([...ramp(name, scale(v), ground), 255], v * 4); return a; };
  Object.assign(root, { RAMPS, CLOUD_STYLE, CLASSES, ramp, rampTable, rampCSS, STREET, streetT, logT, intensityTable });
})(typeof window === 'undefined' ? globalThis : window);
