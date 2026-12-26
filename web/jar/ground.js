// The ground of the jar, in three.js (T): pebbles, the mesh on them, in some jars a layer of charcoal, and the soil, with bark, perlite and crumbs in it.
// Every jar has another (layJarGround, web/jar/plants.js). The soil's grain is a photo scan, brown_mud_02 from polyhaven.com (CC0: free for
// any use): its colour; its relief; and how open (red), how dull (green) and how high (blue) each place is.
const JAR_SOIL = /*@JAR_SOIL@*/{};
const JAR_SCAN = 1.15, JAR_SCANS_ROUND = 5;   // how much of the jar one copy of the scan covers; how often it goes round the side
const JAR_STONES = [   // the pebbles' colours: from a river, pale gravel, dark lava, fired clay, yellow gravel; and how round they are (0..1)
  [['#b9b2a4', '#8f8a80', '#d3cdbf', '#6f6a63', '#a38f78', '#c5b79e'], 0.75], [['#d9d5ca', '#c8c3b6', '#e4e1d8', '#b3aea2', '#cfc6b4'], 0.6], [['#4a4746', '#5d5957', '#3b3938', '#6b6663', '#544c49'], 0.25],
  [['#a3603e', '#b26c46', '#8c4f33', '#bb7a52', '#97583a'], 0.95], [['#c2a26b', '#d1b57f', '#a98a57', '#dcc596', '#b9945c'], 0.7]];

