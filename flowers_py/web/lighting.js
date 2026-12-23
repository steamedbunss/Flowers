// The backdrop (render/viewer.py set_backdrop): a soft glow in the middle of the window fading to near
// black at its corners, as VTK's radial gradient (by the distance to the farthest corner), dithered.
const BG = (() => {
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, `attribute vec2 aXY; void main(){ gl_Position = vec4(aXY, 0.0, 1.0); }`));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `precision mediump float;
uniform vec2 uRes; uniform vec3 uCenter, uEdge;
void main(){
  vec2 c = 0.5 * uRes;
  float k = clamp(length(gl_FragCoord.xy - c) / length(c), 0.0, 1.0);
  float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  gl_FragColor = vec4(mix(uCenter, uEdge, k) + dither, 1.0);
}`));
  gl.linkProgram(prog);
  const b = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  return { prog, b, aXY: gl.getAttribLocation(prog, 'aXY'), U: { uRes: gl.getUniformLocation(prog, 'uRes'),
           uCenter: gl.getUniformLocation(prog, 'uCenter'), uEdge: gl.getUniformLocation(prog, 'uEdge') } };
})();
const LIGHTS = WEATHER.lights;  // the lights (geometry/lighting.py): each ticked on or off, and a brightness
let lightsOn = new Set(LIGHTS.defaultOn), lightLevel = LIGHTS.defaultLevel;
// The time of day (geometry/lighting.py LOOKS): look is the one shown, easing toward the time's (easeLook, every frame).
let timeOfDay = LIGHTS.defaultTime, look = structuredClone(LIGHTS.looks[LIGHTS.defaultTime]);
// The clock (geometry/clock.py, web/clock.js): Time: Auto runs it (timeAuto) at clockSpeed and its look is
// lookTarget (else null); Weather: Auto follows its forecast.
const CLOCK = makeClockModel(CLOCK_DATA, SIM.Rng, LIGHTS.looks);
let timeAuto = false, clockSpeed = CLOCK_DATA.defaultSpeed, weatherAuto = false, lookTarget = null;
const condClock = document.getElementById('condClock');   // its readout on the Conditions panel
let gameClock = (() => {
  const c = savedState && savedState.clock;
  if (Array.isArray(c) && c.length === 2 && c.every(v => typeof v === 'number')) return new CLOCK.GameClock(c[0], c[1]);
  return new CLOCK.GameClock(Math.floor(Math.random() * 4294967296));
})();
function easeLook(shown, target, dt) {  // geometry/lighting.py ease_look
  const k = 1 - Math.exp(-Math.max(dt, 0) / LIGHTS.timeEase);
  const move = (a, b) => Array.isArray(b) ? b.map((y, i) => move(a[i], y)) : a + (b - a) * k;
  const out = {};
  for (const key of Object.keys(target)) out[key] = move(shown[key], target[key]);
  return out;
}
function lightsNow(on, level, mist, lk = look) {  // geometry/lighting.py lights_now
  const gain = LIGHTS.levelGain[level];
  const lamp = on.has('lamp') ? LIGHTS.base[0] * lk.lamp * gain * (1 - LIGHTS.fog[0] * mist) : 0;
  const bounce = on.has('bounce') ? LIGHTS.base[2] * lk.lamp * gain * (1 - LIGHTS.fog[0] * mist) : 0;
  const fill = on.has('fill') ? LIGHTS.base[1] * lk.fill * gain * (1 + LIGHTS.fog[1] * mist) : 0;
  const scene = lk.scene.map(v => v * LIGHTS.levelScene[level]);
  const backdrop = on.has('glow') ? lk.glow.map(c => c.map(v => Math.min(1, v * gain)))
                                   : [[0, 0, 0], [0, 0, 0]];
  return { lamp, fill, bounce, scene, backdrop };
}
// The light theme's backdrop: near white in the middle to a soft grey at the corners, tinted a little by the
// time of day's glow (warm at dawn and dusk, cool at night); with the Glow light off, plain.
function lightBackdrop([center]) {
  const top = Math.max(...center, 1e-6), tint = center.map(v => v / top), glow = top > 1e-6 ? 1 : 0;
  return [tint.map(v => 0.955 + 0.04 * glow * (v - 1)), tint.map(v => 0.86 + 0.07 * glow * (v - 1))];
}
function backdropNow() {  // [center, edge]: the theme's
  const dark = lightsNow(lightsOn, lightLevel, 0).backdrop;
  return lightTheme() ? lightBackdrop(dark) : dark;
}
function setHiBackdrop() {  // what the highlight fades the rest toward (VS_HEAD hiFade): black on the dark theme
  const light = lightTheme(), [c, e] = light ? backdropNow() : [[0, 0, 0], [0, 0, 0]];
  const res = [gl.drawingBufferWidth, gl.drawingBufferHeight];
  gl.uniform3fv(P.U.uBgC, c); gl.uniform3fv(P.U.uBgE, e); gl.uniform2fv(P.U.uRes, res); gl.uniform1f(P.U.uHiInk, light ? 1 : 0);
  gl.uniform3fv(P.U.uFBgC, c); gl.uniform3fv(P.U.uFBgE, e); gl.uniform2fv(P.U.uFRes, res); gl.uniform1f(P.U.uFHiInk, light ? 1 : 0);
}
function drawBackdrop() {
  gl.useProgram(BG.prog);
  gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
  gl.uniform2f(BG.U.uRes, gl.drawingBufferWidth, gl.drawingBufferHeight);
  const backdrop = backdropNow();
  gl.uniform3fv(BG.U.uCenter, backdrop[0]); gl.uniform3fv(BG.U.uEdge, backdrop[1]);
  gl.bindBuffer(gl.ARRAY_BUFFER, BG.b);
  for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i);
  gl.enableVertexAttribArray(BG.aXY); gl.vertexAttribPointer(BG.aXY, 2, gl.FLOAT, false, 0, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.disableVertexAttribArray(BG.aXY);
  gl.depthMask(true);
  gl.useProgram(P.prog);
}
