const VS_HEAD = `
attribute vec3 aPos, aCol, aVec; attribute vec2 aSF;
uniform mat3 uR; uniform float uT, uF, uAsp, uPs, uAlpha, uBias, uHair, uPhase, uFade, uEdge, uShift, uFrame, uDist, uRoot, uGrow, uGrowGlow, uHi, uHiAmt, uOutline, uGust, uLamp, uFill, uBounce;
uniform vec4 uStress;
uniform float uSway;   // 0: it stands still (Flower Sim's staked plant)
uniform vec4 uStress2;   // hungry, overfed, wind-battered (render/motion.py GLSL_SYMPTOM)
uniform vec4 uVital;   // how it fares: decline, rest, poor bloom, petal drop (render/motion.py GLSL_SYMPTOM)
uniform vec3 uPiv[${OPEN.maxPieces}], uAx[${OPEN.maxPieces}], uLight;
// While a part is lit up the rest fades toward what is behind it (hiFade): black on the dark theme (so it simply
// darkens, as render/motion.py HI_DIM has it), the pale backdrop on the light one. uBgC/uBgE: the backdrop's
// center and edge colors as the highlight sees them (setHiBackdrop); uRes: the canvas in pixels; uHiInk: the
// light theme, where the lit part deepens instead of brightening (brightening would fade it into the backdrop).
uniform vec3 uBgC, uBgE; uniform vec2 uRes; uniform float uHiInk;
varying vec4 vC; varying vec2 vUV; varying vec2 vHi; varying float vDepth; varying vec3 vPos;
vec3 flow(vec3 p, float t){
  return vec3(
    sin(p.y*1.9 + t*0.55) + 0.6*sin(p.z*3.1 + p.x*1.3 + t*0.37),
    sin(p.x*2.2 + t*0.47 + 1.7) + 0.6*sin(p.z*2.7 - t*0.41 + p.y*0.9),
    sin(p.x*2.9 + p.y*1.1 + t*0.43) + 0.6*sin(p.y*2.5 - t*0.52));
}`;
const HI_GLSL = /*@HIGHLIGHT@*/'';  // render/motion.py: HI_GAIN, HI_LIFT, HI_DIM, ROOTS_ID
const SOIL_GLSL = /*@SOIL_GLSL@*/'';  // render/motion.py GLSL_SOIL: the soil's color, a layer lit up
const VS_MAIN = `
// (here, after HI_GLSL's HI_DIM; uBgC, uBgE, uRes, uHiInk: VS_HEAD)
vec3 bgAt(vec2 ndc) {  // the backdrop's color at this place on screen (the same radial gradient as BG)
  return mix(uBgC, uBgE, clamp(length(ndc * uRes) / length(uRes), 0.0, 1.0));
}
vec3 hiFade(vec3 col, float amount, vec2 ndc) { return mix(col, bgAt(ndc), HI_DIM * amount); }
vec3 hiDeep(vec3 col) {  // richer and a little darker, keeping its hue
  return clamp(mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, 1.4) * 0.9, 0.0, 1.0);
}
void main(){
  // aSF.y = hair tip flag + 2 x part number + 32 x born (hundredths of a second) + PIECE_CODE x piece
  // (web_entry.py pack)
  float piece = floor((aSF.y + 0.5) / ${OPEN.pieceCode.toFixed(1)});
  float bits = aSF.y - ${OPEN.pieceCode.toFixed(1)} * piece;
  float code = floor(bits / 32.0 + 0.001);
  float rest = bits - 32.0 * code;
  float part = floor(rest * 0.5 + 0.01);
  float s = aSF.x, tip = rest - 2.0 * part, born = code * 0.01;
  vec3 p = aPos;
  vUV = vec2(0.0); vHi = vec2(0.0); vDepth = 0.0; vPos = p;  // (the soil's lamp pool goes by its place)
  if (uFrame > 1.5) {  // the soil block (geometry/soil.py): still, its depth squeezed to the back (render/motion.py SOIL_IMPL)
    vec3 gq = uR * p;
    float gw = uDist - gq.z;
    float gz = SOIL_FAR + SOIL_SPAN * 0.5 * (-gq.z*0.15 - 1.0);
    gl_Position = vec4(gq.x*uF/uAsp, (gq.y + uShift)*uF, gz * gw, gw);
    vUV = aVec.xy;
    vHi = vec2(uHi, uHiAmt);  // its layers light up and dim in the fragment shader (soilColor)
    vDepth = aVec.z;          // how deep (geometry/soil.py soil_depths): the weather on it (soilWeather)
    vC = vec4(aCol * uLight, 1.0);
    return;
  }
  if (uFrame > 0.5) {  // the box's lines, and the stake (1.25, in the weather's light): they only turn; dim while a part is lit up
    vec3 fq = uR * p;
    float fw = uDist - fq.z;
    gl_Position = vec4(fq.x*uF/uAsp, (fq.y + uShift)*uF, -fq.z*0.15*fw, fw);
    vC = vec4(hiFade(aCol * (uFrame > 1.1 ? vec3(dot(uLight, vec3(1.0 / 3.0))) : vec3(1.0)), uHiAmt * step(0.5, uHi), gl_Position.xy / gl_Position.w), 1.0);
    return;
  }
  float shown = 1.0, glow = 0.0, spread = 1.0;
  vec3 piv = vec3(0.0), ax = vec3(0.0);
  if (piece > 0.5) {  // a head or leaf: as far open as it has grown (render/motion.py GLSL_OPEN)
    int k = int(piece - 0.5);
    piv = uPiv[k]; ax = uAx[k];
    vec4 opened = openUp(p, piv, ax, born, uVital.w >= 1.0 ? 1.0e6 : uGrow);
    p = opened.xyz; spread = opened.w;
  }
  // Stressed (render/motion.py GLSL_SYMPTOM): its colors, and it wilts.
  float sDark, sSpark;
  vec4 sAmt2;
  vec4 sAmt = symptomAmounts(p, uRoot > 0.5 ? ROOTS_ID : part, s, piv, ax, uStress, uStress2, uVital, uT, sDark, sSpark, sAmt2);
  vec3 openP = p;   // its place before it wilts (torn leaves and falling petals go by it)
  if (uRoot < 0.5 && (uStress != vec4(0.0) || uStress2 != vec4(0.0) || uVital != vec4(0.0))) p = shed(droop(p, piv, ax, uStress, uStress2, uVital), openP, part, piv, uStress, uVital);
  vec3 restP = p;  // where it stands before the sway (the wind's lean goes by it)
  // Everything sways alike, roots too, so stem and roots move as one plant.
  p += uSway * 0.045 * flow(p, uT);                           // slow breathing wobble
  p += uSway * 0.012 * flow(p*3.7 + 4.0, uT*1.9);             // finer ripple over the surface
  if (uRoot > 0.5) {  // roots: aVec.x is when each is born
    part = ROOTS_ID;
    born = aVec.x;
  } else {
    vec3 hv = aVec * uHair * (0.7 + 0.5*sin(uT*1.4 + s*40.0));
    hv += length(aVec) * 0.4 * vec3(sin(uT*2.1 + s*61.0), cos(uT*1.7 + s*47.0), sin(uT*1.3 + s*29.0));
    p += tip * spread * hv;
  }
  // Growing (render/motion.py GROW): shown once the growth clock passes its born time, glowing for a moment.
  // Its petals all dropped, it dies back: it crumbles, without a glow (GROW too).
  bool gone = uVital.w >= 1.0;
  float age = uGrow - born - (gone ? ${LIFE_DATA.crumble.toFixed(4)} * s : 0.0);
  shown = step(0.0, age);
  if (uRoot < 0.5) shown *= 1.0 - torn(openP, part, piv, ax, uStress2);   // wind-torn leaves (render/motion.py)
  glow = gone ? 0.0 : shown * (1.0 - smoothstep(0.0, uGrowGlow, age));  // GROW_GLOW s at any speed
  p += uSway * 0.0035 * vec3(sin(uT*2.3 + s*90.0), cos(uT*2.9 + s*70.0), sin(uT*1.7 + s*50.0));  // grain shimmer
  p += uSway * gustOffset(restP, uGust, uT);  // the weather's wind leans the plant (render/motion.py GLSL_GUST)
  vec3 q = uR * p;
  float visibility;
  q += windOffset(q, s, uPhase, uFade, uT, uEdge, visibility);  // render/wind.py
  float w = uDist - q.z;
  // One part lit up (render/motion.py HI_FRAG): it brightens, keeping its hue; the rest dims;
  // and it is drawn in front of everything (its depth squeezed into the nearest HI_DEPTH).
  float lift = uHi > 0.5 ? (abs(part - uHi) < 0.5 ? uHiAmt : -uHiAmt) : 0.0;
  float zc = (-q.z*0.15 - uBias)*w;
  if (lift > 0.0) zc = -w + HI_DEPTH * (zc + w);
  gl_Position = vec4(q.x*uF/uAsp, (q.y + uShift)*uF, zc, w);
  gl_PointSize = uPs * uDist / w;
  vec3 col = mix(lampLit(fillLit(symptomColor(aCol, sAmt, sAmt2, sDark, sSpark), uFill), restP, uLamp, uBounce) * uLight, vec3(1.0, 0.96, 0.86), 0.55*glow);  // in the weather's light
  vec2 ndc = gl_Position.xy / gl_Position.w;
  col = lift > 0.0 ? mix(col, uHiInk > 0.5 ? hiDeep(col) : min(col * HI_GAIN + HI_LIFT, vec3(1.0)), lift) : hiFade(col, -lift, ndc);
  if (uOutline > 0.5) {  // the roots' dark edge (render/motion.py ROOT_EDGE): bigger, just in front of the soil
    gl_Position.z = ROOT_EDGE_Z * w;
    gl_PointSize = max(gl_PointSize * EDGE_SCALE, gl_PointSize + EDGE_MIN);
    col = lift < 0.0 ? hiFade(EDGE_COLOR, -lift, ndc) : EDGE_COLOR;
  }
  vC = vec4(col, uAlpha * (1.0 - 0.45*tip) * visibility * shown);
}`;
const SOIL_FIRST_ID = SOIL_INFO.firstId, SOIL_LAYER_ALPHA = SOIL_INFO.layerAlpha;  // render/motion.py (GLSL_SOIL uses them too)
const SOIL_EDGE_UV = 0.003;  // the light theme's layer lines: how far a neighbor is looked for (texture units)
const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec4 vC; varying vec2 vUV; varying vec2 vHi; varying float vDepth; varying vec3 vPos; uniform sampler2D uEarth, uEarthNew; uniform float uTex, uSoilMix, uWet, uSnow, uPuddle, uCrack, uLamp, uMulch, uSalt;
uniform vec3 uFBgC, uFBgE; uniform vec2 uFRes; uniform float uFHiInk;  // (the vertex shader's uBgC, uBgE, uRes, uHiInk)
` + SOIL_GLSL + WEATHER.soil + WEATHER.lamp + `
// The soil's layers told apart, on both themes (the earth's pictures have neighboring layers of near the same
// brown): every other layer a step lighter (so two alike still differ), and a thin pale line where one layer
// meets the next (the picture's alpha is each texel's layer: render/motion.py LAYER_ALPHA; a neighbor ~1.5
// texels away in another layer makes this a border). The light theme (ink 1) also spreads its dark tones apart
// by a curve (so 9-19 % brightness becomes about 27-43 %), since on a pale page they run together.
float soilLayer(vec2 uv) {
  return floor((1.0 - mix(texture2D(uEarth, uv), texture2D(uEarthNew, uv), uSoilMix).a) * ${(255 / SOIL_LAYER_ALPHA).toFixed(4)} + 0.5);
}
vec3 soilBands(vec3 rgb, vec2 uv, float a, float ink) {
  float here = floor((1.0 - a) * ${(255 / SOIL_LAYER_ALPHA).toFixed(4)} + 0.5), d = ${SOIL_EDGE_UV.toFixed(4)};
  vec3 c = mix(rgb, min(pow(rgb, vec3(0.6)) * 1.15, vec3(1.0)), ink);
  c *= 1.0 + mix(0.30, 0.18, ink) * mod(here, 2.0);
  float edge = max(max(step(0.5, abs(soilLayer(uv + vec2(0.0, d)) - here)), step(0.5, abs(soilLayer(uv - vec2(0.0, d)) - here))),
                   max(step(0.5, abs(soilLayer(uv + vec2(d, 0.0)) - here)), step(0.5, abs(soilLayer(uv - vec2(d, 0.0)) - here))));
  return mix(c, mix(vec3(0.62, 0.55, 0.45), vec3(0.93, 0.89, 0.82), ink), mix(0.40, 0.45, ink) * edge);
}
void main(){
  if (vC.a < 0.01) discard;
  if (uTex < 0.5) { gl_FragColor = vC; return; }
  // The soil: its picture, or the old one fading into the new (render/motion.py SOIL_FRAG_IMPL).
  vec4 earth = mix(texture2D(uEarth, vUV), texture2D(uEarthNew, vUV), uSoilMix);
  earth.rgb = soilBands(earth.rgb, vUV, earth.a, uFHiInk);  // its layers told apart
  vec3 earthLit = soilColor(earth, vHi.x, vHi.y);
  // The light theme: the dimmed layers fade toward the backdrop (as the plant does) instead of darkening. How
  // much a layer is dimmed: soilColor of white earth gives 1 - HI_DIM x dim for it.
  float keep = uFHiInk > 0.5 ? soilColor(vec4(1.0, 1.0, 1.0, earth.a), vHi.x, vHi.y).r : 1.0;
  float fade = vHi.x < ${(SOIL_FIRST_ID - 0.5).toFixed(1)} ? 0.5 * (1.0 - keep) : 1.0 - keep;  // a plant part lit up: the soil, behind it, fades half as much
  vec3 weathered = soilWeather(earthLit / keep, vDepth, vUV, uWet, uSnow, uPuddle, uCrack, uMulch, vPos, uSalt);  // wet, snowy, mulched
  vec3 soil = lampPool(weathered, vPos, vDepth < -0.5, uLamp) * vC.rgb;  // the grow lamp's pool (render/motion.py GLSL_LAMP)
  vec3 behind = mix(uFBgC, uFBgE, clamp(length(gl_FragCoord.xy - 0.5 * uFRes) / length(0.5 * uFRes), 0.0, 1.0));
  gl_FragColor = vec4(mix(soil, behind, fade), 1.0);
}`;
function sh(type, src) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error(log); }
  return s;
}
function makeProgram(windGlsl) {
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS_HEAD + HI_GLSL + OPEN.glsl + WEATHER.gust + COND.symptomGlsl + WEATHER.lamp + windGlsl + VS_MAIN)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  const loc = {}; for (const n of ['aPos', 'aCol', 'aVec', 'aSF']) loc[n] = gl.getAttribLocation(prog, n);
  const U = {}; for (const n of ['uR', 'uT', 'uF', 'uAsp', 'uPs', 'uAlpha', 'uBias', 'uHair', 'uPhase', 'uFade', 'uEdge',
                                 'uShift', 'uFrame', 'uDist', 'uRoot', 'uGrow', 'uGrowGlow', 'uHi', 'uHiAmt', 'uOutline', 'uBgC', 'uBgE', 'uRes', 'uHiInk', 'uFBgC', 'uFBgE', 'uFRes', 'uFHiInk',
                                 'uTex', 'uEarth', 'uEarthNew', 'uSoilMix', 'uPiv', 'uAx', 'uGust', 'uLight', 'uWet',
                                 'uSnow', 'uStress', 'uPuddle', 'uCrack', 'uLamp', 'uFill', 'uBounce', 'uVital', 'uStress2', 'uMulch', 'uSalt', 'uSway']) U[n] = gl.getUniformLocation(prog, n);
  return { prog, loc, U, glsl: windGlsl };
}
let P = makeProgram(WIND.glsl);

// The weather's particles (render/weather.py): their own program. Each vertex: its place in the box as
// fractions (3), color (RGBA), seed, part (web_entry.py weather_particles); weatherAt moves it.
const VS_WEATHER = `
attribute vec3 aUnit; attribute vec4 aColW; attribute vec2 aSP;
uniform mat3 uR; uniform float uT, uF, uAsp, uShift, uDist, uPs, uGust, uDrift, uAmt, uKind, uGloom; uniform vec3 uLow, uSize, uLight, uSunAt;
varying vec4 vC; varying float vSoft, vSun; varying vec3 vTint;
` + WEATHER.glsl + WEATHER.sky + `
void main(){
  vSoft = weatherLook(uKind);  // 1: mist and clouds, round soft puffs; 2: the sun
  vTint = weatherTint(uKind, uGloom, uLight);  // the clouds: gloomy, and in the light
  vSun = sunNow(uAmt, uGust, uDrift);
  vec4 placed = weatherAt(uKind > 7.5 ? uSunAt : aUnit, aSP.x, aSP.y, uKind, uT, uGust, uDrift, uLow, uSize);  // the sun where the time of day has it
  vec3 q = uR * placed.xyz;
  float w = uDist - q.z;
  gl_Position = vec4(q.x*uF/uAsp, (q.y + uShift)*uF, -q.z*0.15*w, w);
  gl_PointSize = uPs;
  vC = vec4(aColW.rgb, aColW.a * placed.w * weatherShown(aSP.x, uAmt));
}`;
const FS_WEATHER = `precision mediump float;
uniform float uInk;  // the light theme: the white rain, snow, mist and clouds go grey-blue to show on its pale backdrop
uniform float uCloud;  // 1 for the clouds, 2 the overcast: white tops and blue-grey undersides (both themes)
varying vec4 vC; varying float vSoft, vSun; varying vec3 vTint;
` + WEATHER.sunFrag + `
void main(){
  if (vSoft > 1.5) {  // the sun: its disc, glow and rays
    vec4 sun = sunLook(gl_PointCoord, vSun, vC.rgb, uInk);  // (light: golden, to show)
    if (vC.a * sun.a < 0.005) discard;
    gl_FragColor = vec4(sun.rgb, vC.a * sun.a);
    return;
  }
  float a = vC.a * (vSoft > 0.5 ? ${WEATHER.mistSoft} : 1.0);
  if (a < 0.005) discard;
  if (uCloud > 0.5 && uInk > 0.5) {
    // White tops and blue-grey undersides (the puff's whiteness: the lower puffs are the greyer), each puff's
    // rim a little darker, so a cloud keeps a soft edge against the pale sky. The weather still darkens them (vTint).
    // (whiteness: the clouds' puffs 0.86 low to 0.99 high, the overcast's 0.70 to 0.96: geometry/weather.py)
    float high = uCloud < 1.5 ? clamp((vC.r - 0.86) / 0.13, 0.0, 1.0) : clamp((vC.r - 0.70) / 0.26, 0.0, 1.0);
    float rim = smoothstep(0.2, 0.75, length(gl_PointCoord - vec2(0.5)) * 2.0);
    vec3 under = vec3(0.50, 0.56, 0.67), top = vec3(1.0);
    vec3 col = mix(mix(under, top, smoothstep(0.25, 0.9, high)), under * 0.9, rim * 0.75);
    gl_FragColor = vec4(col * vTint, min(1.0, a * 2.6));
    return;
  }
  if (uCloud > 0.5) {  // the dark theme's clouds: bright tops, blue-grey undersides, each puff greyer at its rim
    float high = uCloud < 1.5 ? clamp((vC.r - 0.86) / 0.13, 0.0, 1.0) : clamp((vC.r - 0.70) / 0.26, 0.0, 1.0);
    float rim = smoothstep(0.2, 0.75, length(gl_PointCoord - vec2(0.5)) * 2.0);
    vec3 under = vec3(0.46, 0.51, 0.62), top = vec3(0.97, 0.98, 1.0);
    vec3 col = mix(mix(under, top, smoothstep(0.25, 0.9, high)), under * 0.85, rim * 0.6);
    gl_FragColor = vec4(col * vTint, min(1.0, a * 1.6));
    return;
  }
  gl_FragColor = vec4(mix(vC.rgb * vTint, vC.rgb * vTint * vec3(0.50, 0.56, 0.66), uInk), min(1.0, a * (1.0 + 0.6 * uInk)));
}`;
function makeWeatherProgram() {
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS_WEATHER)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS_WEATHER));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  const loc = {}; for (const n of ['aUnit', 'aColW', 'aSP']) loc[n] = gl.getAttribLocation(prog, n);
  const U = {}; for (const n of ['uR', 'uT', 'uF', 'uAsp', 'uShift', 'uDist', 'uPs', 'uGust', 'uDrift', 'uAmt', 'uKind',
                                 'uLow', 'uSize', 'uGloom', 'uLight', 'uSunAt', 'uInk', 'uCloud']) U[n] = gl.getUniformLocation(prog, n);
  return { prog, loc, U };
}
const WP = makeWeatherProgram();

function useWind(wind) {  // new wind formulas from render/wind.py
  if (wind.glsl !== P.glsl) {
    const next = makeProgram(wind.glsl);  // throws on a GLSL error: the old one stays
    gl.deleteProgram(P.prog); P = next; gl.useProgram(P.prog);
  }
  WIND = wind;
}
function bind(o) {
  gl.bindBuffer(gl.ARRAY_BUFFER, o.b); const S = 44, loc = P.loc;
  gl.enableVertexAttribArray(loc.aPos); gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, S, 0);
  gl.enableVertexAttribArray(loc.aCol); gl.vertexAttribPointer(loc.aCol, 3, gl.FLOAT, false, S, 12);
  gl.enableVertexAttribArray(loc.aVec); gl.vertexAttribPointer(loc.aVec, 3, gl.FLOAT, false, S, 24);
  gl.enableVertexAttribArray(loc.aSF); gl.vertexAttribPointer(loc.aSF, 2, gl.FLOAT, false, S, 36);
}
function deleteScene(scene) {
  for (const key of ['pts', 'hair', 'roots']) gl.deleteBuffer(scene[key].b);
}