const JAR_HEAPED = `
uniform float uHeap; uniform highp sampler2D uShift;   // how much higher the soil lies than when it was put in (as jarField, web/jar/spin.js); uHeap: whether it does anywhere
float heaped(vec2 p){
  if (uHeap <= 0.) return 0.; vec2 q = (p + ${JAR_GRID_R.toFixed(3)}) * ${((JAR_GRID - 1) / (2 * JAR_GRID_R)).toFixed(5)}, i = floor(q), a = q - i, b = 1. - a;
  vec2 w0 = b * b * b / 6., w1 = (4. - 6. * a * a + 3. * a * a * a) / 6., w3 = a * a * a / 6., w2 = 1. - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3, h0 = (i - .5 + w1 / g0) / ${JAR_GRID}., h1 = (i + 1.5 + w3 / g1) / ${JAR_GRID}.;
  return g0.y * (g0.x * texture2D(uShift, h0).r + g1.x * texture2D(uShift, vec2(h1.x, h0.y)).r) + g1.y * (g0.x * texture2D(uShift, vec2(h0.x, h1.y)).r + g1.x * texture2D(uShift, h1).r);
}`;
const JAR_SOIL_V = `
attribute vec2 aSpot; attribute float aUp; uniform vec4 uLie; varying vec2 vSpot, vUv; varying vec3 vX, vAt; ${JAR_LAY} ${JAR_HEAPED}
void main(){
  vec3 q = position, n = normal; float h = heaped(q.xz); q.y += aUp * h; vAt = q; vSpot = aSpot / uSpots;
#ifdef SIDE
  vUv = uv; vX = vec3(0.);
#else
  if (uHeap > 0.) n = normalize(n - vec3(heaped(q.xz + vec2(.01, 0.)) - h, 0., heaped(q.xz + vec2(0., .01)) - h) * 100.);
  vUv = mat2(uLie.x, uLie.y, -uLie.y, uLie.x) * q.xz / ${JAR_SCAN.toFixed(2)} + uLie.zw; vX = mat3(modelMatrix) * vec3(uLie.x, 0., -uLie.y);
#endif
  gl_Position = lay(q, n);
}`;
const JAR_SOIL_F = W => `
uniform sampler2D uScan, uRelief, uMore, uMoss; uniform vec2 uOver; uniform float uWet, uTone, uCoal, uFloor, uMixed; varying vec2 vSpot, vUv; varying vec3 vX, vAt; ${JAR_SURFACE(W)}
void main(){
  vec3 v = normalize(cameraPosition - vP), up = normalize(vN), t = texture2D(uRelief, vUv).xyz * 2. - 1., more = texture2D(uMore, vUv).rgb, c = texture2D(uScan, vUv).rgb; float over = 0., black = 0.;
#ifdef SIDE
  vec3 X = normalize(vec3(up.z, 0., -up.x)), n = normalize(-X * t.x * .7 + vec3(0., 1., 0.) * t.y * .7 + up * t.z); float sunk = smoothstep(.78, .50, more.b), high = vAt.y - uFloor;   // (where the soil doesn't touch the glass there is a dark gap)
  if (uCoal > 0.) {   // (shaken, its edge is torn, and lumps of it lie further up)
    float a = vUv.x * 6.2831853, wave = sin(3. * a + 1.) * .5 + sin(7. * a + 2.6) * .3 + sin(16. * a) * .2, lump = texture2D(uMore, vUv * vec2(.6, .8) + .37).b + .35 * texture2D(uMore, vUv * 2.3 + .11).b;
    black = smoothstep(.004, -.004, high - uCoal * (1. + uMixed * .8 * wave) - (more.b - .62) * (.05 + .06 * uMixed)); black = mix(black * (1. - .45 * uMixed * smoothstep(.95, .75, lump)), 1., uMixed * smoothstep(.92, 1.0, lump) * smoothstep(uCoal * 5., uCoal, high));
  }
#else
  vec3 X = normalize(vX - up * dot(vX, up)), Z = cross(X, up), n = normalize(X * t.x * 1.15 - Z * t.y * 1.15 + up * t.z); float sunk = 0., high = 1.;
  over = texture2D(uMoss, vAt.xz * uOver + .5).r;
#endif
  n = seen_(n, v); float damp = uWet * mix(1., .55, smoothstep(.0, .16, high));   // (wetter further down)
  c = mix(vec3(dot(c, vec3(.3, .55, .15))), c, mix(.35, .74, uTone)) * mix(vec3(.72, .64, .58), vec3(1.26, 1.05, .86), uTone) * mix(1., .62, uWet) * mix(.78, 1., 1. - damp * .5);
  c = mix(c, vec3(.030, .029, .030) * (.35 + 1.5 * more.b * more.b), black); c = mix(c, vec3(.045, .090, .022) * (.5 + 1.2 * more.b), .92 * over);
  vec4 g = texture2D(uGlow, vSpot); float ao = min(1.25 * more.r, 1.) * (1. - .72 * sunk), sunny = sunHere(vP), rough = mix(.95, mix(.66, .50, black), damp * smoothstep(.70, .50, more.b));
  gl_FragColor = vec4((.3183 * c * (g.rgb * ao * leans(n) / leans(up) + uSunCol * 1.5 * sunny * max(dot(n, uSunDir), 0.)) + shine(n, v, rough, .025, g.a * ao, sunny) * .28 * ao) * litUp(), 1.);${JAR_SHOW}
}`;
const JAR_BITS_V = `
attribute vec3 color; attribute vec2 aSpot; attribute float aUp, aMix; uniform float uMixed; varying vec3 vC, vAt; varying vec2 vSpot; ${JAR_LAY} ${JAR_HEAPED}
void main(){ vec3 q = position; q.y += aUp * heaped(q.xz); gl_Position = lay(q, normal); if (aMix > uMixed) gl_Position = vec4(2., 2., 2., 1.); vC = color; vSpot = aSpot / uSpots; vAt = position; }`;
const JAR_BITS_F = W => `
uniform float uWet; varying vec3 vC, vAt; varying vec2 vSpot; ${JAR_SURFACE(W)}
float dot3(vec3 p){ return fract(sin(dot(floor(p), vec3(12.99, 78.23, 37.72))) * 43758.5); }
float hash4(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.5); }
float cloud(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(hash4(i), hash4(i + vec3(1, 0, 0)), f.x), mix(hash4(i + vec3(0, 1, 0)), hash4(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash4(i + vec3(0, 0, 1)), hash4(i + vec3(1, 0, 1)), f.x), mix(hash4(i + vec3(0, 1, 1)), hash4(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void main(){
  vec3 v = normalize(cameraPosition - vP), n = normalize(vN), flat_ = normalize(cross(dFdx(vP), dFdy(vP))); if (dot(flat_, v) < 0.) flat_ = -flat_; if (dot(n, v) < 0.) n = -n;
  float a = dot3(vAt * 520.), b = dot3(vAt * 1100. + 7.), d = dot3(vAt * 240. + 3.), sunny = sunHere(vP); vec4 g = texture2D(uGlow, vSpot); vec3 c = vC;
#ifdef STONES
  float p1 = cloud(vAt * 95.), p2 = cloud(vAt * 330. + 5.), vein = smoothstep(.10, .0, abs(cloud(vAt * vec3(60., 150., 60.) + 9.) - .5)); c *= (.62 + .50 * p1 + .30 * p2) * (.90 + .20 * a); c = mix(c, c * 1.5 + .02, vein * .35);
  n = normalize(n + (vec3(p2, cloud(vAt * 330. + 21.), cloud(vAt * 330. + 43.)) - .5) * .55); float down = smoothstep(.0, -.9, n.y); c *= mix(1., .68, uWet); float rough = mix(.72, .34, uWet), lit = leans(n) / leans(normalize(vec3(vN.x, .0001, vN.z)));
  gl_FragColor = vec4((.3183 * c * (g.rgb * lit * (1. - .55 * down) + uSunCol * sunny * max(dot(n, uSunDir), 0.)) + shine(n, v, rough, .035, g.a * (1. - .6 * down), sunny) * .75) * litUp(), 1.);${JAR_SHOW}
#else
  n = normalize(mix(n, flat_, .75) + (vec3(a, b, d) - .5) * .45); c *= .72 + .30 * a + .22 * b;
  gl_FragColor = vec4((.3183 * c * (g.rgb * leans(n) / leans(vec3(0., 1., 0.)) * (.72 + .28 * n.y) + uSunCol * 1.35 * sunny * max(dot(n, uSunDir), 0.)) + shine(n, v, .75, .025, g.a, sunny) * .3) * litUp(), 1.);${JAR_SHOW}
#endif
}`;

