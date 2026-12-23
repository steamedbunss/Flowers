let weatherParticles = null;  // {b (buffer), sets [[name, first, count]], low, size (the box above the ground)}
gl.useProgram(P.prog);

// The weather now (geometry/weather.py WeatherState): its kind and what it has brought so far; stepWeather
// moves it on with the animation (it stands still while paused).
const toward = (v, goal, up, down, dt) => goal > v ? Math.min(goal, v + dt / up) : Math.max(goal, v - dt / down);
function weatherState(kind) {
  const e = WEATHER.effects[kind], amounts = {};
  for (const k of WEATHER.amounts) amounts[k] = e.particles[k] || 0;
  return { kind, amounts, gust: e.gust, light: e.light.slice(), snow: e.snow, flash: e.flash || 0, gloom: e.gloom, time: 0,
           melted: 0, drift: 0 };
}
function flashAt(time) {  // geometry/weather.py flash_at: one flash in each window of FLASH_EVERY seconds
  const every = WEATHER.flashEvery, win = Math.floor(time / every);
  const r = ((Math.sin(win * 12.9898) * 43758.5453) % 1 + 1) % 1;  // (Python's % is never negative)
  const age = time - every * (win + 0.15 + 0.7 * r);
  if (age < 0) return 0;
  return Math.exp(-age / 0.07) + (age > 0.18 ? 0.6 * Math.exp(-Math.max(age - 0.18, 0) / 0.06) : 0);
}
function litNow(w, scene = [1, 1, 1]) {  // geometry/weather.py lit: the weather's light in the Light setting's, with any lightning at full strength
  const flash = w.flash > 0 ? WEATHER.flashGain * w.flash * flashAt(w.time) : 0;
  return w.light.map((v, k) => v * (scene[k] + flash));
}
function stepWeather(w, dt, gust = null) {  // gust: the wind held there (the Wind slider), not the kind's
  w.melted = 0;
  if (dt <= 0) return;
  const e = WEATHER.effects[w.kind], fade = WEATHER.fade, lightTime = fade / WEATHER.lightStep;
  for (const k of WEATHER.amounts) w.amounts[k] = toward(w.amounts[k], e.particles[k] || 0, fade, fade, dt);
  w.gust = gust === null ? toward(w.gust, e.gust, fade, fade, dt) : toward(w.gust, gust, WEATHER.heldFade, WEATHER.heldFade, dt);
  w.light = w.light.map((v, i) => toward(v, e.light[i], lightTime, lightTime, dt));
  w.drift += w.gust * dt;
  w.flash = toward(w.flash, e.flash || 0, fade, fade, dt);
  w.gloom = toward(w.gloom, e.gloom, fade, fade, dt);
  w.time += dt;
  const snow = toward(w.snow, e.snow, WEATHER.snowTime, WEATHER.meltTime, dt);
  w.melted = Math.max(0, w.snow - snow);  // wets the soil (stepConditions)
  w.snow = snow;
}
let weather = weatherState(savedState && WEATHER.kinds.includes(savedState.weather) ? savedState.weather : 'clear');
function gustAt(x, y, z, g, t) {  // render/motion.py gust_offset: the wind leans the plant
  if (g <= 0) return [0, 0, 0];
  const h = Math.max(y - WEATHER.ground, 0) / WEATHER.side, w = h * h;
  const push = 0.55 + 0.30 * Math.sin(t * 1.3 + y * 0.7) + 0.15 * Math.sin(t * 3.1 + x * 2.0 + z * 1.3);
  return [g * w * WEATHER.gustLean * push, -g * w * 0.08 * push * h, g * w * WEATHER.gustSide * Math.sin(t * 2.3 + y * 1.5)];
}
function drawWeather(R, f, asp, D, shift, ps, light) {
  const wp = weatherParticles;
  if (!wp) return;
  const amounts = Object.assign({}, weather.amounts, { sun: (weather.amounts.sun || 0) * look.sun_amount });  // as bright as the time of day has it (none at night)
  const sets = wp.sets.filter(([name]) => (amounts[WEATHER.amountOf[name]] || 0) > 0.001);
  if (!sets.length) return;
  gl.useProgram(WP.prog);
  const U = WP.U, loc = WP.loc, S = 36;
  gl.uniformMatrix3fv(U.uR, false, R); gl.uniform1f(U.uT, t); gl.uniform1f(U.uF, f); gl.uniform1f(U.uAsp, asp);
  gl.uniform1f(U.uShift, shift); gl.uniform1f(U.uDist, D);
  gl.uniform1f(U.uGust, weather.gust); gl.uniform1f(U.uDrift, weather.drift);
  gl.uniform1f(U.uGloom, weather.gloom); gl.uniform3fv(U.uLight, light); gl.uniform3fv(U.uSunAt, look.sun);
  gl.uniform1f(U.uInk, lightTheme() ? 1 : 0);
  gl.uniform3fv(U.uLow, wp.low); gl.uniform3fv(U.uSize, wp.size);
  gl.bindBuffer(gl.ARRAY_BUFFER, wp.b);
  gl.enableVertexAttribArray(loc.aUnit); gl.vertexAttribPointer(loc.aUnit, 3, gl.FLOAT, false, S, 0);
  gl.enableVertexAttribArray(loc.aColW); gl.vertexAttribPointer(loc.aColW, 4, gl.FLOAT, false, S, 12);
  gl.enableVertexAttribArray(loc.aSP); gl.vertexAttribPointer(loc.aSP, 2, gl.FLOAT, false, S, 28);
  gl.depthMask(false);
  for (const [name, first, count] of sets) {
    gl.uniform1f(U.uAmt, amounts[WEATHER.amountOf[name]]);
    gl.uniform1f(U.uKind, WEATHER.shaderKind[name]);
    gl.uniform1f(U.uCloud, name === 'cloud' ? 1 : name === 'overcast' ? 2 : 0);
    gl.uniform1f(U.uPs, Math.max(1, ps * (WEATHER.pointScale[name] || 1)));
    gl.drawArrays(name === 'rain' ? gl.LINES : gl.POINTS, first, count);  // rain: a line a drop
  }
  gl.depthMask(true);
  gl.useProgram(P.prog);
}

