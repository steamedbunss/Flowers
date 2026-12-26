// How everything in the jar is lit, in three.js (T): the light stored for each spot (web/jar/light.js), the sun, which comes straight and
// is asked for at every pixel, and what a surface mirrors. The leaves (web/jar/leaves.js) and the ground (web/jar/ground.js) use it.

// The sun's shade: what the jar's leaves look like from the sun, as a picture of how far away they are. Asked at many points around a place, that shade is soft.
const JAR_SHADE = `
uniform highp sampler2DShadow uSunMap; uniform mat4 uSunM; uniform float uShades;   // uShades: whether there is one, and how soft its edges are
float sunShade(vec3 p){
  if (uShades < .5) return 1.;
  vec3 q = (uSunM * vec4(p, 1.)).xyz; float sum = 0.; if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return 1.;
  for (int i = 0; i < JAR_TAPS; i++) {
    float half_ = float(JAR_TAPS) * .5, k = float(i), a = k * 2.39996, r = k < half_ ? .0020 * sqrt((k + .5) / half_) : mix(.0020, .0040, sqrt((k - half_ + .5) / half_));
    sum += texture(uSunMap, vec3(q.xy + uShades * r * vec2(cos(a), sin(a)), q.z - .0025 - uShades * r * .22));
  }
  return sum / float(JAR_TAPS);
}
float sunHere(vec3 p){ if (uSunCol.x <= .01) return 0.; float s = sunAt(p); return s > .001 ? s * sunShade(p) : 0.; }`;   // (after JAR_LIGHT. The leaves' shade is not asked for where the blinds keep the sun out)

// How the plants bend while the jar is turned: outward by its speed (uSwing.x), and back or on along the turn as that changes (uSwing.y); and to the side it is shaken to (uSwing.zw).
const JAR_SWAY = `
uniform vec4 uSwing; uniform float uGive, uGround;   // uGround: how high the soil lies, in the middle
vec3 sway(vec3 q){   // how far what grows at q is moved
  float h = max(q.y - uGround - .025, 0.); vec2 d = (uSwing.x * q.xz + uSwing.y * vec2(q.z, -q.x) + uSwing.zw) * uGive * pow(h, 1.3); float l = length(d); d /= 1. + l / .17; l = length(d);
  vec2 to = q.xz + d; float r = length(to), most = max(.742, length(q.xz)); if (r > most) to *= most / r;
  return vec3(to.x - q.x, -.5 * l * l / max(h, .06), to.y - q.z);
}`;
const JAR_LIT_UP = `uniform vec2 uHi; uniform float uPart; float litUp(){ return uHi.y > 0. ? mix(1., abs(uHi.x - uPart) < .5 ? 1.3 : .3, uHi.y) : 1.; }`;   // (uHi: the part that is lit up, and how much)

// For a vertex shader: where a corner is, and where most of the light there comes from (vMain).
const JAR_LAY = `
uniform sampler2D uAround; uniform vec2 uSpots; uniform vec3 uLampIs, uDeskIs; varying vec3 vP, vN, vMain;
vec4 lay(vec3 p, vec3 n){   // p, n: in the jar's own frame
  vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * n); vec3 k = vec3(.3, .55, .15), l = vec3(-1.9, 2.6, 1.5) - vP, d = vec3(${JAR_DESK.map(x => x.toFixed(3)).join()}) - vP;
  vMain = vec3(dot(texelFetch(uAround, ivec2(1, 0), 0).rgb, k), dot(texelFetch(uAround, ivec2(2, 0), 0).rgb, k), dot(texelFetch(uAround, ivec2(3, 0), 0).rgb, k)) + .49 * (dot(uLampIs, k) * 1.63 * normalize(l) / dot(l, l) + dot(uDeskIs, k) * normalize(d) / dot(d, d));
  return projectionMatrix * viewMatrix * w;
}`;
// For a fragment shader.
const JAR_SURFACE = W => `
${JAR_LIGHT(W)}
${JAR_SHADE}
${JAR_LIT_UP}
uniform sampler2D uGlow; uniform samplerCube uCube; uniform vec3 uLampIs, uDeskIs; varying vec3 vP, vN, vMain;
// (All cosines are kept within 0 and 1: rounded, they can lie a little outside, and a power of less than nothing is no number, which the lens then spreads as a white disc.)
float leans(vec3 n){ return .30 + .70 * pow(max(.5 + .5 * dot(n, normalize(vMain + vec3(0., 1e-4, 0.))), 0.), 1.5); }   // how much light a dull surface that faces n gets, by where most of it comes from
float glare(vec3 n, vec3 v, vec3 l, float rough, float f0){
  vec3 h = normalize(v + l); float a = rough * rough, a2 = a * a, nh = clamp(dot(n, h), 0., 1.), nl = clamp(dot(n, l), 0., 1.), nv = clamp(dot(n, v), .05, 1.), vh = clamp(dot(v, h), 0., 1.), d = nh * nh * (a2 - 1.) + 1., k = a * .5;
  return a2 / (3.14159 * d * d) * (f0 + (1. - f0) * pow(1. - vh, 5.)) * .25 / ((nl * (1. - k) + k) * (nv * (1. - k) + k)) * nl;
}
vec3 shine(vec3 n, vec3 v, float rough, float f0, float open, float sunny){   // what its surface mirrors: the room, blurred; the sun; the lamps. open: how open it lies
  vec3 r = reflect(-v, n), l = LAMP - vP; float nv = clamp(dot(n, v), 0., 1.), f = f0 + (max(1. - rough, f0) - f0) * pow(1. - nv, 5.), wide = log2(float(textureSize(uCube, 0).x)) - .5;
  vec3 c = textureLod(uCube, r, wide * sqrt(rough) * (1.7 - .7 * sqrt(rough))).rgb * f * clamp(open * 1.25 - .10, 0., 1.);
  if (sunny > 0.) c += uSunCol * sunny * glare(n, v, uSunDir, max(rough, .08), f0);
  if (uDeskIs.x > .001) { vec3 d = DESK - vP; c += uDeskIs / dot(d, d) * open * glare(n, v, normalize(d), max(rough, .12), f0); }
  return c + uLampIs * 1.63 / dot(l, l) * open * glare(n, v, normalize(l), max(rough, .10), f0);
}
vec3 seen_(vec3 n, vec3 v){ return dot(n, v) < .02 ? normalize(n + v * (.02 - dot(n, v))) : n; }`;   // (never quite turned away from the eye)
const JAR_SHOW = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;