// The scan: three pictures for the graphics card, and how high it is at each place.
async function loadJarScans(T) {
  const images = await Promise.all(['colour', 'relief', 'more'].map(k => new Promise((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => fail(new Error('the soil\u2019s picture did not open')); i.src = JAR_SOIL[k]; }))), N = 512;
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = N; g.drawImage(images[2], 0, 0, N, N); const d = g.getImageData(0, 0, N, N).data, high = Float32Array.from({ length: N * N }, (_, i) => d[4 * i + 2] / 255);
  const pictures = images.map((im, i) => { const t = new T.Texture(im); t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 12; t.colorSpace = i ? T.NoColorSpace : T.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; return t; });
  const at = (u, v) => { u = (u % 1 + 1) % 1 * N; v = (v % 1 + 1) % 1 * N; const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, h = (p, q) => high[(q % N) * N + p % N]; return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
  return { pictures, at };
}

// shared: the uniforms of web/jar/surface.js; scans: loadJarScans
function makeJarEarth(T, shared, shade, detail, scans) {
  const S = JAR_SHAPE, group = new T.Group(), r = S.R - 0.008, { unit, cross, add, mix } = jarV, lin = h => new T.Color(h).toArray();
  const moss = new T.DataTexture(new Uint8Array(64 * 64), 64, 64, T.RedFormat); moss.minFilter = moss.magFilter = T.LinearFilter; moss.needsUpdate = true;
  const HALF = new Uint16Array(JAR_GRID * JAR_GRID), shiftMap = new T.DataTexture(HALF, JAR_GRID, JAR_GRID, T.RedFormat, T.HalfFloatType); shiftMap.minFilter = shiftMap.magFilter = T.LinearFilter; shiftMap.needsUpdate = true;
  const own = { uHeap: { value: 0 }, uShift: { value: shiftMap }, uMixed: { value: 0 }, uWet: { value: 0.6 }, uTone: { value: 0.5 }, uCoal: { value: 0 }, uFloor: { value: 0.2 }, uLie: { value: new T.Vector4(1, 0, 0, 0) }, uMoss: { value: moss }, uOver: { value: new T.Vector2(1, 1).divideScalar(2 * S.R) }, uScan: { value: scans.pictures[0] }, uRelief: { value: scans.pictures[1] }, uMore: { value: scans.pictures[2] } };
  const look = (part, v, f, defines) => new T.ShaderMaterial({ uniforms: { ...shared, ...own, uPart: { value: part } }, defines: { JAR_TAPS: shade.defines.JAR_TAPS, ...defines }, vertexShader: v, fragmentShader: f(JAR_WINDOW), side: T.DoubleSide });
  const looks = { top: look(6, JAR_SOIL_V, JAR_SOIL_F, {}), side: look(6, JAR_SOIL_V, JAR_SOIL_F, { SIDE: 1 }), bits: look(6, JAR_BITS_V, JAR_BITS_F, {}), stones: look(7, JAR_BITS_V, JAR_BITS_F, { STONES: 1 }) }, meshes = {};
  for (const [name, m] of Object.entries(looks)) { const o = meshes[name] = new T.Mesh(new T.BufferGeometry(), m); o.frustumCulled = false; o.receiveShadow = false; o.name = 'jar ' + name; group.add(o); }
  const drum = new T.CylinderGeometry(r + 0.002, r + 0.002, 0.007, 96, 1, true), net = new T.Mesh(drum, new T.MeshStandardMaterial({ color: '#1d2320', roughness: 0.8, side: T.DoubleSide })); group.add(net);
  // Between flat glass (S.BOX) it is a rectangle instead. grid(i, j, N): the places of a square grid laid over it, inner(x, z): where on that grid a place lies, 0..1 each way; round(i, n): the i-th of n places along the glass, [x, z, and which way is outward there, how far round it is, 0..1] (at flat glass every
  // corner has one of them: n goes by four); any(u, v, off): a place anywhere on it, off from the glass, for two lots; side(u): a place along the glass, as round gives it. Between the faces of the many-sided one (S.FACES) it has five sides, and
  // reaches the farther the higher it lies (high)
  const rim = (x, z) => { const d = Math.hypot(x, z); return d > r ? [x * r / d, z * r / d] : [x, z]; }, floorOf = (S, high = S.soil) => {
    if (S.FACES) {
      const X = S.RX, brink = (c, s) => { let d = S.R; for (let k = 0; k < 4; k++) d = wallAt(S, high(d * c, d * s), c, s); return d; }, round = (i, n) => { const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a), d = brink(c, s), n_ = S.FACES.ways.reduce((p, q) => q[0] * c + q[1] * s > p[0] * c + p[1] * s ? q : p); return [d * c, d * s, ...n_, i / n]; };
      return { X, Z: X, round, side: u => round(u, 1), any: (u, v, off) => { const a = u * TAU, c = Math.cos(a), s = Math.sin(a), d = (brink(c, s) - off) * Math.sqrt(v); return [d * c, d * s]; },
               grid: (i, j, N) => { const x = X * (2 * i / N - 1), z = X * (2 * j / N - 1), d = Math.hypot(x, z); if (d < 0.9 * S.R) return [x, z]; const most = brink(x / d, z / d); return d > most ? [x * most / d, z * most / d] : [x, z]; } };
    }
    if (!S.BOX) return { X: r, Z: r, grid: (i, j, N) => rim(-r + 2 * r * i / N, -r + 2 * r * j / N), round: (i, n) => { const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a); return [r * c, r * s, c, s, i / n]; }, any: (u, v, off) => { const a = u * TAU, d = (r - off) * Math.sqrt(v); return [d * Math.cos(a), d * Math.sin(a)]; }, side: u => S.along(u, 0.008) };
    const X = S.RX - 0.008, Z = S.RZ - 0.008, corners = [[-X, -Z], [X, -Z], [X, Z], [-X, Z], [-X, -Z]], way = 4 * (X + Z);
    return { X, Z, side: u => S.along(u, 0.008), grid: (i, j, N) => [X * (2 * i / N - 1), Z * (2 * j / N - 1)], any: (u, v, off) => [(2 * u - 1) * (X - off), (2 * v - 1) * (Z - off)],
             round: (i, n) => { const k = Math.min(3, Math.floor(4 * i / n)), t = 4 * i / n - k, a = corners[k], b = corners[k + 1], x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; return [x, z, ...S.out(x, z), ([0, 2 * X, 2 * X + 2 * Z, 4 * X + 2 * Z][k] + t * (k % 2 ? 2 * Z : 2 * X)) / way]; } };
  }, GRID = detail.spots, ROUND = 128, SIDE = 8, LOW = 3;
  let seen = null, covered = '', shift = null, moved = null, stirs = 0;   // seen: the ground that is there now (made by plant); shift: how much higher the soil lies now than when that was put in (a function; null: nowhere), moved: the numbers behind it, stirs: how often they have changed since
  const lists = () => ({ position: [], normal: [], index: [], aSpot: [], aUp: [], aMix: [], uv: [], color: [] });   // (aMix: it is only there once the soil has been mixed up so much)
  const built = function* (g) {   // (in steps, too: three.js's own way to find how the corners face would take too long at once)
    const b = new T.BufferGeometry(), P = new Float32Array(g.position), I = new Uint32Array(g.index); b.setAttribute('position', new T.BufferAttribute(P, 3)); b.setIndex(new T.BufferAttribute(I, 1)); yield;
    for (const [k, n] of [['aSpot', 2], ['aUp', 1], ['aMix', 1], ['uv', 2], ['color', 3]]) if (g[k].length) { b.setAttribute(k, new T.BufferAttribute(new Float32Array(g[k]), n)); yield; }
    const N = new Float32Array(g.normal.length ? g.normal : P.length); b.setAttribute('normal', new T.BufferAttribute(N, 3)); if (g.normal.length) return b;
    for (let i = 0; i < I.length; i += 3) {
      if (i % 60000 === 59997) yield; const p = 3 * I[i], q = 3 * I[i + 1], o = 3 * I[i + 2], ax = P[q] - P[p], ay = P[q + 1] - P[p + 1], az = P[q + 2] - P[p + 2], bx = P[o] - P[p], by = P[o + 1] - P[p + 1], bz = P[o + 2] - P[p + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
      N[p] += x; N[p + 1] += y; N[p + 2] += z; N[q] += x; N[q + 1] += y; N[q + 2] += z; N[o] += x; N[o + 1] += y; N[o + 2] += z;
    }
    yield; for (let i = 0; i < N.length; i += 3) { const l = Math.sqrt(N[i] * N[i] + N[i + 1] * N[i + 1] + N[i + 2] * N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
    return b;
  };
  const balls = [0, 1, 2].map(fine => { const g = new T.IcosahedronGeometry(1, fine).attributes.position, knots = [], index = [], known = new Map(); for (let i = 0; i < g.count; i++) { const v = [g.getX(i), g.getY(i), g.getZ(i)], key = v.map(x => x.toFixed(4)).join(); if (!known.has(key)) { known.set(key, knots.length); knots.push(v); } index.push(known.get(key)); } return { knots, index }; });

  // A carpet of squares over the round soil: N to a side.
  const carpet = (N, out, box) => { const n = N + 1, inside = (i, j) => box || Math.hypot(-r + 2 * r * i / N, -r + 2 * r * j / N) < r * 1.001; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (inside(i, j) || inside(i + 1, j) || inside(i, j + 1) || inside(i + 1, j + 1)) { const a = j * n + i, b = a + n; out.push(a, b, a + 1, a + 1, b, b + 1); } return out; }, CARPET = 56, WALL = 60;

  // How far out the soil reaches at this height: a jar's glass is straight there, an open bowl's rounds in toward its foot. And the heights of the rows of pebbles, so that they lie as close along that curve
  // (c, s: which way; outAt: by how much a place at the glass has to be moved out or in for this height)
  const wallAt = (S, y, c = 1, s = 0) => S.FACES ? S.FACES.far(c, s, y) - 0.008 : S.RIM ? Math.min(r, S.inner(y) - 0.008) : r, outAt = (S, y, x, z) => { if (!S.FACES) return wallAt(S, y) / r; const d = Math.hypot(x, z); return wallAt(S, y, x / d, z / d) / d; }, rows = function* (S, size) { for (let y = S.FLOOR + size * 0.75; y < S.PEBBLES - size * 0.35;) { yield y; if (!S.RIM) { y += size * 1.38; continue; } let q = y; while (Math.hypot(q - y, S.inner(q) - S.inner(y)) < size * 1.38) q += 0.001; y = q; } };
  // New ground, for these plants and their shape, in steps; the old one is seen until this one is given to swap. map, solid: room is made for its spots and its shape
  function* plant(plants, map, solid) {
    const S = plants.shape, L = floorOf(S, (x, z) => high(x, z)), { mix: M, stones, coal, turned, seed } = S.ground, parts = {}, ran = (a, b) => rng.uniform(a, b), c = Math.cos(turned[2]), s = Math.sin(turned[2]);
    let rng = null, only = 0; const lot = (...which) => { rng = new Rng(jarHash(seed, 0x51ab37, ...which)); };   // (each thing has its own lots: it stays what and where it is when others go or come)
    const scan = (x, z) => scans.at((c * x - s * z) / JAR_SCAN + turned[0], (s * x + c * z) / JAR_SCAN + turned[1]), high = (x, z) => S.soil(x, z) + 0.052 * (scan(x, z) - 0.64), topAt = map.room(GRID, GRID), sideAt = map.room(ROUND, SIDE), stoneAt = map.room(ROUND, LOW);
    const onTop = (x, z) => [topAt[0] + 0.5 + (GRID - 1) * clamp((x + L.X) / (2 * L.X)), topAt[1] + 0.5 + (GRID - 1) * clamp((z + L.Z) / (2 * L.Z))], onSide = (a, q) => [sideAt[0] + 0.5 + (ROUND - 1) * a / TAU, sideAt[1] + 0.5 + (SIDE - 1) * clamp(q)], onStone = (a, y) => [stoneAt[0] + 0.5 + (ROUND - 1) * a / TAU, stoneAt[1] + 0.5 + (LOW - 1) * clamp((y - S.FLOOR) / (S.PEBBLES - S.FLOOR))];
    const wall = []; for (let i = 0; i < WALL; i++) wall.push(i, i + WALL + 1, i + 1, i + 1, i + WALL + 1, i + WALL + 2); const cap = []; for (let i = 1; i <= 24; i++) cap.push(0, i, i + 1);
    const STEPS = S.RIM ? 5 : 1, walls = Array.from({ length: STEPS }, (_, j) => wall.map(i => i + j * (WALL + 1))).flat(), firsts = { top: solid.room((CARPET + 1) ** 2, carpet(CARPET, [], S.FLAT)), wall: solid.room((STEPS + 1) * (WALL + 1), walls), cork: solid.room(26, cap) };
    const N = detail.top, top = lists(), e = 0.01;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { if (i === 0 && (j & 15) === 15) yield; let [x, z] = L.grid(i, j, N); if (S.RIM && !S.FACES) { const d = Math.hypot(x, z), most = wallAt(S, high(x, z)); if (d > most) { x *= most / d; z *= most / d; } } top.position.push(x, high(x, z), z); top.normal.push(...unit([S.soil(x - e, z) - S.soil(x + e, z), 2 * e, S.soil(x, z - e) - S.soil(x, z + e)])); top.aSpot.push(...onTop(x, z)); top.aUp.push(1); }
    yield; carpet(N, top.index, S.FLAT); yield; parts.top = yield* built(top); yield;
    const side = lists(), A = S.FACES ? 20 * Math.ceil(detail.round / 20) : detail.round, H = 14;   // (by twenties: then each of the five corners has one)
    for (let j = 0; j <= H; j++) for (let i = 0; i <= A; i++) { if (i === 0 && (j & 3) === 3) yield; const [x, z, nx, nz, far] = L.round(i, A), y = S.PEBBLES + (high(x, z) - S.PEBBLES) * j / H, q = outAt(S, y, x, z); side.position.push(x * q, y, z * q); side.normal.push(nx, 0, nz); side.aSpot.push(...onSide(far * TAU, j / H)); side.aUp.push(j / H); side.uv.push(JAR_SCANS_ROUND * far * (S.BOX ? 4 * (L.X + L.Z) / (TAU * r) : 1) + turned[0], turned[1] - y * JAR_SCANS_ROUND / (TAU * r)); }
    for (let j = 0; j < H; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; side.index.push(a, b, a + 1, a + 1, b, b + 1); }
    parts.side = yield* built(side); yield;

    // What is mixed in: perlite, bark, crumbs; some of it lies against the glass.
    const bits = lists(), bit = (into, at, size, shape, colour, spot, rough, up, { knots, index }, flat = false) => {
      const f = into.position.length / 3, u = flat ? unit([ran(-1, 1), ran(-0.25, 0.25), ran(-1, 1)]) : unit([ran(-1, 1), ran(-1, 1), ran(-1, 1)]), w = unit(cross(u, flat ? unit([ran(-0.3, 0.3), 1, ran(-0.3, 0.3)]) : unit([ran(-1, 1), ran(-1, 1), ran(-1, 1)]))), v = cross(w, u), waves = [0, 1, 2].map(() => [ran(-2.5, 2.5), ran(-2.5, 2.5), ran(-2.5, 2.5), ran(0, 6)]);
      for (const q of knots) {
        let k = 1; for (let i = 0; i < 3; i++) { const [x, y, z, p] = waves[i]; k += rough * Math.sin((i + 1) * (x * q[0] + y * q[1] + z * q[2]) + p) / (i + 1.5); }
        const a = q[0] * size * shape[0] * k, b = q[1] * size * shape[1] * k, d = q[2] * size * shape[2] * k, l = 0.88 + 0.24 * rng.random(); into.position.push(at[0] + u[0] * a + v[0] * b + w[0] * d, at[1] + u[1] * a + v[1] * b + w[1] * d, at[2] + u[2] * a + v[2] * b + w[2] * d); into.color.push(colour[0] * l, colour[1] * l, colour[2] * l); into.aSpot.push(spot[0], spot[1]); into.aUp.push(up); into.aMix.push(only);
      }
      for (const i of index) into.index.push(f + i);
    };
    const { domes } = plants.now, free = (x, z) => domes.every(o => Math.hypot(x - o.at[0], z - o.at[2]) > o.r * 0.95), dark = 0.72 + 0.55 * M.tone, tone = q => q.map(x => x * dark);
    const strew = function* (what, n, how) { yield; for (let k = 0; k < n; k++) { if (k % 100 === 99) yield; lot(what, k); for (let t = 0; t < 6; t++) { const u = rng.random(), [x, z] = L.any(u, rng.random(), 0.02); if (free(x, z)) { how(x, z); break; } } } };
    yield* strew(1, 75 * M.perlite, (x, z) => { const q = 0.004 + 0.009 * rng.random() ** 1.6; bit(bits, [x, high(x, z) + q * 0.15, z], q, [1, ran(0.6, 0.9), ran(0.6, 0.95)], mix([0.62, 0.59, 0.52], [0.40, 0.36, 0.30], rng.random()), onTop(x, z), 0.34, 1, balls[2]); });
    yield* strew(2, 95 * M.bark, (x, z) => { const q = ran(0.012, 0.036); bit(bits, [x, high(x, z) + q * 0.16, z], q, [1, ran(0.10, 0.20), ran(0.16, 0.45)], mix([0.135, 0.082, 0.048], [0.045, 0.030, 0.021], rng.random()), onTop(x, z), 0.30, 1, balls[2], true); });
    yield* strew(3, 3000 * M.crumbs * detail.bits, (x, z) => { const q = 0.0025 + 0.0125 * rng.random() ** 3; bit(bits, [x, high(x, z) + q * 0.25, z], q, [1, ran(0.5, 0.9), ran(0.6, 1)], tone(mix([0.066, 0.048, 0.034], [0.026, 0.019, 0.014], rng.random())), onTop(x, z), 0.40, 1, balls[q > 0.009 ? 2 : 1]); });
    yield; for (let k = 0; k < 70 * M.perlite + 90 * M.bark; k++) { lot(4, k); const u = rng.random(), a = u * TAU, [x, z, nx, nz] = L.side(u), q = rng.random(), white = rng.random() * (70 * M.perlite + 90 * M.bark) < 70 * M.perlite, z0 = white ? ran(0.005, 0.012) : ran(0.008, 0.022), low = S.PEBBLES + coal, y = low + 0.012 + (high(x, z) - low - 0.02) * q, w = outAt(S, y, x, z); bit(bits, [(x - nx * z0 * 0.55) * w, y, (z - nz * z0 * 0.55) * w], z0, white ? [1, 0.9, 0.85] : [0.9, 0.75, 0.7], white ? [0.50, 0.47, 0.41] : [0.085, 0.054, 0.033], onSide(a, q), 0.30, q, balls[2]); }
    if (M.grit) yield* strew(9, 1500 * M.grit * detail.bits, (x, z) => { const q = 0.0035 + 0.0085 * rng.random() ** 1.8; bit(bits, [x, high(x, z) + q * 0.30, z], q, [1, ran(0.55, 0.9), ran(0.65, 1)], mix(mix([0.36, 0.31, 0.24], [0.20, 0.185, 0.165], rng.random()), [0.30, 0.17, 0.10], 0.6 * rng.random() ** 3), onTop(x, z), 0.32, 1, balls[q > 0.007 ? 2 : 1]); });   // (grit)
    // (clods: more and more of them as it is shaken)
    yield* strew(5, 600 * detail.bits, (x, z) => { only = ran(0.04, 0.95); const q = 0.006 + 0.022 * rng.random() ** 2.4; bit(bits, [x, high(x, z) + q * 0.35, z], q, [1, ran(0.6, 0.95), ran(0.65, 1)], tone(mix([0.060, 0.043, 0.030], [0.026, 0.019, 0.014], rng.random())), onTop(x, z), 0.42, 1, balls[q > 0.014 ? 2 : 1]); only = 0; });
    yield; parts.bits = yield* built(bits); yield;

    // The pebbles: those along the glass, and behind them fewer, plainer ones.
    lot(6); const heap = lists(), [colours, round] = JAR_STONES[stones.kind], paint = colours.map(lin), size = 0.026 * stones.size, fill = detail.stones;
    const sides = S.FACES ? S.FACES.ways : [[0, -1], [1, 0], [0, 1], [-1, 0]];
    if (S.FLAT) for (const [back, ball] of [[0, balls[fill]], [1.75, balls[fill - 1]]]) for (const y of rows(S, size)) {   // (pane by pane, as far as the next one leaves room)
      for (const [nx, nz] of sides) { const far = S.FACES ? S.FACES.lower(y - 0.6 * size) : nx ? S.RX : S.RZ, end = (S.FACES ? S.FACES.lower(y) * 0.72654 : nx ? S.RZ : S.RX) - size * (0.95 + back); for (let t = -end + ran(0, 0.6) * size; t < end + 0.2 * size;) {
        const q = size * ran(0.74, 1.24), d = far - q * 0.90 - back * size - 0.004 * rng.random(), x = nx * d - nz * t, z = nz * d + nx * t;
        bit(heap, [x, Math.max(S.FLOOR + q * 0.6, Math.min(y + ran(-0.2, 0.2) * size, S.PEBBLES - q * 0.72)), z], q, [1, ran(0.62 + 0.3 * round, 0.98), ran(0.70 + 0.2 * round, 1)], paint[Math.floor(rng.random() * paint.length)].map(x => x * (back ? 0.55 : 1)), onStone(S.share(x + nx * 0.1, z + nz * 0.1) * TAU, y), 0.05 + 0.16 * (1 - round), 0, ball); t += q * 1.78;
      } } yield;
    }
    else for (const [back, ball] of [[0, balls[fill]], [1.75, balls[fill - 1]]]) for (const y of rows(S, size)) { for (let a = ran(0, 0.1); a < TAU - 0.02;) {
      const q = size * ran(0.74, 1.24), d = Math.max(0.1, S.inner(y - q * 0.6) - q * 0.90 - back * size - 0.004 * rng.random()), at = [d * Math.cos(a), Math.min(y + ran(-0.2, 0.2) * size, S.PEBBLES - q * 0.72), d * Math.sin(a)];
      bit(heap, at, q, [1, ran(0.62 + 0.3 * round, 0.98), ran(0.70 + 0.2 * round, 1)], paint[Math.floor(rng.random() * paint.length)].map(x => x * (back ? 0.55 : 1)), onStone(a, y), 0.05 + 0.16 * (1 - round), 0, ball); a += q * 1.78 / d;
    } yield; }
    // The more it is shaken, the more of them lie on the soil, and in it at the glass.
    const form = () => [1, ran(0.62 + 0.3 * round, 0.98), ran(0.70 + 0.2 * round, 1)], hue = () => paint[Math.floor(rng.random() * paint.length)], rough = 0.05 + 0.16 * (1 - round);
    for (let k = 0; k < 75; k++) { lot(7, k); only = ran(0.05, 0.98); const u = rng.random(), [x, z] = L.any(u, rng.random(), 0.03), q = size * ran(0.55, 1.15); if (free(x, z)) bit(heap, [x, high(x, z) + q * ran(-0.35, 0.35), z], q, form(), hue(), onTop(x, z), rough, 1, balls[fill]); }
    yield; for (let k = 0; k < 60; k++) { lot(8, k); only = ran(0.05, 0.98); const a = rng.random() * TAU, [x, z] = L.side(a / TAU), h = high(x, z) - S.PEBBLES - 0.03, q = rng.random() ** 1.7, z0 = size * ran(0.5, 0.95), y = S.PEBBLES + 0.02 + h * q, w = outAt(S, y, x, z); if (h > 0.05) bit(heap, [x * w * (1 - 0.7 * z0 / r), y, z * w * (1 - 0.7 * z0 / r)], z0, form(), hue().map(x => x * 0.8), onSide(a, q), rough, q, balls[fill]); }
    only = 0;
    yield; parts.stones = yield* built(heap); const cover = []; for (const kind of [3, 7]) { const all = []; for (let i = 0; i < 64 * 64; i++) { if (i % 1024 === 0) yield; all.push(plants.models[kind].cover(((i % 64 + 0.5) / 32 - 1) * S.RX, ((Math.floor(i / 64) + 0.5) / 32 - 1) * S.RZ)); } cover.push(all); }
    return { S, high, topAt, sideAt, stoneAt, firsts, parts, onTop, onSide, stone: paint[0], lie: [c, s, turned[0], turned[1]], cover };   // (cover: which parts of baby's tears lie over each place)
  }
  const band = ({ X, Z }) => { const g = new T.CylinderGeometry(Math.SQRT2, Math.SQRT2, 0.007, 4, 1, true).rotateY(Math.PI / 4).scale(X + 0.002, 1, Z + 0.002).toNonIndexed(); g.computeVertexNormals(); return g; };   // (the mesh's edge at flat glass)
  const ring = S => { const R = (S.FACES.lower(S.PEBBLES) - 0.006) / Math.cos(Math.PI / 5), g = new T.CylinderGeometry(R, R, 0.007, 5, 1, true).toNonIndexed(); g.computeVertexNormals(); return g; };   // (and at the many-sided one's five)
  // This ground instead of the one before
  function swap(next) {
    const { S, parts, lie } = seen = next; own.uTone.value = S.ground.mix.tone; own.uCoal.value = S.ground.coal; own.uMixed.value = S.ground.mixed || 0; own.uFloor.value = S.PEBBLES; own.uLie.value.set(...lie); net.position.y = S.PEBBLES; net.scale.x = net.scale.z = S.FLAT ? 1 : wallAt(S, S.PEBBLES) / r; own.uOver.value.set(1 / (2 * S.RX), 1 / (2 * S.RZ));
    { const old = net.geometry; net.geometry = S.FACES ? ring(S) : S.BOX ? band(floorOf(S)) : drum; if (old !== drum) old.dispose(); }
    for (const [name, b] of Object.entries(parts)) { meshes[name].geometry.dispose(); meshes[name].geometry = b; } covered = ''; shift = moved = null; own.uHeap.value = 0; stirs = 0;
  }
  // The soil moves: now lies so much higher (or lower) than when it was planted (web/jar/spin.js: a number for each place, or null), was: the same when this ground was made; mixed: how much it has been mixed up, 0..1
  function stir(now, was, mixed) {
    own.uMixed.value = mixed;
    const by = now || was ? Float32Array.from({ length: JAR_GRID * JAR_GRID }, (_, i) => (now ? now[i] : 0) - (was ? was[i] : 0)) : null; let most = 0; if (by) for (let i = 0; i < by.length; i++) most = Math.max(most, Math.abs(by[i] - (moved ? moved[i] : 0)));
    if (most < 0.0015) return; moved = by; shift = jarField(by); stirs++; const A = jarFilled(by); for (let i = 0; i < HALF.length; i++) HALF[i] = T.DataUtils.toHalfFloat(A[i]); shiftMap.needsUpdate = true; own.uHeap.value = 1;
  }

  // Fills in the spots and the shape of the ground (what plant gave), shifted as it is now. open(x, y, z): a first guess of how open a place lies
  function* lay({ S, high, topAt, sideAt, stoneAt, firsts, stone }, map, solid, open, shift) {
    const at = shift ? (x, z) => high(x, z) + shift(x, z) : high, smooth = shift ? (x, z) => S.soil(x, z) + shift(x, z) : S.soil, e = 0.012, P = solid.position, C = solid.color, { tone } = S.ground.mix, L = floorOf(S, at);
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) { if (i === 0 && (j & 15) === 15) yield; let [x, z] = L.grid(i, j, GRID - 1); x *= 0.985; z *= 0.985; const y = at(x, z) + 0.007, n = unit([smooth(x - e, z) - smooth(x + e, z), 2 * e, smooth(x, z - e) - smooth(x, z + e)]); map.put(topAt[0] + i, topAt[1] + j, x, y, z, ...n, open(x, y, z)); }
    yield;
    for (let i = 0; i < ROUND; i++) {
      if (S.BOX) {
        const [x, z, nx, nz] = S.along(Math.min(i / (ROUND - 1), 0.9999), 0.008), y1 = at(x, z);
        for (let j = 0; j < SIDE; j++) map.put(sideAt[0] + i, sideAt[1] + j, x + 0.003 * nx, S.PEBBLES + (y1 - S.PEBBLES) * (j + 0.5) / SIDE, z + 0.003 * nz, nx, 0, nz, 0.5);
        for (let j = 0; j < LOW; j++) map.put(stoneAt[0] + i, stoneAt[1] + j, x + 0.002 * nx, S.FLOOR + (S.PEBBLES - S.FLOOR) * (j + 0.5) / LOW, z + 0.002 * nz, nx, 0, nz, 0.45); continue;
      }
      const a = i / (ROUND - 1) * TAU, c = Math.cos(a), s = Math.sin(a), y1 = S.FACES ? at(...L.side(i / (ROUND - 1)).slice(0, 2)) : at(r * c, r * s);
      for (let j = 0; j < SIDE; j++) { const y = S.PEBBLES + (y1 - S.PEBBLES) * (j + 0.5) / SIDE, d = wallAt(S, y, c, s) * 1.004; map.put(sideAt[0] + i, sideAt[1] + j, d * c, y, d * s, c, 0, s, 0.5); }
      for (let j = 0; j < LOW; j++) { const y = S.FLOOR + (S.PEBBLES - S.FLOOR) * (j + 0.5) / LOW, d = (S.FACES ? S.FACES.far(c, s, y) : S.inner(y)) - 0.006; map.put(stoneAt[0] + i, stoneAt[1] + j, d * c, y, d * s, c, 0, s, 0.45); }
    }
    let k = firsts.top; for (let j = 0; j <= CARPET; j++) for (let i = 0; i <= CARPET; i++, k++) { const [x, z] = L.grid(i, j, CARPET), g = moss.image.data[Math.floor((z / S.RZ + 1) * 31.9) * 64 + Math.floor((x / S.RX + 1) * 31.9)] / 255, d = 0.6 + 0.8 * tone; P[3 * k] = x; P[3 * k + 1] = at(x, z); P[3 * k + 2] = z; C.set([(0.040 * (1 - g) + 0.05 * g) * d, (0.029 * (1 - g) + 0.10 * g) * d, (0.020 * (1 - g) + 0.03 * g) * d, 0], 4 * k); }
    k = firsts.wall; const steps = S.RIM ? 5 : 1; for (let j = 0; j <= steps; j++) for (let i = 0; i <= WALL; i++, k++) { const [x, z] = L.round(i, WALL), y = j === steps ? at(x, z) : S.FLOOR + (0.9 * S.MIDDLE - S.FLOOR) * j / steps, d = S.RIM ? outAt(S, y, x, z) : j ? 1 : 0.978; P[3 * k] = x * d; P[3 * k + 1] = y; P[3 * k + 2] = z * d; C.set(j && P[3 * k + 1] > (S.RIM ? S.PEBBLES : 0) ? [0.05, 0.038, 0.028, 0] : [...stone.map(x => 0.6 * x), 0], 4 * k); }
    k = firsts.cork; const lid = S.TOP - 0.04, mouth = JAR_VESSELS[S.kind].lid === 'cork' ? S.MOUTH : 0; P.set([0, lid, 0], 3 * k); C.set([0.42, 0.27, 0.14, 0], 4 * k); for (let i = 0; i <= 24; i++) { const a = i / 24 * TAU; P.set([mouth * Math.cos(a), lid, mouth * Math.sin(a)], 3 * (k + 1 + i)); C.set([0.42, 0.27, 0.14, 0], 4 * (k + 1 + i)); }
  }

  return { group, meshes, plant, swap, lay, stir, uniforms: own, high: (x, z) => seen.high(x, z) + (shift ? shift(x, z) : 0), get shift() { return shift; }, get stirs() { return stirs; }, get seen() { return seen; }, top: { get at() { return seen.topAt; }, size: GRID, get wide() { const { X, Z } = floorOf(seen.S); return [X, Z]; } },
           wet(k) { own.uWet.value = k; },
           cover(shown) {   // how much of it lies under baby's tears. shown: for the plant and for what outgrows its place: [its clocks, how brown]
             const now = shown.map(([G, z]) => G.map(g => g.toFixed(2)).join() + z.toFixed(1)).join(); if (now === covered || !seen) return;
             covered = now; const d = moss.image.data, much = S.SET === 1 ? 70 : 255; for (let i = 0; i < d.length; i++) d[i] = much * Math.max(jarCovered(seen.cover[0][i], shown[0][0]) * (1 - shown[0][1]), jarCovered(seen.cover[1][i], shown[1][0]) * (1 - shown[1][1])); moss.needsUpdate = true;
           } };
}
