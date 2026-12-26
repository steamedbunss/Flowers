// The thick leaves of the open bowl's plants, in three.js (T): their shapes, and how light falls on them, goes a little way in and comes out again.
// Where they are is worked out in web/jar/jade.js, rosettes.js, tears.js (stonecrop), pearls.js and cactus.js; web/jar/leaves.js draws them with the others. JAR_KIND 10..15: the jade
// plant's leaf, the echeveria's, the zebra plant's, a shoot of stonecrop, a pearl, and a cactus's knob with its spines.
// A shape: its foot at the origin, 1 long (x), its upper side up (z). aOn: how far along it a place is (0..1); how near its rim (0..1; 2: a spine, 3: wool); a number of its own (which of a shoot's leaves, which spine); how open it lies

// The three real leaves: half their width, how thick over and under their middle, how far that is lifted, t of the way along; cup: how far their rims stand up
const JAR_FAT_LEAVES = (() => {
  const s = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); }, end = (from, t, p = 0.5) => t < from ? 1 : Math.pow(Math.max(0, 1 - ((t - from) / (1 - from)) ** 2), p);
  return {
    10: { wide: t => (0.050 + 0.268 * s(0, 0.66, t)) * end(0.62, t), high: t => (0.046 + 0.034 * s(0, 0.5, t)) * end(0.60, t, 0.55), low: t => (0.046 + 0.026 * s(0, 0.5, t)) * end(0.60, t, 0.55), mid: t => 0.05 * t * t, cup: 0.10, arch: 0.12, aside: 0.07, through: 0.16 },
    11: { wide: t => (0.105 + 0.185 * s(0.02, 0.70, t)) * (t < 0.70 ? 1 : Math.pow(Math.max(0, 1 - ((t - 0.70) / 0.262) ** 2.1), 0.62)) + 0.016 * s(0.84, 0.93, t) * (1 - s(0.94, 1, t)), high: t => 0.020 * end(0.80, t), low: t => (0.075 + 0.022 * s(0, 0.5, t)) * end(0.55, t, 0.62), mid: t => 0.10 * t * t, cup: 0.30, arch: 0.07, aside: 0.05, through: 0.26 },
    12: { wide: t => 0.098 * Math.pow(1 - t, 0.62) * (1 + 0.22 * Math.sin(3.14 * t)) + 0.002, high: t => 0.012 * Math.pow(1 - t, 0.5), low: t => 0.070 * Math.pow(1 - t, 0.60), mid: t => 0.10 * t * t, cup: 0.10, arch: 0.16, aside: 0.07, through: 0.12 },
  };
})();
function jarFatShape(T, B, along, around) {
  const at = [], on = [], index = [];
  for (let i = 0; i <= along; i++) for (let j = 0; j < around; j++) {
    const t = Math.min(0.9995, 1 - Math.pow(1 - i / along, 1.7)), a = j / around * TAU, c = Math.cos(a), s = Math.sin(a), w = B.wide(t); at.push(t, w * c, B.mid(t) + B.cup * w * c * c + (s > 0 ? B.high(t) : B.low(t)) * s); on.push(t, Math.max(Math.abs(c), t ** 9), 0, i ? 1 : 0.6);
    if (i) { const p = (i - 1) * around + j, q = (i - 1) * around + (j + 1) % around; index.push(p, q, p + around, q, q + around, p + around); }
  }
  return jarSolid(T, at, index, { aOn: [on, 4] });
}
// A pearl: round, with a small point, on a short stalk
function jarPearlShape(T, around, rings) {
  const at = [], on = [], index = [], R = 0.40, M = 0.55;
  for (let i = 0; i <= rings; i++) for (let j = 0; j < around; j++) {
    const e = Math.PI * i / rings, a = j / around * TAU, tip = Math.max(0, -Math.cos(e)) ** 12, foot = Math.max(0, Math.cos(e)) ** 10, r = Math.max(0.0005, R * Math.sin(e) + 0.035 * foot); at.push(i ? M - R * Math.cos(e) + 0.06 * tip : 0, r * Math.cos(a), r * Math.sin(a)); on.push(i / rings, Math.abs(Math.cos(a)), 0, i ? 1 : 0.7);
    if (i) { const p = (i - 1) * around + j, q = (i - 1) * around + (j + 1) % around; index.push(p, q, p + around, q, q + around, p + around); }
  }
  return jarSolid(T, at, index, { aOn: [on, 4] });
}
// A shoot of stonecrop: a short stem with plump leaves in pairs, each pair turned a quarter against the last; the topmost still closed
function jarShootShape(T, pairs, around, rings) {
  const at = [], up = [], on = [], index = [], { unit, cross } = jarV;
  const egg = (p, x, L, W, own, deep) => {
    const y = unit(cross(Math.abs(x[0]) < 0.95 ? [1, 0, 0] : [0, 1, 0], x)), z = cross(x, y), f = at.length / 3;
    for (let i = 0; i <= rings; i++) { const e = Math.PI * (0.10 + 0.90 * i / rings), c = Math.cos(e), s = Math.sin(e); if (i === rings) { at.push(...[0, 1, 2].map(k => p[k] + x[k] * L)); up.push(...x); on.push(1, 0, own, 1); continue; }
      for (let j = 0; j < around; j++) { const a = (j + 0.5 * (i % 2)) / around * TAU, q = [0, 1, 2].map(k => y[k] * Math.cos(a) + z[k] * Math.sin(a)); at.push(...[0, 1, 2].map(k => p[k] + x[k] * L * (0.5 - 0.5 * c) + q[k] * W * s * 0.5)); up.push(...unit([0, 1, 2].map(k => q[k] * s / W - x[k] * c / L))); on.push(0.5 - 0.5 * c, Math.abs(Math.sin(a)), own, deep * (0.55 + 0.45 * i / rings)); } }
    for (let i = 0; i < rings; i++) for (let j = 0; j < around; j++) { const a = f + i * around + j, b = f + i * around + (j + 1) % around; if (i === rings - 1) index.push(a, f + rings * around, b); else if (i % 2) index.push(a, a + around, b + around, a, b + around, b); else index.push(a, a + around, b, b, a + around, b + around); }
  };
  for (let k = 0; k < pairs; k++) for (const s of [0, 1]) {
    const t = k / (pairs - 1), a = k * 1.5708 + s * Math.PI + 0.25 * Math.sin(k * 5.1 + s), el = 0.10 + 0.95 * t ** 1.6, big = (1.05 - 0.42 * t ** 1.5) * (0.92 + 0.16 * Math.abs(Math.sin(k * 3.7 + 2 * s))); egg([0.10 + 0.70 * t, 0.012 * Math.cos(a), 0.012 * Math.sin(a)], unit([Math.sin(el), Math.cos(el) * Math.cos(a), Math.cos(el) * Math.sin(a)]), 0.250 * big, 0.200 * big, (k * 2 + s + 0.5) / (2 * pairs), 0.42 + 0.58 * t);
  }
  const f = at.length / 3; for (const x of [0, 0.8]) for (let k = 0; k < 3; k++) { at.push(x, 0.016 * Math.cos(k * 2.0944), 0.016 * Math.sin(k * 2.0944)); up.push(0, Math.cos(k * 2.0944), Math.sin(k * 2.0944)); on.push(x, -1, 0, 0.35); } for (let k = 0; k < 3; k++) { const a = f + k, b = f + (k + 1) % 3; index.push(a, b, a + 3, b, b + 3, a + 3); }
  const g = jarSolid(T, at, index, { aOn: [on, 4] }); g.setAttribute('normal', new T.Float32BufferAttribute(up, 3)); return g;
}
// A cactus's knob: a blunt cone, a tuft of wool on its tip, and round that a star of thin spines and a few stout ones
const JAR_SPINES_AT = 0.60;
function jarKnobShape(T, sides, around, stout) {
  const at = [], up = [], on = [], index = [], { unit } = jarV, put = (p, n, o) => { at.push(...p); up.push(...unit(n)); on.push(...o); return at.length / 3 - 1; }, RINGS = [[-0.30, 0.56, 0.2], [0.10, 0.50, 0.45], [0.42, 0.33, 0.9], [0.58, 0.14, 1.8]];
  RINGS.forEach(([x, r, n], i) => { for (let j = 0; j < sides; j++) { const a = (j + 0.5 * (i % 2)) / sides * TAU; put([x, r * Math.cos(a), r * Math.sin(a)], [n, Math.cos(a), Math.sin(a)], [clamp(x + 0.3), 0, 0, 0.30 + 0.70 * clamp((x + 0.15) / 0.6)]); if (i) { const p = (i - 1) * sides + j, q = (i - 1) * sides + (j + 1) % sides; index.push(p, q, p + sides, q, q + sides, p + sides); } } });
  const f = at.length / 3; for (const [x, r] of [[0.52, 0.17], [0.66, 0.11]]) for (let j = 0; j < 5; j++) { const a = j / 5 * TAU; put([x, r * Math.cos(a), r * Math.sin(a)], [1, Math.cos(a), Math.sin(a)], [0.8, 3, j / 5, 0.95]); } const top = put([0.71, 0, 0], [1, 0, 0], [1, 3, 0.5, 1]); for (let j = 0; j < 5; j++) { const a = f + j, b = f + (j + 1) % 5; index.push(a, b, a + 5, b, b + 5, a + 5, a + 5, b + 5, top); }
  for (let k = 0; k < around + stout; k++) {   // each a thin strip that bends a little; the stout ones stand up
    const thick = k >= around, a = thick ? (k - around + 0.3) / stout * TAU : (k + 0.35 * Math.sin(k * 7.7)) / around * TAU, L = thick ? 0.80 + 0.18 * Math.sin(k * 4.1) : 0.80 + 0.16 * Math.sin(k * 5.3), el = thick ? 0.95 + 0.25 * Math.sin(k * 3.3) : 0.16 + 0.16 * Math.sin(k * 9.1), w = thick ? 0.032 : 0.019, c = Math.cos(a), s = Math.sin(a), own = thick ? 0.9 : 0.6 * k / around, rows = [];
    for (const q of [0, 0.5, 1]) { const e = el - (thick ? 0.12 : 0.30) * q, r = 0.05 + L * q * Math.cos(e), x = JAR_SPINES_AT + 0.02 + L * q * Math.sin(e), n = [1, 0.35 * c, 0.35 * s]; rows.push(q < 1 ? [-1, 1].map(g => put([x, r * c - g * w * (1 - 0.5 * q) * s, r * s + g * w * (1 - 0.5 * q) * c], [1, 0.35 * c - 0.7 * g * s, 0.35 * s + 0.7 * g * c], [q, 2, own, 1])) : [put([x, r * c, r * s], n, [1, 2, own, 1])]); }
    index.push(rows[0][0], rows[0][1], rows[1][0], rows[0][1], rows[1][1], rows[1][0], rows[1][0], rows[1][1], rows[2][0]);
  }
  const g = jarSolid(T, at, index, { aOn: [on, 4] }); g.setAttribute('normal', new T.Float32BufferAttribute(up, 3)); return g;
}

