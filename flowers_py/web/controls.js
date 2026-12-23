// --- Part labels: the names of the flower's parts, with arrows (render/labels.py) ---
// geometry/labels.py gives each label a few anchors (points of the bouquet with their
// motion seeds); every frame they move and turn like the shader moves them, the arrow
// points at the one nearest the viewer, and the label sits just outside the bouquet's
// outline on that side. Same rules and numbers as render/labels.py: keep them alike.
const LABEL = { GAP: 26, SPACE: 6, EDGE: 10, TOP: 64, SWITCH: 0.12, FALLEN: 0.6, DIM: 0.35, EASE: 10, FADE: 8, CARD_GAP: 8 };
const labelButtons = document.getElementById('labelButtons');
const labelArrows = document.getElementById('labelArrows');
const partCard = document.getElementById('partCard');
// Narrow windows (the page's phone layout, max-width 760px: page.css): no room for floating labels, so the
// labels hide and the parts are tapped instead; the card becomes a bubble with arrows through them (tapParts).
const narrowView = matchMedia('(max-width:760px)');
const partHint = document.getElementById('partHint'), partCardCount = document.getElementById('partCardCount');
const flowerInfoBox = document.getElementById('flowerInfo');
const labelView = { layer: null, labels: [], buttons: [], arrows: [], glows: [], chosen: [], pos: [], alpha: [], sizes: [], open: null, hover: null };
let labelsOn = false;
// The part lit up in the flower while its label is hovered or its card is open (ui/window.py _step_highlight):
// its number (geometry/helpers.py PART_IDS) and how far (0..1, fading in HIGHLIGHT_FADE s).
const highlight = { part: 0, amount: 0 }, HIGHLIGHT_FADE = 0.15;
function stepHighlight(target, dt) {
  if (target && target !== highlight.part && highlight.amount <= 0) highlight.part = target;
  const goal = target && target === highlight.part ? 1 : 0, step = dt / HIGHLIGHT_FADE;
  highlight.amount = goal > highlight.amount ? Math.min(goal, highlight.amount + step) : Math.max(goal, highlight.amount - step);
  if (highlight.amount <= 0 && !target) highlight.part = 0;
}

function labelData(data) {  // what a bouquet layer keeps for its labels: anchors, outline samples, root time
  const sample = (values, count) => {  // xyz of up to `count` points spread evenly through a packed buffer
    const n = values.length / 11, k = Math.min(n, count), out = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { const j = Math.floor((i + 0.5) * n / k) * 11; out.set(values.subarray(j, j + 3), i * 3); }
    return out;
  };
  let rootsTime = 0;
  for (let j = 6; j < data.roots.length; j += 11) rootsTime = Math.max(rootsTime, data.roots[j]);
  // The opening pieces' pivots and axes, for the uniforms (web/web_entry.py pieces).
  const piv = new Float32Array(3 * OPEN.maxPieces), ax = new Float32Array(3 * OPEN.maxPieces);
  (data.pieces || []).forEach((row, i) => { piv.set(row.slice(0, 3), 3 * i); ax.set(row.slice(3, 6), 3 * i); });
  return { labels: data.labels || [], outline: sample(data.pts, 900), rootOutline: sample(data.roots, 300), rootsTime,
           growth: data.growth || null, pieces: { piv, ax } };
}

function setLabelsOn(on) {
  labelsOn = on;
  sideToggle('view', 'labels', on);
  if (!on) closeCard(false);
}
function toggleLabels() { setLabelsOn(!labelsOn); saveState(); }
setLabelsOn(!(savedState && savedState.labels === false));   // on at first

