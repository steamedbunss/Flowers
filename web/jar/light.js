// The stored light of the Jar, in three.js (T). Where light goes among its leaves, its moss and its soil is followed with rays on the graphics card,
// from spots on every surface: for each spot it is kept how much of the light from every direction gets there, straight and thrown back
// by the others. What light there is around the jar (the window through its blinds, the walls, the table, the lamp) is looked at
// whenever it changes. Putting the two together is quick, so the light is right at any hour, in any weather and however the jar is
// turned. A leaf that moves takes its light along; meanwhile the rays are sent anew from where it is now, and what they find
// comes in little by little over what was known before (moved).
//
// "For every direction": as sixteen numbers (spherical harmonics, order 3), the up axis being y. m > 0 goes with cos(m a), m < 0 with
// sin(m a), a = atan(x, z): so turning the jar only mixes them in pairs.
const JAR_SH = `
void sh16(vec3 d, out float Y[16]){
  float X = d.z, W = d.x, Z = d.y;
  Y[0] = .282095; Y[1] = .488603 * W; Y[2] = .488603 * Z; Y[3] = .488603 * X;
  Y[4] = 1.092548 * X * W; Y[5] = 1.092548 * W * Z; Y[6] = .315392 * (3. * Z * Z - 1.); Y[7] = 1.092548 * X * Z; Y[8] = .546274 * (X * X - W * W);
  Y[9] = .590044 * W * (3. * X * X - W * W); Y[10] = 2.890611 * X * W * Z; Y[11] = .457046 * W * (5. * Z * Z - 1.); Y[12] = .373176 * Z * (5. * Z * Z - 3.);
  Y[13] = .457046 * X * (5. * Z * Z - 1.); Y[14] = 1.445306 * Z * (X * X - W * W); Y[15] = .590044 * X * (X * X - 3. * W * W);
}`;
// (what the film of web/jar/picture.js makes a finished colour of, backwards)
const JAR_UNFILM = `
vec3 unfilm(vec3 c){
  const mat3 a = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777), b = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
  vec3 y = clamp(inverse(b) * min(c, .97), 0., .97), p = 1. - .983729 * y, q = .0245786 - .4329510 * y, r = -.000090537 - .238081 * y; return max(inverse(a) * ((-q + sqrt(q * q - 4. * p * r)) / (2. * p)), 0.) * .6;
}
`;
const JAR_FLAT_V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