// Their skin: fine unevenness, blotches and small pale dots, the same picture for all.
function* jarSkinPicture(T, S) {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), rng = new Rng(61); c.width = c.height = S; const patch = jarBlotches(g, S, rng); yield;
  jarWipe(g, S); g.fillStyle = '#fff'; for (let i = 0; i < 1500; i++) { g.globalAlpha = rng.uniform(0.25, 1); g.beginPath(); g.arc(rng.uniform(0, S), rng.uniform(0, S), S * rng.uniform(0.0016, 0.0042), 0, TAU); g.fill(); } g.globalAlpha = 1; const dots = jarInk(g, S); yield;
  jarWipe(g, S); for (let i = 0; i < 9000; i++) { const x = rng.uniform(0, S), y = rng.uniform(0, S), r = S * rng.uniform(0.004, 0.011); g.fillStyle = `rgba(255,255,255,${rng.uniform(0.05, 0.4)})`; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } const cells = jarInk(g, S); yield;
  return yield* jarBake(T, S, cells, dots, patch, (near, wide, blotch, dot) => 0.35 * near + 0.25 * blotch + 0.30 * dot, 0.5);
}

// How the three real leaves are bent, each its own way: here for the graphics card, and as numbers for their light, their shade and the Photo. thin: how much of their thickness is left
const JAR_FAT_BENT = `
vec3 fat(vec3 p, inout vec3 n, float seed, float limp, float thin){
#if JAR_KIND < 13
  float a = (fract(seed * 137.31) - .4) * BEND.x + limp * .18, b = (fract(seed * 211.73) - .5) * BEND.y; n = normalize(vec3(n.x - 2. * p.x * (a * n.z / thin + b * n.y), n.y, n.z / thin)); return vec3(p.x, p.y + b * p.x * p.x, p.z * thin + a * p.x * p.x);
#else
  return p;
#endif
}`;
function jarFatBent(as, seed, limp, thin, x, y, z) { const B = JAR_FAT_LEAVES[as]; if (!B) return [x, y, z]; const own = k => { const v = seed * k; return v - Math.floor(v); }; return [x, y + (own(211.73) - 0.5) * B.aside * x * x, z * thin + ((own(137.31) - 0.4) * B.arch + limp * 0.18) * x * x]; }
const jarFatThin = (limp, brown) => (1 - 0.42 * limp) * (1 - 0.45 * brown);

