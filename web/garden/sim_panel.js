// --- Flower Sim (ui/window.py, ui/sim_panel.py): a run of a scenario (sim.js) in place of the Garden's own
// growth, weather and conditions.
let sim = null, simWaiting = null, simSpeed = 1, simReplayLog = null;
const simPanel = document.getElementById('simPanel');
const SIM_COLORS = { thriving: 'var(--s-good)', stable: 'var(--s-good)', recovering: 'var(--s-cool)', stressed: 'var(--s-pink)',
                     dormant: 'var(--s-dorm)', wilting: 'var(--s-warm)', dead: 'var(--s-dead)' };
const simEl = {}, simShown = new Map();
// Hints (sim.py hint): on in Sandbox, off elsewhere, until the Hints switch changes a mode's; kept across visits,
// with whether the How to play card was seen (shown once, then by the ? button).
const SIM_PREFS = 'flower-sim-prefs';
const simStore = (() => { try { return window.localStorage; } catch (e) { return null; } })();
const simPrefs = (() => { try { return JSON.parse(simStore.getItem(SIM_PREFS)) || {}; } catch (e) { return {}; } })();
function saveSimPrefs() { try { simStore.setItem(SIM_PREFS, JSON.stringify(simPrefs)); } catch (e) { /* none in some previews */ } }
const hintsOn = (m = simMode) => simPrefs.hints && typeof simPrefs.hints[m] === 'boolean' ? simPrefs.hints[m] : m === 'sandbox';
function toggleHints() { simPrefs.hints = { ...(simPrefs.hints || {}), [simMode]: !hintsOn() }; saveSimPrefs(); }
// Autoplay (geometry/sim.py Sim.auto): the careful player makes the moves, and a new run starts AUTO_NEXT s after one ends.
const autoplayOn = () => simPrefs.autoplay === true;
function toggleAutoplay() { simPrefs.autoplay = !autoplayOn(); saveSimPrefs(); }
let autoFor = null, autoWait = 0, autoNextIn = null;
function simButton(text, title, onClick) {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = text; b.title = title; b.setAttribute('aria-description', title);
  b.addEventListener('click', onClick);
  return b;
}
function simRow(...children) { const row = document.createElement('div'); row.className = 'sim-row'; row.append(...children); return row; }
function simText(tag, cls = '') { const el = document.createElement(tag); if (cls) el.className = cls; return el; }
const simBar = simText('div'), simModes = document.getElementById('simModes');
const simPop = document.getElementById('simPop');
function simIcon(ch) { const s = simText('span', 'sim-ico'); s.textContent = ch; s.setAttribute('aria-hidden', 'true'); return s; }
function simBarRow(title, tip, knob, cls = '') {  // a label, a bar (with the green band) and a value
  const row = simText('div', 'sim-bar-row' + cls), bar = simText('div', 'sim-bar');
  const band = simText('i', 'band'), fill = simText('i', knob ? 'knob' : 'fill');
  const label = simText('span'), value = simText('output');
  label.textContent = title; if (tip) row.title = tip;
  bar.append(band, fill); row.append(label, bar, value);
  return { row, bar, band, fill, value };
}
(function buildSimPanel() {  // ui/sim_panel.py: the mode bar, the dock (left | middle or the result | right), the hint
  const D = SIM_DATA;
  simEl.modeButton = simButton('Rescue ▾', 'Choose the mode', toggleSimModes);
  simEl.modeButton.setAttribute('aria-haspopup', 'true'); simEl.modeButton.setAttribute('aria-expanded', 'false');
  simEl.seed = simText('span', 'dim');
  simEl.goal = simText('p', 'small');
  simBar.append(simEl.modeButton, simEl.seed, simEl.goal);
  simEl.modes = {};
  for (const m of D.MODE_ORDER) {
    const b = simButton('', D.GOALS[m], () => { closeSimModes(); startSim(m); }), small = simText('small');
    small.textContent = D.MODE_BLURBS[m];
    b.append(D.MODES[m].title, small); b.setAttribute('aria-label', D.MODES[m].title);
    simEl.modes[m] = b; simModes.append(b);
  }
  simModes.addEventListener('keydown', e => { if (e.key === 'Escape') { closeSimModes(); simEl.modeButton.focus(); e.stopPropagation(); } });
  addEventListener('pointerdown', e => { if (!simModes.hidden && !e.target.closest('#simModes, #simBar')) closeSimModes(); });

  const left = simText('div', 'dock-left');
  simEl.state = simText('strong', 'grow'); simEl.state.id = 'simState'; simEl.state.setAttribute('role', 'status');
  simEl.timer = simText('span'); simEl.timer.id = 'simTimer';
  left.append(simRow(simEl.state, simEl.timer));
  simEl.bars = {};
  for (const [key, title, tip] of [
      ['health', 'Health', 'The plant\'s health, 0 to 100. Stress lowers it; at ease it heals.'],
      ['roots', 'Roots', 'Root health. Soggy soil rots the roots, very dry soil withers them. Poor roots heal slowly and let stress do more harm.'],
      ['growth', 'Growth', 'Seed to full bloom. A weak or stressed plant grows slowly; a dormant or dead one not at all.']]) {
    const b = simBarRow(title, tip, false, key === 'health' ? '' : ' more');
    left.append(b.row); simEl.bars[key] = b;
  }

  const mid = simEl.mid = simText('div', 'dock-mid'), readings = simText('div', 'sim-readings');
  simEl.readings = {};
  for (const [key, icon, tip] of [
      ['water', '💧', 'The soil\'s moisture. Hover: what suits this flower.'],
      ['temp', '🌡️', 'The temperature. Hover: what suits this flower.'],
      ['food', '🌱', 'The soil\'s nutrients. Hover: what suits this flower. Rain washes them out; the plant eats them as it grows.']]) {
    const r = simText('span', 'sim-reading'), v = simText('span', 'v');
    r.tabIndex = 0; r.setAttribute('aria-description', tip);
    r.append(simIcon(icon), ' ', v);
    r.addEventListener('pointerenter', () => showSimPop(key)); r.addEventListener('pointerleave', hideSimPop);
    r.addEventListener('focus', () => showSimPop(key)); r.addEventListener('blur', hideSimPop);
    simEl.readings[key] = { r, v, data: null };
    readings.append(r);
  }
  simEl.weather = simText('span'); simEl.symptoms = simText('span');
  readings.append(simEl.weather, simEl.symptoms);
  const actions = simText('div', 'sim-actions');
  simEl.actions = {};
  for (const k of D.RESOURCES) {
    const b = simButton('', D.TOOLTIPS[k], () => simAction(k)), count = simText('span', 'n');
    b.classList.add('round'); b.setAttribute('aria-label', D.RESOURCE_TITLES[k]); b.removeAttribute('title');
    simCardEvents(b, k);
    b.append(simIcon(D.RESOURCE_ICONS[k]), count);
    simEl.actions[k] = { b, count }; actions.append(b);
  }
  simEl.effects = simText('p', 'small');
  mid.append(readings, actions, simEl.effects);

  const over = simEl.over = simText('div', 'dock-over'); over.hidden = true;
  simEl.result = simText('p'); simEl.result.id = 'simResult'; simEl.result.setAttribute('role', 'status');
  simEl.detail = simText('p', 'dim'); simEl.nextRun = simText('p', 'small');
  const again = simRow(simButton('Again', 'Start this scenario again from the beginning', resetSim),
                       simButton('Replay', 'Watch this run again, with your actions', replaySim),
                       simButton('New seed', 'Another scenario: a random mode, flower, start and forecast', newSeed));
  again.lastChild.classList.add('hint');
  over.append(simEl.result, simEl.detail, again, simEl.nextRun);

  const right = simText('div', 'dock-right');
  simEl.pause = simButton('Pause', 'Pause or resume the simulation (Space)', () => { paused = !paused; });
  simEl.speed = simButton('1×', 'Simulation speed: 1×, 2× or 4×', () => {
    const i = D.SPEEDS.indexOf(simSpeed); simSpeed = D.SPEEDS[(i + 1) % D.SPEEDS.length];
  });
  simEl.autoplay = simButton('Autoplay', 'Autoplay: a careful player makes the moves, and starts a new run when one ends. Your own clicks still count (A)', toggleAutoplay);
  simEl.hints = simButton('Hints', 'Hints: advice on which action to use and when, for new players. A win with hints on says so.', toggleHints);
  simEl.help = simButton('?', 'How to play', openSimHelp); simEl.help.setAttribute('aria-label', 'How to play');
  right.append(simEl.pause, simEl.speed, simButton('Reset', 'Start this scenario again from the beginning', resetSim),
               simButton('Replay', 'Watch this run again, with your actions', replaySim), simEl.autoplay, simEl.hints, simEl.help,
               simButton('New seed', 'Another scenario: a random mode (Rescue, Growth or Survival; Sandbox stays Sandbox), flower, start and forecast', newSeed));
  simBar.id = 'simBar'; simBar.setAttribute('aria-label', 'Mode, seed and goal');
  const dock = simText('div'); dock.id = 'simDock';   // (zoomed in the panel: dock_size.js)
  dock.append(simBar, left, mid, over, right); simPanel.append(dock);
  simEl.hint = document.getElementById('simHint');
  simEl.pop = simBarRow('', '', true);
  simEl.popTitle = simText('p', 'small');
  simPop.append(simEl.popTitle, simEl.pop.bar);
  if (window.ResizeObserver) new ResizeObserver(() => layoutSim()).observe(simPanel);
})();
// An action's card (ui/sim_panel.py show_card): its name, what it does, its state now, and Suggested now.
// Hover or keyboard focus shows it; on a touch screen a long press does, without using the action.
const simCard = document.getElementById('simCard');
let simCardFor = null, simCardKey = '', simPress = null, simPressShown = false, simCardTimer = null;
function simCardEvents(b, k) {
  b.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') showSimCard(k); });
  b.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch' && document.activeElement !== b) hideSimCard(k); });
  b.addEventListener('focus', () => { if (b.matches(':focus-visible')) showSimCard(k); });
  b.addEventListener('blur', () => hideSimCard(k));
  b.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return;
    simPressShown = false; clearTimeout(simPress);
    simPress = setTimeout(() => { simPressShown = true; showSimCard(k); }, 500);
  });
  const release = () => {
    clearTimeout(simPress);
    if (simPressShown) { clearTimeout(simCardTimer); simCardTimer = setTimeout(() => hideSimCard(k), 1500); }
  };
  b.addEventListener('pointerup', release); b.addEventListener('pointercancel', release);
  b.addEventListener('click', e => { if (simPressShown) { simPressShown = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  b.addEventListener('contextmenu', e => e.preventDefault());
}
function showSimCard(k) { clearTimeout(simCardTimer); simCardFor = k; simCardKey = ''; simCard.hidden = false; fillSimCard(); }
function hideSimCard(k) { if (k === undefined || simCardFor === k) { simCardFor = null; simCard.hidden = true; } }
function simActionState(s, k) {  // its state now: [words, colour] (ui/sim_panel.py _action_state)
  const left = s.charges[k], refill = !s.unlimited && left < s.maxCharges[k] ? ` · +1 in ${s.refillIn[k].toFixed(0)} s` : '';
  const on = s.active[k] || 0;
  if (s.replaying) return ['Replaying your run: actions are off', 'var(--ink-dim)'];
  if (k === 'stake' && s.staked) return ['Staked for the rest of the run', 'var(--s-good)'];
  if (s.result !== null) return ['The run is over', 'var(--ink-dim)'];
  if (on > 0) return [`On: ${on.toFixed(0)} s left` + (s.unlimited ? ' · unlimited' : ` · ${left} left`), 'var(--s-good)'];
  if (s.unlimited) return ['Unlimited in Sandbox', 'var(--ink)'];
  if (left > 0) return [`${left} left${refill}`, 'var(--ink)'];
  return [`None left${refill}`, 'var(--s-pink)'];
}
function fillSimCard() {
  if (!simCardFor) return;
  const D = SIM_DATA, k = simCardFor, a = simEl.actions[k];
  const [state, color] = sim ? simActionState(sim, k) : ['', 'var(--ink)'];
  const suggested = a.b.classList.contains('hint'), key = [k, state, color, suggested].join('|');
  if (key === simCardKey) return;
  simCardKey = key;
  const [title, body, line, hint] = simCard.children, words = D.TOOLTIPS[k].split(': ').slice(1).join(': ');
  title.textContent = ''; title.append(simIcon(D.RESOURCE_ICONS[k]), '\u00a0 ' + D.RESOURCE_TITLES[k]);
  body.textContent = words[0].toUpperCase() + words.slice(1);
  line.textContent = state; line.style.color = color; line.hidden = !state;
  hint.hidden = !suggested;
  const r = inDock(a.b);   // above the button, inside the window
  simCard.style.left = clamp((r.left + r.right) / 2 - simCard.offsetWidth / 2, 4, innerWidth - simCard.offsetWidth - 4) + 'px';
  simCard.style.top = Math.max(r.top - simCard.offsetHeight - 10, 4) + 'px';
}
function toggleSimModes() {
  simModes.hidden = !simModes.hidden;
  simEl.modeButton.setAttribute('aria-expanded', String(!simModes.hidden));
  if (!simModes.hidden) { layoutSim(); (simEl.modes[simMode] || simModes.firstChild).focus({ preventScroll: true }); }
}
function closeSimModes() { simModes.hidden = true; simEl.modeButton.setAttribute('aria-expanded', 'false'); }
let simPopFor = null;
function fillSimPop() {
  const d = simPopFor && simEl.readings[simPopFor].data;
  if (!d) return;
  setSimText(simEl.popTitle, d[0]);
  const k = [simPc(d[1]), d[2].map(simPc).join()].join('|'), p = simEl.pop;
  if (simShown.get(p) === k) return;
  simShown.set(p, k);
  p.fill.style.left = simPc(d[1]); p.band.style.left = simPc(d[2][0]); p.band.style.width = simPc(d[2][1] - d[2][0]);
}
function placeSimPop() {
  if (!simPopFor) return;
  const r = inDock(simEl.readings[simPopFor].r);
  simPop.style.left = clamp((r.left + r.right) / 2 - simPop.offsetWidth / 2, 4, innerWidth - simPop.offsetWidth - 4) + 'px';
  simPop.style.top = r.top - simPop.offsetHeight - 8 + 'px';
}
function showSimPop(key) { simPopFor = key; fillSimPop(); simPop.hidden = !simEl.readings[key].data; placeSimPop(); }
function hideSimPop() { simPopFor = null; simPop.hidden = true; }
// Where the mode list and hint go, and how much of the window the dock takes (the view fits above it: simReserve).
let simReserve = 0;
function layoutSim() {
  if (play !== 'sim') { simReserve = 0; return; }
  fitDock();
  const dock = simPanel.getBoundingClientRect(), button = inDock(simEl.modeButton);
  simModes.style.left = Math.min(button.left, innerWidth - simModes.offsetWidth - 4) + 'px';   // upward, above the dock
  simModes.style.top = 'auto'; simModes.style.bottom = innerHeight - dock.top + 6 + 'px';
  simEl.hint.style.bottom = innerHeight - dock.top + 10 + 'px';
  simReserve = Math.round(1000 * Math.min((innerHeight - dock.top + 8) / innerHeight, 0.45)) / 1000;
  placeSimPop();
}
const simHelp = document.getElementById('simHelp');
(function buildSimHelp() {
  const title = simText('h2'); title.id = 'simHelpTitle'; title.textContent = SIM_DATA.HELP_TITLE;
  const list = simText('ul');
  for (const line of SIM_DATA.HELP_LINES) { const li = simText('li'); li.textContent = line; list.append(li); }
  simEl.helpOk = simButton('Got it', 'Close', closeSimHelp);
  simHelp.append(title, list, simRow(simEl.helpOk));
  simHelp.addEventListener('keydown', e => { if (e.key === 'Escape') { closeSimHelp(); e.stopPropagation(); } });
})();
let simHelpDue = false;   // the first time, as soon as the Sim is seen (stepSim)
function openSimHelp() { simHelp.hidden = false; simEl.helpOk.focus({ preventScroll: true }); }
function closeSimHelp() { if (simHelp.hidden) return; simHelp.hidden = true; simPrefs.helpSeen = true; saveSimPrefs(); }
function setSimText(el, text, color) {  // only when it changes
  const key = text + '|' + (color || '');
  if (simShown.get(el) === key) return;
  simShown.set(el, key); el.textContent = text;
  if (color !== undefined) el.style.color = color;
}
const simClock = s => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const simPc = v => (100 * clamp(v)).toFixed(1) + '%';
function setSimBar(key, value, color, band, text) {
  const b = simEl.bars[key], k = [simPc(value), color, band ? band.map(simPc).join() : '', text].join('|');  // Health, Roots, Growth
  if (simShown.get(b) === k) return;
  simShown.set(b, k);
  if (b.fill.className === 'knob') b.fill.style.left = simPc(value); else b.fill.style.width = simPc(value);
  b.fill.style.background = color;
  b.band.style.display = band ? '' : 'none';
  if (band) { b.band.style.left = simPc(band[0]); b.band.style.width = simPc(band[1] - band[0]); }
  b.value.textContent = text;
}
function showSimPanel(stage) {
  const D = SIM_DATA, C = D.cond, s = sim;
  for (const [m, b] of Object.entries(simEl.modes)) b.setAttribute('aria-pressed', String(m === (s ? s.mode : simMode)));
  setSimText(simEl.modeButton, D.MODES[s ? s.mode : simMode].title + '  ▾');
  const hints = hintsOn();
  simEl.hints.setAttribute('aria-pressed', String(hints));
  const auto = autoplayOn();
  simEl.autoplay.setAttribute('aria-pressed', String(auto));
  let advice = s && (hints || auto) && s.result === null && !s.replaying ? SIM.hint(s) : null;
  if (auto && advice) {  // what it just did and why (for a few seconds), else what it waits for
    const said = s.said && s.time - s.said[2] < 6 ? s.said : null;
    advice = said ? [s.time - said[2] < 1.5 ? said[0] : null, said[1]] : [null, advice[1]];
  }
  if (advice) setSimText(simEl.hint, (auto ? 'Autoplay: ' : 'Hint: ') + advice[1]);
  simEl.hint.hidden = !advice;
  for (const [k, a] of Object.entries(simEl.actions)) a.b.classList.toggle('hint', !!advice && advice[0] === k);
  if (!s) {
    setSimText(simEl.seed, simWaiting ? 'Seed ' + simWaiting.seed : '');
    setSimText(simEl.goal, D.GOALS[simMode]);
    setSimText(simEl.state, 'Planting…', 'var(--ink)'); setSimText(simEl.timer, '');
    return;
  }
  setSimText(simEl.seed, 'Seed ' + s.scenario.seed);
  setSimText(simEl.goal, D.GOALS[s.mode]);
  const state = s.state();
  setSimText(simEl.state, D.STATE_TITLES[state], SIM_COLORS[state]);
  setSimText(simEl.timer, simClock(s.time) + (s.limit ? ' / ' + simClock(s.limit) : ''));
  const level = v => v >= 60 ? 'var(--s-good)' : v >= 30 ? 'var(--s-mid)' : 'var(--s-low)';
  const n = s.needs, c = s.cond, span = C.TEMP_MAX - C.TEMP_MIN;
  setSimBar('health', s.health / 100, level(s.health), null, s.health.toFixed(0));
  setSimBar('roots', s.roots / 100, level(s.roots), null, s.roots.toFixed(0));
  setSimBar('growth', s.growth, 'var(--s-grow)', null, stage + ' ' + (s.growth * 100).toFixed(0) + ' %');
  for (const [key, value, band, text, title] of [
      ['water', c.water / 100, [n.water[0] / 100, n.water[1] / 100], c.water.toFixed(0) + ' %', `Water · likes ${n.water[0].toFixed(0)}–${n.water[1].toFixed(0)} %`],
      ['temp', (c.temp - C.TEMP_MIN) / span, [(n.temp[0] - C.TEMP_MIN) / span, (n.temp[1] - C.TEMP_MIN) / span], c.temp.toFixed(0) + ' °C',
       `Temperature · likes ${n.temp[0].toFixed(0)}–${n.temp[1].toFixed(0)} °C`],
      ['food', c.nutrients / 100, [n.feed[0] / 100, n.feed[1] / 100], c.nutrients.toFixed(0), `Food · likes ${n.feed[0].toFixed(0)}–${n.feed[1].toFixed(0)}`]]) {
    const r = simEl.readings[key];
    r.data = [title, value, band];
    setSimText(r.v, text);
    r.r.classList.toggle('out', value < band[0] - 1e-6 || value > band[1] + 1e-6);
  }
  fillSimPop();
  const next = s.nextChange();
  setSimText(simEl.weather, WEATHER.titles[s.weatherKind] + (next ? ` → ${WEATHER.titles[next[0]]} ${next[1].toFixed(0)} s` : ''));
  const shown = s.symptoms();
  if (s.dormant) setSimText(simEl.symptoms, 'dormant', 'var(--s-dorm)');
  else if (shown.length) setSimText(simEl.symptoms, shown.map(k => C.WORDS[k]).join(', '), 'var(--s-pink)');
  else setSimText(simEl.symptoms, 'no symptoms', 'var(--s-good)');
  for (const [k, a] of Object.entries(simEl.actions)) {
    const on = s.active[k] || 0, staked = k === 'stake' && s.staked;
    setSimText(a.count, staked ? '✓' : on > 0 ? on.toFixed(0) + 's' : s.unlimited ? '∞' : String(s.charges[k]));
    a.b.classList.toggle('empty', !s.can(k) || s.replaying);
    a.b.classList.toggle('on', on > 0 || staked);
  }
  const notes = [];
  if (!s.unlimited) for (const k of D.RESOURCES) if (s.charges[k] < s.maxCharges[k] && !(k === 'stake' && s.staked)) notes.push(`+1 ${D.RESOURCE_TITLES[k]} in ${s.refillIn[k].toFixed(0)} s`);
  if (s.replaying) notes.unshift('Replaying your run');
  setSimText(simEl.effects, notes.join(' · '));
  simEl.effects.hidden = !notes.length;
  setSimText(simEl.pause, paused ? 'Resume' : 'Pause');
  setSimText(simEl.speed, simSpeed + '×');
  const over = s.result !== null;
  if (over) {
    const won = s.result === 'won';
    const bloom = s.bloom !== null && !s.reason.includes('bloom') ? ` Bloom quality ${Math.round(s.bloom)}.` : '';
    setSimText(simEl.result, won ? (s.autoplayed ? 'Won by autoplay' : s.hinted ? 'Won with hints' : 'Won') : 'Lost', won ? 'var(--s-good)' : 'var(--s-pink)');
    setSimText(simEl.detail, s.reason + bloom);
    setSimText(simEl.nextRun, autoNextIn !== null ? `Next run in ${autoNextIn.toFixed(0)} s` : '');
    simEl.nextRun.hidden = autoNextIn === null;
  }
  simEl.over.hidden = !over; simEl.mid.hidden = over;
  fillSimCard();
}
function setSimOn(on) {
  for (const layer of [cur, inc]) if (layer) endLife(layer);   // (its life is the Garden's: a new one there)
  vital = NO_VITAL;
  resoil(); showSoilText(flowerType);
  if (on) {
    gardenWeather = weatherAuto ? 'auto' : weather.kind;
    gardenTime = timeAuto ? 'auto' : timeOfDay;   // the clock is the Garden's: here it stays the time it is
    setTimeOfDay(timeOfDay);
    closeFlowerSuggestions();
    startSim(simMode);
    simHelpDue = !simPrefs.helpSeen;
  } else {  // back to the Garden: its own conditions, weather and growth again
    sim = simWaiting = null; simHelp.hidden = true; simHelpDue = false;
    conditions.needs = needsOf(flowerType); conditions.stress = noStress();
    conditions.water = (conditions.needs.water[0] + conditions.needs.water[1]) / 2;
    wholeInGarden();
    setTimeOfDay(gardenTime);
    setWeather(gardenWeather, true);
    paused = false;
  }
  if (!on) { closeSimModes(); hideSimPop(); hideSimCard(); }
  if (!on) showStory(null);
}
const newSimSeed = () => 1 + Math.floor(Math.random() * 99999);
function buildAhead() {  // (PLACES.sim.ahead) the next run is drawn, and its plant built, once Python has nothing else to do
  if (early && early.mode === simMode) return true;
  if (!sceneWorker || !pythonReady || change || uploadJob || soilBuilding) return false;
  const simSeed = newSimSeed(), { flower, flower_seed: s } = SIM.makeScenario(simMode, simSeed);
  early = { mode: simMode, simSeed, key: flower + '|' + s, scene: null, wanted: null };
  sceneWorker.postMessage({ kind: 'build', id: EARLY_ID, flowerType: flower, seed: s, soil: false });
  return true;
}
const simReady = () => flowersReady() && (!!sim || flowerLoader.dataset.status === 'error');   // (PLACES.sim.ready) its plant is there and the run can begin
function startSim(mode, simSeed) {  // a new run: its plant is built (or kept, if it's on screen) and it starts once it's in
  simMode = mode;
  simSeed = simSeed ?? (early && early.mode === mode ? early.simSeed : newSimSeed());
  const scenario = SIM.makeScenario(mode, simSeed);
  sim = null; simWaiting = scenario; simReplayLog = null;
  const flower = FLOWERS.find(f => f.type === scenario.flower);
  activeIndex = FLOWERS.indexOf(flower);
  showFlowerText(flower);
  if (scenario.flower !== flowerType || scenario.flower_seed !== seed || change || !cur) requestScene(scenario.flower, scenario.flower_seed);
  saveState();
  showSimPanel('Seed');
}
function beginSim(scenario, log = null) {
  const was = sim;
  sim = log ? SIM.replay(scenario, log) : new SIM.Sim(scenario);
  if (log && was) { sim.hinted = was.hinted; sim.autoplayed = was.autoplayed; }   // a replay says what the run said
  simWaiting = null;
  if (cur) cur.whole = true;   // the sim grows it, whatever the Garden's Growth is
  showWeather(sim.weatherKind, true);   // (the Garden's Weather: Auto stays as it was)
  paused = false;
}
// New seed (and Autoplay's next run): a random scenario in a random mode; Sandbox stays Sandbox (geometry/sim.py next_mode).
const GAME_MODES = ['rescue', 'growth', 'survival'];
function newSeed() { startSim(simMode === 'sandbox' ? simMode : GAME_MODES[Math.floor(Math.random() * GAME_MODES.length)]); }
function stepSim(dt) {  // the run moves on by this frame's animation time (0 while paused) times its speed, and shows
  if (simHelpDue && !isLoading()) { simHelpDue = false; openSimHelp(); }
  if (!sim) {
    const w = simWaiting;
    if (w && !change && !uploadJob && cur && flowerType === w.flower && seed === w.flower_seed) beginSim(w);
    showStory(null);
    showSimPanel('Seed');
    return;
  }
  sim.auto = autoplayOn();
  if (dt > 0) sim.step(dt * simSpeed);
  autoNextIn = null;   // Autoplay: a run that's over makes way for the next after AUTO_NEXT s (paused: it waits)
  if (sim.auto && sim.result !== null && !sim.replaying) {
    if (autoFor !== sim) { autoFor = sim; autoWait = 0; }
    autoWait += dt;
    autoNextIn = Math.max(SIM_DATA.AUTO_NEXT - autoWait, 0);
    if (autoWait >= SIM_DATA.AUTO_NEXT) { newSeed(); return; }
  }
  if (sim.weatherKind !== weather.kind) showWeather(sim.weatherKind);   // fades over, as in the Garden
  conditions.needs = sim.needs; conditions.water = sim.cond.water; conditions.temp = sim.cond.temp;
  conditions.stress = { ...sim.cond.stress };
  vital = SIM.vitality(sim);
  if (hintsOn() && sim.result === null && !sim.replaying) sim.hinted = true;
  let stage = sim.stage();
  if (cur && cur.growth) {
    cur.whole = true;
    cur.growClock = simGrowClock(sim.growth, cur.growth, SIM_DATA.BLOOM);
    const named = cur.growth.stages.filter(([, start]) => start <= cur.growClock + 1e-6);
    stage = named.length ? named[named.length - 1][0] : 'Seed';
    if (stage === 'Flower' && sim.growth < SIM_DATA.BLOOM) stage = 'Bud';
  }
  stepStory(dt, simSpeed, stage);
  showSimPanel(stage);
}
function simAction(name) { if (sim && !sim.replaying) sim.act(name); }
function resetSim() {  // this scenario again from its start (its plant stays)
  const scenario = sim ? sim.scenario : simWaiting;
  if (scenario && (sim || !change)) { simReplayLog = null; beginSim(scenario); }
}
function replaySim() {  // the same scenario with the same actions at the same moments
  if (!sim) return;
  if (!sim.replaying) simReplayLog = sim.log.slice();
  beginSim(sim.scenario, simReplayLog);
}
if (savedState && SIM_DATA.MODES[savedState.simMode]) simMode = savedState.simMode;
if (savedState && WEATHER_CHOICES.includes(savedState.weather)) gardenWeather = savedState.weather;
