// The jar itself, in three.js (T): glass, cork and mold; its ground is in web/jar/ground.js, its plants are in web/jar/leaves.js, the
// water on its glass in web/jar/fog.js, a tank's flat glass in web/jar/panes.js. The room sets it down on its table and the visitor turns it. The glass isn't three.js's (that blurs what is behind it):
// what it reflects and bends is worked out from the room's shape.

// The light in the room, for what three.js doesn't light itself (LAMP: the one in the room in the evening, DESK: the one on the table). Its uniforms are shared and set by room.js.
const JAR_LIGHT = W => `
uniform vec3 uSunDir, uSunCol, uSkyCol, uRoomUp, uRoomLow, uFrontCol, uLampCol, uDeskCol, uViewCol, uWallCol, uWallLit;
uniform float uTilt, uStep, uFirst, uRail, uBlinds, uGap, uPale, uByDesk;
const float WALL_Z = ${JAR_WALL.toFixed(3)}, HALF_W = ${(W.w / 2).toFixed(3)}, LOW = ${W.y0.toFixed(3)}, HIGH = ${W.y1.toFixed(3)};
const vec3 LAMP = vec3(-1.9, 2.6, 1.5), DESK = vec3(${JAR_DESK.map(x => x.toFixed(3)).join()}), FRONT = vec3(-.327, .524, .786);
// Direct sun at p: back along its way to the window; is there a slat, a bar or the wall?
float sunAt(vec3 p){
  if (uByDesk > .5) { vec3 d = DESK - p; return ${jarDeskFar.toFixed(3)} / dot(d, d); }   // (without sun its place is taken by the lamp on the table: web/jar/room.js; more light nearer to it)
  if (uSunDir.z > -.02) return 0.;
  float t = (WALL_Z - .03 - p.z) / uSunDir.z; vec3 q = p + uSunDir * t;
  float soft = .004 + .0035 * t;
  float open = smoothstep(-soft, soft, HALF_W - .07 - abs(q.x)) * smoothstep(-soft, soft, q.y - LOW - .07) * smoothstep(-soft, soft, HIGH - .07 - q.y);
  vec3 b = q - uSunDir * .17 / uSunDir.z;
  open *= smoothstep(.03 - soft, .03 + soft, abs(b.x)) * smoothstep(.022 - soft, .022 + soft, abs(b.y - ${((W.y0 + W.y1) / 2 + 0.12).toFixed(3)}));
  if (uBlinds > .5 && q.y > uRail) {
    float hide = ${(0.054).toFixed(3)} * abs(sin(uTilt) - cos(uTilt) * uSunDir.y / uSunDir.z), u = (uFirst - q.y) / uStep;
    float off = abs(fract(u + .5) - .5) * uStep;
    open *= hide * 2. > uStep ? 0. : smoothstep(hide - soft, hide + soft, off);
  }
  return open;
}
`;
// What lies which way from the jar, for what its glass and its drops reflect and bend (after JAR_LIGHT).
const JAR_AROUND = `
float box(vec2 p, vec2 c, vec2 half_, float e){ vec2 d = smoothstep(half_ + e, half_ - e, abs(p - c)); return d.x * d.y; }
vec3 around(vec3 p, vec3 r){   // what lies that way: the window, the wall, the table, or the dim room with a soft bright patch
  vec3 c;
  if (r.z < -.02) {
    vec3 q = p + r * (WALL_Z - p.z) / r.z;
    float in_ = box(q.xy, vec2(0., (LOW + HIGH) * .5), vec2(HALF_W, (HIGH - LOW) * .5), .05);
    c = mix(uWallCol, (uViewCol * uGap + uWallLit * (1. - uGap)) * (1. - .5 * box(q.xy, vec2(0.), vec2(.04, 9.), .02)), in_);
  } else {
    vec3 q = p + r * (4.5 - p.z) / max(r.z, .02);
    c = uWallCol * .7 + uRoomUp * mix(.6, .5, uPale) * (.08 + .92 * smoothstep(.02, .2, uViewCol.g)) * box(q.xy, vec2(-2.6, 3.4), vec2(1.0, 1.6), .7);
  }
  if (r.y < 0.) { vec3 q = p + r * (-p.y / r.y); c = mix(c, uWallCol * vec3(1.5, 1.1, .75) + uSkyCol * vec3(.10, .075, .05), box(q.xz, vec2(0.), vec2(${(JAR_TABLE.w / 2).toFixed(2)}, ${(JAR_TABLE.d / 2).toFixed(2)}), .06)); }
  vec3 l = normalize(LAMP - p);
  return c + uLampCol * .9 * pow(max(dot(r, l), 0.), 420.);
}`;
// The same from the picture of the room (web/jar/light.js), which knows the table's planks, the blinds and the stripes of sun: looked up as if it were taken from p.
const JAR_AROUND_SEEN = `
uniform samplerCube uCube;
vec3 room_(vec3 p, vec3 r, float wide){
  vec3 at = vec3(0., .36, 0.), d = r; float back = smoothstep(0., .25, r.z); if (r.y < 0.) { float t = -p.y / r.y; vec3 q = p + r * t; if (abs(q.x) < 3.1 && abs(q.z) < .95) { d = q - at; back = 0.; } } if (r.z < -.02) { float t = (WALL_Z - p.z) / r.z; vec3 q = p + r * t; if (q.y > 0. || r.y >= 0.) d = q - at; }
  if (textureSize(uCube, 0).x < 8) back = 1.;   // (without that picture, and behind the viewer: by the room's shape)
  return mix(min(textureLod(uCube, d, wide).rgb, vec3(3.)), around(p, r), back);
}`;
const JAR_WALL_THICK = 0.020, JAR_GLASS_LOOK = { ior: 1.52, tint: [0.62, 0.86, 0.76], reach: 0.55 };   // soda-lime glass, 5 mm thick; what is left of white light after so much of it (in the jar's lengths)
const JAR_PART_OF = [0, 1, 2, 3, 4, 5, 6, 3, 4, 0, 8];   // the label each of JAR_PLANTS belongs to (web/jar/words.js PARTS)
// The mold's threads, as lines as thin as the screen can show (makeJarMold, web/jar/plants.js).
const JAR_MOLD_V = W => `
attribute vec3 base, face; attribute vec2 look;   // look: when it comes, and how far along its thread it is
uniform float uGrown; uniform vec2 uHi, uSpots, uTopR; uniform sampler2D uGlow; uniform vec3 uTopAt; varying vec4 vCol;   // uTopAt, uTopR: where the soil's light is stored (web/jar/ground.js), and how far it reaches to the sides, and to front and back; uHi: the part lit up (JAR_PART_OF), and how much
${JAR_LIGHT(W)}
vec3 lightAt(vec2 p){ return textureLod(uGlow, (uTopAt.xy + .5 + (uTopAt.z - 1.) * clamp((p + uTopR) / (2. * uTopR), 0., 1.)) / uSpots, 0.).rgb; }
void main(){
  float open = smoothstep(look.x, look.x + .15, uGrown);
  if (open <= .001) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 P = (modelMatrix * vec4(mix(base, position, open), 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.);
  vec3 l = lightAt(base.xz); for (int i = 0; i < 6; i++) l = max(l, .8 * lightAt(base.xz + .07 * vec2(cos(float(i) * 1.0472), sin(float(i) * 1.0472))));   // (it may stand on moss, under which the soil is dark)
  vec3 c = vec3(.78, .80, .76); l *= c * (.62 + .38 * look.y); if (uSunCol.x > .01) l += uSunCol * sunAt(P) * c * .45;
  vCol = vec4(l * .3183 * (uHi.y > 0. ? mix(1., uHi.x > 7.5 ? 1.3 : .3, uHi.y) : 1.), open * mix(.72, .38, look.y));
}`;
const JAR_MOLD_F = `
varying vec4 vCol;
void main(){
  gl_FragColor = vCol;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const JAR_GLASS_V = `varying vec3 vP, vN, vQ, vO;   // vP: in the room; vQ: in the jar's own frame; vO: as in the room, but from the jar's middle, which isn't the table's while it is shaken
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vO = vP - vec3(modelMatrix[3].x, 0., modelMatrix[3].z); vQ = position; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
// How the glass is made: 5 mm thick, a thicker bottom, and not quite even, as blown and pressed jars are. How long the way through it is
// decides its colour: a thin wall looks clear, its edges and its bottom green, from the traces of iron in it.
const JAR_WALLS = `
const float THICK = ${JAR_WALL_THICK.toFixed(3)}, FLOOR_Y = ${JAR_SHAPE.FLOOR.toFixed(3)};
vec3 uneven(vec3 n, vec3 q){   // q: the place, in the jar's own frame
  float a = atan(q.z, q.x), y = q.y; vec3 out_ = normalize(vec3(q.x, 0., q.z)), side = vec3(-out_.z, 0., out_.x);
  float s = cos(3. * a + 2.1 * y) * .5 + .6 * cos(7. * a - 5. * y + 1.) + .5 * cos(13. * a + 17. * y), h = .5 * cos(9. * y + 2. * a) + .6 * cos(23. * y - 3. * a + 2.);
  return normalize(n + (side * s + vec3(0., h, 0.)) * .0075);
}
float through(float c, vec3 q){   // how much glass a look at it passes, one wall; c: how squarely it is met
  float R = max(length(q.xz), .2), s2 = 1. - c * c, in_ = 1. - THICK / R, wall = R * (c - sqrt(max(in_ * in_ - s2, 0.)));
  return max(wall, THICK) + 1.6 * R * c * smoothstep(FLOOR_Y + .012, FLOOR_Y - .012, q.y);
}`;
// What the smooth glass mirrors: as around, but sharp, with the blinds' slats and the panes of the window behind the viewer.
const JAR_MIRROR = `
vec3 mirrored(vec3 p, vec3 r){
  vec3 c = room_(p, r, 1.);
  if (r.z < -.02) {
    vec3 q = p + r * (WALL_Z - p.z) / r.z; float w = fwidth(q.y) + .002, in_ = box(q.xy, vec2(0., (LOW + HIGH) * .5), vec2(HALF_W, (HIGH - LOW) * .5), .012 + w);
    float hide = .054 * abs(sin(uTilt) - cos(uTilt) * r.y / r.z), off = abs(fract((uFirst - q.y) / uStep + .5) - .5) * uStep, open = uBlinds > .5 && q.y > uRail ? hide * 2. > uStep ? 0. : mix(smoothstep(hide - w, hide + w, off), 1. - 2. * hide / uStep, smoothstep(.35, .9, w / uStep)) : 1.;
    open *= smoothstep(.022, .022 + w, abs(q.x));
    return mix(c, mix(uWallLit * .9, uViewCol * (.85 + .35 * smoothstep(LOW, HIGH, q.y)), open), in_);
  }
  vec3 q = p + r * (4.5 - p.z) / max(r.z, .02); vec2 d = q.xy - vec2(-2.6, 3.4); float w = length(fwidth(d)) + .03;
  float pane = box(q.xy, vec2(-2.6, 3.4), vec2(1.0, 1.6), w) * smoothstep(.05, .05 + w, abs(d.x)) * smoothstep(.04, .04 + w, abs(abs(d.y) - .55)), soft = box(q.xy, vec2(-2.6, 3.4), vec2(1.0, 1.6), .7);
  return c + uRoomUp * mix(.6, .5, uPale) * (1.25 * pane - soft) * step(0., r.z) * smoothstep(.02, .2, uViewCol.g);   // (at night there is only the lamp's glow)
}`;
// Most of a look at the wall goes straight through it, and a little is mirrored, more the flatter it meets the glass. Close to the jar's outline it no longer
// gets out on the inner side: it is thrown back within the wall and comes out toward the room. That is the narrow band along
// a jar's edge which shows not what is in it but what stands around it, dark and bright.
// uRim: how high its rim is; 0 for a lid of glass, which is all as thick as the rim. uFades: 1: the mirrored window fades into the wall under it (on a bottle's long slope its sharp end looks like a step in the glass)
const JAR_GLASS_F = W => `
varying vec3 vP, vN, vQ, vO; uniform float uInside, uRim, uFades;
${JAR_LIGHT(W)}
${JAR_AROUND}
${JAR_AROUND_SEEN}
${JAR_WALLS}
${JAR_MIRROR}
const float N = ${JAR_GLASS_LOOK.ior.toFixed(3)};
vec3 faded(vec3 p, vec3 r, vec3 c){
  if (uFades < .5 || r.z > -.02) return c; vec3 q = p + r * (WALL_Z - p.z) / r.z; float k = smoothstep(LOW - .45, LOW + 1.1, q.y);
  return k <= 0. || k >= 1. ? c : mix(room_(p, normalize(vec3(q.x, LOW - .6, WALL_Z) - p), 3.), c, k);
}
float mirrors(float c, float n){ float g = n * n - 1. + c * c; if (g <= 0.) return 1.; g = sqrt(g); float a = (g - c) / (g + c), b = (c * (g + c) - 1.) / (c * (g - c) + 1.); return .5 * a * a * (1. + b * b); }   // how much is mirrored that meets it at c (its cosine); n: from here into what is beyond
vec3 greened(float far){ return pow(vec3(${JAR_GLASS_LOOK.tint.join(', ')}), vec3(min(far, 1.6) / ${JAR_GLASS_LOOK.reach.toFixed(2)})); }
void main(){
  vec3 v = normalize(cameraPosition - vP), n = normalize(vN); if (dot(n, v) < 0.) n = -n;
  float c = clamp(dot(n, v), 0., 1.), f = mirrors(c, N) * (uInside > .5 ? .45 : 1.), band = 0., foot = 0.; vec3 m = uneven(n, vQ), off = faded(vP, reflect(-v, m), mirrored(vP, reflect(-v, m))), within = vec3(0.);   // (its waves show in what it mirrors)
#ifdef NEAR
  if (vQ.y > FLOOR_Y && vQ.y < uRim - .01) {   // into the wall, to its inner side, back, and out
    vec3 d = refract(-v, m, 1. / N); float Ro = length(vO.xz), Ri = Ro - THICK * ${JAR_SIZE.toFixed(3)}, A = max(dot(d.xz, d.xz), 1e-5), B = dot(vO.xz, d.xz), D = B * B - A * (Ro * Ro - Ri * Ri), far = -2. * B / A; vec3 h = vO, e = d; band = 1.;
    if (D > 0.) {
      float t = (-B - sqrt(D)) / A; h = vO + d * t; vec3 ni = normalize(vec3(normalize(h.xz) * sqrt(max(1. - n.y * n.y, .02)), n.y).xzy); band = mirrors(clamp(dot(-d, ni), 0., 1.), 1. / N); e = reflect(d, ni);
      float A2 = max(dot(e.xz, e.xz), 1e-5), B2 = dot(h.xz, e.xz), t2 = (-B2 + sqrt(max(B2 * B2 + A2 * (Ro * Ro - Ri * Ri), 0.))) / A2; far = t + t2; h += e * t2;
    } else h = vO + d * far;
    vec3 no = normalize(vec3(h.x, 0., h.z)), out_ = refract(e, -no, N); if (dot(out_, out_) < .5) out_ = reflect(e, -no);
    within = faded(h + vP - vO, out_, room_(h + vP - vO, out_, .5)) * greened(far * ${(1 / JAR_SIZE).toFixed(3)}); band *= 1. - f;
  } else {   // its foot and its lip: thick, round glass, which gathers what lies behind it
    vec3 d = refract(-v, m, 1. / N), out_ = normalize(d + n * .55 * dot(d, n) + vec3(0., .25 * (vQ.y - FLOOR_Y * .5) / FLOOR_Y, 0.)); foot = vQ.y < FLOOR_Y ? smoothstep(FLOOR_Y, FLOOR_Y - .014, vQ.y) : 1.;
    float ring = .5 + .5 * sin(vQ.y * 260. + 1.5 * c); within = room_(vP, out_, 1.) * greened(vQ.y < FLOOR_Y ? .30 + .5 * c : .10) * (vQ.y < FLOOR_Y ? .70 + .75 * ring * ring : .8); band = foot * (vQ.y < FLOOR_Y ? .62 : .5) * (1. - f);
  }
#endif
  float calm = mix(.55, 1., smoothstep(.12, .45, max(f, band)));   // (straight on, less than glass really mirrors, as through a photographer's filter: or the sunny table would lie over the plants)
  vec3 light_ = (off * f * (1. - band) + within * band) * calm; float share = 1. - (1. - f) * (1. - band);   // (share: how much of what is behind it is lost)
#ifdef TONE_MAPPING
  light_ = linearToOutputTexel(vec4(toneMapping(light_ / max(share, .001)), 1.)).rgb * share;
#endif
  gl_FragColor = vec4(light_, share);
}`;
// The colour it gives to what is seen through it: this darkens what is already drawn.
const JAR_TINT_F = `
varying vec3 vP, vN, vQ;
${JAR_WALLS}
void main(){
  float c = abs(dot(normalize(vN), normalize(cameraPosition - vP)));
  gl_FragColor = vec4(pow(vec3(${JAR_GLASS_LOOK.tint.join(', ')}), vec3(min(2. * through(c, vQ), 1.2) / (2.2 * ${JAR_GLASS_LOOK.reach.toFixed(2)}))), 1.);
}`;