// Growth (ui/window.py toggle_growth): each new plant grows in place; off, it blows in whole. Turned
// off, a plant still growing shows whole at once (its roots go on growing) and stays in bloom; turned back on,
// the plant on screen lives on from its bloom and can be dragged on the life bar again.
function setGrowthOn(on) {
  growthOn = on;
  sideToggle('plant', 'growth', on);
  if (!on) { for (const layer of [cur, inc]) if (layer) { layer.whole = false; endLife(layer); } }
  else draggableAgain();
  setGrowSpeed(growSpeed);  // greyed out while Growth is off
}
function draggableAgain() {  // Growth is on: the plant on screen, if shown whole, can be dragged on the life bar again,
  if (!growthOn || change || play === 'sim' || !cur || cur.whole) return;   // as it is: fully grown (roots still growing finish)
  cur.whole = true;
  cur.growClock = Math.max(cur.growClock || 0, cur.growth && cur.growth.end || 0);
}
function toggleGrowth() { setGrowthOn(!growthOn); saveState(); }
// Speed (ui/window.py toggle_speed): the growth clocks run 1x or 2x as fast, from now on. Only while
// Growth is on (off, only the roots grow, at the speed chosen).
function setGrowSpeed(speed) {
  growSpeed = speed;
  sideTag('plant', 'speed', speed + '×');
  sideEnabled('plant', 'speed', growthOn);
  sideValue('plant', `Growth ${growthOn ? 'on' : 'off'} · ${speed}×`);
}
function toggleSpeed() {
  if (!growthOn) return;
  setGrowSpeed(GROW_SPEEDS[(GROW_SPEEDS.indexOf(growSpeed) + 1) % GROW_SPEEDS.length]); saveState();
}
setGrowthOn(growthOn);  // the buttons show the saved choices
// Weather: the Weather group (Auto or a kind); W goes to the next. Each fades in.
const WEATHER_CHOICES = ['auto', ...WEATHER.kinds];   // Auto: the clock's forecast (geometry/clock.py)
const nextWeather = () => WEATHER.kinds[(WEATHER.kinds.indexOf(weather.kind) + 1) % WEATHER.kinds.length];
function setWeather(kind, atOnce = false) {  // atOnce: already there (the saved weather); its own wind comes back
  windHeld = null;                           // 'auto': the clock's forecast from now on
  weatherAuto = kind === 'auto';
  showWeather(weatherAuto ? gameClock.weather : kind, atOnce);
  stepClock(0);
}
function showWeather(kind, atOnce = false) {  // this weather in the box and on the button (Flower Sim's too)
  if (atOnce) weather = weatherState(kind); else weather.kind = kind;
  const auto = weatherAuto && play === 'garden', title = (auto ? 'Auto · ' : '') + WEATHER.titles[kind];
  sideChosen('weather', auto ? 'auto' : kind); sideValue('weather', title);
  sideTag('weather', 'auto', auto ? WEATHER.titles[kind] : '');
}
function cycleWeather() { setWeather(nextWeather()); saveState(); }
setWeather(savedState && WEATHER.kinds.includes(savedState.weather) ? savedState.weather : 'auto', true);   // Auto at first, like Time

// The Soil list (ui/menu.py SOIL_CHOICES): each flower in its best soil, or every flower in one kind.
const SOIL_CHOICES = ['best', ...Object.keys(SOIL_INFO.soils)];
function chooseSoil(k) {
  soilChoice = SOIL_CHOICES.includes(k) ? k : 'best';
  const title = soilChoice === 'best' ? 'Best' : SOIL_INFO.soils[soilChoice].name;
  sideChosen('soil', soilChoice); sideValue('soil', title);
  flowerSoil.textContent = soilLine(FLOWERS[activeIndex] ? FLOWERS[activeIndex].type : flowerType);
  resoil();
}
chooseSoil(savedState && SOIL_CHOICES.includes(savedState.soil) ? savedState.soil : 'best');
if (savedState && typeof savedState.wind === 'number') windHeld = clamp(savedState.wind);

// Light: the Light group, the brightness (one chosen) and the lights (each on or off, geometry/lighting.py). I opens it.
function lightSummary() {  // geometry/lighting.py summary
  return lightsOn.size === 0 ? 'Off' : LIGHTS.levelTitles[lightLevel];
}
function showLights() {
  sideChosen('light', lightLevel);
  for (const k of LIGHTS.lights) sideToggle('light', k, lightsOn.has(k));
  sideValue('light', lightsOn.size ? `${LIGHTS.levelTitles[lightLevel]} · ${lightsOn.size} on` : 'Off');
}
if (savedState && Array.isArray(savedState.lights) && LIGHTS.levels.includes(savedState.brightness)) {
  lightsOn = new Set(savedState.lights.filter(k => LIGHTS.lights.includes(k))); lightLevel = savedState.brightness;
  if (savedState.lights.includes('night') && !savedState.time) savedState.time = 'night';   // (Night was a light before)
}
showLights();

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
{ // Auto at first: the days go by, the plant lives. (Auto 4x was one entry before: geometry/clock.py saved_time.)
  const s = savedState || {}, was4 = s.time === 'auto4';
  clockSpeed = was4 ? 'x4' : CLOCK_DATA.speeds[s.clockSpeed] ? s.clockSpeed : CLOCK_DATA.defaultSpeed;
  setTimeOfDay(!was4 && LIGHTS.times.includes(s.time) ? s.time : 'auto', true);
}

