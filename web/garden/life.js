// The life cycle (geometry/lifecycle.py, lifecycle.js; ui/window.py _step_life): a new plant grows quickly to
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
// Flower Sim (geometry/sim.py): the plant on screen's look, (decline, rest, poor bloom), 0 in the Garden
// (vitality), and the growth clock that shows its growth (grow_clock: the first flower open at BLOOM).
let vital = [0, 0, 0, 0];
function simGrowClock(growth, stages, bloom = 0.9, headOpen = 1.8) {
  const flower = (stages.stages.find(s => s[0] === 'Flower') || [])[1];
  const opened = flower === undefined ? stages.end * bloom : Math.min(stages.end, flower + headOpen);
  return growth <= bloom ? opened * growth / bloom : opened + (stages.end - opened) * (growth - bloom) / (1 - bloom);
}
