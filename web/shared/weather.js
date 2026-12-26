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
let windHeld = null;   // the wind held by hand (the Garden's Wind slider, 0..1) until the weather changes; null: the weather's own

// Weather: the Weather group (Auto or a kind); W goes to the next. Each fades in.
const WEATHER_CHOICES = ['auto', ...WEATHER.kinds];   // Auto: the clock's forecast (geometry/clock.py)
const nextWeather = () => WEATHER.kinds[(WEATHER.kinds.indexOf(weather.kind) + 1) % WEATHER.kinds.length];
function setWeather(kind, atOnce = false) {  // atOnce: already there (the saved weather); its own wind comes back
  windHeld = null;                           // 'auto': the clock's forecast from now on
  weatherAuto = kind === 'auto';
  showWeather(weatherAuto ? place().clock.now().weather : kind, atOnce);
  stepClock(0);
}
function showWeather(kind, atOnce = false) {  // this weather in the box and on the button (Flower Sim's too)
  if (atOnce) weather = weatherState(kind); else weather.kind = kind;
  const auto = weatherAuto && !place().clock.still, title = (auto ? 'Auto · ' : '') + WEATHER.titles[kind];
  sideChosen('weather', auto ? 'auto' : kind); sideValue('weather', title);
  sideTag('weather', 'auto', auto ? WEATHER.titles[kind] : '');
}
function cycleWeather() { setWeather(nextWeather()); saveState(); }
