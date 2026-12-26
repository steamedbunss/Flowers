// Real leaves for the Jar, in three.js (T): each is a thin curved surface, bent its own way; light comes off it, shines through it and glints
// on its wax, and the leaves shade each other and throw light on each other (web/jar/light.js, surface.js). Where they are is worked out in web/jar/grow.js and
// the plants' own files, their shapes and veins are in web/jar/shapes.js. The large leaves (fern, nerve plant, fig) have several spots for the light stored
// on them, on both sides; of the tiny ones (baby's tears, the mosses) there are thousands, with one or two each. The open bowl's plants have thick leaves instead: web/jar/fat.js.

// How the large leaves are bent: the same here for the graphics card (JAR_BENT) and as numbers (jarBent), for their shade and the Photo. JAR_KIND: 0 the
// fern's, 1 the nerve plant's, 4 the fig's (as in JAR_PLANTS). seed: the leaf's own number; new_: how new it is; dry: how dry; p: a place on it as it was cut out.
const JAR_BENT = `
float own_(float seed, float k){ return fract(seed * k); }
vec3 bent(vec3 p, float seed, float new_, float dry){
#if JAR_KIND == 0
  float r = min(length((p.xy - vec2(.5, .05)) / vec2(.52, .46)), 1.); r *= r;
  p.z += (.05 - .16 * seed) * r - .55 * dry * r + .05 * sin(p.y * 9. + seed * 40.) * r * dry + .05 * sin(p.x * 6. + own_(seed, 137.31) * 6.3) * p.y;   // (each is cupped its own way; a dry one curls)
  p.y *= 1. - .25 * dry * r; return p;
#else
#if JAR_KIND == 1
  const float A = 1.;
#else
  const float A = .5;
#endif
  float x = p.x, y = p.y, f = own_(seed, 211.73), arch = A * .22 * (own_(seed, 137.31) - .3) + .25 * dry, fold = .9 * new_ * new_ + A * .30 * f * f + 1.1 * dry, a = own_(seed, 317.17) * 40., s = y < 0. ? -1. : 1., tip = max(0., x - .75);   // (arched, waved and twisted; a new one folded along its middle; a dry one rolls in)
  float z = p.z - arch * x * x + fold * y * y + A * (.020 + .040 * own_(seed, 523.91)) * sin(x * 10. + a + 1.5 * s) * abs(y) * 2. - A * .40 * own_(seed, 743.59) * tip * tip, turn = A * .75 * (own_(seed, 419.53) - .5) * x;
  y = y * (1. - .45 * min(fold, 1.) * abs(y)) + A * .20 * (own_(seed, 631.27) - .5) * x * x; return vec3(x, y * cos(turn) - z * sin(turn), y * sin(turn) + z * cos(turn));
#endif
}`;
function jarBent(kind, seed, new_, dry, x, y, z) {
  const own = k => { const v = seed * k; return v - Math.floor(v); };
  if (kind === 0) { let r = Math.min(Math.hypot((x - 0.5) / 0.52, (y - 0.05) / 0.46), 1); r *= r; return [x, y * (1 - 0.25 * dry * r), z + (0.05 - 0.16 * seed) * r - 0.55 * dry * r + 0.05 * Math.sin(y * 9 + seed * 40) * r * dry + 0.05 * Math.sin(x * 6 + own(137.31) * 6.3) * y]; }
  if (kind !== 1 && kind !== 4) return [x, y, z];
  const A = kind === 1 ? 1 : 0.5, arch = A * 0.22 * (own(137.31) - 0.3) + 0.25 * dry, fold = 0.9 * new_ * new_ + A * 0.30 * own(211.73) ** 2 + 1.1 * dry, a = own(317.17) * 40, tip = Math.max(0, x - 0.75), turn = A * 0.75 * (own(419.53) - 0.5) * x, c = Math.cos(turn), s = Math.sin(turn);
  z += -arch * x * x + fold * y * y + A * (0.020 + 0.040 * own(523.91)) * Math.sin(x * 10 + a + 1.5 * (y < 0 ? -1 : 1)) * Math.abs(y) * 2 - A * 0.40 * own(743.59) * tip * tip;
  y = y * (1 - 0.45 * Math.min(fold, 1) * Math.abs(y)) + A * 0.20 * (own(631.27) - 0.5) * x * x; return [x, y * c - z * s, y * s + z * c];
}