const JAR_FAT_V = `
attribute vec4 aTint, aLook, aOn; attribute vec2 aSpot; attribute float aFresh;   // (as in JAR_LEAF_V, web/jar/leaves.js; aOn: above)
uniform vec2 uBlock;
${JAR_LEAF_ILL}
${JAR_SWAY}
${JAR_LAY}
${JAR_FAT_BENT}
varying vec3 vX, vZ, vL, vM; varying vec4 vTint, vLook, vOn, vSpot; varying vec2 vIs;   // vL, vM: the place and which way it faces, as it was cut out; vIs: how brown, how new
void main(){
  mat3 m = mat3(instanceMatrix); vec3 p = position, n = normal; vL = p; vM = n; float brown = brownAt(aLook.x, aFresh), limp = uHow.y, dead = smoothstep(.05, .5, brown), thin = (1. - .42 * limp) * (1. - .45 * dead); vIs = vec2(brown, max(aFresh, 0.));
#if JAR_KIND == 13
  if (aOn.y >= 0.) p.yz *= mix(1., .80, max(limp, dead)); 
#elif JAR_KIND == 14
  float at = clamp((p.x - .1) / .3, 0., 1.); p.yz *= mix(1., mix(.80, .66, dead), at * max(limp, dead)); p.x *= 1. - .08 * max(limp, dead);
#elif JAR_KIND == 15
  if (aOn.y == 2.) { vec3 foot = vec3(${JAR_SPINES_AT.toFixed(2)}, 0., 0.); float k = aLook.w > 1.5 ? .92 : aLook.w > .5 ? (aOn.z > .8 ? .55 : 1.32) : aOn.z > .8 ? 1.10 : .92; p = foot + (p - foot) * k * (.92 + .16 * fract(aLook.y * 57. + aOn.z * 9.)); }
#endif
  p = fat(p, n, aLook.y, limp, thin); vec4 here = instanceMatrix * vec4(p, 1.); here.xyz += sway(instanceMatrix[3].xyz); vec3 X = normalize(m[0]), Z = normalize(m[2]);
  gl_Position = lay(here.xyz, X * n.x + normalize(m[1]) * n.y + Z * n.z); vX = mat3(modelMatrix) * X; vZ = mat3(modelMatrix) * Z; vTint = aTint; vLook = aLook; vOn = aOn;
  vec2 on = aSpot + clamp(vec2(aOn.x, .5) * uBlock, vec2(.5), uBlock - .5); vSpot = vec4(on, on + vec2(uBlock.x, 0.)) / uSpots.xyxy;
}`;
const JAR_FAT_F = W => `
uniform sampler2D uMap, uBump; varying vec3 vX, vZ, vL, vM; varying vec4 vTint, vLook, vOn, vSpot; varying vec2 vIs;
${JAR_SURFACE(W)}
${JAR_LEAF_ILL}
void main(){
  vec3 v = normalize(cameraPosition - vP), up = normalize(vN), X = normalize(vX - up * dot(vX, up)), Y = cross(up, X), M = normalize(vM); if (dot(up, v) < 0.) up = normalize(up - 1.02 * v * dot(up, v));
  float t = vOn.x, edge = clamp(vOn.y, 0., 1.), deep = vOn.w, own = vLook.y, kind = vLook.w, limp = uHow.y, new_ = vIs.y, nv0 = clamp(dot(up, v), 0., 1.), glassy = yellowAt(vLook.x), f0 = .040, gloss = .9, rough = .5, thick = .008, some = fract(own * 37. + vOn.z * 13.7);
#if JAR_KIND == 13
  vec2 uv = vec2(t * .5 + vOn.z * 3.7, vOn.z * 5.3 + edge * .3) + own;
#elif JAR_KIND == 15
  vec2 uv = vL.yz * .4 + own * vec2(7.3, 3.1);
#else
  vec2 uv = vL.xy * .8 + (M.z > 0. ? 0. : .37) + own * vec2(7.3, 3.1);
#endif
  vec4 m = texture2D(uMap, uv), b = texture2D(uBump, uv); vec3 r = b.xyz * 2. - 1., c = vTint.rgb * (.82 + .36 * m.g), through; float seep = .2;   // m: grain, blotches, dots
#if JAR_KIND == 10
  r.xy *= .55; rough = .30 + .12 * m.g + .25 * limp; c *= mix(1., 1.12, new_); c = mix(c, c * 1.35 + .02, .35 * m.b * step(0., M.z));   // the jade plant: glossy, with small pale dots
  float red = smoothstep(.80, 1.02, edge + .22 * (m.g - .5) + .10 * smoothstep(.3, 1., t)) * smoothstep(.12, .5, t) * (.45 + .55 * fract(own * 91.7));
  if (kind > .5) { float gold = smoothstep(.25, 1.1, t * .75 + edge * .35 + .5 * (m.g - .5)); c = mix(c, vec3(.60, .40, .055) * (.75 + .5 * m.g), .80 * gold); red = max(red, .85 * smoothstep(.72, 1.05, edge * .8 + t * .3 + .3 * (m.g - .5))); }
  c = mix(c, vec3(.34, .050, .028) * (.8 + .4 * m.g), .72 * red); seep = .13 + .30 * smoothstep(.75, 1., edge);
#elif JAR_KIND == 11
  r.xy *= .30; rough = .58 + .10 * m.g; gloss = .55; thick = .007; seep = .20 + .55 * smoothstep(.70, 1., edge);   // the echeveria: under a bloom of wax, which is rubbed off here and there
  vec3 rim = kind > 1.5 ? vec3(.50, .045, .050) : kind > .5 ? vec3(.56, .25, .30) : vec3(.62, .72, .64); float tip = smoothstep(.90, .975, t), by = smoothstep(.80, 1.04, edge + .18 * (m.g - .5));
  c = mix(c, c * vec3(.80, .92, .86), .5 * (1. - t)); c = mix(c, rim, by * (kind > 1.5 ? .65 * smoothstep(.45, .95, t) : .38)); c = mix(c, kind > 1.5 ? vec3(.42, .030, .035) : vec3(.55, .13, .16), tip * .85);
  float wax = (kind > 1.5 ? .10 : .34) * smoothstep(.12, .55, m.g + .25) * (1. - tip) * (.55 + .75 * pow(1. - nv0, 2.)); c = mix(c, vec3(dot(c, vec3(.3, .55, .15))) * vec3(.93, 1., 1.02) * 1.15 + .055, wax); if (kind > 1.5) { rough = .42; gloss = .8; }
#elif JAR_KIND == 12
  r.xy *= .45; rough = .42 + .15 * m.g; thick = .006; seep = .10 + .12 * edge;   // the zebra plant: white knobs in bands across the back of its leaves
  float row = t * 19. + .5 * sin(own * 60.), a = fract(row) - .5, beads = .5 + .5 * cos(vL.y / mix(.030, .014, t) * 3.14159 + floor(row) * 2.4), back_ = smoothstep(.12, -.22, M.z), on = smoothstep(.40, .22, abs(a) + .17 * (1. - beads)) * smoothstep(.05, .16, t) * smoothstep(1., .93, t);
  float white = on * max(back_, .55 * smoothstep(.72, .95, edge)); c = mix(c, vec3(.70, .73, .62) * (.80 + .30 * m.g), .93 * white); r.x -= 1.5 * a * white; rough = mix(rough, .62, white); c = mix(c, c * vec3(1.5, .95, .55) + vec3(.02, 0., 0.), .35 * smoothstep(.55, 1., t) * (1. - white) * fract(own * 17.3));
#elif JAR_KIND == 13
  r.xy *= .5; rough = .62; gloss = .5; thick = .004; seep = .30; c *= .86 + .28 * some; c = mix(c, vec3(.46, .27, .27), (kind > .5 ? .42 : .16) * smoothstep(.55, 1., some) * (.4 + .6 * t));   // stonecrop: dull and bluish, some with a touch of pink
  c = mix(c, vec3(dot(c, vec3(.3, .55, .15))) * vec3(.92, 1., 1.03) * 1.1 + .030, .14 + .34 * pow(1. - nv0, 2.)); if (vOn.y < 0.) { c = vec3(.21, .15, .10); seep = 0.; }
#elif JAR_KIND == 14
  r.xy *= .30; rough = .26 + .10 * m.g + .3 * limp; thick = .005; seep = .34; c *= mix(1., 1.18, new_);   // a pearl, and its window: a dark stripe where light gets deep into it
  float pane = smoothstep(.105, .055, abs(vL.y) + .03 * (m.g - .5)) * smoothstep(.05, .22, vL.z) * smoothstep(.14, .30, vL.x); c = mix(c, c * vec3(.36, .50, .34), .80 * pane); seep += .25 * pane; c = mix(c, vec3(.34, .30, .13), .6 * smoothstep(.955, 1.0, vL.x)); c = mix(c, vTint.rgb * vec3(.95, .9, .8), smoothstep(.16, .05, vL.x));
#else
  r.xy *= .4; rough = .55; gloss = .6; seep = .08; float spine = step(1.5, vOn.y) * step(vOn.y, 2.5), wool = step(2.5, vOn.y); c *= mix(.62, 1.08, deep); if (spine + wool > .5) r = vec3(0., 0., 1.);
  if (wool > .5) { c = vec3(.62, .60, .54) * (.8 + .3 * m.r); rough = .95; gloss = .2; seep = .5; }
  if (spine > .5) { bool stout = vOn.z > .8; vec3 pale = kind > 1.5 ? vec3(.58, .40, .13) : vec3(.74, .73, .68), dark = kind > 1.5 ? vec3(.42, .21, .05) : kind > .5 ? vec3(.62, .52, .44) : vec3(.26, .085, .045); c = stout ? mix(mix(pale, dark, .75), dark, smoothstep(.2, .9, t)) : pale * mix(.86, 1.04, t); rough = .42; gloss = .7; seep = .45; }
#endif
  // Thirsty: wrinkled along its length, and dull. Too wet: yellow and glassy. Dead: brown and dry.
#if JAR_KIND != 15
  r.y += limp * .85 * cos(vL.y * (JAR_KIND == 14 ? 34. : 60.) + 5. * m.g + own * 20.) * (.4 + .6 * m.g);
#endif
  float plain = JAR_KIND == 15 && vOn.y > 1.5 ? .25 : 1.; c = mix(c, dried(c, limp) * .88, limp * plain); rough = min(rough + .15 * limp, .95); c = mix(c, yellowed(c) * vec3(.96, .92, .8), glassy * plain); seep += .35 * glassy; rough = mix(rough, .28, .6 * glassy);
  through = c * vec3(1.55, 1.30, .50) * seep; float brown = smoothstep(0., .24, vIs.x - (1. - max(edge, t * t)) * .30 * (1. - uHow.z) + (m.g - .5) * .16) * plain; c = mix(c, uBrown * (.50 + 1.0 * m.g), .94 * brown); through *= 1. - .9 * brown; rough = mix(rough, .82, brown); r.xy *= 1. + 1.8 * brown;
  vec3 n = seen_(normalize(X * r.x + Y * r.y + up * max(r.z, .2)), v); float nv = clamp(dot(n, v), 0., 1.), s = dot(n, uSunDir), wrap = smoothstep(.15, -.35, s), sunny = sunHere(vP + uSunDir * thick * wrap);   // (light that came through it: asked for on its far side)
  vec4 above = texture2D(uGlow, vSpot.xy);
#if JAR_KIND == 13 || JAR_KIND == 15
  vec3 near = above.rgb * min(leans(n) / leans(normalize(vX)), 2.) * deep, back = above.rgb * .7 * deep; float open = above.a * deep;
#else
  vec4 under = texture2D(uGlow, vSpot.zw); vec3 Z = normalize(vZ); float side = smoothstep(-.6, .6, M.z), l = leans(n);
  vec3 near = mix(under.rgb * min(l / leans(-Z), 2.), above.rgb * min(l / leans(Z), 2.), side) * deep, back = mix(above.rgb, under.rgb, side) * deep; float open = mix(under.a, above.a, side) * deep;
#endif
  vec3 e = c * near + through * (back + .35 * near) + uSunCol * sunny * (c * max(s, 0.) + through * smoothstep(-1., .4, s) * (1. - .6 * max(s, 0.)));
  gl_FragColor = vec4((e * .3183 * (1. + .22 * pow(1. - nv, 3.)) + shine(n, v, rough, f0, open, sunny) * gloss * (1. - .6 * brown)) * litUp(), 1.);${JAR_SHOW}
}`;