// How a plant's leaves turn when it does badly, the same for all: thirsty: duller; too wet: yellow; harmed: brown, from
// the leaves' rims and those that turn first.
const JAR_LEAF_ILL = `
uniform vec4 uHow; uniform float uYellow, uYellows; uniform vec3 uBrown, uDry;   // uHow: x grown, y how far it hangs, z the share that is brown, w cut off
float brownAt(float turn, float fresh){ float b = uHow.z * 1.25 - .8 * min(turn, .9); return fresh < -.5 ? max(b, -1. - fresh) : b; }   // (fresh below 0: it has broken off and lies there, browner by the day: web/jar/tumble.js)
float yellowAt(float turn){ return .85 * uYellow * uYellows * smoothstep(0., .45, 1.15 * uYellow - .75 * turn); }
vec3 yellowed(vec3 c){ return vec3(.50, .45, .10) * (.30 + 3.0 * dot(c, vec3(.3, .55, .15))); }
vec3 dried(vec3 c, float limp){ return mix(c, uDry.x > 0. ? uDry : vec3(dot(c, vec3(.3, .55, .15))) * vec3(1.05, 1., .72), limp * (uDry.x > 0. ? .6 : .35)); }`;

// The picture of the leaves as the sun sees them. What casts shade is put on a layer of its own.
function makeJarShade(T, size, taps) {
  const LAYER = 3, k = JAR_SIZE, box = 0.98 * k, large = 1.18 * k,   // (large: for the tanks, whose corners reach further out. What has spread over the table reaches further still)
        plain = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide }), middle = new T.Vector3(0, 0.78 * k, 0), unit = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const target = new T.WebGLRenderTarget(size, size, { depthTexture: new T.DepthTexture(size, size, T.UnsignedIntType) }), d = target.depthTexture, camera = new T.OrthographicCamera(-box, box, box, -box, 0.1 * k, 4 * k), matrix = new T.Matrix4();
  d.compareFunction = T.LessEqualCompare; d.magFilter = d.minFilter = T.LinearFilter; camera.layers.set(LAYER);
  const uniforms = { uSunMap: { value: d }, uSunM: { value: matrix }, uShades: { value: 0 } }, high = new T.Vector3(0, 1, 0.2).normalize(); let was = '', made = false;
  return { uniforms, defines: { JAR_TAPS: taps }, LAYER,
           update(renderer, scene, sun, key, soft = 1) {  // sun: the way to it (or to the lamp on the table), or null without; key: tells whether anything moved; soft: how soft the shade's edges are
             key += sun ? sun.toArray().map(x => x.toFixed(3)).join() : ''; if (key === was) return; was = key; uniforms.uShades.value = sun ? soft : 0;
             { const to = JAR_SHAPE.SPREAD ? (JAR_SHAPE.SPREAD + 0.04) * k : JAR_SHAPE.FLAT ? large : box; if (camera.right !== to) { camera.left = camera.bottom = -to; camera.right = camera.top = to; camera.updateProjectionMatrix(); } }
             if (!sun && made) return; made = true;   // (it is drawn once, sun or not: without a picture there, the graphics card draws no leaves at all)
             const due = renderer.shadowMap.needsUpdate, before = renderer.getRenderTarget(), over = scene.overrideMaterial; renderer.shadowMap.needsUpdate = false; scene.overrideMaterial = plain;
             camera.position.copy(middle).addScaledVector(sun || high, 2 * k); camera.lookAt(middle); camera.updateMatrixWorld(); renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera);
             matrix.multiplyMatrices(unit, camera.projectionMatrix).multiply(camera.matrixWorldInverse);
             scene.overrideMaterial = over; renderer.setRenderTarget(before); renderer.shadowMap.needsUpdate = due;
           } };
}