// The spots, all in one picture: place (the last number: how open it lies, as a first guess; 0: no spot) and the way each faces, in the jar's own frame.
function makeJarSpots(width) {
  let x = 0, y = 0, tall = 0;
  const map = {
    width, height: 0, place: null, face: null,
    room(w, h) { if (x + w > width) { y += tall; x = tall = 0; } const at = [x, y]; x += w; tall = Math.max(tall, h); return at; },   // room for w by h of them: where it begins
    rooms(n, w, h) { const at = new Float32Array(2 * n); for (let i = 0; i < n; i++) at.set(map.room(w, h), 2 * i); return at; },
    done() { map.height = Math.ceil((y + tall) / 8) * 8; map.place = new Float32Array(4 * width * map.height); map.face = new Float32Array(4 * width * map.height); },
    none(i, j) { map.place[4 * (j * width + i) + 3] = 0; },   // nothing is there: it sends no rays
    put(i, j, px, py, pz, nx, ny, nz, open) { const o = 4 * (j * width + i), { place: P, face: N } = map; P[o] = px; P[o + 1] = py; P[o + 2] = pz; P[o + 3] = Math.max(open, 0.02); N[o] = nx; N[o + 1] = ny; N[o + 2] = nz; },
  };
  return map;
}
// What shades and throws back light: triangles, with their colour and the share of light that goes through instead (the fourth number).
// The tree that finds what a ray meets among the triangles that index joins up: in three-mesh-bvh's own layout, but grown in steps (a yield now and
// then), as all at once would hold up a picture or two. Each branch is parted along its longest side, where the two halves are the least work for a ray:
// how large each is, times how many lie in it, tried in CUTS places.
function* growJarTree(P, index) {
  const n = index.length / 3, CUTS = 10, LEAF = 6, box = new Float32Array(6 * n), order = new Uint32Array(n), F = new Float32Array(16 * n), U = new Uint32Array(F.buffer), H = new Uint16Array(F.buffer), todo = [0, n, 0, -1], many = new Uint32Array(CUTS), B = new Float32Array(6 * CUTS), after = new Float32Array(CUTS); let nodes = 0, work = 0;
  for (let i = 0; i < n; i++) {
    const a = 3 * index[3 * i], b = 3 * index[3 * i + 1], c = 3 * index[3 * i + 2]; order[i] = i;
    for (let k = 0; k < 3; k++) { const x = P[a + k], y = P[b + k], z = P[c + k]; box[6 * i + k] = x < y ? (x < z ? x : z) : y < z ? y : z; box[6 * i + 3 + k] = x > y ? (x > z ? x : z) : y > z ? y : z; }
    if (i % 16384 === 16383) yield;
  }
  while (todo.length) {
    const parent = todo.pop(), deep = todo.pop(), count = todo.pop(), from = todo.pop(), to = from + count, o = 8 * nodes; if (parent >= 0) U[8 * parent + 6] = nodes - parent; nodes++;
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9, u0 = 1e9, v0 = 1e9, w0 = 1e9, u1 = -1e9, v1 = -1e9, w1 = -1e9;   // all of it, and the middles of what lies in it (twice)
    for (let i = from; i < to; i++) {
      const k = 6 * order[i], ax = box[k], ay = box[k + 1], az = box[k + 2], bx = box[k + 3], by = box[k + 4], bz = box[k + 5], u = ax + bx, v = ay + by, w = az + bz;
      if (ax < x0) x0 = ax; if (ay < y0) y0 = ay; if (az < z0) z0 = az; if (bx > x1) x1 = bx; if (by > y1) y1 = by; if (bz > z1) z1 = bz; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; if (w < w0) w0 = w; if (w > w1) w1 = w;
    }
    F[o] = x0; F[o + 1] = y0; F[o + 2] = z0; F[o + 3] = x1; F[o + 4] = y1; F[o + 5] = z1;
    const du = u1 - u0, dv = v1 - v0, dw = w1 - w0, axis = du >= dv && du >= dw ? 0 : dv >= dw ? 1 : 2, low = axis === 0 ? u0 : axis === 1 ? v0 : w0, long = Math.max(du, dv, dw); let at = from;
    if (count > LEAF && deep < 40 && long > 0) {
      const k_ = CUTS * 0.99999 / long; many.fill(0); for (let c = 0; c < 6 * CUTS; c++) B[c] = c % 6 < 3 ? 1e9 : -1e9;
      for (let i = from; i < to; i++) { const k = 6 * order[i], c = Math.floor((box[k + axis] + box[k + axis + 3] - low) * k_), q = 6 * c; many[c]++; for (let e = 0; e < 3; e++) { const a = box[k + e], b = box[k + 3 + e]; if (a < B[q + e]) B[q + e] = a; if (b > B[q + 3 + e]) B[q + 3 + e] = b; } }
      const pile = (a, b, step, each) => { let ax = 1e9, ay = 1e9, az = 1e9, bx = -1e9, by = -1e9, bz = -1e9, sum = 0; for (let c = a; c !== b; c += step) { const q = 6 * c; if (many[c]) { sum += many[c]; ax = Math.min(ax, B[q]); ay = Math.min(ay, B[q + 1]); az = Math.min(az, B[q + 2]); bx = Math.max(bx, B[q + 3]); by = Math.max(by, B[q + 4]); bz = Math.max(bz, B[q + 5]); } const x = bx - ax, y = by - ay, z = bz - az; each(c, sum ? sum * (x * y + y * z + z * x) : 0, sum); } };
      let best = Infinity, cut = 0; pile(CUTS - 1, 0, -1, (c, much) => { after[c] = much; }); pile(0, CUTS - 1, 1, (c, much, sum) => { if (sum && sum < count && much + after[c + 1] < best) { best = much + after[c + 1]; cut = c + 1; } });
      for (let i = from; i < to; i++) { const t = order[i], k = 6 * t; if (Math.floor((box[k + axis] + box[k + axis + 3] - low) * k_) < cut) { order[i] = order[at]; order[at++] = t; } }
    }
    if (count > LEAF && (at === from || at === to)) at = from + (count >> 1);   // (all in one spot: no more than a few in each branch all the same)
    if (count <= LEAF) { U[o + 6] = from; H[2 * o + 14] = count; H[2 * o + 15] = 0xffff; } else { U[o + 7] = axis; todo.push(at, to - at, deep + 1, nodes - 1, from, at - from, deep + 1, -1); }
    if ((work += count + 40) > 12000) { work = 0; yield; }
  }
  const sorted = new Uint32Array(3 * n); for (let i = 0; i < n; i++) { const k = 3 * order[i]; sorted[3 * i] = index[k]; sorted[3 * i + 1] = index[k + 1]; sorted[3 * i + 2] = index[k + 2]; }
  return { version: 1, roots: [F.buffer.slice(0, 32 * nodes)], index: sorted };
}
// For each spot of map the nearest of old's that faces about the same way: [its column, its row, 0, 0] (or -1: there is none), in steps.
function* jarNearest(map, old) {
  const C = 0.022, X = 74, Y = 82, cell = (P, o) => { const i = Math.floor((P[o] + 0.81) / C), j = Math.floor(P[o + 1] / C), k = Math.floor((P[o + 2] + 0.81) / C); return i < 0 || j < 0 || k < 0 || i >= X || j >= Y || k >= X ? -1 : (j * X + k) * X + i; };
  const { place: P, face: N } = old, n = P.length / 4, first = new Uint32Array(X * X * Y + 1), out = new Float32Array(map.place.length).fill(-1); let work = 0;
  for (let i = 0; i < n; i++) { if (P[4 * i + 3] > 0) { const c = cell(P, 4 * i); if (c >= 0) first[c + 1]++; } if ((i & 32767) === 32767) yield; }
  for (let c = 0; c < X * X * Y; c++) first[c + 1] += first[c]; const list = new Uint32Array(first[X * X * Y]), next = first.slice(); yield;
  for (let i = 0; i < n; i++) { if (P[4 * i + 3] > 0) { const c = cell(P, 4 * i); if (c >= 0) list[next[c]++] = i; } if ((i & 32767) === 32767) yield; }
  const Q = map.place, F = map.face, near = [0]; for (const j of [-1, 0, 1]) for (const k of [-1, 0, 1]) for (const i of [-1, 0, 1]) if (i || j || k) near.push((j * X + k) * X + i);
  for (let i = 0; i < Q.length / 4; i++) {
    const o = 4 * i; if (!(Q[o + 3] > 0)) continue; const c = cell(Q, o); if (c < 0) continue; let best = 1e9, which = -1;
    for (let q = 0; q < near.length; q++) {
      const d = c + near[q]; if (d < 0 || d >= X * X * Y) continue;
      for (let e = first[d]; e < first[d + 1]; e++) { const p = 4 * list[e], x = P[p] - Q[o], y = P[p + 1] - Q[o + 1], z = P[p + 2] - Q[o + 2], far = x * x + y * y + z * z + 0.0004 * (1 - N[p] * F[o] - N[p + 1] * F[o + 1] - N[p + 2] * F[o + 2]); work++; if (far < best) { best = far; which = list[e]; } }
      if (q === 0 && best < 0.0004) break;   // (near enough)
    }
    if (which >= 0) { out[o] = which % old.width; out[o + 1] = Math.floor(which / old.width); } if (work > 60000) { work = 0; yield; }
  }
  return out;
}
function makeJarSolid() {
  const parts = []; let corners = 0, faces = 0;
  const it = {
    position: null, color: null, index: null,
    room(n, index) { const at = corners; parts.push([at, index]); corners += n; faces += index.length; return at; },   // room for n corners, joined up as index tells: the first one's number
    done() { it.position = new Float32Array(3 * corners); it.color = new Float32Array(4 * corners); it.index = new Uint32Array(faces); let k = 0; for (const [at, index] of parts) for (let i = 0; i < index.length; i++) it.index[k++] = at + index[i]; },
  };
  return it;
}