function jarCorkPicture(T) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), rng = new Rng(31), S = c.width = c.height = 1024;
  g.fillStyle = '#c79a68'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 16000; i++) {
    g.globalAlpha = rng.uniform(0.15, 0.6); g.fillStyle = ['#a97a4a', '#dcb585', '#8c5f36', '#b98a58', '#6b4526'][Math.floor(rng.uniform(0, 5))];
    const r = rng.uniform(1.5, 8); g.beginPath(); g.ellipse(rng.uniform(0, S), rng.uniform(0, S), r, r * rng.uniform(0.4, 0.9), rng.uniform(0, 3), 0, TAU); g.fill();
  }
  for (let i = 0; i < 420; i++) { g.globalAlpha = rng.uniform(0.35, 0.85); g.fillStyle = '#4a2f1a'; const r = rng.uniform(0.8, 4.2); g.beginPath(); g.ellipse(rng.uniform(0, S), rng.uniform(0, S), r * 1.8, r * 0.7, rng.uniform(0, 3), 0, TAU); g.fill(); }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace; map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

// The open bowl's glass from its foot up to its rim, off outside of its inside: [how far out, how high] of each point, as close together where it is flat as where it is steep. Under its curve is a low, thick foot
function jarBowlAt(S, off) {
  const all = [], V = JAR_VESSELS[S.kind]; if (off) for (const [r, y] of [[-0.055, 0.004], [-0.025, 0.007], [-0.012, 0.016], [-0.008, 0.030]]) all.push([V.foot + off + r, y]);
  for (let i = 1; i <= 54; i++) { const a = i / 54 * Math.PI / 2, y = S.FLOOR + (V.wide - S.FLOOR) * (1 - Math.cos(a)), slope = (S.R - V.foot) * Math.cos(a), rise = (V.wide - S.FLOOR) * Math.sin(a), l = Math.hypot(slope, rise) || 1; all.push([V.foot + (S.R - V.foot) * Math.sin(a) + off * rise / l, y - off * slope / l]); }   // (as thick all round)
  for (let i = 1; i <= 24; i++) { const y = V.wide + (S.TOP - V.wide) * i / 24; all.push([S.inner(y) + off, y]); } return all;
}

