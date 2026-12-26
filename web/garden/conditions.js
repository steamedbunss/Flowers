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
windSlider.addEventListener('input', () => { windHeld = +windSlider.value / 100; condShown = ''; showConditions(); });
windSlider.addEventListener('change', saveState);
for (const [slider, name] of [[waterSlider, 'water'], [tempSlider, 'temp'], [foodSlider, 'food']]) {
  slider.addEventListener('input', () => { conditions[name] = +slider.value; showConditions(); });
  slider.addEventListener('pointerdown', () => { condHeld = name; });
  slider.addEventListener('change', saveState);
}
addEventListener('pointerup', () => { if (condHeld) { condHeld = null; saveState(); } });
addEventListener('pointercancel', () => { condHeld = null; });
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
const condClock = document.getElementById('condClock');   // the clock's readout on the panel
function showCondClock(text) { condClock.textContent = text; condClock.hidden = !text; }