// The large leaves.
const JAR_LEAF_V = `
attribute vec4 aTint, aLook; attribute vec2 aOn, aSpot; attribute float aEdge, aFresh;   // aTint: its colour; aLook: when it browns, a number of its own, how young its colour, which kind; aFresh: how new it is; aSpot: where the light for it is stored
uniform vec2 uBlock;   // how many spots along it and across it, for each of its sides
${JAR_LEAF_ILL}
${JAR_SWAY}
${JAR_LAY}
${JAR_BENT}
varying vec3 vX; varying vec2 vUv; varying vec4 vTint, vLook, vSpot; varying float vEdge, vBrown, vFresh;
void main(){
  mat3 m = mat3(instanceMatrix); vec3 p = position, n = normal; float new_ = max(aFresh, 0.); vBrown = brownAt(aLook.x, aFresh); float dry = smoothstep(.05, .5, vBrown) + .6 * uHow.y;
  if (aEdge >= 0.) { vec3 a = normalize(cross(vec3(0., 1., 0.), normal)) * .02, b = cross(normal, a), q = bent(p, aLook.y, new_, dry); n = normalize(cross(bent(p + a, aLook.y, new_, dry) - q, bent(p + b, aLook.y, new_, dry) - q)); p = q; }
  vec4 here = instanceMatrix * vec4(p, 1.); here.xyz += sway(instanceMatrix[3].xyz); vec3 X = normalize(m[0]);
  gl_Position = lay(here.xyz, X * n.x + normalize(m[1]) * n.y + normalize(m[2]) * n.z); vX = mat3(modelMatrix) * X; vUv = uv; vTint = aTint; vLook = aLook; vEdge = aEdge; vFresh = new_;
  vec2 on = aSpot + clamp(aOn * uBlock, vec2(.5), uBlock - .5); vSpot = vec4(on, on + vec2(uBlock.x, 0.)) / uSpots.xyxy;
}`;
const JAR_LEAF_F = W => `
uniform sampler2D uMap, uBump; uniform vec3 uLines[3], uStalk;   // uLines: the nerve plant's veins, by its kind
varying vec3 vX; varying vec2 vUv; varying vec4 vTint, vLook, vSpot; varying float vEdge, vBrown, vFresh;
${JAR_SURFACE(W)}
${JAR_LEAF_ILL}
void main(){
  vec3 v = normalize(cameraPosition - vP), up = normalize(vN), X = normalize(vX - up * dot(vX, up)), Y = cross(up, X); float face = dot(up, v) < 0. ? -1. : 1.;
  vec4 m = texture2D(uMap, vUv), b = texture2D(uBump, vUv); vec3 t = b.xyz * 2. - 1.;   // m: veins, blotches, the second pattern, how high it bulges
#if JAR_KIND == 1
  t.xy *= .85;
#endif
  vec3 n = seen_(normalize(X * t.x + Y * t.y + up * t.z) * face, v);
  float turn = vLook.x, own = vLook.y, young = vLook.z, vein = m.r, blotch = texture2D(uMap, vUv * .6 + own * 7.).g, edge = max(vEdge, 0.), rough = b.a, f0 = .040, dip = 1.;
#if JAR_KIND == 0
  vec3 c = vTint.rgb * (.80 + .40 * blotch) * (1. - .06 * vein), through = c * vec3(2.1, 1.75, .55) * mix(.62, .95, young) * (1. - .55 * vein) * (.75 + .5 * smoothstep(.75, 1., edge)); rough = mix(rough, rough + .14, young);
#elif JAR_KIND == 1
  float pink = step(.5, vLook.w), big = smoothstep(.10, .62, m.r), net = smoothstep(.30, 1., m.b) * (.46 - .30 * smoothstep(.5, 1., edge)) * (1. + pink), on = clamp(big + net * (.55 + .55 * m.g), 0., 1.);   // (its veins, down to the finest, have no green in them)
  vec3 c = vTint.rgb * (.66 + .52 * m.g) * mix(1.14, .84, m.a) * mix(1., 1.30, vFresh), white = uLines[int(vLook.w + .5)], line = white * mix(vec3(.66, .74, .57), vec3(1.), max(big, pink * .8)) * (.84 + .26 * m.g);
  vec3 through = c * vec3(2.3, 1.95, .50) * .62; c = mix(c, line, on * .92); through = mix(through, line * mix(vec3(.52, .52, .32), vec3(.5), pink), on * .75); rough += .10 * on; dip = mix(1., .70 + .30 * m.a, .8 * (1. - on));
  c = mix(c, vec3(.13, .15, .055), smoothstep(.93, 1., edge) * .5);
#else
  vec3 c = vTint.rgb * (.78 + .44 * blotch); c = mix(c, c * 1.45 + vec3(.020, .028, .006), .60 * vein + .28 * m.b);   // (paler veins)
  if (vLook.w > .5) { float q = edge + (blotch - .5) * .60 + .16 * sin(vUv.x * 19. + own * 50.); c = mix(c, vec3(.74, .72, .47), smoothstep(.66, .74, q) * (.85 + .15 * blotch)); }   // (the kind with cream edges)
  c = mix(c, vec3(.26, .17, .075) * (.7 + .6 * blotch), .42 * smoothstep(.25, 1., vFresh));
  vec3 through = c * vec3(1.9, 1.6, .6) * .42 * (1. - .4 * vein);
#endif
  if (vEdge < 0.) { c = uStalk; through = c * .4; n = seen_(up * face, v); rough = .6; vein = 0.; m = vec4(0.); dip = 1.; }
  if (face < 0.) { c = mix(c, vec3(dot(c, vec3(.3, .55, .15))) * vec3(.96, 1.05, .81), .40) * 1.22; rough = min(rough + .22, .9); }   // (its underside: paler and dull)
  c = dried(c, uHow.y); rough = min(rough + .3 * uHow.y, .95);
  float yellow = yellowAt(turn); c = mix(c, yellowed(c), yellow); through = mix(through, vec3(.50, .46, .08), yellow);
  float brown = smoothstep(0., .24, vBrown - (1. - edge) * .42 * (1. - uHow.z) + (blotch - .5) * .16);   // (crisp, and no longer see-through)
  vec3 crisp = uBrown * (.55 + .9 * blotch) * (1. - .35 * vein); c = mix(c, crisp, brown * .94); through = mix(through, crisp * .8, brown * .94); rough = mix(rough, .85, brown);
#if JAR_KIND == 0
  if (face > 0.) c = mix(c, vec3(.72, .74, .70), m.b * .85 * (1. - .6 * young)); else c = mix(c, c * .8, vein * .5);   // (the white dots of lime at its veins' ends)
  through *= 1. - .8 * m.b;
#endif
  vec4 above = texture2D(uGlow, vSpot.xy), under = texture2D(uGlow, vSpot.zw), near = face > 0. ? above : under, back = face > 0. ? under : above; float sunny = sunHere(vP), s = dot(n, uSunDir), nv = clamp(dot(n, v), 0., 1.);
  vec3 e = c * near.rgb * dip * leans(n) / leans(up * face) + through * back.rgb + uSunCol * sunny * (c * max(s, 0.) + through * max(-s, 0.));
  gl_FragColor = vec4((e * .3183 * (1. + .35 * pow(1. - nv, 3.)) + shine(n, v, rough, f0, near.a * dip, sunny) * .75 * (1. - .7 * brown)) * litUp(), 1.);${JAR_SHOW}
}`;

// The tiny leaves. JAR_KIND: 2 spike moss, 3 baby's tears, 5 cushion moss.
const JAR_TINY_V = W => `
attribute vec4 aTint, aLook; attribute vec2 aPaint, aSpot; attribute float aFresh;   // aPaint: web/jar/shapes.js
uniform vec3 uYoung, uStalk; uniform sampler2D uGlow; varying vec3 vC, vUp; varying vec4 vGlow; varying vec3 vS; varying vec2 vQ;   // vS: the sun, how deep between the others it lies, how brown
${JAR_LIGHT(W)}
${JAR_SHADE}
${JAR_LEAF_ILL}
${JAR_SWAY}
${JAR_LAY}
void main(){
  mat3 m = mat3(instanceMatrix); vec3 n = normal, p = position, Z = normalize(m[2]);
  float tip = max(aPaint.x, 0.), turn = aLook.x, own = aLook.y, brown = smoothstep(0., .22, brownAt(turn, aFresh) - (1. - tip) * .30 * (1. - uHow.z)), deep = 1., some = fract(own * 37. + aPaint.y * 13.7);
#if JAR_KIND == 3
  p.z -= (.10 * own + .22 * uHow.y + .25 * brown) * tip * tip * 1.2 * p.y * p.y * 2.; n = normalize(n + vec3(0., (.2 * own + .5 * uHow.y) * p.y * 2.4, 0.)); deep = aPaint.x < 0. ? .5 : 1.;
#endif
  vec4 here = instanceMatrix * vec4(p, 1.); here.xyz += sway(instanceMatrix[3].xyz); gl_Position = lay(here.xyz, normalize(m[0]) * n.x + normalize(m[1]) * n.y + Z * n.z); vQ = position.xy; vec3 c = aTint.rgb;
#if JAR_KIND == 2
  c = mix(c * .72, mix(c, uYoung, .55 * aLook.z) * 1.16, tip) * (.86 + .28 * some); deep = aPaint.y * mix(.62, 1., tip); vec3 up = Z;
#elif JAR_KIND == 3
  c *= .90 + .16 * tip; vec3 up = Z;
#else
  float hue = clamp(aLook.z + (some - .5) * .24, 0., 1.); vec3 mid = mix(vec3(.085, .165, .042), vec3(.150, .235, .080), hue), top = mix(vec3(.190, .300, .090), vec3(.400, .480, .270), hue), up = normalize(m[0]);
  c = tip < .45 ? mix(vec3(.050, .078, .022), mid, tip / .45) : mix(mid, top, (tip - .45) / .55); c *= .74 + .32 * fract(some * 7.3); deep = .72 * mix(.24, 1., smoothstep(.0, .85, tip)) * mix(1., .80, aPaint.y * (1. - tip));
#endif
  c = mix(c, uYoung, .55 * max(aFresh, 0.) * smoothstep(.0, .7, tip)); if (aPaint.x < 0.) c = uStalk;
  c = dried(c, uHow.y); c = mix(c, yellowed(c), yellowAt(turn)); c = mix(c, uBrown * (.75 + .5 * fract(own * 37.)), brown * .94);
  vec2 at = aSpot + .5;
#if JAR_KIND == 5
  at.x += tip > .5 ? 1. : 0.;
#endif
  vC = c; vUp = mat3(modelMatrix) * up; vGlow = textureLod(uGlow, at / uSpots, 0.); vS = vec3(sunHere(vP + vec3(0., .0012, 0.)), deep, brown);
}`;
const JAR_TINY_F = W => `
uniform float uRough, uThin; varying vec3 vC, vUp, vS; varying vec4 vGlow; varying vec2 vQ;
${JAR_SURFACE(W)}
void main(){
  vec3 v = normalize(cameraPosition - vP), n = normalize(vN + v * 1e-5), up = normalize(vUp), c = vC; float thin = uThin * (1. - .8 * vS.z), rough = mix(uRough, .85, vS.z), deep = vS.y, sunny = vS.x, out_ = 1.;
  if (dot(n, v) < 0.) { n = -n; rough = min(rough + .25, .9); }
#if JAR_KIND == 3
  if (vQ.x > .1) { float a = abs(atan(vQ.y, vQ.x - .02)), line = 1. - smoothstep(.0, .05, min(a, abs(a - .62))); c *= 1. + .20 * line - .10 * smoothstep(.3, .0, vQ.x); rough += .1 * line; }   // (three faint veins from its foot)
  vec2 d = vQ - vec2(.5, 0.); float rim = length(d) * 2.; c *= 1. + .10 * smoothstep(.80, 1., rim); out_ = .8;
#elif JAR_KIND == 5
  out_ = smoothstep(.2, .9, deep / .72);
#endif
  float s = dot(n, uSunDir), nv = clamp(dot(n, v), 0., 1.); vec3 through = c * vec3(1.9, 1.65, .5) * thin;
  vec3 e = vGlow.rgb * deep * (c * mix(1., leans(n) / leans(up), .85) + through * .45) + uSunCol * sunny * deep * (c * max(s, 0.) + through * max(-s, 0.));
  gl_FragColor = vec4((e * .3183 * (1. + .25 * pow(1. - nv, 3.)) + shine(n, v, rough, .035, vGlow.a * deep, sunny) * .8 * out_) * litUp(), 1.);${JAR_SHOW}
}`;