// How each of them looks, as JAR_GREENS (web/jar/leaves.js)
const JAR_FATS = [
  { tones: [['#3d6632', '#4f7d3c', '#76984b'], ['#587a35', '#7b9440', '#a3ab4c']], brown: '#5e4a33', yellows: 1, stem: [[.215, .165, .115], [.235, .195, .125], [.29, .33, .14], [.33, .42, .18], [.12, .090, .062], .55], shape: (T, d) => jarFatShape(T, JAR_FAT_LEAVES[10], d.fat[0], d.fat[1]) },
  { tones: [['#7f9f90', '#98b7a6', '#b7cfbb'], ['#7d7486', '#99879c', '#b79fae'], ['#658f4c', '#7da65b', '#9cc077']], brown: '#8b7050', yellows: 1, shape: (T, d) => jarFatShape(T, JAR_FAT_LEAVES[11], d.fat[0] + 2, d.fat[1]) },
  { tones: [['#2b4726', '#375630', '#4d6e3a']], brown: '#9c8159', yellows: 0.9, shape: (T, d) => jarFatShape(T, JAR_FAT_LEAVES[12], d.fat[0], d.fat[1]) },
  { tones: [['#5f8a76', '#7aa68c', '#a0c4a2'], ['#6f8a7c', '#8fa592', '#b0b8a2']], brown: '#988666', yellows: 0.9, stem: [[.20, .14, .10], [.25, .17, .13], [.30, .22, .17], [.34, .28, .20], [.2, .15, .1], 0], shape: (T, d) => jarShootShape(T, d.shoot[0], d.shoot[1], d.shoot[2]) },
  { tones: [['#47722f', '#5d8c3e', '#82ad57']], brown: '#8a7748', yellows: 1, stem: [[.20, .20, .10], [.24, .28, .13], [.28, .36, .16], [.32, .42, .18], [.2, .2, .1], 0], shape: (T, d) => jarPearlShape(T, d.pearl[0], d.pearl[1]) },
  { tones: [['#41603c', '#4e7145', '#658758']], brown: '#a38a58', yellows: 0.8, shape: (T, d) => jarKnobShape(T, d.knob[0], d.knob[1], d.knob[2]) },
];
// To the light (as JAR_BLOCKS, JAR_ROUGHLY and JAR_GIVE, web/jar/leaves.js)
const JAR_FAT_BLOCKS = [[2, 1, 2], [2, 1, 2], [3, 1, 2], [2, 1, 1], [1, 1, 2], [2, 1, 1]], JAR_FAT_GIVE = [0.0042, 0.0006, 0.0008, 0.0008, 0.0012, 0];
const JAR_FAT_ROUGHLY = (() => {
  const blade = B => { const at = [], index = []; for (const t of [0.04, 0.40, 0.75, 0.97]) for (const s of [-0.9, 0.9]) at.push([t, s * B.wide(t), B.mid(t) + 0.6 * B.cup * B.wide(t)]); for (let i = 0; i < 6; i += 2) index.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); return { at, index, through: 0.06 }; };
  const lump = (x0, x1, r, n, m = 0.5) => { const at = [[x0, 0, 0], [x1, 0, 0]], index = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, p = 2 + i, q = 2 + (i + 1) % n; at.push([x0 + (x1 - x0) * m, r * Math.cos(a), r * Math.sin(a)]); index.push(0, q, p, 1, p, q); } return { at, index, through: 0.08 }; };
  return [blade(JAR_FAT_LEAVES[10]), blade(JAR_FAT_LEAVES[11]), blade(JAR_FAT_LEAVES[12]), lump(0.05, 0.92, 0.17, 4), lump(0.14, 0.96, 0.38, 4), { ...lump(-0.2, 0.5, 0.42, 3, 0.3), through: 0 }];
})();
// Where on such a leaf its light is stored: [place, which way it faces (1 up, -1 down, 0 along it)], in the order of its spots
const JAR_FAT_SPOTS = [10, 11, 12].map((as, k) => { const B = JAR_FAT_LEAVES[as], n = JAR_FAT_BLOCKS[k][0], all = []; for (const s of [1, -1]) for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; all.push([[t, 0, B.mid(t) + s * ((s > 0 ? B.high(t) : B.low(t)) + 0.02)], s]); } return all; })
  .concat([[[[0.50, 0, 0], 0], [[1.02, 0, 0], 0]], [[[0.55, 0, 0.46], 1], [[0.55, 0, -0.46], -1]], [[[0.58, 0, 0], 0], [[1.10, 0, 0], 0]]]);