// The clock (geometry/clock.py; ui/window.py _step_clock): on by dt seconds of animation, it sets the time
// of day's look (Time: Auto) and the weather (Weather: Auto); the Conditions panel shows it. Garden only.
function stepClock(dt, atOnce = false) {  // returns the hours it moved on
  if (play === 'sim') return 0;
  if (!(timeAuto || weatherAuto)) { showClock(''); return 0; }
  const c = gameClock, before = c.hours;
  c.step(dt, CLOCK_DATA.speeds[clockSpeed]);
  if (timeAuto) {
    const name = CLOCK.nameAt(c.hour);
    if (name !== timeOfDay) { timeOfDay = name; showTime(); }
    lookTarget = CLOCK.lookAt(c.hour);
    if (atOnce) look = structuredClone(lookTarget);
  }
  if (weatherAuto) {
    const kind = c.weather;
    if (kind !== weather.kind || atOnce) { windHeld = null; showWeather(kind, atOnce); }
  }
  showClock(c.text(weatherAuto));
  return c.hours - before;
}
function showClock(text) {
  if (condClock.textContent === text && condClock.hidden === !text) return;
  condClock.textContent = text; condClock.hidden = !text;
}

// The life cycle (geometry/lifecycle.py, web/lifecycle.js; ui/window.py _step_life): a new plant grows quickly to
// full bloom by its growth clock; from then on the Garden's clock ages it, day by day, round and round. It stands
// still while the clock does (a Time and a Weather chosen by hand), while paused, and while the life bar is held.
const NO_VITAL = [0, 0, 0, 0];
let savedLife = savedState && Array.isArray(savedState.life) && savedState.life.length === 3 && savedState.life.every(Number.isFinite) ? savedState.life : null;
function lifeOf(layer) {  // this plant's life (made the first time), or null if it has none now
  if (play !== 'garden' || !growthOn || !layer || !layer.whole || !layer.growth || layer.growClock === null) return null;
  if (!layer.life) {
    layer.life = new LIFE.Life(LIFE.kindOf(layer.flowerType), layer.growth, layer.growClock);
    if (savedLife) {   // the page came back (a reload): the same plant lives on from where it was
      const [days, cycle, strain] = savedLife;
      if (layer.flowerType === savedState.flower && layer.seed === savedState.seed) Object.assign(layer.life, { days, cycle, strain, quick: false });
      savedLife = null;
    }
  }
  return layer.life;
}
function endLife(layer) {  // the plant as it is without one: full grown, unless it is still growing up
  if (layer.life && (!layer.life.quick || layer.life.cycle)) layer.growClock = layer.growth.end;
  layer.life = null; layer.rootClock = null;
}
function showLife(layer) {
  const life = layer.life, now = life.look();
  if (!life.quick) layer.growClock = now.grow;
  layer.rootClock = now.roots > now.grow ? now.roots : null;   // (its own only when they differ)
  if (layer === cur) vital = now.vital;
}
function stepLife(hours) {
  if (play !== 'garden') return;
  const layer = growingLayer(), life = lifeOf(layer);
  if (!life) { if (layer) vital = NO_VITAL; return; }
  if (!scrubbing) {
    if (life.quick) life.follow(layer.growClock);
    life.step(hours, layer === cur ? Math.max(...COND.stresses.map(k => conditions.stress[k])) : 0);
  }
  showLife(layer);
}