function makeJar(T, light, seen, detail, scans) {  // light: the shared uniforms (room.js); seen: the stored light's (web/jar/light.js); scans: the soil's (web/jar/ground.js)
  const S = JAR_SHAPE, whole = new T.Group(), group = new T.Group(), P2 = (x, y) => new T.Vector2(x, y), thick = JAR_WALL_THICK;
  const mesh = (geometry, material, shadow = true) => { const m = new T.Mesh(geometry, material); m.castShadow = m.receiveShadow = shadow; group.add(m); return m; };

  const shade = makeJarShade(T, detail.shade, detail.taps), own = { uYellow: { value: 0 } }, uHi = { value: new T.Vector2() }, shared = { ...light, ...seen, ...shade.uniforms, uHi, uSwing: { value: new T.Vector4() }, uGround: { value: 0.445 } };   // (web/jar/surface.js)
  whole.scale.setScalar(JAR_SIZE); whole.add(group);   // (group: what turns; the lid and the spray don't move round with it)

  // Glass: its outside and, a little further in, its inside; the back half first; what the near wall's inside mirrors is worked out with its outside.
  const outline = off => {
    const pts = [], foot = S.inner(S.FLOOR);
    if (off) pts.push(P2(0, 0.004), P2(foot - 0.10, 0.004));
    if (S.RIM) for (const [r, y] of jarBowlAt(S, off)) pts.push(P2(r, y));
    else for (let i = off ? 0 : 2; i <= 90; i++) {
      const y = S.FLOOR - (off ? 0.045 : 0) + (S.TOP - S.FLOOR + (off ? 0.045 : 0)) * i / 90;
      pts.push(P2(S.inner(off ? Math.max(S.FLOOR, y + 0.035 * Math.max(0, 1 - y / 0.15)) : y) + off, y));
    }
    if (off) for (let i = 0; i <= 10; i++) { const a = -0.5 * Math.PI + 1.5 * Math.PI * i / 10; pts.push(P2(S.MOUTH + off + 0.012 + 0.026 * Math.cos(a), S.TOP + 0.012 + 0.022 * Math.sin(a))); }
    return new T.LatheGeometry(pts, 96);
  };
  const rim = { value: S.TOP }, uFades = { value: 0 }, glass = (side, inside, uRim = rim) => new T.ShaderMaterial({ uniforms: { ...light, ...seen, uInside: { value: inside }, uRim, uFades }, defines: side === T.FrontSide && !inside ? { NEAR: 1 } : {}, vertexShader: JAR_GLASS_V, fragmentShader: JAR_GLASS_F(JAR_WINDOW), side, transparent: true, depthWrite: false, forceSinglePass: true,
    blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendEquation: T.AddEquation });
  let outer = outline(thick), innerWall = outline(0);
  const outers = [[T.BackSide, 4], [T.FrontSide, 7]].map(([side, order]) => { const m = mesh(outer, glass(side, 0), false); m.renderOrder = order; return m; }), inners = mesh(innerWall, glass(T.BackSide, 1), false); inners.renderOrder = 5;
  outers.push(mesh(outer, new T.ShaderMaterial({ vertexShader: JAR_GLASS_V, fragmentShader: JAR_TINT_F, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, blendEquation: T.AddEquation }), false)); outers[2].name = 'jar tint';

  // The lid: a cork, or one of glass with a knob. lid: what is moved; cap: turns with the jar. Its shape for the pointer is a plain drum.
  const corkMap = jarCorkPicture(T), corkSide = new T.MeshStandardMaterial({ map: corkMap, bumpMap: corkMap, bumpScale: 1.6, roughness: 0.95 });
  const lid = new T.Group(), cap = new T.Group(), cork = new T.Mesh(new T.BufferGeometry(), corkSide), stopper = [[T.BackSide, 4.5], [T.FrontSide, 7.5]].map(([side, order]) => { const m = new T.Mesh(cork.geometry, glass(side, 0, { value: 0 })); m.renderOrder = order; return m; }), lidHit = new T.Mesh(cork.geometry, new T.MeshBasicMaterial());
  whole.add(lid); lid.add(cap); cap.add(cork, ...stopper, lidHit); cork.castShadow = cork.receiveShadow = true; lidHit.visible = false;
  const corkShape = () => {
    const m = S.MOUTH, low = S.TOP - JAR_PLUG, top = S.TOP + JAR_LID_TOP.cork;
    const g = new T.LatheGeometry([P2(0, low), P2(m - 0.035, low), P2(m - 0.02, low + 0.02), P2(m - 0.004, low + 0.10), P2(m + 0.022, low + 0.14), P2(m + 0.034, top - 0.02), P2(m + 0.02, top), P2(0, top + 0.004)], 64);
    const p = g.attributes.position, uv = g.attributes.uv;   // (its picture: round the side, and straight down on the top)
    for (let i = 0; i < p.count; i++) if (p.getY(i) > top - 0.005) uv.setXY(i, p.getX(i) * 0.9, p.getZ(i) * 0.9); else uv.setXY(i, uv.getX(i) * 3, p.getY(i));
    return g;
  };
  const stopperShape = () => {   // hollow: up its inside, down over the edge that sits in the mouth, out to the brim, over the dome and round the knob
    const m = S.MOUTH, y = S.TOP, pts = [[0, 0.150], [0.35 * m, 0.143], [0.62 * m, 0.115], [m - 0.075, 0.055], [m - 0.062, -JAR_PLUG], [m - 0.030, -JAR_PLUG], [m - 0.020, 0.034], [m + 0.045, 0.040], [m + 0.058, 0.052], [m + 0.050, 0.068], [m - 0.02, 0.080], [0.68 * m, 0.143], [0.40 * m, 0.176], [0.16 * m, 0.192], [0.050, 0.212], [0.046, 0.228]];
    for (let i = 0; i <= 12; i++) { const a = -1.05 + (1.05 + Math.PI / 2) * i / 12; pts.push([Math.max(0, 0.092 * Math.cos(a)), 0.308 + 0.080 * Math.sin(a)]); }
    return new T.LatheGeometry(pts.map(([r, h]) => P2(r, y + h)), 72);
  };
  let slid = [0, 0], leans = new T.Vector3(0, 0, 1), rests = 0;   // which way and how far the lid is moved aside, about which axis it leans then, how high its foot is on the jar
  // k: 0 on the jar, 1 ajar: lifted, drawn aside and laid down on the rim, so that half the mouth is open
  function setLid(k, turn) {
    if (S.FLAT) { flat.move(k, turn); fog.turned(turn); lidHit.geometry = k > 0.3 && tank.whole ? tank.whole : tank.grip; return; }
    const lift = smooth01(0, 0.4, k) - smooth01(0.7, 1, k), down = smooth01(0.7, 1, k), aside = smooth01(0.25, 0.8, k), side = rests * Math.sin(LEAN * down);
    lid.position.set(slid[0] * aside + leans.z * side, 0.27 * lift + (JAR_PLUG + 0.038) * down + rests * (1 - Math.cos(LEAN * down)), slid[1] * aside - leans.x * side); lid.quaternion.setFromAxisAngle(leans, LEAN * down); cap.rotation.y = turn;
  }
  const LEAN = 0.03;
  // Another container: the glass, its lid and what the pointer meets take the shape S has now.
  let tank = null;   // what flat gave for it: where the pointer meets it
  function dress() {
    if (tank) { for (const g of [tank.hit, tank.grip, tank.whole, ...tank.fog]) if (g) g.dispose(); lidHit.geometry = cork.geometry; if (S.FLAT) hit.geometry = new T.BufferGeometry(); }
    const before = tank; tank = flat.set(S.FLAT ? S : null); lid.visible = !tank; for (const m of [...outers, inners]) m.visible = !tank; (tank ? flat.moves : cap).add(lidHit);
    if (tank) { if (!before) { hit.geometry.dispose(); lidHit.geometry = tank.grip; } hit.geometry = tank.hit; lidHit.geometry = tank.grip; fog.on(...tank.fog); body.geometry.dispose(); body.geometry = bodyShape(); return; }
    const V = JAR_VESSELS[S.kind], corked = V.lid === 'cork', bare = !V.lid, far = 0.44 / 0.47 * S.MOUTH, old = [outer, innerWall, cork.geometry, lidHit.geometry, hit.geometry];
    outer = outline(thick); innerWall = outline(0); outers.forEach(m => { m.geometry = outer; }); inners.geometry = innerWall; fog.on(innerWall); rim.value = S.TOP; uFades.value = S.kind === 'bottle' ? 1 : 0;
    const shape = corked ? corkShape() : stopperShape(); cork.geometry = shape; cork.visible = corked; stopper.forEach(m => { m.geometry = shape; m.visible = !corked && !bare; });
    const high = JAR_PLUG + (JAR_LID_TOP[V.lid] || 0); lidHit.geometry = bare ? new T.PlaneGeometry(1e-6, 1e-6) : new T.CylinderGeometry(S.MOUTH + 0.05, S.MOUTH + 0.05, high, 20).translate(0, S.TOP - JAR_PLUG + high / 2, 0);
    hit.geometry = new T.LatheGeometry([P2(0, 0.03), ...Array.from({ length: 22 }, (_, i) => S.FLOOR + (S.TOP - S.FLOOR) * i / 21).map(y => P2(S.inner(y) + 0.01, y)), ...(bare ? [P2(0.62, 0.80), P2(0.34, 1.02)] : []), P2(0, bare ? 1.06 : S.TOP)], 24);   // (over the bowl's rim: its plants)
    old.push(body.geometry); body.geometry = bodyShape(); const aside = V.aside || [1, 0]; slid = aside.map(x => x * far); leans.set(-aside[1], 0, aside[0]).normalize(); rests = S.TOP - JAR_PLUG; for (const g of old) g.dispose();
  }

  // What is in it: the ground, the plants, the mold.
  const earth = makeJarEarth(T, shared, shade, detail.ground, scans), greens = makeJarGreens(T, shared, shade, own, detail.leaf); group.add(earth.group, greens.group);
  const spread = { uGrown: { value: 0 }, uTopAt: { value: new T.Vector3(0, 0, 1) }, uTopR: { value: new T.Vector2(1, 1) } }, hows = JAR_PLANTS.map(() => new T.Vector4()), aims = JAR_PLANTS.map(() => new T.Vector4());
  const threads = new T.LineSegments(new T.BufferGeometry(), new T.ShaderMaterial({ uniforms: { ...light, ...seen, uHi, ...spread }, vertexShader: JAR_MOLD_V(JAR_WINDOW), fragmentShader: JAR_MOLD_F, alphaToCoverage: true })); threads.frustumCulled = false; threads.name = 'jar mold'; group.add(threads);
  let plants = null, map = null, solid = null, glow = null, making = false, lit = { times: -1, at: 0, changed: 0, seen: -1, left: null, steps: null, tree: '' };   // making: new plants are under way; lit: for which state of the plants the light is stored, which of them are still to be measured for the next, and what is left to do then
  const rng = new Rng(77), pose = new T.Object3D(), paint = new T.Color();
  // New plants and new ground, in steps: for another jar (what was in it has been cleared out), or for this one after it was shaken and all of it has landed. What was in it
  // before is seen until the light for the new ones can begin; then all is swapped at once
  function* planting(seed, care, shaken, kind) {   // kind: what they stand in (JAR_VESSELS)
    making = true; const again = plants && plants.seed === seed, next = yield* growJarPlants(Rng, seed, detail.plants, jarPast(shaken, JAR_SPIN.soilNow(shaken)), kind, JAR_CARE.wilds(care)), { shape } = next, spots = makeJarSpots(detail.wide), shapes = makeJarSolid(); yield; const floor = yield* earth.plant(next, spots, shapes); yield;
    const set = yield* greens.plant(next, spots, shapes, (x, y, z) => floor.onSide(shape.share(x, z) * TAU, (y - shape.PEBBLES) / Math.max(0.05, shape.soil(x, z) - shape.PEBBLES))); yield; spots.done(); yield; shapes.done(); yield; next.holds = holdsOf(next); next.spots = yield* jarSpots(next); yield;
    const g = new T.BufferGeometry(), d = next.mold; for (const [name, size] of [['position', 3], ['base', 3], ['face', 3], ['look', 2]]) g.setAttribute(name, new T.BufferAttribute(d[name], size)); g.setIndex(new T.BufferAttribute(d.lines, 1));
    if (glow) { aim(aims, care.grown, care); const { top, spun } = tumbled(next, shaken, aims, null); for (const k of kindsOf(next)) { yield* laid(set, spots, shapes, k, spun, top); yield; } yield* earth.lay(floor, spots, shapes, next.open, null); yield; yield* glow.plant(spots, shapes, again ? map : null); }
    // (from here on all at once)
    const other = shape.kind !== S.kind; plants = next; map = spots; solid = shapes; Object.assign(S, shape); if (other) dress(); earth.swap(floor); greens.swap(set); threads.geometry.dispose(); threads.geometry = g; shared.uGround.value = S.MIDDLE; body.scale.y = S.MIDDLE - S.FLOOR; body.position.y = (S.MIDDLE + S.FLOOR) / 2; spread.uTopAt.value.set(...earth.top.at, earth.top.size); spread.uTopR.value.set(...earth.top.wide); lit = { times: greens.times, at: performance.now(), changed: performance.now(), seen: greens.times, left: null, steps: null, tree: '' }; making = false; yield;
    fog.ground(S.soil); if (again) return; yield; scatter();
  }
  // How firmly roots hold the soil at each place of its grid (0..1), and how high it lies there: for makeJarSpin's flow
  const holdsOf = ({ shape, now, models }) => {
    const near = (x, z, [a, b], wide) => Math.exp(-((x - a) ** 2 + (z - b) ** 2) / (wide * wide)), all = JAR_SPIN.WHERE;
    return { high: all.map(([x, z]) => { const k = Math.min(1, S.R / (Math.hypot(x, z) || 1)); return shape.first.soil(x * k, z * k); }), low: shape.PEBBLES, held: all.map(([x, z]) => Math.min(0.85, 0.55 * near(x, z, now.fern, 0.14) + now.nerves.reduce((s, p) => s + 0.45 * near(x, z, p, 0.11 * p[2]), 0) + now.spikes.reduce((s, p) => s + 0.40 * near(x, z, p, 0.13 * p[2]), 0) + (models[3].cover(x, z).length ? 0.25 : 0))) };
  };
  // The light for the plants as they are to be (aims), whenever they have changed: a plant or two with each frame, then the ground and the tree, a few steps with each.
  const laid = (set, map, solid, kind, spun, top) => greens.lay(set, kind, map, solid, aims[kind], JAR_CARED[kind] === null ? null : spun(JAR_CARED[kind]), top), kindsOf = p => p.models.map((_, i) => i).filter(i => i !== 6);
  const treeOf = spun => [...[0, 1, 2, 3, 4, 5].flatMap(i => { const s = spun(i).sig; return [s[0] * 8, s[1] * 8, s[2] * 8, s[3] * 8, s[4] * 12]; }), ...aims.map(v => v.x * 5), ...aims.map(v => v.y * 3)].map(Math.round).join();   // (roughly where everything is)
  function* renew(spun) { yield* earth.lay(earth.seen, map, solid, plants.open, earth.shift); yield; const tree = treeOf(spun), far = greens.jumped() > 8 || tree !== lit.tree; lit.tree = tree; yield* glow.moved(far); }
  function light_(spun, top, busy) {
    if (!glow || !plants || making) return; if (busy) { if (lit.left || lit.steps) Object.assign(lit, { left: null, steps: null, times: -1, tree: '' }); return; }   // (all of it would be out of date)
    const now = performance.now(), time = () => performance.now() - now < 4;
    if (lit.steps) { while (time()) if (lit.steps.next().done) { lit.steps = null; lit.at = now; break; } return; }
    if (lit.left) { while (lit.left.length && time()) jarAtOnce(laid(greens.seen, map, solid, lit.left.pop(), spun, top)); if (!lit.left.length) { lit.left = null; lit.steps = renew(spun); } return; }
    if (greens.times !== lit.seen) { lit.seen = greens.times; lit.changed = now; }
    const there = hows.every((v, i) => Math.abs(v.x - aims[i].x) < 0.004);   // (not while they are being put in: that light is worked out already)
    if (there && lit.seen !== lit.times && (now - lit.changed > 250 || now - lit.at > 1000)) { lit.left = kindsOf(plants); lit.times = lit.seen; }
  }
  // Crumbs that stick to the glass once the jar was turned too hard.
  const crumbs = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshStandardMaterial({ roughness: 1 }), detail.crumbs); crumbs.frustumCulled = false; crumbs.count = 0; group.add(crumbs);
  function scatter() {
    for (let i = 0; i < detail.crumbs; i++) {
      const a = rng.uniform(0, TAU), high = -Math.log(1 - 0.97 * rng.uniform(0, 1)) * 0.10 * (1 + 0.5 * Math.sin(3 * a + 1.3)), size = 0.0022 + 0.0065 * Math.pow(rng.uniform(0, 1), 3), x = Math.cos(a), z = Math.sin(a), y = Math.min(S.soil(S.R * x, S.R * z) + 0.004 + high * (S.RIM ? 0.4 : 1), S.TOP - 0.012), d = S.inner(y) - size * 0.5;
      pose.position.set(d * x, y, d * z); pose.rotation.set(rng.uniform(0, 3), rng.uniform(0, 3), 0); pose.scale.set(size, size * rng.uniform(0.6, 1), size * rng.uniform(0.6, 1)); pose.updateMatrix(); crumbs.setMatrixAt(i, pose.matrix);
      crumbs.setColorAt(i, paint.set(['#2a1c12', '#3d2c1d', '#4d3825', '#241810'][Math.floor(rng.uniform(0, 4))]));
    }
    crumbs.instanceMatrix.needsUpdate = crumbs.instanceColor.needsUpdate = true;
  }
  const gnats = makeJarGnats(T); group.add(gnats.group);   // (web/jar/gnats.js)
  const fog = makeJarFog(T, light, detail), flat = makeJarFlat(T, light, seen, shade.LAYER); group.add(...fog.sheets, flat.group); flat.moves.add(...fog.doors); whole.add(fog.spray);
  // The soil keeps the light from the table behind it: seen only by what makes the shadows there. (1 high)
  const bodyShape = () => S.FACES ? new T.CylinderGeometry(S.FACES.lower(S.MIDDLE) / Math.cos(Math.PI / 5) - 0.02, S.FACES.lower(S.FLOOR) / Math.cos(Math.PI / 5) - 0.02, 1, 5) : S.BOX ? new T.BoxGeometry(2 * S.RX - 0.04, 1, 2 * S.RZ - 0.04) : S.RIM ? new T.LatheGeometry(Array.from({ length: 9 }, (_, i) => P2(S.inner(S.FLOOR + (JAR_VESSELS[S.kind].wide - S.FLOOR) * i / 8) - 0.02, i / 8 - 0.5)), 40) : new T.CylinderGeometry(S.R - 0.02, S.R - 0.03, 1, 40), body = mesh(bodyShape(), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); body.receiveShadow = false; body.name = 'jar body';
  // Its shape for the pointer: a click on it turns it, not the blinds behind.
  const hit = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial()); hit.visible = false; group.add(hit); dress();
  const aim = (into, g, care) => {   // how each of JAR_PLANTS is, with the six grown to g
    const here = Math.min(1, Math.max(...g) / 0.25), all = g.reduce((a, b) => a + b) / 6;   // (trouble goes away with the plants when they are cleared out)
    const old = JAR_CARE.beyondOf(care), more = (first, i) => old[i] > 0 ? 1 + old[i] : first * here;   // (old: for how many years each has gone on beyond its place; from 1 on, x tells that)
    JAR_CARED.forEach((i, kind) => {
      const v = into[kind], x = kind === 7 ? more(care.tears, 3) : kind === 8 ? more(care.fig, 4) : kind === 9 ? old[0] : kind === JAR_MOLD ? care.mold * here : kind === 6 ? clamp((all - 0.36) / 0.55) : g[i], wild = kind === 9 || kind > 6 && x > 1;
      if (i === null) { v.set(x, 0, 0, 0); return; }   // (w: what is cut off; also what has rotted away, and the mat once it lies buried under what grew over it)
      v.set(x, care.limp[i], care.burnt[i], Math.max(care.cut[i], care.gone[i], wild ? Math.max(1.02 * care.snip, 1 - here) : kind === 3 ? jarRise(0.3, 1.2, old[3]) * (1 - care.snip) : 0));
      v.thin = [1, 2, 5, 7].includes(kind) ? care.thin[i] : 0; v.old = [0, 4, 8].includes(kind) ? old[i] * (care.set && !kind ? 1 - care.snip : 1) : 0;   // (the jade plant is cut back)
    }); return here;
  };
  // What turning the jar did to these plants since they were built, for hows or aims (to): spun(i): plant i's (web/jar/tumble.js); top(x, z): how high the soil lies, with what
  // grows on it. shift: how much higher it lies than then, or null; stirs: how often that has changed
  const FINE = [0.012, 0.012, 0.004, 0.004, 0.004, 0.012, 0.04, 0, 0, 0.015];
  function tumbled(p, shaken, to, shift, stirs = 0) {
    const { events } = p.past, known = events.length ? shaken.events.findIndex(e => e.salt === events[events.length - 1].salt) + 1 : 0, chain = [...events, ...(known || !events.length ? shaken.events.slice(known) : []), ...jarChain(shaken).slice(-1)], all = chain.slice(0, -1);
    const spuns = JAR_SPIN.ALL.map(i => {
      const sig = [0, 0, 0, 0, 1, 0, shaken.old[i], stirs, 0, 0]; chain.forEach((e, k) => { const s = 1 - e.bent[i]; sig[0] += e.lean[0][i] * s; sig[1] += e.lean[1][i] * s; if (k >= events.length) { sig[2] += e.go[0][i]; sig[3] += e.go[1][i]; sig[4] *= 1 - e.lost[i]; } if (e.lies) sig[5] += e.lies[i]; sig[8] += e.snip * (i === 4 ? k + 1 : 0); sig[9] += e.bent[i] * Math.hypot(e.lean[0][i], e.lean[1][i]); });
      const G = jarClocks(all, i, to[i].x).slice(0, events.length + 1); return { chain, G, old: shaken.old[i], shift, sig, fine: FINE };
    });
    const moss = p.models[5], ground = events.length && !moss.moved ? p.ground : jarGroundNow(p.shape, moss, shift);   // (just built, they aren't moved yet: p.ground tells where they stand now)
    return { spun: i => spuns[i], top: (x, z) => ground(x, z) + (jarCovered(p.models[3].cover(x, z), spuns[3].G) > 0.5 ? 0.045 : 0) };
  }
  return { whole, group, lid: lidHit, hit, setLid, planting, get glassLid() { return !S.FLAT && stopper[1].visible ? stopper[1] : null; }, flat, plant: (...how) => jarAtOnce(planting(...how)),
           stop() { making = false; },   // (planting is given up)
           stale: (shaken, care) => !!plants && (plants.past.times !== shaken.times || (plants.wild ? JAR_CARE.tame(care) : JAR_CARE.wilds(care))),   // whether the plants are to be built anew
           gnats, earth, greens, shadeLayer: shade.LAYER, get fog() { return fog.now; }, drops: fog.drops, get shaded() { return greens.times; }, get plants() { return plants; }, again: greens.again,
           shineOn(g) { glow = g; }, get glow() { return glow; },   // (web/jar/light.js)
           spot(kind, i) {  // where leaf i of this one of JAR_PLANTS (or a thread of the mold) is now, in the jar's own frame (it turns), or null if it isn't there
             if (kind === JAR_MOLD) return plants.mold.spot(i, hows[JAR_MOLD].x);
             const m = plants.models[kind]; return m && hows[kind].x > 0 && m.there[i] ? [m.at[3 * i], m.at[3 * i + 1], m.at[3 * i + 2]] : null;
           },
           light(part, k) { uHi.value.set(part ?? 0, part === null ? 0 : k); },  // one part stands out (k: 0..1): it is a little brighter and the others go dark
           shade(renderer, scene, sun, soft) { shade.update(renderer, scene, sun, [group.rotation.y, whole.position.x, whole.position.y, greens.times, plants && plants.seed].map(x => Number(x).toFixed(3)).join(), soft); },   // before the room is drawn
           water(s, t, clock, size) {  // s: the jar's air (makeJarAir); clock: seconds into a misting, or null
             fog.update(s.fog, t, clock, size); earth.wet(clamp(s.soil / 100)); greens.wet.value = clamp((s.fog - 0.02) * 2.2);
           },
           sway(q) { shared.uSwing.value.set(q.out, q.round, q.x, q.z); },   // how the plants swing while it is turned or shaken (makeJarSpin)
           grow(g, care, shaken, size, busy) {  // to g (0..1 for each of the six), in the health care tells (makeJarCare), and as shaken as makeJarSpin tells; size: the screen's height at one unit away; busy: it is being turned
             aim(hows, g, care); aim(aims, care.grown, care); const here = Math.min(1, Math.max(...g) / 0.25); own.uYellow.value = care.yellow; spread.uGrown.value = hows[JAR_MOLD].x; threads.visible = hows[JAR_MOLD].x > 0;
             crumbs.count = Math.round(detail.crumbs * clamp(shaken.dirt) * here); crumbs.visible = crumbs.count > 0; if (!plants) return;
             earth.stir(JAR_SPIN.soilNow(shaken), plants.past.soil, shaken.mixed); const { top, spun } = tumbled(plants, shaken, hows, earth.shift, earth.stirs);
             light_(spun, top, busy); greens.grow(hows, spun, top); earth.cover([[spun(3).G, hows[3].z], [[hows[7].x], hows[7].z]]);
           } };
}