const JAR_STEM_V = `
attribute vec2 aAlong, aSpot; varying vec3 vAt; varying vec2 vAlong, vSpot;   // aAlong: 0 at the foot .. 1 at the tip, and how young
${JAR_SWAY}
${JAR_LAY}
void main(){ gl_Position = lay(position + sway(position), normal); vAt = position; vAlong = aAlong; vSpot = aSpot / uSpots; }`;
const JAR_STEM_F = W => `
uniform vec3 uStem[5]; uniform float uScaly; varying vec3 vAt; varying vec2 vAlong, vSpot;   // uStem: its colour at the foot, further up, at the tip, while young, and its scales'
${JAR_SURFACE(W)}
${JAR_LEAF_ILL}
float hash3(vec3 p){ return fract(sin(dot(floor(p), vec3(12.99, 78.23, 37.72))) * 43758.5); }
void main(){
  vec3 v = normalize(cameraPosition - vP), n = normalize(vN); if (dot(n, v) < 0.) n = -n;
  float t = vAlong.x, young = vAlong.y, scale = hash3(vAt * vec3(260., 330., 260.)), nv = clamp(dot(n, v), 0., 1.), sunny = sunHere(vP);
  vec3 c = mix(uStem[0], mix(uStem[1], uStem[2], smoothstep(.25, .95, t)), smoothstep(.0, .20, t));
  c = mix(c, uStem[3], .7 * young) * (.82 + .36 * hash3(vAt * 900.));
  c = mix(c, uStem[4], uScaly * step(mix(.62, .93, t), scale) * mix(.75, .35, young));
  c = mix(c, uBrown * .5, smoothstep(.1, .8, uHow.z) * smoothstep(1. - uHow.z, 1., t)); vec4 g = texture2D(uGlow, vSpot);
  gl_FragColor = vec4((.3183 * (c * g.rgb * leans(n) / leans(vec3(0., 1., 0.)) * (1. + .9 * pow(1. - nv, 2.5)) + c * uSunCol * sunny * max(dot(n, uSunDir), 0.)) + shine(n, v, .55, .035, g.a, sunny) * .6) * litUp(), 1.);${JAR_SHOW}
}`;
// The cushions' dark inside, so that no soil shows between their shoots; and a cactus's own flesh between its knobs.
const JAR_HEART_F = W => `
${JAR_SURFACE(W)}
uniform vec3 uHeart; void main(){ gl_FragColor = vec4(uHeart * (.4 + length(vMain)) * litUp(), 1.);${JAR_SHOW} }`;
// Drops of water on the leaves: they gather the light on their far side.
const JAR_DEW_V = `
attribute vec3 aTint; attribute vec2 aSpot; attribute float aSize; uniform float uDew; varying vec3 vTint, vAxis; varying vec2 vSpot;   // aSize: it is there once there is so much of the water
${JAR_SWAY}
${JAR_LAY}
void main(){ mat3 m = mat3(instanceMatrix); vec4 here = instanceMatrix * vec4(position * smoothstep(aSize, aSize + .12, uDew), 1.); here.xyz += sway(instanceMatrix[3].xyz); vec3 n = normal / vec3(1., 1., .62); gl_Position = lay(here.xyz, normalize(m[0]) * n.x + normalize(m[1]) * n.y + normalize(m[2]) * n.z); vTint = aTint; vAxis = mat3(modelMatrix) * normalize(m[2]); vSpot = aSpot / uSpots; }`;
const JAR_DEW_F = W => `
varying vec3 vTint, vAxis; varying vec2 vSpot; ${JAR_SURFACE(W)}
void main(){
  vec3 v = normalize(cameraPosition - vP), n = seen_(normalize(vN), v), axis = normalize(vAxis), side = n - axis * dot(n, axis); vec4 g = texture2D(uGlow, vSpot); float nv = clamp(dot(n, v), 0., 1.), sunny = sunHere(vP), far = dot(side, -normalize(vMain + vec3(0., 1e-4, 0.)));
  vec3 c = vTint * vec3(1.2, 1.15, .9) * g.rgb * .3183 * (.50 + 1.9 * smoothstep(.15, .85, far) + .9 * sunny * smoothstep(.2, .8, dot(side, -uSunDir))) + uSunCol * sunny * vTint * .3183 * (.3 + 2. * smoothstep(.3, .9, dot(side, -uSunDir)));
  gl_FragColor = vec4((c * (.45 + .55 * nv) + shine(n, v, .03, .022, min(g.a * 1.4, 1.), sunny) * 1.2) * litUp(), .90);${JAR_SHOW}
}`;