const JAR_LIGHT_MID = [0, 0.36, 0], JAR_LIGHT_REACH = [0.26, 0.16, 0.26];   // where the light around is looked at: in the jar's middle, and this far to each side
const JAR_LIGHT_GOAL = 160, JAR_LIGHT_KEPT = 14, JAR_FEW = 20;   // how many rays each spot sends before it rests; how many of those that went before still count once things moved; so few rows of spots at once take hardly any time

function makeJarGlow(T, bvh, renderer, room, light, detail, pace) {   // light: JAR_LIGHT's uniforms; detail: {cube: the width of the picture of the room, fine: more numbers, easy: go easy on the card}; pace: web/jar/picture.js
  const { MeshBVH, MeshBVHUniformStruct, BVHShaderGLSL, FloatVertexAttributeTexture } = bvh, gl = renderer.getContext();
  const floats = !!gl.getExtension('EXT_color_buffer_float'), blends = !!gl.getExtension('EXT_float_blend'); if (!floats && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('the graphics card can\u2019t add up light');
  if (gl.getParameter(gl.MAX_DRAW_BUFFERS) < 8 || gl.getParameter(gl.MAX_COLOR_ATTACHMENTS) < 8) throw new Error('the graphics card can\u2019t draw eight pictures at once');
  const kind = detail.fine && blends ? T.FloatType : T.HalfFloatType, plain = floats ? T.FloatType : T.HalfFloatType, near = { minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false };
  const flat = new T.Mesh(new T.PlaneGeometry(2, 2)), stage = new T.Scene(), eye = new T.Camera(); flat.frustumCulled = false; stage.add(flat);
  const pass = (material, target) => { const was = renderer.getRenderTarget(), auto = renderer.autoClear, due = renderer.shadowMap.needsUpdate; renderer.autoClear = false; renderer.shadowMap.needsUpdate = false; flat.material = material; renderer.setRenderTarget(target); renderer.render(stage, eye); renderer.setRenderTarget(was); renderer.autoClear = auto; renderer.shadowMap.needsUpdate = due; };
  const flatly = o => new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: JAR_FLAT_V, ...o }), over = { blending: T.CustomBlending, blendSrc: T.ConstantAlphaFactor, blendDst: T.OneMinusConstantAlphaFactor, blendEquation: T.AddEquation, transparent: true };   // (over: by this share (blendAlpha) onto what is there)

  // 1. Following the light. Each pass sends one ray from every spot, on to four more surfaces. What is kept: straight light (15 numbers, one is left out),
  // light thrown back (9 for its brightness, 4 each for its two colours).
  const rays = { bvh: { value: new MeshBVHUniformStruct() }, uColour: { value: new FloatVertexAttributeTexture() }, uPlace: { value: null }, uFace: { value: null }, uPass: { value: 0 } };
  const follow = flatly({ glslVersion: T.GLSL3, ...over, uniforms: rays, fragmentShader: `
precision highp isampler2D; precision highp usampler2D;
#define BVH_STACK_DEPTH 40
${BVHShaderGLSL.common_functions}
${BVHShaderGLSL.bvh_struct_definitions}
${BVHShaderGLSL.bvh_ray_functions}
${JAR_SH}
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; layout(location = 2) out vec4 o2; layout(location = 3) out vec4 o3;
layout(location = 4) out vec4 o4; layout(location = 5) out vec4 o5; layout(location = 6) out vec4 o6; layout(location = 7) out vec4 o7;
uniform BVH bvh; uniform sampler2D uColour, uPlace, uFace; uniform float uPass;
uint state;
float rnd(){ state = state * 747796405u + 2891336453u; uint w = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u; return float((w >> 22u) ^ w) / 4294967296.; }
vec3 spread(vec3 n, vec2 u){   // a way off a dull surface that faces n
  float s = n.z < 0. ? -1. : 1., a = -1. / (s + n.z), b = n.x * n.y * a, r = sqrt(u.x), t = 6.2831853 * u.y;
  return normalize(vec3(1. + s * n.x * n.x * a, s * b, -s * n.x) * r * cos(t) + vec3(b, s + n.y * n.y * a, -n.y) * r * sin(t) + n * sqrt(max(1. - u.x, 0.)));
}
void main(){
  ivec2 q = ivec2(gl_FragCoord.xy); vec4 at = texelFetch(uPlace, q, 0);
  o0 = o1 = o2 = o3 = o4 = o5 = o6 = o7 = vec4(0.); if (at.w <= 0.) return;
  state = uint(q.x) * 1973u + uint(q.y) * 9277u + 26699u; float own = rnd(), own2 = rnd(); state += uint(uPass) * 104729u; rnd();
  vec3 n = texelFetch(uFace, q, 0).xyz, from = at.xyz + n * .0025, kept = vec3(1.), way = spread(n, fract(vec2(own, own2) + uPass * vec2(.7548776662, .5698402910)));   // (the first rays are spread evenly)
  for (int k = 0; k < 5; k++) {
    uvec4 f; vec3 up, bary; float side, far;
    if (!bvhIntersectFirstHit(bvh, from, way, f, up, bary, side, far)) {
      float Y[16]; sh16(way, Y); float w = 3.14159265 * .92;   // (some stays in the glass)
      if (k == 0) { o0 = w * vec4(Y[0], Y[1], Y[2], Y[3]); o1 = w * vec4(Y[4], Y[5], Y[6], Y[7]); o2 = w * vec4(Y[8], Y[9], Y[10], Y[11]); o3 = w * vec4(Y[13], Y[14], Y[15], 0.); }
      else {
        kept *= w; float y = .25 * kept.r + .5 * kept.g + .25 * kept.b, o = .5 * (kept.r - kept.b), g = -.25 * kept.r + .5 * kept.g - .25 * kept.b;
        o3 = vec4(0., 0., 0., y * Y[8]); o4 = y * vec4(Y[0], Y[1], Y[2], Y[3]); o5 = y * vec4(Y[4], Y[5], Y[6], Y[7]); o6 = o * vec4(Y[0], Y[1], Y[2], Y[3]); o7 = g * vec4(Y[0], Y[1], Y[2], Y[3]);
      }
      return;
    }
    vec4 c = textureSampleBarycoord(uColour, bary, f.xyz);
    if (rnd() < c.a) { kept *= min(c.rgb * vec3(1.7, 1.6, .55) * .62, vec3(.85)) / max(c.a, .05); up = -up; } else kept *= c.rgb / (1. - c.a);   // (through a leaf light turns yellow-green)
    kept = min(kept, vec3(1.6)); from += way * far + up * .0012; way = spread(up, vec2(rnd(), rnd()));
    float go = min(max(kept.r, max(kept.g, kept.b)), 1.); if (rnd() > go) return; kept /= go;   // (one that carries little mostly ends here; those that go on count for more)
  }
}` });
  // (before the first ray is back: as if light came from everywhere its side of a surface faces, as far as it lies open)
  const guess = flatly({ glslVersion: T.GLSL3, uniforms: rays, fragmentShader: `
${JAR_SH}
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; layout(location = 2) out vec4 o2; layout(location = 3) out vec4 o3;
layout(location = 4) out vec4 o4; layout(location = 5) out vec4 o5; layout(location = 6) out vec4 o6; layout(location = 7) out vec4 o7;
uniform sampler2D uPlace, uFace;
void main(){
  ivec2 q = ivec2(gl_FragCoord.xy); vec4 at = texelFetch(uPlace, q, 0); o0 = o1 = o2 = o3 = o4 = o5 = o6 = o7 = vec4(0.); if (at.w <= 0.) return;
  float Y[16]; sh16(texelFetch(uFace, q, 0).xyz, Y); float a = .8 * at.w * 3.14159, b = a * .6667, c = a * .25;
  o0 = vec4(a * Y[0], b * Y[1], b * Y[2], b * Y[3]); o1 = c * vec4(Y[4], Y[5], Y[6], Y[7]); o2 = vec4(c * Y[8], 0., 0., 0.); o4 = .12 * vec4(a * Y[0], b * Y[1], b * Y[2], b * Y[3]);
}` });

  // 2. The light around: the room without the jar, as seen from seven places in it, and what it comes to in the sixteen directions.
  // The view outside counts more than it is seen (as in the Photo, web/jar/photo.js), and the room goes on behind the viewer.
  const LAYER = 5, L = room.lights, V = room.view.material, cubes = Array.from({ length: 7 }, (_, i) => new T.WebGLCubeRenderTarget(i ? 32 : detail.cube, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }));
  V.uniforms.uBoost = { value: 1 }; V.uniforms.uFilm = { value: 0 }; V.fragmentShader = 'uniform float uBoost, uFilm;\n' + JAR_UNFILM + V.fragmentShader.replace('gl_FragColor = vec4(col + uFlash * vec3(.55, .6, .8), 1.);', 'col = (col + uFlash * vec3(.55, .6, .8)) * uBoost; gl_FragColor = vec4(uFilm > 0. ? unfilm(col) / uFilm : col, 1.);'); V.needsUpdate = true;
  const behind = new T.Mesh(new T.SphereGeometry(20, 24, 16), new T.ShaderMaterial({ side: T.BackSide, uniforms: { uUp: { value: new T.Color() }, uLow: { value: new T.Color() }, uFront: { value: new T.Color() } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uUp, uLow, uFront; varying vec3 vD;
void main(){
  vec3 d = normalize(vD); float soft = smoothstep(.90, .985, dot(d, vec3(-.327, .524, .786))), z = max(d.z, .001), patch_ = d.z > .15 ? smoothstep(1.1, .6, abs(d.x / z + .9) / .35) * smoothstep(1.1, .6, abs(d.y / z - .62) / .3) : 0.;
  gl_FragColor = vec4(1.5 * (mix(uLow, uUp, .5 + .5 * d.y) * .8 + uFront * 2.2 * soft + uUp * 1.5 * patch_) + uFront * 4. * soft, 1.);
}` })); behind.layers.set(LAYER); room.scene.add(behind);
  const MID = JAR_LIGHT_MID, REACH = JAR_LIGHT_REACH, stands = [MID, ...[0, 1, 2].flatMap(c => [1, -1].map(s => MID.map((x, i) => x + (i === c ? s * REACH[c] : 0))))];
  const eyes = cubes.map((cube, i) => { const e = new T.CubeCamera(0.12, 60, cube); e.position.set(...stands[i]); e.layers.enable(LAYER); e.children.forEach(c => c.layers.enable(LAYER)); return e; });
  const around = new T.WebGLRenderTarget(16, 7, { ...near, type: plain });
  const look = flatly({ uniforms: { uCube: { value: null }, uLod: { value: 1 } }, fragmentShader: `
uniform samplerCube uCube; uniform float uLod; ${JAR_SH}
void main(){
  int want = int(gl_FragCoord.x); vec3 sum = vec3(0.); float all = 0.;
  for (int f = 0; f < 6; f++) for (int j = 0; j < 16; j++) for (int i = 0; i < 16; i++) {
    vec2 p = (vec2(i, j) + .5) / 8. - 1.; vec3 d = f == 0 ? vec3(1., p) : f == 1 ? vec3(-1., p) : f == 2 ? vec3(p.x, 1., p.y) : f == 3 ? vec3(p.x, -1., p.y) : f == 4 ? vec3(p, 1.) : vec3(p, -1.);
    float w = pow(dot(p, p) + 1., -1.5), Y[16]; d = normalize(d); sh16(d, Y); sum += min(textureLod(uCube, d, uLod).rgb, vec3(40.)) * Y[want] * w; all += w;
  }
  gl_FragColor = vec4(sum * 12.5663706 / all, 1.);
}` });
  let next = 0, asked = null, soon = 0;
  function lookAround(key) {   // one of the seven each frame, once something changed. key: tells what the light depends on
    if (key !== asked && next >= 7 && performance.now() > soon) { next = 0; soon = performance.now() + 250; }
    if (next >= 7) return false; if (next === 0) asked = key;
    const i = next++, hide = [room.vessel.whole, ...room.scene.children.filter(o => o.isMesh && o.material.isMeshBasicMaterial)], was = hide.map(o => o.visible), due = renderer.shadowMap.needsUpdate, map = renderer.toneMapping, target = renderer.getRenderTarget(); renderer.toneMapping = T.NoToneMapping;
    const B = behind.material.uniforms; B.uUp.value.copy(L.room.color).multiplyScalar(L.room.intensity / Math.PI); B.uLow.value.copy(L.room.groundColor).multiplyScalar(L.room.intensity / Math.PI); B.uFront.value.copy(L.front.color).multiplyScalar(L.front.intensity);
    hide.forEach(o => { o.visible = false; }); renderer.shadowMap.needsUpdate = i === 0; V.uniforms.uBoost.value = 10.5; eyes[i].update(renderer, room.scene); renderer.setRenderTarget(target); V.uniforms.uBoost.value = 1; hide.forEach((o, k) => { o.visible = was[k]; }); renderer.shadowMap.needsUpdate = due || i === 0; renderer.toneMapping = map;   // (the first is taken with new shadows, without the jar's: they are drawn again for the picture)
    look.uniforms.uCube.value = cubes[i].texture; look.uniforms.uLod.value = i ? 1 : Math.log2(detail.cube / 16);
    around.viewport.set(0, i, 16, 1); around.scissor.set(0, i, 16, 1); around.scissorTest = true; pass(look, around); return next >= 7;
  }

  // 3. The same in the jar's own frame, as it is turned now: in its middle, how it changes along x, y and z, and the sun, which only counts where it is thrown back.
  const turned = new T.WebGLRenderTarget(16, 5, { ...near, type: plain });
  const turnIt = flatly({ uniforms: { ...light, uAround: { value: around.texture }, uTurn: { value: 0 }, uLampIs: { value: new T.Color() }, uDeskIs: { value: new T.Color() } }, fragmentShader: `
uniform sampler2D uAround; uniform float uTurn; uniform vec3 uLampIs, uDeskIs; ${JAR_LIGHT(JAR_WINDOW)} ${JAR_SH}
vec3 row(int i, int c){ return texelFetch(uAround, ivec2(c, i), 0).rgb; }
vec3 lampAt(vec3 p, int c){ vec3 l = LAMP - p, d = DESK - p; float Y[16], D[16]; sh16(normalize(l), Y); sh16(normalize(d), D); return uLampIs * 1.63 / dot(l, l) * Y[c] + uDeskIs / dot(d, d) * D[c]; }   // (both lamps)
vec3 slope(int a, int c){ vec3 d = vec3(a == 0 ? ${REACH[0]} : 0., a == 1 ? ${REACH[1]} : 0., a == 2 ? ${REACH[2]} : 0.), m = vec3(${MID.map(x => x.toFixed(3)).join()}); return (row(1 + 2 * a, c) + lampAt(m + d, c) - row(2 + 2 * a, c) - lampAt(m - d, c)) / (2. * (d.x + d.y + d.z)); }
vec3 here(int r, int c){
  if (r == 0) return row(0, c) + lampAt(vec3(${MID.map(x => x.toFixed(3)).join()}), c);
  if (r == 2) return slope(1, c);
  if (r == 4) { float sum = 0.; for (int i = 0; i < 25; i++) sum += sunAt(vec3((float(i % 5) - 2.) * .14, .30, (float(i / 5) - 2.) * .14)); float Y[16]; sh16(uSunDir, Y); return uSunCol * (sum / 25.) * Y[c]; }
  vec3 x = slope(0, c), z = slope(2, c); float s = sin(uTurn), k = cos(uTurn); return r == 1 ? k * x - s * z : s * x + k * z;
}
void main(){
  int c = int(gl_FragCoord.x), r = int(gl_FragCoord.y), l = c < 1 ? 0 : c < 4 ? 1 : c < 9 ? 2 : 3, m = c - l * (l + 1), o = l * (l + 1) - m; vec3 a = here(r, c);
  if (m != 0) { float t = float(abs(m)) * uTurn, s = sin(t), k = cos(t); vec3 b = here(r, o); a = m > 0 ? a * k + b * s : a * k - b * s; }
  gl_FragColor = vec4(a, 1.);
}` });

  // 4. Both together: how much light reaches every spot now; a: how open it lies.
  const mix = { ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => ['u' + i, { value: null }])), uPlace: rays.uPlace, uTurned: { value: turned.texture } };
  const together = flatly({ ...over, uniforms: mix, fragmentShader: `
uniform sampler2D u0, u1, u2, u3, u4, u5, u6, u7, uPlace, uTurned;
void main(){
  ivec2 q = ivec2(gl_FragCoord.xy); vec4 at = texelFetch(uPlace, q, 0); if (at.w <= 0.) { gl_FragColor = vec4(0.); return; }
  vec4 a = texelFetch(u0, q, 0), b = texelFetch(u1, q, 0), c = texelFetch(u2, q, 0), d = texelFetch(u3, q, 0), e = texelFetch(u4, q, 0), f = texelFetch(u5, q, 0), g = texelFetch(u6, q, 0), h = texelFetch(u7, q, 0);
  float s[16] = float[16](a.x, a.y, a.z, a.w, b.x, b.y, b.z, b.w, c.x, c.y, c.z, c.w, 0., d.x, d.y, d.z), t[9] = float[9](e.x, e.y, e.z, e.w, f.x, f.y, f.z, f.w, d.w);
  vec3 p = at.xyz * ${JAR_SIZE.toFixed(3)} - vec3(${MID.map(x => x.toFixed(3)).join()}), sum = vec3(0.), tint = vec3(1.) + (vec3(g.x, 0., -g.x) + vec3(-h.x, h.x, -h.x)) / max(e.x, 1e-5);
  for (int i = 0; i < 16; i++) {
    vec3 l = texelFetch(uTurned, ivec2(i, 0), 0).rgb + p.x * texelFetch(uTurned, ivec2(i, 1), 0).rgb + p.y * texelFetch(uTurned, ivec2(i, 2), 0).rgb + p.z * texelFetch(uTurned, ivec2(i, 3), 0).rgb;
    if (i > 8) l *= .8;   // (or it would ring)
    sum += l * s[i];
    if (i < 9) { float y = t[i]; vec3 back = i < 4 ? vec3(y) + vec3(g[i], 0., -g[i]) + vec3(-h[i], h[i], -h[i]) : y * tint; sum += (l + texelFetch(uTurned, ivec2(i, 4), 0).rgb) * back; }
  }
  gl_FragColor = vec4(max(sum, vec3(.0004)), a.x / .8862);
}` });


  // Plants that were built anew where they lie: each spot takes over the light of the nearest one before, so that nothing is seen of it.
  const take = flatly({ glslVersion: T.GLSL3, uniforms: { ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => ['u' + i, { value: null }])), uFrom: { value: null } }, fragmentShader: `
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; layout(location = 2) out vec4 o2; layout(location = 3) out vec4 o3;
layout(location = 4) out vec4 o4; layout(location = 5) out vec4 o5; layout(location = 6) out vec4 o6; layout(location = 7) out vec4 o7;
uniform sampler2D u0, u1, u2, u3, u4, u5, u6, u7, uFrom;
void main(){
  vec4 f = texelFetch(uFrom, ivec2(gl_FragCoord.xy), 0); if (f.x < 0.) discard; ivec2 q = ivec2(f.xy);
  o0 = texelFetch(u0, q, 0); o1 = texelFetch(u1, q, 0); o2 = texelFetch(u2, q, 0); o3 = texelFetch(u3, q, 0); o4 = texelFetch(u4, q, 0); o5 = texelFetch(u5, q, 0); o6 = texelFetch(u6, q, 0); o7 = texelFetch(u7, q, 0);
}` });

  let store = null, glow = null, tree = null, shape = null, places = null, seen = 0, kept = 0, sent = 0, begun = 0, rows = 6, y = 0, fresh = false, was = '', gentle = 0;
  const share = () => Math.min(1, 2 / (seen + kept + 1));   // (how much the next pass counts: what was known before fades with the square of how many came since)
  const it = {
    uniforms: room.seen, get passes() { return seen; }, get rate() { return rows; }, get done() { return seen >= JAR_LIGHT_GOAL; }, get least() { return rows <= JAR_FEW; }, get known() { return most < Infinity || seen >= JAR_LIGHT_GOAL; }, gently() { rows = Math.min(rows, 120); }, first: true, took: 0, built: 0,   // rate: how many rows of spots send a ray with each picture; least: there is hardly time for any (web/jar/picture.js then draws fewer points); known: whether it has been found out how many are too many; gently: starts again with few; first: the light of new plants isn't done yet; took: how long the light took for the plants as they stand, built: the tree (milliseconds)
    // New plants. map: makeJarSpots, solid: makeJarSolid, both filled in; before: the map until now, if they are the same plants, only built anew. In steps, and with the last one all at once: until then the light is that of the old ones
    *plant(map, solid, before = null) {
      const grown = yield* growJarTree(solid.position, solid.index), W = map.width, H = map.height; yield; const from = before && store ? yield* jarNearest(map, before) : null; yield; begun = performance.now(); y = 0; rows = Math.min(rows, 10);
      const old = from && store; if (old) store = null; for (const o of [store, glow, shape, ...(places || [])]) if (o) o.dispose();
      shape = new T.BufferGeometry(); shape.setAttribute('position', new T.BufferAttribute(solid.position, 3)); shape.setAttribute('color', new T.BufferAttribute(solid.color, 4)); shape.setIndex(new T.BufferAttribute(solid.index, 1));
      tree = MeshBVH.deserialize(grown, shape); rays.bvh.value.updateFrom(tree); rays.uColour.value.updateFrom(shape.attributes.color); it.built = performance.now() - begun;
      places = [map.place, map.face].map(d => { const t = new T.DataTexture(d, W, H, T.RGBAFormat, T.FloatType); t.needsUpdate = true; return t; }); [rays.uPlace.value, rays.uFace.value] = places;
      store = new T.WebGLRenderTarget(W, H, { ...near, count: 8, type: kind }); store.textures.forEach((t, i) => { mix['u' + i].value = t; }); pass(guess, store);
      if (old) { const t = new T.DataTexture(from, W, H, T.RGBAFormat, T.FloatType), U = take.uniforms; t.needsUpdate = true; U.uFrom.value = t; old.textures.forEach((x, i) => { U['u' + i].value = x; }); pass(take, store); t.dispose(); old.dispose(); }
      kept = old ? Math.min(JAR_LIGHT_KEPT, seen + kept) : 3; seen = 0; fresh = true; was = ''; it.first = !old || it.first;
      glow = new T.WebGLRenderTarget(W, H, { depthBuffer: false, type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); it.uniforms.uGlow.value = glow.texture; it.uniforms.uSpots.value.set(W, H); gentle = 0;
    },
    // The same things, somewhere else (the arrays of map and solid have been filled in anew). far: some of them far from where they were
    // (then the tree that finds what a ray meets is grown anew: an old one, only stretched, would take a ray many times as long).
    // (In steps, too: the arrays are to stay as they are until the last one.)
    *moved(far) { const t = performance.now(); if (far) { const grown = yield* growJarTree(shape.attributes.position.array, shape.index.array); yield; tree = MeshBVH.deserialize(grown, shape); } else tree.refit(); yield; it.built = performance.now() - t; rows = Math.min(rows, 10); rays.bvh.value.updateFrom(tree); rays.uColour.value.updateFrom(shape.attributes.color); for (const t of places) t.needsUpdate = true; kept = Math.min(JAR_LIGHT_KEPT, seen + kept); seen = 0; y = 0; begun = t; },
    // Before each picture. key: what the light around depends on; turn: how the jar stands
    update(key, turn) {
      if (!store) return;
      it.uniforms.uLampIs.value.copy(L.lamp.color).multiplyScalar(L.lamp.intensity); send();   // (uDeskIs: room.js)
      const now = performance.now(); if (lookAround(key)) { fresh = true; if (was) gentle = now + 500; } const k = [turn.toFixed(4), next, L.desk.intensity.toFixed(2), it.uniforms.uDeskIs.value.r.toFixed(2)].join(); if (!fresh && k === was && now > gentle) return;
      const first = !was; was = k; turnIt.uniforms.uTurn.value = turn; turnIt.uniforms.uLampIs.value.copy(it.uniforms.uLampIs.value); turnIt.uniforms.uDeskIs.value.copy(it.uniforms.uDeskIs.value); pass(turnIt, turned); together.blendAlpha = first || now > gentle ? 1 : 0.16; pass(together, glow); fresh = false;
    },
  };
  it.uniforms.uCube.value = cubes[0].texture; it.uniforms.uAround.value = around.texture;
  // Sends rays with every picture, as many as the card has time for beside it: more and more until a picture comes late, then fewer. How many were too
  // many is remembered for a while, and tried again with care, so that hardly a picture is late.
  let slips = 0, most = Infinity, held = 0, wait = 5000;
  function send() {
    const now = performance.now(), H = store.height; if (seen >= JAR_LIGHT_GOAL) { slips = pace.slips; return; }
    if (pace.slips !== slips) { slips = pace.slips; if (now - held > 120) { wait = Math.abs(rows / most - 1) < 0.25 ? Math.min(wait * 2, 20000) : 5000; most = rows > JAR_FEW ? rows : Infinity; held = now; rows = Math.max(3, rows * 0.6); } }   // (so few rays were not to blame)
    else if (now - held > 250) { if (rows > most * 1.25) most = Infinity; const near = rows > most * 0.8; if (!near || now - held > wait) rows = Math.min(detail.easy ? H / 4 : 8 * H, near ? rows * 1.003 : Math.max(rows, Math.min(rows * 1.08 + 1, now - held > wait ? Infinity : most * 0.8))); }
    follow.blendAlpha = share(); store.scissorTest = true;
    for (let left = Math.round(rows); left > 0 && seen < JAR_LIGHT_GOAL;) {
      const h = Math.min(left, H - y); store.scissor.set(0, y, store.width, h); pass(follow, store); left -= h; y += h;
      if (y >= H) { y = 0; seen++; sent++; rays.uPass.value = sent; follow.blendAlpha = share(); fresh = true; if (seen === JAR_LIGHT_GOAL) { it.took = now - begun; it.first = false; } }
    }
    store.scissorTest = false;
  }
  return it;
}

// Without a graphics card that can do all that: the same light everywhere, only brighter toward the window. Its uniforms are the same.
function makeJarDimGlow(T, light, room) {
  const one = (w, h, type, d) => { const t = new T.DataTexture(d, w, h, T.RGBAFormat, type); t.needsUpdate = true; return t; }, around = new Float32Array(4 * 16 * 7), glow = new Float32Array([0.5, 0.5, 0.5, 0.7]), A = one(16, 7, T.FloatType, around), G = one(1, 1, T.FloatType, glow);
  const cube = new T.CubeTexture(Array.from({ length: 6 }, () => { const c = document.createElement('canvas'); c.width = c.height = 2; const g = c.getContext('2d'); g.fillStyle = '#777'; g.fillRect(0, 0, 2, 2); return c; })); cube.needsUpdate = true;
  const { lights } = room, U = room.seen; U.uGlow.value = G; U.uCube.value = cube; U.uAround.value = A;
  const it = { uniforms: U, passes: 0, done: true, least: false, known: true, gently() {}, first: false, took: 0, built: 0, *plant() {}, *moved() {},
    update() {
      it.uniforms.uLampIs.value.copy(lights.lamp.color).multiplyScalar(lights.lamp.intensity); const d = light.uDeskCol.value, s = light.uSkyCol.value, r = light.uRoomUp.value, l = light.uLampCol.value;
      ['r', 'g', 'b'].forEach((c, i) => { glow[i] = 0.55 * s[c] + 0.8 * r[c] + 0.35 * (l[c] + d[c]); around[4 * 2 + i] = 0.6 * s[c] + 0.5 * r[c]; around[4 * 3 + i] = -0.8 * s[c]; }); A.needsUpdate = G.needsUpdate = true;
    } };
  return it;
}