// The life bar (ui/growth_bar.py, ui/window.py growing_layer): where the plant is in its life, from seed to rest,
// with its stages (geometry/lifecycle.py), as long as their days. Dragging it shows the plant at any moment,
// backward too; it stands still while held, then lives on (a plant not yet in bloom grows up quickly). It works on
// the plant growing in place during a change and on the one on screen; greyed out while Growth is off and while the
// old bouquet is blowing away. Keys (when it has focus): Left/Right (Shift: a day), Home/End.
const growthBar = document.getElementById('growthBar');
layoutConditions();  // the conditions panel beside it, or above it (again whenever either changes size)
if (window.ResizeObserver) new ResizeObserver(layoutConditions).observe(growthBar);
const gbTrack = growthBar.querySelector('.gb-track'), gbFill = growthBar.querySelector('.gb-fill');
const gbKnob = growthBar.querySelector('.gb-knob'), gbTicks = growthBar.querySelector('.gb-ticks');
const gbTime = growthBar.querySelector('.gb-time');
const LIFE_STEP = 0.1;   // days per arrow key
let scrubbing = false, gbPointer = null;
const gb = { kind: null, end: 1, value: -1, active: null, stage: -1, says: '', stages: [] };
function growingLayer() {
  if (change) return inc && inc.whole && inc.growClock !== null ? inc : null;
  return cur;
}
function growthBarTop() {  // the part labels stay above it; Flower Sim: the dock and the hint over it (ui/menu.py labels_floor)
  if (play === 'sim') return Math.min(simPanel.getBoundingClientRect().top, simEl.hint.hidden ? Infinity : simEl.hint.getBoundingClientRect().top) - 4;
  const r = growthBar.getBoundingClientRect();
  return r.height > 0 ? r.top - 4 : Infinity;
}
function setLifeStages(kind) {
  gb.kind = kind;
  const starts = LIFE.startsOf(kind);
  gb.end = starts[starts.length - 1];
  gbTicks.textContent = '';
  gb.stages = LIFE_DATA.stages.map(([, name], i) => {
    const tick = document.createElement('div'); tick.className = 'gb-tick'; tick.style.left = (100 * starts[i] / gb.end) + '%';
    const label = document.createElement('div'); label.className = 'gb-stage'; label.textContent = name;
    label.style.left = (50 * (starts[i] + starts[i + 1]) / gb.end) + '%';   // in the middle of its stage
    gbTicks.append(tick, label);
    return { start: starts[i], middle: (starts[i] + starts[i + 1]) / 2 / gb.end, tick, label };
  });
  growthBar.setAttribute('aria-valuemax', gb.end.toFixed(0));
  gb.value = -1; gb.stage = -1;
}
function fitStageNames() {  // the stage it is in always says its name; the others where there's room (like the app)
  const width = gbTrack.getBoundingClientRect().width, taken = [];
  if (!width || gb.stage < 0) return;
  const order = [gb.stage, ...gb.stages.keys()].filter((i, k) => k === 0 || i !== gb.stage);
  for (const i of order) {
    const s = gb.stages[i], half = s.label.offsetWidth / 2 + 3, x = s.middle * width;
    const free = taken.every(([a, b]) => x + half <= a || x - half >= b);
    s.label.style.visibility = free ? 'visible' : 'hidden';
    if (free) taken.push([x - half, x + half]);
  }
}
if (window.ResizeObserver) new ResizeObserver(fitStageNames).observe(gbTrack);
function showLifeValue(life, type) {
  const stage = life.stage, value = life.days;
  if (stage !== gb.stage) {
    gb.stage = stage;
    gb.stages.forEach((s, i) => { s.label.classList.toggle('now', i === stage); });
    fitStageNames();
    gb.value = -1;
  }
  const name = LIFE_DATA.stages[stage][1];
  const says = `${name}. ${LIFE.stageText(type, stage)} ${timeAuto || weatherAuto ? '' : LIFE_DATA.still + ' '}(${LIFE_DATA.kindTitles[life.kind]}. Drag to see it at any moment of its life.)`;
  if (gb.active && says !== gb.says) { gb.says = says; growthBar.title = says; }
  if (Math.abs(value - gb.value) < 0.002) return;
  gb.value = value;
  const pc = (100 * value / gb.end) + '%', text = life.text();
  gbFill.style.width = pc; gbKnob.style.left = pc;
  if (gbTime.textContent !== text) gbTime.textContent = text;
  for (const s of gb.stages) { const on = value >= s.start; s.tick.classList.toggle('reached', on); s.label.classList.toggle('reached', on); }
  growthBar.setAttribute('aria-valuenow', value.toFixed(1));
  growthBar.setAttribute('aria-valuetext', `${name}, ${text.toLowerCase()}`);
}
function setGrowthBarActive(active) {
  if (active === gb.active) return;
  gb.active = active; gb.says = '';
  if (!active && scrubbing) endScrub();
  growthBar.setAttribute('aria-disabled', String(!active));
  if (!active) growthBar.title = 'Its life, from seed to rest (turn Growth on to use it)';
}
function updateGrowthBar() {
  const layer = growingLayer(), life = lifeOf(layer);
  setGrowthBarActive(!!life);
  if (!layer || play !== 'garden') return;
  const kind = LIFE.kindOf(layer.flowerType);
  if (kind !== gb.kind) setLifeStages(kind);
  showLifeValue(life || new LIFE.Life(kind, layer.growth || { stages: [], end: 1 }, 1e6), layer.flowerType);   // (without one: in bloom)
}
function scrubTo(days) {  // the plant shows itself at that moment of its life
  const layer = growingLayer(), life = lifeOf(layer);
  if (!life) return;
  life.scrub(days); showLife(layer); showLifeValue(life, layer.flowerType);
}
function trackDays(clientX) {
  const r = gbTrack.getBoundingClientRect();
  return clamp((clientX - r.left) / Math.max(r.width, 1)) * gb.end;
}
function endScrub() {
  scrubbing = false;
  growthBar.classList.remove('dragging');
  if (gbPointer !== null) { try { growthBar.releasePointerCapture(gbPointer); } catch (e) { /* already released */ } }
  gbPointer = null;
  releaseLife();
}
function releaseLife() { const life = lifeOf(growingLayer()); if (life) life.release(); }
growthBar.addEventListener('pointerdown', e => {
  e.stopPropagation();  // not a Drag 360 turn
  if (!gb.active || e.button !== 0) return;
  scrubbing = true; gbPointer = e.pointerId;
  growthBar.setPointerCapture(e.pointerId);
  growthBar.classList.add('dragging');
  scrubTo(trackDays(e.clientX));
  e.preventDefault();
});
growthBar.addEventListener('pointermove', e => { if (scrubbing && e.pointerId === gbPointer) scrubTo(trackDays(e.clientX)); });
growthBar.addEventListener('pointerup', e => { if (e.pointerId === gbPointer) endScrub(); });
growthBar.addEventListener('pointercancel', e => { if (e.pointerId === gbPointer) endScrub(); });
growthBar.addEventListener('keydown', e => {
  if (!gb.active) return;
  const step = e.shiftKey ? 1 : LIFE_STEP;
  const target = { ArrowLeft: gb.value - step, ArrowRight: gb.value + step, Home: 0, End: gb.end }[e.key];
  if (target === undefined) return;
  scrubTo(target); releaseLife();
  e.preventDefault(); e.stopPropagation();
});