// The conditions (geometry/conditions.py): the soil's water and the temperature, moved by the weather
// (rain wets, sun and wind dry, the soil drains at its own speed) or set with the sliders; and how the
// plant takes them: its stresses, building over COND.build seconds and recovering over COND.recover. The soil's
// food drifts toward the soil's own level, and rain washes it out; the wind does no harm in the Garden.
function needsOf(type) {
  const [waterBand, tempBand, cold] = COND.needs[type] || ['moderate', 'mild', 'hardy'];
  const special = COND.special[type] || {}, sooner = special.heat_sooner || 0;
  const [low, high, stressed] = COND.tempRange[tempBand];
  return { type, water: COND.waterRange[waterBand], temp: [low, high - sooner, stressed - sooner], cold,
           limit: COND.coldLimit[cold], wetBuild: COND.build * (special.wet_build || 1),
           feed: COND.feedRange[COND.feed[type] || 'moderate'], wind: COND.windTolerance[COND.windOf[type] || 'average'] };
}
function severity(n, water, temp, food = null, wind = 0) {
  let cold = clamp((n.limit + 4 - temp) / 6);
  if (n.cold === 'hardy') cold = Math.max(cold, COND.hardyFrost * clamp((COND.frostBlooms + 1 - temp) / 3));
  return { too_wet: clamp((water - n.water[1]) / 20), too_dry: clamp((n.water[0] - water) / 25), too_cold: cold,
           too_hot: clamp((temp - n.temp[1]) / (n.temp[2] - n.temp[1] + 4)),
           hungry: food === null ? 0 : clamp((n.feed[0] - food) / 25), overfed: food === null ? 0 : clamp((food - n.feed[1]) / 20),
           wind: clamp((wind - n.wind) / COND.windSpan) };
}
const noStress = () => Object.fromEntries(COND.stresses.map(k => [k, 0]));
const conditions = { water: COND.startWater, temp: COND.startTemp, needs: needsOf(flowerType), stress: noStress() };
conditions.food = (conditions.needs.feed[0] + conditions.needs.feed[1]) / 2;
if (savedState && typeof savedState.food === 'number') conditions.food = clamp(savedState.food, COND.foodMin, COND.foodMax);
if (savedState && typeof savedState.water === 'number') conditions.water = clamp(savedState.water, COND.waterMin, COND.waterMax);
if (savedState && typeof savedState.temp === 'number') conditions.temp = clamp(savedState.temp, COND.tempMin, COND.tempMax);
let condHeld = null;  // the slider held down: it stays where it is
function stepConditions(dt, kind, melted, soil, shift = 0) {  // shift: °C the time of day moves the weather's temperature
  const c = conditions;
  if (c.needs.type !== flowerType) {  // a new plant: unstressed, in its own soil watered to suit it (geometry/conditions.py plant)
    c.needs = needsOf(flowerType); c.stress = noStress(); c.water = (c.needs.water[0] + c.needs.water[1]) / 2;
    c.food = (c.needs.feed[0] + c.needs.feed[1]) / 2;
  }
  if (dt <= 0) return;
  const k = COND.climate[kind], drain = (COND.drain[soil] || 1) * (c.temp < 0 ? COND.frozen : 1);
  const rainIn = k.rain * dt + COND.meltWater * melted;
  let water = c.water + rainIn;
  water -= k.dry * drain * dt;
  if (water > COND.field) water -= COND.drainRate * drain * (water - COND.field) / (COND.waterMax - COND.field) * dt;
  c.water = clamp(water, COND.waterMin, COND.waterMax);
  const pull = k.pull * dt;
  c.temp = clamp(c.temp + clamp(k.temp + shift - c.temp, -pull, pull), COND.tempMin, COND.tempMax);
  if (condHeld === 'water') c.water = +waterSlider.value;
  if (condHeld === 'temp') c.temp = +tempSlider.value;
  const food = COND.soilFood[soil] ?? 50;
  c.food = clamp(c.food + (food - c.food) * COND.mineralize * dt - COND.leach * rainIn * (COND.drain[soil] || 1), COND.foodMin, COND.foodMax);
  if (condHeld === 'food') c.food = +foodSlider.value;
  const target = severity(c.needs, c.water, c.temp, c.food);
  for (const name of COND.stresses) {
    const build = name === 'too_wet' ? c.needs.wetBuild : (COND.builds[name] ?? COND.build);
    c.stress[name] = toward(c.stress[name], target[name], build, COND.recover, dt);
  }
}
const wetLook = water => clamp((water - COND.wetFrom) / (COND.wetTo - COND.wetFrom));
const waterWord = w => w < 15 ? 'parched' : w < 35 ? 'dry' : w < 60 ? 'moist' : w < 80 ? 'wet' : 'soggy';
function conditionsStatus() {
  const c = conditions;
  const shown = COND.stresses.filter(n => c.stress[n] >= COND.shows).sort((a, b) => c.stress[b] - c.stress[a]);
  let mood = 'Happy';
  if (shown.length) {
    const words = shown.map(n => COND.words[n]);
    mood = words.length > 1 ? words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1] : words[0];
    mood = mood[0].toUpperCase() + mood.slice(1);
  }
  return { text: `Soil: ${waterWord(c.water)} · ${c.temp.toFixed(0)} °C · ${mood}`, happy: !shown.length };
}
// The panel (ui/conditions_panel.py): each slider's track shades the flower's comfortable range green.
const conditionsPanel = document.getElementById('conditionsPanel'), condStatus = document.getElementById('condStatus');
const waterSlider = document.getElementById('waterSlider'), tempSlider = document.getElementById('tempSlider');
const waterValue = document.getElementById('waterValue'), tempValue = document.getElementById('tempValue');
const windSlider = document.getElementById('windSlider'), windValue = document.getElementById('windValue');
const foodSlider = document.getElementById('foodSlider'), foodValue = document.getElementById('foodValue');
let windHeld = null;   // the Wind slider: null (the weather's wind) or the wind held there (0..1) until the weather changes
windSlider.addEventListener('input', () => { windHeld = +windSlider.value / 100; condShown = ''; showConditions(); });
windSlider.addEventListener('change', saveState);
for (const [slider, name] of [[waterSlider, 'water'], [tempSlider, 'temp'], [foodSlider, 'food']]) {
  slider.addEventListener('input', () => { conditions[name] = +slider.value; showConditions(); });
  slider.addEventListener('pointerdown', () => { condHeld = name; });
  slider.addEventListener('change', saveState);
}
addEventListener('pointerup', () => { if (condHeld) { condHeld = null; saveState(); } });
addEventListener('pointercancel', () => { condHeld = null; });
const trackFor = (low, high, a, b) => {
  const p = v => ((v - low) / (high - low) * 100).toFixed(1) + '%';
  const rest = 'var(--track-rest)', green = 'var(--track-good)';  // (the theme's: CSS)
  return `linear-gradient(to right, ${rest} ${p(a)}, ${green} ${p(a)}, ${green} ${p(b)}, ${rest} ${p(b)})`;
};
let condShown = '';
function showConditions() {  // only when what it shows changes
  const c = conditions, status = conditionsStatus();
  const w = Math.round(c.water), tc = Math.round(c.temp), f = Math.round(c.food);
  const wind = Math.round(100 * (windHeld !== null ? windHeld : weather.gust));
  const key = [w, tc, f, wind, status.text, c.needs.type].join('|');
  if (key === condShown) return;
  condShown = key;
  if (condHeld !== 'water' && document.activeElement !== waterSlider) waterSlider.value = w;
  if (condHeld !== 'temp' && document.activeElement !== tempSlider) tempSlider.value = tc;
  if (document.activeElement !== windSlider) windSlider.value = wind;
  if (condHeld !== 'food' && document.activeElement !== foodSlider) foodSlider.value = f;
  foodValue.textContent = f;
  foodSlider.style.setProperty('--track', trackFor(COND.foodMin, COND.foodMax, c.needs.feed[0], c.needs.feed[1]));
  foodSlider.setAttribute('aria-valuetext', `food ${f}`);
  waterValue.textContent = w + ' %'; tempValue.textContent = tc + ' °C'; windValue.textContent = wind + ' %';
  windSlider.style.setProperty('--track', 'var(--track-rest)');
  windSlider.setAttribute('aria-valuetext', `${wind} percent`);
  waterSlider.style.setProperty('--track', trackFor(COND.waterMin, COND.waterMax, ...c.needs.water));
  tempSlider.style.setProperty('--track', trackFor(COND.tempMin, COND.tempMax, c.needs.temp[0], c.needs.temp[1]));
  waterSlider.setAttribute('aria-valuetext', `${w} percent, ${waterWord(c.water)}`);
  tempSlider.setAttribute('aria-valuetext', `${tc} degrees`);
  condStatus.textContent = status.text;
  condStatus.classList.toggle('troubled', !status.happy);
}
function layoutConditions() {  // beside the growth slider, or above it on the left
  const bar = growthBar.getBoundingClientRect(), margin = innerWidth <= 600 ? 16 : 28;
  conditionsPanel.classList.toggle('stacked', margin + conditionsPanel.offsetWidth + 12 > bar.left);
}
addEventListener('resize', layoutConditions);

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