// How each plant looks (in JAR_PLANTS' order). tones: for each kind of it, its leaves' colour from old to young; stem: at its foot,
// further up, at its tip, while young, its scales, and how scaly; brown: once harmed; yellows: how much too much water
// yellows it; shape(T, d): one leaf; d: detail.leaf (main.js).
const JAR_GREENS = (() => {
  const nerve = { tones: [['#31522f', '#3f6537', '#638846'], ['#324c2e', '#456339', '#6f8449'], ['#33462b', '#4a5833', '#767d47']], brown: '#7d6a4c', yellows: 1, stem: [[.13, .12, .055], [.24, .28, .11], [.33, .42, .17], [.36, .45, .20], [.20, .22, .10], .6], stalk: [.27, .33, .14], lines: ['#e2e8d4', '#e88ba0', '#c94a60'],
                  shape: (T, d, pictures) => jarBladeShape(T, JAR_BLADES.nerve, d.nerve[0], d.nerve[1], pictures.sunk), picture: (T, d) => jarNervePicture(T, 2 * d.picture) };
  const fig = { tones: [['#304f2f', '#436438', '#8a9c5a'], ['#34543a', '#4e6f45', '#95a566']], brown: '#74593e', yellows: 0.35, stem: [[.11, .062, .032], [.19, .125, .062], [.27, .24, .10], [.34, .40, .15], [.30, .21, .12], .7], stalk: [.27, .27, .11],
                shape: (T, d) => jarBladeShape(T, JAR_BLADES.fig, d.along, d.across), picture: (T, d) => jarBladePicture(T, JAR_BLADES.fig, d.picture, 9, (near, wide, blotch, net) => -0.85 * near - 1.2 * wide + 0.5 * blotch - 0.26 * net) };
  const tears = { tones: [['#456f30', '#5f873c', '#93b058'], ['#7f8f36', '#9fab48', '#c9ce7c']], brown: '#88744f', yellows: 0.7, stem: [[.26, .24, .12], [.34, .30, .16], [.36, .38, .17], [.4, .4, .2], [.3, .2, .1], 0], stalk: [.24, .33, .11], young: [.36, .55, .13], rough: 0.34, thin: 0.50, shape: (T, d) => jarTearShape(T, d.tear) };
  const fern = { tones: [['#456538', '#5e7f3e', '#97ae54']], brown: null, yellows: 0.35, stem: [[.15, .075, .036], [.42, .29, .19], [.34, .40, .15], [.36, .43, .17], [.16, .062, .026], 1], shape: (T, d) => jarLeafletShape(T, d.around, d.rings), picture: (T, d) => jarLeafletPicture(T, d.picture) };
  return [
    fern, nerve,
    { tones: [['#335833', '#4e773f', '#93ae62'], ['#5f7831', '#889a42', '#c9cd76'], ['#345f43', '#548350', '#cfd9ab']], brown: '#bba982', yellows: 0.3, young: [.42, .58, .18], stalk: [.2, .3, .1], rough: 0.46, thin: 0.40, shape: (T, d) => jarSpikeShape(T, d.scales) },
    tears, fig,
    { tones: [['#587b52', '#86a878', '#c6d9b0']], brown: '#c4b48c', yellows: 0.3, dry: [.50, .55, .42], stem: [...Array(5).fill([.050, .080, .030]), 0], young: [.40, .52, .28], stalk: [.2, .3, .1], rough: 0.46, thin: 0.55, shape: (T, d) => jarTuftShape(T, d.tuft) },
    { tones: [['#000000', '#000000', '#000000']], brown: '#000000', yellows: 0, stem: [[.62, .52, .34], [.70, .61, .42], [.74, .68, .50], [.7, .6, .4], [.4, .3, .2], 0] },   // (the roots: no leaves)
    tears, fig, fern,
  ];
})();
// The pictures of all of them, in steps, as they take a while: [for each of JAR_PLANTS]
function* paintJarLeaves(T, detail) { const all = []; for (const L of JAR_GREENS.slice(0, 6)) all.push(L.picture ? yield* L.picture(T, detail) : null); all.push(yield* jarSkinPicture(T, detail.picture)); return all; }   // (and the skin of the thick ones)
const JAR_GIVE = [0.0085, 0.0075, 0.0042, 0.0030, 0.0008, 0.0004, 0, 0, 0, 0, ...JAR_FAT_GIVE];   // how easily each bends while the jar is turned (sway)
const JAR_TALL = [0, 1, 4], JAR_TINY = [2, 3, 5];   // drawn as large leaves, as tiny ones (JAR_CARED tells what the last two of JAR_PLANTS are)

// How many spots for stored light each kind of leaf has (along it, across it, on how many of its sides), and what it is to the light: a few
// corners, the triangles between them, and the share of the light that goes through it.
const JAR_BLOCKS = [[2, 1, 2], [6, 4, 2], [1, 1, 1], [1, 1, 1], [3, 2, 2], [2, 1, 1], , , , , ...JAR_FAT_BLOCKS];   // (10 to 15: the thick ones)
const JAR_ROUGHLY = (() => {
  const sheet = (B, along, across) => { const at = [], index = [], w = 2 * across + 1; for (let i = 0; i <= along; i++) for (let j = -across; j <= across; j++) at.push([...jarBladeAt(B, 0.02 + 0.97 * i / along, j / across), 0]); for (let i = 0; i < along; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, b = a + w; index.push(a, b, a + 1, a + 1, b, b + 1); } return { at, index }; };
  const blade = [[0.15, 0], [0.62, 0.085], [1.1, 0]], shoot = [0, 2.1, 4.2].flatMap(a => blade.map(([x, w]) => [x, 0.18 * x * Math.cos(a) - w * Math.sin(a), 0.18 * x * Math.sin(a) + w * Math.cos(a)]));
  return [{ at: [0.05, 0.25, 0.45, 0.60, 0.80, 0.95].map(k => [...jarLeafletRim(k, false), 0.02]), index: [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5], through: 0.34 }, { ...sheet(JAR_BLADES.nerve, 5, 1), through: 0.36 }, { at: [[0, 0, 0], [0.55, -0.44, 0.02], [1.08, 0, 0], [0.55, 0.44, 0.02]], index: [0, 1, 3, 1, 2, 3], through: 0.24 },
          { at: [[0.02, 0, 0], [0.5, -0.46, 0], [0.98, 0, 0], [0.5, 0.46, 0]], index: [0, 1, 3, 1, 2, 3], through: 0.30 }, { ...sheet(JAR_BLADES.fig, 3, 1), through: 0.20 }, { at: shoot, index: shoot.map((_, i) => i), through: 0.25 }, , , , , ...JAR_FAT_ROUGHLY];
})();