function setLabelScene(layer) {
  closeCard(false);
  const L = labelView;
  L.layer = layer; L.labels = layer.labels || [];
  labelButtons.replaceChildren(); labelArrows.replaceChildren();
  L.hover = null;
  L.buttons = L.labels.map((label, i) => {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'part-label'; button.textContent = label.title;
    button.setAttribute('aria-expanded', 'false'); button.setAttribute('aria-controls', 'partCard');
    button.addEventListener('click', () => labelView.open === i ? closeCard(false) : openCard(i));
    // Hovered (or focused with the keyboard): its part lights up in the flower.
    const enter = () => { labelView.hover = i; }, leave = () => { if (labelView.hover === i) labelView.hover = null; };
    button.addEventListener('pointerenter', enter); button.addEventListener('pointerleave', leave);
    button.addEventListener('focus', () => { if (button.matches(':focus-visible')) enter(); });  // keyboard focus, not a click's
    button.addEventListener('blur', leave);
    labelButtons.appendChild(button);
    return button;
  });
  const path = cls => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    if (cls) el.setAttribute('class', cls);
    labelArrows.appendChild(el);
    return el;
  };
  L.glows = L.labels.map(() => path('glow'));   // the lines' soft glow, under the lines
  L.arrows = L.labels.map(() => path(''));
  L.sizes = L.buttons.map(b => [b.offsetWidth, b.offsetHeight]);
  L.chosen = L.labels.map(() => 0); L.pos = L.labels.map(() => null); L.alpha = L.labels.map(() => 0);
  L.symptoms = null; symptomKey = '';
  updateSymptomLabels();
}