// Roughly what colour a place on one of them has, for the Photo: t0: its own colour, on: its aOn, z: which way it faces (up or down), p: where it is, g: a blotch there (0..1)
function jarFatPaint(as, kind, t0, seed, on, z, p, g) {
  const { mix } = jarV, own = k => { const v = seed * k; return v - Math.floor(v); }, ease = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); }, [t, e0, one] = on, e = clamp(e0), some = (seed * 37 + one * 13.7) % 1; let c = t0.map(x => x * (0.82 + 0.36 * g)); const grey = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15;
  if (as === 10) {
    let red = ease(0.80, 1.02, e + 0.22 * (g - 0.5) + 0.10 * ease(0.3, 1, t)) * ease(0.12, 0.5, t) * (0.45 + 0.55 * own(91.7)); if (kind) { c = mix(c, [0.60, 0.40, 0.055], 0.80 * ease(0.25, 1.1, t * 0.75 + e * 0.35 + 0.5 * (g - 0.5))); red = Math.max(red, 0.85 * ease(0.72, 1.05, e * 0.8 + t * 0.3 + 0.3 * (g - 0.5))); }
    return mix(c, [0.34, 0.050, 0.028], 0.72 * red);
  }
  if (as === 11) {
    const rim = [[0.62, 0.72, 0.64], [0.56, 0.25, 0.30], [0.50, 0.045, 0.050]][kind], tip = ease(0.90, 0.975, t); c = mix(c, rim, ease(0.80, 1.04, e + 0.18 * (g - 0.5)) * (kind === 2 ? 0.65 * ease(0.45, 0.95, t) : 0.38)); c = mix(c, kind === 2 ? [0.42, 0.030, 0.035] : [0.55, 0.13, 0.16], tip * 0.85); return mix(c, [grey * 1.07 + 0.055, grey * 1.15 + 0.055, grey * 1.17 + 0.055], (kind === 2 ? 0.08 : 0.26) * (1 - tip));
  }
  if (as === 12) { const row = t * 19 + 0.5 * Math.sin(seed * 60), a = row - Math.floor(row) - 0.5, bead = 0.5 + 0.5 * Math.cos(p[1] / (0.030 - 0.016 * t) * 3.14159 + Math.floor(row) * 2.4); return mix(c, [0.70, 0.73, 0.62], 0.93 * ease(0.40, 0.22, Math.abs(a) + 0.17 * (1 - bead)) * ease(0.05, 0.16, t) * ease(1, 0.93, t) * Math.max(ease(0.12, -0.22, z), 0.55 * ease(0.72, 0.95, e))); }
  if (as === 13) { if (e0 < 0) return [0.21, 0.15, 0.10]; c = mix(c.map(x => x * (0.86 + 0.28 * some)), [0.46, 0.27, 0.27], (kind ? 0.42 : 0.16) * ease(0.55, 1, some) * (0.4 + 0.6 * t)); return mix(c, [grey * 1.03 + 0.035, grey * 1.1 + 0.035, grey * 1.14 + 0.035], 0.35); }
  if (as === 14) { const pane = ease(0.105, 0.055, Math.abs(p[1]) + 0.03 * (g - 0.5)) * ease(0.05, 0.22, p[2]) * ease(0.14, 0.30, p[0]); return mix(mix(c, c.map((x, k) => x * [0.36, 0.50, 0.34][k]), 0.8 * pane), [0.34, 0.30, 0.13], 0.6 * ease(0.955, 1, p[0])); }
  if (e0 > 2.5) return [0.62, 0.60, 0.54]; if (e0 < 1.5) return c.map(x => x * (0.62 + 0.46 * on[3]));
  const pale = kind === 2 ? [0.58, 0.40, 0.13] : [0.74, 0.73, 0.68], dark = [[0.26, 0.085, 0.045], [0.62, 0.52, 0.44], [0.42, 0.21, 0.05]][kind]; return one > 0.8 ? mix(mix(pale, dark, 0.75), dark, ease(0.2, 0.9, t)) : pale;
}