// All the jar's plants. shared: the uniforms of web/jar/surface.js; own: {uYellow}; hows: for each of JAR_PLANTS {x: grown, y: how far it hangs, z: brown, w: cut off}, all 0..1
function makeJarGreens(T, shared_, shade, own, detail) {
  const group = new T.Group(), lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)), three = a => new T.Vector3(...a), sets = [null, null];   // sets: how the plants of either set look (JAR_PLANTS' order), made when they are first needed
  let looks = null, seen = null, models = null, meshes = [], was = [], times = 0, jumps = 0, upset = [], first = 0, blocks = [];   // seen: the plants that are there (made by plant): {shape, models, meshes, blocks: where each one's spots and its shape for the light begin, domes: the same for the moss's inside, drops}; upset: what turning the jar had done to each when it was last posed; first: whose turn it is
  const lookOf = (set, looks, kind) => {   // its materials and its shape (stonecrop that outgrew its place is many thousand shoots: they are rounded a little less); the plant that outgrew its place shares them, but not its health
    const part = kind > 6 ? JAR_CARED[kind] : kind, fat = set === 1 && kind !== 6, L = fat ? JAR_FATS[part] : JAR_GREENS[kind], base = kind > 6 ? looks[part] : null, as = fat ? 10 + part : part, tall = JAR_TALL.includes(as), how = { value: new T.Vector4() }, yellow = { value: 0 };
    const shared = { ...shared_, ...shade.uniforms, ...own, uYellow: yellow, uHow: how, uPart: { value: part }, uGive: { value: JAR_GIVE[as] }, uYellows: { value: L.yellows }, uBrown: { value: L.brown ? three(lin(L.brown)) : new T.Vector3(.185, .115, .060) }, uDry: { value: three(L.dry || [0, 0, 0]) } };
    const look = { L, how: how.value, yellow, as, leaf: null, stem: null, shape: null, tones: L.tones.map(t => t.map(lin)), brown: shared.uBrown.value.toArray(), dry: L.dry || null };
    if (fat) {
      look.shape = kind === 7 ? L.shape(T, { ...detail, shoot: [detail.shoot[0], Math.max(5, detail.shoot[1] - 1), Math.max(3, detail.shoot[2] - 1)] }) : base ? base.shape : L.shape(T, detail); const [bw, bh] = JAR_BLOCKS[as], B = JAR_FAT_LEAVES[as];
      look.leaf = new T.ShaderMaterial({ uniforms: { ...shared, uMap: { value: detail.pictures[6][0] }, uBump: { value: detail.pictures[6][1] }, uBlock: { value: new T.Vector2(bw, bh) } }, defines: { JAR_TAPS: tall ? shade.defines.JAR_TAPS : 6, JAR_KIND: as, BEND: B ? `vec2(${B.arch.toFixed(3)}, ${B.aside.toFixed(3)})` : 'vec2(0.)' }, vertexShader: JAR_FAT_V, fragmentShader: JAR_FAT_F(JAR_WINDOW), side: as === 15 || as === 13 ? T.DoubleSide : T.FrontSide });
    } else if (L.shape) {
      look.pictures = !L.picture ? null : base ? base.pictures : detail.pictures[kind]; look.shape = base ? base.shape : L.shape(T, detail, look.pictures); const [bw, bh] = detail.blocks[as] || JAR_BLOCKS[as];
      const pictures = look.pictures ? { uMap: { value: look.pictures[0] }, uBump: { value: look.pictures[1] }, uLines: { value: (L.lines || ['#ffffff', '#ffffff', '#ffffff']).map(h => three(lin(h))) }, uBlock: { value: new T.Vector2(bw, bh) } } : { uYoung: { value: three(L.young) }, uRough: { value: L.rough }, uThin: { value: L.thin } };
      look.leaf = new T.ShaderMaterial({ uniforms: { ...shared, ...pictures, uStalk: { value: three(L.stalk || [0, 0, 0]) } }, defines: { JAR_TAPS: tall ? shade.defines.JAR_TAPS : 6, JAR_KIND: as }, vertexShader: tall ? JAR_LEAF_V : JAR_TINY_V(JAR_WINDOW), fragmentShader: (tall ? JAR_LEAF_F : JAR_TINY_F)(JAR_WINDOW), side: T.DoubleSide });
    }
    if (L.stem) look.stem = new T.ShaderMaterial({ uniforms: { ...shared, uStem: { value: L.stem.slice(0, 5).map(three) }, uScaly: { value: L.stem[5] } }, defines: { JAR_TAPS: 6 }, vertexShader: JAR_STEM_V, fragmentShader: JAR_STEM_F(JAR_WINDOW), side: T.DoubleSide });
    return look;
  };
  const looksOf = set => { if (!sets[set]) { const all = sets[set] = []; JAR_PLANTS.forEach((_, kind) => { if (JAR_GREENS[kind]) all.push(lookOf(set, all, kind)); }); } return sets[set]; };
  const heart = { value: new T.Vector3() }, inside = new T.ShaderMaterial({ uniforms: { ...shared_, ...shade.uniforms, ...own, uPart: { value: 5 }, uHeart: heart }, defines: { JAR_TAPS: 6 }, vertexShader: `${JAR_LAY} void main(){ gl_Position = lay(position, normal); }`, fragmentShader: JAR_HEART_F(JAR_WINDOW), side: T.DoubleSide });
  const level = new T.Matrix4(), round = new T.SphereGeometry(1, 28, 14, 0, TAU, 0, 1.75), hearts = Array.from({ length: 20 }, () => { const h = new T.Mesh(round, inside); h.name = 'jar heart'; h.castShadow = true; h.layers.enable(shade.LAYER); group.add(h); return h; });
  const ball = new T.SphereGeometry(1, 12, 8), few = (() => { const at = [], index = []; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 10; i++) { const e = j / 4 * 1.7, a = i / 10 * TAU; at.push([Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a)]); if (j < 4 && i < 10) { const k = j * 11 + i; index.push(k, k + 1, k + 11, k + 11, k + 1, k + 12); } } return { at, index }; })();

  // Drops on the leaves: each belongs to a leaf and goes with it.
  const wet = { value: 0 }, dew = new T.InstancedMesh(ball.clone(), new T.ShaderMaterial({ uniforms: { ...shared_, ...shade.uniforms, ...own, uPart: { value: 1 }, uGive: { value: JAR_GIVE[1] }, uDew: wet }, defines: { JAR_TAPS: 6 }, vertexShader: JAR_DEW_V, fragmentShader: JAR_DEW_F(JAR_WINDOW), transparent: true, depthWrite: false }), detail.dew); let drops = [], moist = 0;
  dew.frustumCulled = false; dew.renderOrder = 1; dew.name = 'jar dew'; group.add(dew);
  function bedew(all) {   // puts them where their leaves are
    const M = dew.instanceMatrix.array;
    drops.forEach((d, k) => {
      const m = models[d.kind], j = 16 * d.i, A = m.matrix, o = 16 * k; if (!all && was[d.kind] === d.was) return; d.was = was[d.kind];
      if (!m.there[d.i]) { M.fill(0, o, o + 15); return; }
      const p = jarBent(d.kind, m.leaflets[d.i].seed, Math.max(0, m.fresh[d.i]), 0.6 * looks[d.kind].how.y, d.x, d.y, d.z), q = d.size, at = [0, 1, 2].map(c => A[j + c] * p[0] + A[j + 4 + c] * p[1] + A[j + 8 + c] * p[2] + A[j + 12 + c]), l = [0, 4, 8].map(c => Math.hypot(A[j + c], A[j + c + 1], A[j + c + 2]) || 1);
      for (let c = 0; c < 3; c++) { M[o + c] = A[j + c] / l[0] * q * d.long; M[o + 4 + c] = A[j + 4 + c] / l[1] * q; M[o + 8 + c] = A[j + 8 + c] / l[2] * q * 0.62; M[o + 12 + c] = at[c] + A[j + 8 + c] / l[2] * q * 0.12; } M[o + 15] = 1;
    });
    dew.instanceMatrix.needsUpdate = true;
  }

  // New plants (growJarPlants'), in steps; the old ones are seen until these are given to swap. map, solid: room is made for their spots and their shapes (web/jar/light.js); roots(x, y, z): where the light at the soil's side is stored
  function* plant({ shape, models: list }, map, solid, roots) {
    const made = [], places = [], all_ = [], looks = looksOf(shape.SET), dry = shape.SET === 1; let work = 0;
    for (const [kind, m] of list.entries()) {
      const look = looks[kind], out = { leaves: null, stems: null }, add = (mesh, casts) => { mesh.castShadow = casts; mesh.frustumCulled = false; if (casts || look.as !== 5 && look.as !== 15) mesh.layers.enable(shade.LAYER); all_.push(mesh); return mesh; }, B = places[kind] = { spots: null, first: 0, low: JAR_ROUGHLY[look.as], size: detail.blocks[look.as] || JAR_BLOCKS[look.as], rings: null };
      if (m.n) {
        const g = look.shape.clone(), tint = new Float32Array(4 * m.n), own_ = new Float32Array(4 * m.n), [bw, bh, sides] = B.size, { at, index } = B.low; B.spots = map.rooms(m.n, bw * sides, bh); B.tint = tint;
        { const all = new Uint32Array(m.n * index.length); for (let i = 0, k = 0; i < m.n; i++) for (const q of index) all[k++] = i * at.length + q; B.first = solid.room(m.n * at.length, all); }
        yield; for (let i = 0; i < m.n; i++) {
          if ((++work & 4095) === 0) yield; const l = m.leaflets[i];
          const tones = look.tones[Math.min(l.kind || 0, look.tones.length - 1)], k = l.tone * 2, [a, b] = k < 1 ? [tones[0], tones[1]] : [tones[1], tones[2]], q = k < 1 ? k : k - 1, v = 0.86 + 0.28 * ((l.seed * 13.7) % 1);
          for (let c = 0; c < 3; c++) tint[4 * i + c] = (a[c] + (b[c] - a[c]) * q) * v;
          own_.set([l.turn, l.seed, look.as === 2 || look.as === 5 || dry ? l.tone : Math.max(0, l.tone - 0.35) / 0.65, l.kind || 0], 4 * i);
        }
        g.setAttribute('aTint', new T.InstancedBufferAttribute(tint, 4)); g.setAttribute('aLook', new T.InstancedBufferAttribute(own_, 4)); g.setAttribute('aSpot', new T.InstancedBufferAttribute(B.spots, 2));
        g.setAttribute('aFresh', new T.InstancedBufferAttribute(m.fresh || new Float32Array(m.n), 1).setUsage(T.DynamicDrawUsage));
        out.leaves = add(new T.InstancedMesh(g, look.leaf, m.n), JAR_TALL.includes(look.as) || dry && look.as !== 13 && look.as !== 15); out.leaves.instanceMatrix = new T.InstancedBufferAttribute(m.matrix, 16).setUsage(T.DynamicDrawUsage);
      }
      if (m.stem && look.stem) {
        const s = new T.BufferGeometry(), n = m.stem.position.length / 3, spots = new Float32Array(2 * n);
        if (look.as === 6) for (let i = 0; i < n; i++) spots.set(roots(m.stem.position[3 * i], m.stem.position[3 * i + 1], m.stem.position[3 * i + 2]), 2 * i);
        else {   // (a spot for each ring of a stem, or for every third of the fern's and the threads')
          const around = m.stem.around, step = look.as === 0 || look.as % 10 === 3 || look.as === 14 ? 3 : 1; B.rings = [];
          for (const [from, many] of m.stem.tubes) { const w = Math.ceil((many - 1) / step) + 1, at = map.room(w, 1); for (let k = 0; k < w; k++) B.rings.push([at[0] + k, at[1], (from + Math.min(many - 1, k * step)) * around]); for (let i = 0; i < many; i++) for (let j = 0; j < around; j++) spots.set([at[0] + 0.5 + i / step, at[1] + 0.5], 2 * ((from + i) * around + j)); }
        }
        for (const [name, array, size] of [['position', m.stem.position, 3], ['normal', m.stem.normal, 3], ['aAlong', m.stem.look, 2]]) s.setAttribute(name, new T.BufferAttribute(array, size).setUsage(T.DynamicDrawUsage));
        s.setAttribute('aSpot', new T.BufferAttribute(spots, 2)); s.setIndex(new T.BufferAttribute(m.stem.index, 1)); out.stems = add(new T.Mesh(s, look.stem), look.as === 0 || look.as === 1 || look.as === 10);
      }
      made.push(out); yield;
    }
    const models = list, blocks = places, domes = models[5].domes.map(() => solid.room(few.at.length, few.index));
    const rng = new Rng(4711), some = [1, 1, 1, 1, 0, 0, 0, 4], tints = new Float32Array(3 * detail.dew), at = new Float32Array(2 * detail.dew), sizes = new Float32Array(detail.dew), drops = [];
    if (!dry) for (let k = 0; k < detail.dew; k++) {   // (no water ever settles in the open bowl)
      const kind = some[k % 8], m = models[kind], i = Math.floor(rng.random() * m.n), on = kind === 0 ? [rng.uniform(0.25, 0.8), rng.uniform(-0.18, 0.28)] : jarBladeAt(kind === 1 ? JAR_BLADES.nerve : JAR_BLADES.fig, rng.uniform(0.15, 0.9), rng.uniform(-0.75, 0.75)), B = blocks[kind], [bw, bh] = B.size;
      drops.push({ kind, i, x: on[0], y: on[1], z: kind ? 0.004 : 0.10, size: (0.0024 + 0.0058 * rng.random() ** 3) * (kind === 1 ? 1 : 0.6), long: rng.uniform(0.85, 1.25), was: null });
      tints.set([0, 1, 2].map(c => B.tint[4 * i + c]), 3 * k); at.set([B.spots[2 * i] + Math.max(0.5, Math.min(bw - 0.5, on[0] * bw)), B.spots[2 * i + 1] + bh / 2], 2 * k); sizes[k] = 0.05 + 0.75 * rng.random();
    }
    return { looks, was: [], upset: [], kept: [], shape, models, meshes: made, blocks, domes, drops, all: all_, dew: [['aTint', tints, 3], ['aSpot', at, 2], ['aSize', sizes, 1]] };
  }
  // These plants instead of the ones before
  function swap(next) {
    for (const { leaves, stems } of meshes) for (const m of [leaves, stems]) if (m) { group.remove(m); if (m.isInstancedMesh) m.dispose(); m.geometry.dispose(); }
    seen = next; ({ looks, models, meshes, blocks, drops } = next); dew.count = drops.length; heart.value.set(...(next.shape.SET === 1 ? [.030, .048, .024] : [.0035, .0060, .0018])); was = models.map((_, k) => next.was[k] || null); upset = next.upset; times++; if (next.all.length) group.add(...next.all); moist = 0; placeHearts(models[5]);
    for (const [name, a, n] of next.dew) dew.geometry.setAttribute(name, new T.InstancedBufferAttribute(a, n));
  }
  // The moss's inside, under its leaves.
  const placeHearts = m => hearts.forEach((h, k) => { const D = m.domes[k], r = D && !(m.left && m.left[D.stand] < JAR_BARE) ? m.size[k] * 0.93 : 0; h.visible = r > 0; if (r) { const go = m.moved && m.moved[D.stand], R = go && go.turns[0]; h.position.set(...(go ? go.to : D.at)); if (go) h.quaternion.setFromRotationMatrix(level.set(R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, 0, 0, 0, 1)); else h.quaternion.identity(); h.scale.set(r, r * D.flat, r); } });
  // One of them, as it is with v, in what turning the jar had done to it (now, or null).
  function poseIt({ shape, models, kept }, kind, v, now, top) {
    const m = models[kind], as = JAR_CARED[kind], G = now && kind < 6 ? now.G : undefined, { thin = 0, old = 0 } = v, key = [v.x, v.y, v.w, thin, old, ...(G || [])].join(), k = kept[kind]; jarUpright(m);
    if (k && k.key === key && k.all) k.all.forEach(([into, from]) => into.set(from));   // (while the jar is turned, only what is done to it changes)
    else { m.pose(v.x, v.y, v.w, G, thin, old); if (kind !== 9 && kind !== 7 && kind !== 3 && (thin > 0 || old > 0 || m.faded)) { m.faded = thin > 0 || old > 0; jarFade(m, as, thin, old, shape.SET); } if (m.domes && m.size && v.w > 0.9) m.size.forEach((r, k) => { m.size[k] = r * Math.min(1, (1 - v.w) / 0.1); }); kept[kind] = { key, all: k && k.key === key ? [m.matrix, m.at, m.there, ...(m.fresh ? [m.fresh] : [])].map(a => [a, a.slice()]) : null }; }
    if (now) jarTumble(shape, m, as, now, top);
  }
  const alike = (v, w) => w && (v.x > 0) === (w.x > 0) && Math.abs(v.x - w.x) < 0.003 && Math.abs(v.y - w.y) < 0.006 && Math.abs(v.w - w.w) < 0.01 && Math.abs((v.thin || 0) - (w.thin || 0)) < 0.006 && Math.abs((v.old || 0) - (w.old || 0)) < 0.006, noted = v => Object.assign(v.clone(), { thin: v.thin, old: v.old });
  const settled = (now, old) => !now || (!!old && now.sig.every((x, i) => Math.abs(x - old.sig[i]) <= now.fine[i]));
  const pale = (kind, v) => Math.max(own.uYellow.value, kind === 1 || kind === 2 || kind === 5 ? 0.55 * (v.thin || 0) : 0);   // (what stands in the others' shade fades)
  function grow(hows, spun, top) {   // spun(i): what turning the jar did to plant i (web/jar/tumble.js), with sig: some numbers that tell when it is to be posed anew, and fine: how much each may change until then; top: web/jar/tumble.js
    if (!models) return;
    const begun = performance.now(), order = models.map((_, k) => (k + first) % models.length); let late = false, moved = false;   // (all at once would take too long while the jar whirls: those there is no time for come first in the next frame)
    order.forEach(kind => {
      const m = models[kind], v = hows[kind], w = was[kind], { leaves, stems } = meshes[kind], how = looks[kind].how.copy(v), as = JAR_CARED[kind], now = as === null ? null : spun(as); looks[kind].yellow.value = pale(kind, v);
      for (const mesh of [leaves, stems]) if (mesh) mesh.visible = v.x > 0;
      const same = alike(v, w); if (same && settled(now, upset[kind])) return;
      if (w && w.x > 0 && performance.now() - begun > 5) { if (!late) { late = true; first = kind; } return; }
      was[kind] = noted(v); upset[kind] = now; if (looks[kind].as !== 6) times++; moved = true;   // (roots take no light and throw no shadow)
      if (v.x <= 0 && w && w.x <= 0) return;
      poseIt(seen, kind, v, now, top);
      if (leaves) { leaves.instanceMatrix.needsUpdate = true; if (m.fresh) leaves.geometry.attributes.aFresh.needsUpdate = true; }
      if (stems) for (const a of ['position', 'normal', 'aAlong']) stems.geometry.attributes[a].needsUpdate = true;
      if (!m.domes) return;
      placeHearts(m);
    });
    dew.visible = wet.value > 0.05; if (dew.visible && (moved || moist <= 0.05)) bedew(moist <= 0.05); moist = dew.visible ? wet.value : 0;
  }

  // Fills in the spots and the shapes of one of them for the light, as it is with v: where its leaves are, or will be when they have grown.
  // They are the plants that are seen, or (set) the ones that are being made; in steps
  function* lay(set, kind, map, solid, v, now, top) {
    const { models, blocks, domes } = set, m = models[kind], look = set.looks[kind], { as } = look, B = blocks[kind], { at: corners, through } = B.low, [bw, bh, sides] = B.size, tall = JAR_TALL.includes(as), fat = as >= 10, P = solid.position, C = solid.color, K = corners.length, blade = as === 1 ? JAR_BLADES.nerve : JAR_BLADES.fig;
    if (set !== seen) { poseIt(set, kind, v, now, top); set.was[kind] = noted(v); set.upset[kind] = now; yield; } else if (!alike(v, was[kind]) || !settled(now, upset[kind])) { poseIt(set, kind, v, now, top); was[kind] = null; }   // (it is put back before it is drawn)
    const dry0 = 0.6 * v.y, sick = pale(kind, v), ill = 0.85 * sick * look.L.yellows, places = [];   // where on a leaf its spots are
    if (as === 0) places.push([0.30, 0.06, 0.10], [0.72, 0.06, 0.06]); else if (tall) for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) places.push([...jarBladeAt(blade, (i + 0.5) / bw, ((j + 0.5) / bh * 2 - 1) * 0.92), 0]);
    const lift = as === 1 ? 0.0035 : 0.0022;
    for (let i = 0; i < m.n; i++) {
      if ((i & (tall ? 255 : 2047)) === (tall ? 255 : 2047) && set !== seen) yield;   // (those that are seen may move on meanwhile: all at once)
      const j = 16 * i, there = m.there[i], M = there ? m.matrix : m.full, l = m.leaflets[i], new_ = there ? Math.max(0, m.fresh[i]) : 0, open = 0.12 + 0.62 * m.shade[i], sx = B.spots[2 * i], sy = B.spots[2 * i + 1], f = B.first + K * i;
      if (!there && !M[j + 8] && !M[j + 9] && !M[j + 10]) {   // (gone, and won't come back: very many of them in one spot would hold up the light)
        for (let b = 0; b < bh; b++) for (let a = 0; a < bw * sides; a++) map.none(sx + a, sy + b); for (let q = 1; q < K; q++) { const o = 3 * (f + q); P[o] = P[3 * f]; P[o + 1] = P[3 * f + 1]; P[o + 2] = P[3 * f + 2]; } continue;   // (where it was last: a tree stretched from one end of the jar to the other would hold up the light for many seconds)
      }
      const rust = there && m.fresh[i] < -0.5 ? Math.max(v.z * 1.25 - 0.8 * Math.min(l.turn, 0.9), -1 - m.fresh[i]) : v.z * 1.25 - 0.8 * Math.min(l.turn, 0.9), burnt = clamp((rust - 0.05) / 0.4), dry = burnt + dry0;
      const zl = Math.hypot(M[j + 8], M[j + 9], M[j + 10]) || 1, zx = M[j + 8] / zl, zy = M[j + 9] / zl, zz = M[j + 10] / zl, px = M[j + 12], py = M[j + 13], pz = M[j + 14], put = (p, k) => p[0] * M[j + k] + p[1] * M[j + 4 + k] + p[2] * M[j + 8 + k];
      if (fat) {
        const thin = jarFatThin(v.y, burnt), spots_ = JAR_FAT_SPOTS[as - 10], long = Math.hypot(M[j], M[j + 1], M[j + 2]) || 1, xx = M[j] / long, xy = M[j + 1] / long, xz = M[j + 2] / long;
        for (let q = 0; q < spots_.length; q++) { const [[x, y, z], s] = spots_[q], p = jarFatBent(as, l.seed, v.y, thin, x, y, z); map.put(sx + q, sy, px + put(p, 0), py + put(p, 1), pz + put(p, 2), s ? s * zx : xx, s ? s * zy : xy, s ? s * zz : xz, s < 0 ? open * 0.5 : !s && !q ? open * 0.6 : open); }
      } else if (tall) for (let q = 0; q < places.length; q++) {
        const [x, y, z] = places[q], p = jarBent(as, l.seed, new_, dry, x, y, z); let nx = zx, ny = zy, nz = zz;
        if (as !== 0) {
          const a = jarBent(as, l.seed, new_, dry, x + 0.03, y, z), b = jarBent(as, l.seed, new_, dry, x, y + 0.03, z), ax = put(a, 0) - put(p, 0), ay = put(a, 1) - put(p, 1), az = put(a, 2) - put(p, 2), bx = put(b, 0) - put(p, 0), by = put(b, 1) - put(p, 1), bz = put(b, 2) - put(p, 2);
          nx = ay * bz - az * by; ny = az * bx - ax * bz; nz = ax * by - ay * bx; const s = (nx * zx + ny * zy + nz * zz < 0 ? -1 : 1) / (Math.hypot(nx, ny, nz) || 1); nx *= s; ny *= s; nz *= s;
        }
        const wx = px + put(p, 0), wy = py + put(p, 1), wz = pz + put(p, 2), i0 = q % bw, j0 = Math.floor(q / bw);
        map.put(sx + i0, sy + j0, wx + nx * lift, wy + ny * lift, wz + nz * lift, nx, ny, nz, open); map.put(sx + bw + i0, sy + j0, wx - nx * lift, wy - ny * lift, wz - nz * lift, -nx, -ny, -nz, open * 0.5);
      } else if (as === 5) { const long = Math.hypot(M[j], M[j + 1], M[j + 2]) || 1, x = M[j] / long, y = M[j + 1] / long, z = M[j + 2] / long; for (let q = 0; q < 2; q++) { const k = long * (q ? 1.0 : 0.45); map.put(sx + q, sy, px + x * k, py + y * k, pz + z * k, x, y, z, open * (q ? 1 : 0.6)); } }
      else map.put(sx, sy, px + 0.5 * M[j] + zx * 0.003, py + 0.5 * M[j + 1] + zy * 0.003, pz + 0.5 * M[j + 2] + zz * 0.003, zx, zy, zz, open);
      // its shape: a few corners (all in one place while it isn't there), and its colour as it is now
      if (set === seen && (P[3 * f] - px) ** 2 + (P[3 * f + 1] - py) ** 2 + (P[3 * f + 2] - pz) ** 2 > 0.02) jumps++;
      for (let q = 0; q < K; q++) {
        const o = 3 * (f + q); if (!there) { P[o] = px; P[o + 1] = py; P[o + 2] = pz; continue; }
        const c = corners[q], p = fat ? jarFatBent(as, l.seed, v.y, 1, c[0], c[1], c[2]) : tall ? jarBent(as, l.seed, new_, dry, c[0], c[1], c[2]) : c; P[o] = px + put(p, 0); P[o + 1] = py + put(p, 1); P[o + 2] = pz + put(p, 2);
      }
      let r = B.tint[4 * i], g = B.tint[4 * i + 1], b = B.tint[4 * i + 2]; if (as === 1) { const k = l.kind ? [0.70, 0.36, 0.40] : [0.62, 0.70, 0.52]; r += (k[0] - r) * 0.26; g += (k[1] - g) * 0.26; b += (k[2] - b) * 0.26; } else if (as === 5) { r = 0.17; g = 0.27; b = 0.10; } else if (as === 15) { r += (0.42 - r) * 0.4; g += (0.40 - g) * 0.4; b += (0.35 - b) * 0.4; }   // (its spines are pale)
      const lum = r * 0.3 + g * 0.55 + b * 0.15, y_ = ill * jarRise(0, 0.45, 1.15 * sick - 0.75 * l.turn), d_ = 0.35 * v.y, w = look.brown; r += (lum * 1.05 - r) * d_; g += (lum - g) * d_; b += (lum * 0.72 - b) * d_;
      const Y = 0.30 + 3.0 * lum; r += (0.50 * Y - r) * y_; g += (0.45 * Y - g) * y_; b += (0.10 * Y - b) * y_; const k = 0.9 * burnt; r += (w[0] - r) * k; g += (w[1] - g) * k; b += (w[2] - b) * k; const a = through * (1 - k);
      for (let q = 0; q < K; q++) { const o = 4 * (f + q); C[o] = Math.min(r, 0.8); C[o + 1] = Math.min(g, 0.8); C[o + 2] = Math.min(b, 0.8); C[o + 3] = a; }
    }
    if (B.rings) { const S = m.stem.position, R = m.stem.around; for (const [x, y, from] of B.rings) { let px = 0, py = 0, pz = 0; for (let k = 0; k < R; k++) { px += S[3 * (from + k)] / R; py += S[3 * (from + k) + 1] / R; pz += S[3 * (from + k) + 2] / R; } map.put(x, y, px, py + 0.005, pz, 0, 1, 0, 0.4); } }
    if (m.domes) m.domes.forEach((D, k) => {
      const r = m.left && m.left[D.stand] < JAR_BARE ? 0 : m.size[k] * 0.93, go = m.moved && m.moved[D.stand], c = go ? go.to : D.at;
      few.at.forEach((q, i) => { let p = [q[0] * r, q[1] * r * D.flat, q[2] * r]; if (go) p = go.turn(p); P.set([c[0] + p[0], c[1] + p[1], c[2] + p[2]], 3 * (domes[k] + i)); C.set([0.05, 0.085, 0.03, 0], 4 * (domes[k] + i)); });
    });
  }
  return { group, get times() { return times; }, jumped() { const n = jumps; jumps = 0; return n; }, plant, swap, grow, lay, get seen() { return seen; }, wet: wet, get looks() { return looks; },
           // What the graphics card needs for a set of plants it hasn't drawn yet: tiny things in their materials, drawn where they can't be seen, to get it ready with. null: nothing new
           unknown(set) {
             if (sets[set]) return null; const g = new T.Group(), one = new T.Matrix4().makeScale(1e-6, 1e-6, 1e-6);
             for (const look of looksOf(set).slice(0, 6)) if (look.leaf) { const s = look.shape.clone(), m = new T.InstancedMesh(s, look.leaf, 1); m.setMatrixAt(0, one); for (const [name, n] of [['aTint', 4], ['aLook', 4], ['aSpot', 2], ['aFresh', 1]]) s.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(n), n)); m.frustumCulled = false; g.add(m); }
             return g;
           },
           again() { was = was.map(() => null); } };   // again: someone else posed them
}