// A stressed plant's labels say what it shows (geometry/symptoms.py symptom_card): "Leaf" becomes "Yellowing leaf".
function symptomCard(part) {
  const cards = COND.cards[part];
  if (!cards) return null;
  let best = null;
  for (const name of COND.stresses) {
    const v = conditions.stress[name];
    if (cards[name] && v >= COND.shows && (!best || v > best[0])) best = [v, name];
  }
  if (!best) return null;
  const n = conditions.needs, flower = FLOWERS.find(f => f.type === n.type);
  const note = `${flower ? flower.title : n.type}: happiest at ${n.water[0].toFixed(0)}\u2013${n.water[1].toFixed(0)} % water, ${n.temp[0].toFixed(0)}\u2013${n.temp[1].toFixed(0)} \u00b0C and ${n.feed[0].toFixed(0)}\u2013${n.feed[1].toFixed(0)} food.`;
  // The roots are only at risk until the harm is real (geometry/symptoms.py harm_is_real).
  const real = sim ? (sim.harmed[best[1]] ?? 0) >= COND.harmed : best[0] >= COND.harmsAt;
  const [title, text] = part === 'roots' && COND.risks[best[1]] && !real ? COND.risks[best[1]] : cards[best[1]];
  return [title, text, note];
}
const cardOf = i => labelView.symptoms && labelView.symptoms[i] || [labelView.labels[i].title, labelView.labels[i].text, labelView.labels[i].note];
let symptomKey = '';
function updateSymptomLabels() {  // only when what they say changes
  const L = labelView;
  if (!L.buttons || !L.labels.length) return;
  const cards = L.labels.map(label => symptomCard(label.part));
  const key = cards.map(c => c ? c[0] + c[2] : '').join('|');
  if (key === symptomKey && L.symptoms && L.symptoms.length === cards.length) return;
  symptomKey = key; L.symptoms = cards;
  L.buttons.forEach((button, i) => { button.textContent = cardOf(i)[0]; button.classList.toggle('symptom', !!cards[i]); });
  L.sizes = L.buttons.map(b => [b.offsetWidth, b.offsetHeight]);
  if (L.open !== null) showCard(L.open);
}
function showCard(i) {
  const [title, text, note] = cardOf(i);
  document.getElementById('partCardTitle').textContent = title;
  document.getElementById('partCardText').textContent = text;
  document.getElementById('partCardNote').textContent = note || '';
}

function openCard(i) {
  const L = labelView, label = L.labels[i];
  if (L.open !== null && L.buttons[L.open]) L.buttons[L.open].setAttribute('aria-expanded', 'false');
  L.open = i;
  L.buttons[i].setAttribute('aria-expanded', 'true');
  showCard(i);
  partCard.hidden = false;
}
function closeCard(refocus) {
  const L = labelView;
  if (L.open === null) return;
  const button = L.buttons[L.open];
  if (button) { button.setAttribute('aria-expanded', 'false'); if (refocus) button.focus(); }
  L.open = null;
  partCard.hidden = true;
}
document.getElementById('partCardClose').addEventListener('click', () => closeCard(true));

