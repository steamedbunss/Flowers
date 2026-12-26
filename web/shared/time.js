const LIGHTS = WEATHER.lights;  // the looks of the times of day, and the Garden's lamps (geometry/lighting.py)
// The time of day (geometry/lighting.py LOOKS): look is the one shown, easing toward the time's (easeLook, every frame).
let timeOfDay = LIGHTS.defaultTime, look = structuredClone(LIGHTS.looks[LIGHTS.defaultTime]);
// The clock (geometry/clock.py, web/shared/clock.js): Time: Auto lights the place by it (timeAuto), at clockSpeed, and its look is
// lookTarget (else null); Weather: Auto follows its forecast.
const CLOCK = makeClockModel(CLOCK_DATA, Rng, LIGHTS.looks);
let timeAuto = false, clockSpeed = CLOCK_DATA.defaultSpeed, weatherAuto = false, lookTarget = null;
function easeLook(shown, target, dt) {  // geometry/lighting.py ease_look
  const k = 1 - Math.exp(-Math.max(dt, 0) / LIGHTS.timeEase);
  const move = (a, b) => Array.isArray(b) ? b.map((y, i) => move(a[i], y)) : a + (b - a) * k;
  const out = {};
  for (const key of Object.keys(target)) out[key] = move(shown[key], target[key]);
  return out;
}

// Time: the Time group: Auto (on or off), how fast the clock runs, and dawn, day, dusk or night (T: the next). Each eases in.
const autoTitle = () => clockSpeed === CLOCK_DATA.defaultSpeed ? 'Auto' : 'Auto ' + CLOCK_DATA.speedTitles[clockSpeed];   // geometry/clock.py auto_title
function setTimeOfDay(k, atOnce = false) {  // the light eases over and the sun crosses the box (atOnce: already there)
  timeAuto = k === 'auto';
  if (timeAuto) stepClock(0, atOnce);   // the clock runs day and night round
  else {
    lookTarget = null;
    timeOfDay = LIGHTS.times.includes(k) ? k : LIGHTS.defaultTime;
    if (atOnce) look = structuredClone(LIGHTS.looks[timeOfDay]);
    stepClock(0);
  }
  showTime();
}
function toggleTimeAuto() { setTimeOfDay(timeAuto ? timeOfDay : 'auto'); }   // off: it stays the time it is
function setClockSpeed(k) {  // kept while no Auto is on, for when one is
  clockSpeed = CLOCK_DATA.speeds[k] ? k : CLOCK_DATA.defaultSpeed;
  showTime();
}
function showTime() {
  sideToggle('time', 'auto', timeAuto);
  sideChosen('time-speed', clockSpeed);
  sideChosen('time', timeAuto ? null : timeOfDay);
  for (const k of LIGHTS.times) sideTag('time', k, timeAuto && k === timeOfDay ? 'now' : '');
  sideValue('time', (timeAuto ? autoTitle() + ' · ' : '') + LIGHTS.timeTitles[timeOfDay]);
}
function cycleTime() { setTimeOfDay(LIGHTS.times[(LIGHTS.times.indexOf(timeOfDay) + 1) % LIGHTS.times.length]); saveState(); }

// The clock (geometry/clock.py; ui/window.py _step_clock): on by dt seconds of animation, it sets the time of day's look (Time: Auto)
// and the weather (Weather: Auto). Which clock counts, and whether it goes on by itself, is the place's to say (place().clock).
let clockSays = '';   // the hour and the forecast, as the Garden's Conditions panel shows them; '' while no Auto is on
function stepClock(dt, atOnce = false) {  // returns the hours it moved on
  const { clock } = place();
  if (clock.still) return 0;
  if (!(timeAuto || weatherAuto)) { showClock(''); return 0; }
  const c = clock.now(), before = c.hours;
  clock.step(dt);
  if (timeAuto) {
    const hour = clock.hour(), name = CLOCK.nameAt(hour);
    if (name !== timeOfDay) { timeOfDay = name; showTime(); }
    lookTarget = CLOCK.lookAt(hour);
    if (atOnce) look = structuredClone(lookTarget);
  }
  if (weatherAuto && !clock.holds()) {
    const kind = c.weather;
    if (kind !== weather.kind || atOnce) { windHeld = null; showWeather(kind, atOnce); }
  }
  showClock(c.text(weatherAuto));
  return c.hours - before;
}
function showClock(text) { if (text !== clockSays) { clockSays = text; SIDES.flowers.showClock(text); } }