// The tour (narrow windows; the bubble's arrows): the parts shown now, top to bottom on screen.
function tourOrder() {
  const placed = labelView.placed || [];
  return placed.map((o, i) => [o, i]).filter(([o]) => o.goal > 0.01)
    .sort(([a], [b]) => a.tip[1] - b.tip[1] || a.tip[0] - b.tip[0]).map(([, i]) => i);
}
function stepCard(by) {  // by: +1 the next part, -1 the one before (around the ends)
  const order = tourOrder();
  if (!order.length) return;
  const k = order.indexOf(labelView.open);
  openCard(order[k < 0 ? (by > 0 ? 0 : order.length - 1) : (k + by + order.length) % order.length]);
}
document.getElementById('partCardPrev').addEventListener('click', () => stepCard(-1));
document.getElementById('partCardNext').addEventListener('click', () => stepCard(1));
partHint.addEventListener('click', () => { stepCard(1); document.getElementById('partCardNext').focus({ preventScroll: true }); });
// A tap on the plant (narrow windows): the part nearest the tap (any of its anchors, within TAP_REACH px) lights
// up with its card; a tap elsewhere closes it. A press that moves or lasts is a drag or a hold, not a tap.
const TAP_REACH = 40, TAP_SLOP = 10, TAP_TIME = 600;
function tapParts(x, y) {
  const placed = labelView.placed || [];
  let best = null, bestD = TAP_REACH;
  placed.forEach((o, i) => {
    if (o.goal <= 0.01) return;
    for (const [px, py] of o.points) { const d = Math.hypot(px - x, py - y); if (d < bestD) { bestD = d; best = i; } }
  });
  if (best === null) closeCard(false); else openCard(best);
}
// Where the bubble goes: across the top under the flower's name, or, if its part is there, at the bottom
// above the growth slider and the conditions.
function narrowCardAt(o, cw, ch) {
  const x = (W - cw) / 2, top = flowerInfoBox.getBoundingClientRect().bottom + 10;
  if (!o || o.tip[1] > top + ch + 14 || o.tip[1] < top - 10) return [x, top];
  let bottom = growthBarTop();
  const panel = conditionsPanel.getBoundingClientRect();
  if (panel.height > 0) bottom = Math.min(bottom, panel.top - 4);
  return [x, Math.min(H, bottom) - ch - 10];
}

function smooth01(a, b, x) { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); }
function flowAt(x, y, z, t) {  // render/motion.py flow
  return [Math.sin(y * 1.9 + t * 0.55) + 0.6 * Math.sin(z * 3.1 + x * 1.3 + t * 0.37),
          Math.sin(x * 2.2 + t * 0.47 + 1.7) + 0.6 * Math.sin(z * 2.7 - t * 0.41 + y * 0.9),
          Math.sin(x * 2.9 + y * 1.1 + t * 0.43) + 0.6 * Math.sin(y * 2.5 - t * 0.52)];
}
function openAnchor(a, grown) {  // render/motion.py open_up: an anchor on a bud or leaf still opening
  if (a.length < 11 || !isFinite(grown)) return a;
  let ax = a[8], ay = a[9], az = a[10];
  const kind = Math.hypot(ax, ay, az);
  if (kind < 0.5) return a;
  ax /= kind; ay /= kind; az /= kind;
  const head = kind < 1.5, px = a[5], py = a[6], pz = a[7];
  const o = Math.min(Math.max((grown - a[4]) / (head ? OPEN.headOpen : OPEN.leafOpen), 0), 1);
  const dx = a[0] - px, dy = a[1] - py, dz = a[2] - pz, h = dx * ax + dy * ay + dz * az;
  const rx = dx - h * ax, ry = dy - h * ay, rz = dz - h * az;
  let s, along, across;
  if (head) {
    s = OPEN.budSize + (1 - OPEN.budSize) * smooth01(0, 0.6, o);
    const u = smooth01(0.3, 1, o);
    along = h + (1 - u) * OPEN.budLift * Math.hypot(rx, ry, rz); across = OPEN.budClosed + (1 - OPEN.budClosed) * u;
  } else {
    s = OPEN.leafSize + (1 - OPEN.leafSize) * smooth01(0, 1, o);
    along = h; across = OPEN.leafFold + (1 - OPEN.leafFold) * smooth01(0.2, 1, o);
  }
  return [px + s * (ax * along + rx * across), py + s * (ay * along + ry * across), pz + s * (az * along + rz * across), a[3]];
}
// Flower Sim (geometry/sim.py): the plant on screen's look, (decline, rest, poor bloom), 0 in the Garden
// (vitality), and the growth clock that shows its growth (grow_clock: the first flower open at BLOOM).
let vital = [0, 0, 0, 0];
function simGrowClock(growth, stages, bloom = 0.9, headOpen = 1.8) {
  const flower = (stages.stages.find(s => s[0] === 'Flower') || [])[1];
  const opened = flower === undefined ? stages.end * bloom : Math.min(stages.end, flower + headOpen);
  return growth <= bloom ? opened * growth / bloom : opened + (stages.end - opened) * (growth - bloom) / (1 - bloom);
}
