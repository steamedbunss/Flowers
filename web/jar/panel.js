// The Jar's controls: a small panel at the bottom left, where the Garden has its conditions. A line says which day it is and how
// warm it is in the jar; then come eight tiles, each with its name, an icon and how it stands. A click on Lid, Water or Soil does it at once: the lid opens or shuts, some water is sprayed, the
// jar is shaken level. The others open a slider or buttons above the tiles (a drawer), one at a time. What is off or shut is dim, what is at work pulses; the drop on Water has the colour of how wet the soil is.
// The dot in a tile's corner is its Auto. It goes out when the tile is used by hand (Water's and Plants' stay: they only watch for dry soil and for what needs trimming). The Auto at the
// top is all seven. Soil has none: how it lies is the visitor's own work. A line in between tells of trouble, and only then. The blinds, the lamp, the lid, the mister and the scissors can also be used in the room itself (main.js).
const jarPanel = document.getElementById('jarPanel'), jarOpen = document.getElementById('jarOpen'), jarAc = document.getElementById('jarAc'), jarLamp = document.getElementById('jarLamp');
const jarEl = Object.fromEntries(Object.entries({ date: 'jarDate', temp: 'jarTemp', warn: 'jarWarn', all: 'jarAll', fail: 'jarFail', real: 'jarReal', fast: 'jarFast', lapse: 'jarLapse', day: 'jarDay', week: 'jarWeek', month: 'jarMonth', year: 'jarYear',
  trim: 'jarTrim', replant: 'jarReplant', care: 'jarCare', sure: 'jarSure', yes: 'jarSureYes', no: 'jarSureNo' }).map(([k, id]) => [k, document.getElementById(id)]));
const jarTiles = Object.fromEntries([...jarPanel.querySelectorAll('.jar-tile')].map(el => [el.dataset.tile, { el, main: el.querySelector('.tile'), says: el.querySelector('em'), dot: el.querySelector('.jar-dot') }]));
const jarDrawers = Object.fromEntries([...jarPanel.querySelectorAll('.jar-drawer')].map(el => [el.dataset.of, el]));
const setJarText = (el, text) => { if (el.textContent !== text) el.textContent = text; }, setJarTip = (el, text) => { if (el.title !== text) el.title = text; };
const setJarAuto = (el, on) => { if (el.getAttribute('aria-pressed') !== String(on)) el.setAttribute('aria-pressed', String(on)); };

function setBlinds(open) {  // by hand: Auto lets go of them
  jar.auto = false; jar.want = clamp(open, 0, 100);
  showJarPanel();
}
function setBlindsAuto(on) {  // off: they stay as they are
  jar.auto = on;
  if (!on) jar.want = Math.round(jar.open);
  showJarPanel(); saveState();
}
function setLamp(level) { jar.lampAuto = false; jar.lamp = clamp(Math.round(level), 0, 100); if (jar.lamp >= 10) jar.lampWas = jar.lamp; showJarPanel(); }
function switchLamp() { const on = jar.lamp > 0; if (on && jar.lamp >= 10) jar.lampWas = jar.lamp; setLamp(on ? 0 : jar.lampWas); jar.switched++; saveState(); }   // (as bright as it was before)
function setAircon(target) { jar.acAuto = false; jar.ac = clamp(Math.round(target), JAR_AIR.AC.low, JAR_AIR.AC.high); showJarPanel(); }
function setLidAjar(open) { jar.lidAuto = false; jar.ajar = open; showJarPanel(); saveState(); }
function mistByHand() { mistJar(true); showJarPanel(); }   // (Auto stays: one spray doesn't change what it watches for)
function trimByHand() { trimJar(true); showJarPanel(); }
function setJarFast(on) { endJarPass(); jar.fast = on; toJarNow(); showJarPanel(); saveState(); }   // off: real time
function lapseJar() { if (jar.pass && jar.pass.why === 'lapse') endJarPass(); else passJarTime(JAR_YEAR, JAR_LAPSE, 'lapse'); showJarPanel(); }
function skipJar(days) { passJarTime(days * 24, days > 100 ? 5 : days > 10 ? 1.6 : days > 1 ? 0.9 : 0.35, 'skip'); showJarPanel(); }
const JAR_AUTOS = ['auto', 'lampAuto', 'acAuto', 'lidAuto', 'mistAuto', 'trimAuto'];
const jarRealTime = () => !jar.fast && !(jar.pass && jar.pass.why === 'lapse'), jarAllAuto = () => jarRealTime() && JAR_AUTOS.every(k => jar[k] || (k === 'lidAuto' && jarBare()));
function setAllAuto(on) {  // off: everything stays as it is
  if (!on) jar.want = Math.round(jar.open); else if (!jarRealTime()) setJarFast(false);
  for (const k of JAR_AUTOS) jar[k] = on;
  jar.watering = false;
  showJarPanel(); saveState();
}

// Each tile's Auto: whether it is on, and turning it on or off (off: everything stays as it is; time, which must go some way, goes fast).
const JAR_DOTS = {
  time: [() => jarRealTime(), on => setJarFast(!on)], blinds: [() => jar.auto, setBlindsAuto], lamp: [() => jar.lampAuto, on => { jar.lampAuto = on; }], air: [() => jar.acAuto, on => { jar.acAuto = on; }],
  lid: [() => jar.lidAuto, on => { jar.lidAuto = on; }], water: [() => jar.mistAuto, on => { jar.mistAuto = on; jar.watering = false; }], plants: [() => jar.trimAuto, on => { jar.trimAuto = on; }],
};
const JAR_FULL = 0.85;   // filled so far, a jar is called overgrown
const JAR_WET = { 'dry': ['dry', 'Dry'], 'nearly dry': ['low', 'Low'], 'moist': ['moist', 'Moist'], 'wet': ['wet', 'Wet'], 'soaked': ['soaked', 'Soaked'] };   // the soil's words (makeJarAir) as a colour, and short enough for a tile

// What is the matter in the jar, in a few words; '' if nothing is.
function jarTrouble(s) {
  if (!s || jar.sprout < 1 || jar.next !== null) return '';
  const bare = jarBare(), says = jar.trimming === null && JAR_CARE.says(jar.care, jarNow()), soil = JAR_AIR.soilWord(s.soil, bare), t = Math.round(s.air);
  return says && says[1] ? says[0] : JAR_GUESTS.many(jar.guests) >= JAR_WORDS.MANY ? 'Fungus gnats: let the soil dry' : (soil === 'dry' && !bare) || soil === 'soaked' ? `The soil is ${soil}`
    : t > 29 ? bare ? 'Too hot for these plants' : `Too hot in the ${JAR_WORDS.of(jar).what}` : t < 17 && !bare ? `Too cold in the ${JAR_WORDS.of(jar).what}` : s.fog > JAR_AIR.HEAVY ? 'Heavy fog on the glass'
    : jarGrown() < 0.995 && JAR_CARE.tooDark(jar.care, jar.light, jar.out.daylight > 0.5) ? 'Too dark to grow' : jar.out.daylight >= 0.12 && (bare ? jar.light.direct > 0.55 : JAR_CLIMATE.describe(jar.light) === 'direct sun') ? 'Direct sun comes in' : '';
}
let jarWarned = { text: '', at: 0 };   // what the line is to say next, and since when: it only changes once that has lasted a moment (or it would flicker)
const JAR_WARNS = 700;                 // milliseconds

// What the controls are called while the plants stand in the open bowl: it has no lid, and it is watered, not sprayed.
const JAR_BOWL_TIPS = new Map([[jarTiles.lid.main, 'The bowl is open: it has no lid'], [jarTiles.water.main, 'Pours some water on the soil (or click the can). The drop shows how wet the soil is, from orange (dry) and yellow (low) to green (moist), blue (wet) and purple (soaked)'],
  [jarTiles.water.dot, 'Auto: soaks the soil once it has dried out, about every two to three weeks'], [jarTiles.plants.main, 'How much of the bowl its plants fill. Stonecrop and the string of pearls are quick; the others take years. At 100% there is no more room'],
  [jarTiles.blinds.dot, 'Auto: open for much light and some sun, turned against too much of it, shut at night']]), jarTipsWere = new Map();
// And while they stand in a tank: it is too heavy to be shaken, and the one that opens at the front has a door instead of a lid.
const jarStill = (what, why) => [jarTiles.soil.main, `The ${what} is too ${why} to shake, so its soil stays as it lies. Drag it to turn it slowly`], jarTankTips = (opens, by, what = 'tank', why = 'heavy') => [jarStill(what, why), [jarTiles.lid.main, `${opens} (or click ${by}). Open, damp air and gnats leave, and mold spores and now and then a gnat come in; the soil slowly dries`]];
const JAR_TIPS = { bowl: JAR_BOWL_TIPS, aquarium: new Map(jarTankTips('Pushes the glass lid back, or shuts it', 'its knob')), tank: new Map([...jarTankTips('Opens or shuts the door', 'its catch'), [jarTiles.lid.dot, 'Auto: opens while the fog is heavy, or the tank is too hot, soaked, moldy or full of gnats. The vents give it fresh air all the time']]),
  case: new Map(jarTankTips('Lifts the front of the roof, or shuts it', 'its knob', 'case')), greenhouse: new Map(jarTankTips('Opens or shuts the vent in the roof', 'its knob', 'greenhouse', 'fragile')),
  geometric: new Map([...[...JAR_BOWL_TIPS].map(([el, text]) => [el, text.replace(/\bbowl\b/g, 'terrarium')]), jarStill('terrarium', 'fragile'), [jarTiles.lid.main, 'One side is open: it has no lid']]) };
const JAR_OPENS = { door: 'Door', sash: 'Roof', vent: 'Vent' };   // what is opened, where it isn't a lid
let jarNamed = 'jar';   // what they are named for
function nameJarPanel(kind) {
  jarNamed = kind; const bare = !JAR_VESSELS[kind].lid, { what } = JAR_WORDS.of(jar), part = JAR_OPENS[JAR_VESSELS[kind].lid] || 'Lid', bowl = text => { const said = text.replace(/\bjar\b/g, what); return said.replace(/\blid\b/g, part.toLowerCase()); }, tips = JAR_TIPS[kind]; setJarText(jarTiles.lid.main.querySelector('b'), part);
  for (const el of jarPanel.querySelectorAll('[title],[aria-label]')) {
    if (el === jarEl.temp || el === jarEl.date || el.closest('#jarKinds')) continue;
    if (!jarTipsWere.has(el)) jarTipsWere.set(el, [el.title, el.getAttribute('aria-label')]);
    const [title, label] = jarTipsWere.get(el); if (title) el.title = tips ? tips.get(el) || bowl(title) : title; if (label) el.setAttribute('aria-label', tips ? bowl(label) : label);
  }
  setJarText(jarEl.sure.querySelector('span'), tips ? 'Clear it?' : 'Clear this jar?'); jarTiles.lid.dot.hidden = bare; jarCanvas.setAttribute('aria-label', `A ${what} of plants on a table by a window with blinds`);
}
function setJarTile(name, says, { off = false, busy = false, idle = false } = {}) {   // idle: a click does nothing just now
  const { el, main, says: at, dot } = jarTiles[name];
  setJarText(at, says); el.classList.toggle('off', off); el.classList.toggle('busy', busy);
  if ((main.getAttribute('aria-disabled') === 'true') !== idle) main.setAttribute('aria-disabled', String(idle));
  if (dot) setJarAuto(dot, JAR_DOTS[name][0]());
}
function setJarSlider(input, value, says, track) {
  if (+input.value !== value) input.value = value;
  setJarText(input.nextElementSibling, says);
  if (track && input.dataset.at !== String(value)) { input.dataset.at = value; input.style.setProperty('--track', `linear-gradient(90deg,var(--s-good) ${value}%,var(--track-rest) ${value}%)`); }
}
function showJarPanel() {  // every frame; it only touches the page where something changed
  const bare = jarBare(), open = Math.round(jar.auto ? jar.open : jar.want), s = jar.air, lapse = !!jar.pass && jar.pass.why === 'lapse', grown = jar.sprout >= 1 && jar.next === null;
  { const kind = JAR_TIPS[jar.vessel] ? jar.vessel : 'jar'; if (jarNamed !== kind) nameJarPanel(kind); }
  setJarText(jarEl.date, `Day ${JAR_WORDS.dayOf(grown ? jar.days : 0)}`);
  setJarTip(jarEl.date, (grown ? `Planted ${JAR_WORDS.brief(jar.days)} ago \u00b7 ` : '') + ((timeAuto ? clockSays : clockSays.replace(/^\d+:\d+/, LIGHTS.timeTitles[timeOfDay])) || `${LIGHTS.timeTitles[timeOfDay]} \u00b7 ${WEATHER.titles[weather.kind]}`).replace(/, then .*/, ''));   // (what comes next is in the Weather list)
  setJarAuto(jarEl.all, jarAllAuto());
  setJarAuto(jarEl.real, jarRealTime()); setJarAuto(jarEl.fast, jar.fast && !lapse); setJarAuto(jarEl.lapse, lapse);
  for (const el of [jarEl.lapse, jarEl.day, jarEl.week, jarEl.month, jarEl.year]) el.disabled = !jar.room || jar.clock < JAR_LONG || !grown;
  setJarSlider(jarOpen, open, open + '%', true); setJarSlider(jarLamp, jar.lamp, jar.lamp + '%', true); setJarSlider(jarAc, jar.ac, jar.ac + ' \u00b0C');
  const busy = jar.misting !== null || jar.trimming !== null || !!jar.pass || jar.shook.k > 0;
  setJarTile('time', lapse ? 'Lapse' : jar.fast ? 'Fast' : 'Real', { busy: !!jar.pass && !lapse });
  setJarTile('blinds', open ? open + '%' : 'Shut', { off: !open });
  setJarTile('lamp', jar.lamp ? jar.lamp + '%' : 'Off', { off: !jar.lamp });
  setJarTile('air', jar.ac + '\u00b0');
  setJarTile('lid', bare ? 'None' : jar.ajar ? 'Open' : 'Shut', { off: bare || !jar.ajar, idle: bare });
  setJarTile('soil', !grown ? 'New' : jarBoxed() ? 'Fixed' : JAR_WORDS.lies(jar.rough), { busy: jar.shook.k > 0, idle: !jarCanShake(), off: jarBoxed() });
  setJarTile('plants', !grown ? 'New' : jarFullness() >= JAR_FULL ? 'Overgrown' : Math.round(100 * jarFullness()) + '%', { busy: !grown || jar.trimming !== null });
  jarTiles.plants.el.classList.toggle('long', jarTiles.plants.says.textContent.length > 7);
  jarEl.trim.disabled = busy || !grown || !jarUntidy(); jarEl.yes.disabled = !jar.room;
  if (s) {
    const [wet, word] = JAR_WET[JAR_AIR.soilWord(s.soil, bare)], t = Math.round(s.air), { el } = jarTiles.water, bar = el.querySelector('.bar b'), full = Math.round(clamp(s.soil, 0, 100)) + '%';
    setJarTile('water', word, { busy: jar.misting !== null, idle: busy });
    if (el.dataset.wet !== wet) el.dataset.wet = wet;
    if (bar.style.width !== full) bar.style.width = full;
    setJarText(jarEl.temp, t + ' \u00b0C'); jarEl.temp.classList.toggle('sun', t > 29 || t < (bare ? 13 : 17));
    setJarTip(jarEl.temp, bare ? `${jar.vessel === 'bowl' ? 'Over the bowl' : 'In the open terrarium'}: the room\u2019s own air` : `In the ${JAR_WORDS.of(jar).what}: ${JAR_AIR.describe(s.fog)} \u00b7 ${JAR_WORDS.gases(s)}`);
  }
  const text = jarTrouble(s), now = performance.now();
  if (text !== jarWarned.text) jarWarned = { text, at: now };
  else if (now - jarWarned.at > JAR_WARNS && jarEl.warn.textContent !== text) { jarEl.warn.textContent = text; jarEl.warn.hidden = !text; }
}
new ResizeObserver(() => { jar.panelTall = jarPanel.offsetHeight || jar.panelTall; document.body.style.setProperty('--jar-above', jar.panelTall + 'px'); }).observe(jarPanel);
jarAc.style.setProperty('--track', trackFor(JAR_AIR.AC.low, JAR_AIR.AC.high, 18, 25));

// The drawers: one is open at most (name; null: none). Opened with a key, the first control in it gets the focus.
function openJarDrawer(name, keyed = false) {
  for (const [k, el] of Object.entries(jarDrawers)) { el.hidden = k !== name; jarTiles[k].main.setAttribute('aria-expanded', String(k === name)); }
  askJarReplant(false);
  if (name && keyed) [...jarDrawers[name].querySelectorAll('input,button')].find(el => !el.disabled && el.offsetParent)?.focus();
}
const jarDrawerOpen = () => Object.keys(jarDrawers).find(k => !jarDrawers[k].hidden) || null;
// Replant: what to plant in, each drawn as it is (JAR_VESSELS), and whether the jar may go: a jar that is cleared is gone, so it asks once.
const jarKinds = Object.fromEntries(Object.entries(JAR_VESSELS).map(([kind, { name, lid, box, faces, eaves, foot = 0.66 }]) => {
  const S = makeJarVessel(kind), b = document.createElement('button'), says = document.createElement('b'), P = (x, y) => `${x.toFixed(3)} ${(-y).toFixed(3)}`, wide = box ? box[0] + 0.25 * box[1] + 0.06 : 0.9, side = Array.from({ length: 40 }, (_, i) => S.FLOOR + (S.TOP - S.FLOOR) * i / 39).map(y => [S.inner(y), y]), m = S.MOUTH, y = S.TOP;
  let drawn; const wall = 'M' + [[-foot, 0], ...side.map(([x, h]) => [-x, h]), ...side.reverse(), [foot, 0]].map(p => P(...p)).join('L') + 'Z', soil = `M${P(-S.R, 0.44)}L${P(S.R, 0.44)}`;
  const top = !lid ? 'M-.52 -.44v-.16a.17 .17 0 0 1 .34 0v.16M.26 -.44V-1M.26 -.72Q.02 -.74 -.02 -.98Q.24 -1 .26 -.72Q.28 -1 .54 -.98Q.5 -.74 .26 -.72M.26 -1Q.14 -1.14 .26 -1.28Q.38 -1.14 .26 -1' : lid === 'cork' ? `M${P(-m, y)}L${P(-m, y + 0.17)}L${P(m, y + 0.17)}L${P(m, y)}` : `M${P(-m, y)}Q${P(-0.6 * m, y + 0.22)} ${P(0, y + 0.22)}Q${P(0.6 * m, y + 0.22)} ${P(m, y)}M${P(-0.1, y + 0.32)}a.1 .1 0 1 0 .2 0a.1 .1 0 1 0 -.2 0`; drawn = wall + top + soil;
  if (faces) {   // (from the front, a little from above: the edges on this side of it, and the open face's)
    const { corners, faces: all, gate } = S.FACES, up = 0.30, V = ([a, h, z]) => [a, h - 0.0 + up * (0.4 - 0.45 * z)], seen = all.filter(f => 0.95 * f.out[2] + up * f.out[1] > 0.02 && f.out[1] > -0.9);
    drawn = seen.map(f => 'M' + f.at.map(p => P(...V(p))).join('L') + 'Z').join('') + 'M' + [[-0.60, 0.42, 0.50], [-0.16, 0.42, 0.72], [0, 0.42, 0.72], [0.60, 0.42, 0.50]].map(p => P(...V(p))).join('L');
  }
  if (eaves) {   // (a glass house, seen as the tanks are: its front and side, and the front of its roof, with what opens there)
    const [X, Z] = box, dx = 0.50 * Z, dy = 0.32 * Z, x0 = -X - dx / 2, x1 = X - dx / 2, V = (...p) => 'M' + p.map(([a, h]) => P(a, h)).join('L'), { x, from, to } = JAR_VESSELS[kind].sash, on = (a, k) => [a - dx / 2 + dx / 2 * (1 - k), eaves + (y - eaves + dy / 2) * (1 - k)], base = kind === 'case' ? 0.06 : 0;
    drawn = V([x0, 0], [x1, 0], [x1, eaves], [x0, eaves], [x0, 0]) + V([x1, 0], [x1 + dx, dy], [x1 + dx, eaves + dy], on(X, 0), [x1, eaves]) + V([x0, eaves], on(-X, 0), on(X, 0)) + V([x0, 0.42], [x1, 0.42], [x1 + dx, 0.42 + dy]);
    drawn += base ? V([x0 - 0.05, 0], [x1 + 0.02, 0], [x1 + dx + 0.04, dy]) + V(on(-0.60, 0.92), on(0.60, 0.92)) : V(on(-x, from), on(-x, to), on(x, to), on(x, from)) + [-0.428, 0, 0.428].map(a => V([a - dx / 2, 0], [a - dx / 2, eaves])).join('');
  } else if (box) {   // (a tank, seen a little from the left: its front, its side and its top)
    const [X, Z] = box, k = 0.50, dx = k * Z, dy = 0.32 * Z, x0 = -X - dx / 2, x1 = X - dx / 2, V = (...p) => 'M' + p.map(([x, h]) => P(x, h)).join('L'), D = lid === 'door', low = D ? S.LIP : 0.44;
    drawn = V([x0, 0], [x1, 0], [x1, y], [x0, y], [x0, 0]) + V([x1, 0], [x1 + dx, dy], [x1 + dx, y + dy], [x0 + dx, y + dy], [x0, y]) + V([x1, y], [x1 + dx, y + dy]) + V([x0, low], [x1, low], ...(D ? [] : [[x1 + dx, low + dy]]))
      + (D ? V([x0, low + 0.12], [x1, low + 0.12]) + V([x1 - 0.17, low + 0.42], [x1 - 0.17, low + 0.66]) + V([x0, 0.12], [x1, 0.12]) : V([x0 + 0.06, y + 0.10], [x1 + 0.02, y + 0.10], [x1 + dx - 0.04, y + dy + 0.10], [x0 + dx + 0.04, y + dy + 0.10], [x0 + 0.06, y + 0.10]));
  }
  b.type = 'button'; b.className = 'jar-kind'; b.title = lid ? `${{ sash: 'Its roof opens', vent: 'With a vent in its roof', door: 'Opens at the front' }[lid] || 'With a lid'}: six plants that like it damp` : 'Open: six succulents that like it dry'; says.textContent = name; b.append(says); b.insertAdjacentHTML('beforeend', `<svg viewBox="${-Math.max(0.9, wide)} -2.38 ${2 * Math.max(0.9, wide)} 2.46" aria-hidden="true"><path d="${drawn}"/></svg>`);
  b.addEventListener('click', () => pickJarKind(kind)); document.getElementById('jarKinds').append(b); return [kind, b];
}));
let jarPicked = 'jar';
function pickJarKind(kind) { jarPicked = kind; for (const [k, b] of Object.entries(jarKinds)) setJarAuto(b, k === kind); }
function askJarReplant(asks) { jarEl.sure.hidden = !asks; jarEl.care.hidden = asks; if (asks) pickJarKind(jar.next === null ? jar.vessel : jar.into); }
const JAR_CLICKS = { lid: () => setLidAjar(!jar.ajar), water: mistByHand, soil: () => shakeJar() };   // what a tile without a drawer does
for (const [name, { main, dot }] of Object.entries(jarTiles)) {
  main.addEventListener('click', e => {
    if (main.getAttribute('aria-disabled') === 'true') return;
    if (JAR_CLICKS[name]) JAR_CLICKS[name](); else openJarDrawer(jarDrawerOpen() === name ? null : name, e.detail === 0);
  });
  if (dot) dot.addEventListener('click', () => { const [on, set] = JAR_DOTS[name]; set(!on()); showJarPanel(); saveState(); });
}
jarPanel.addEventListener('keydown', e => {
  const name = jarDrawerOpen(); if (e.key !== 'Escape' || !name) return;
  e.stopPropagation(); if (jarDrawers[name].contains(document.activeElement)) jarTiles[name].main.focus(); openJarDrawer(null);
});
jarOpen.addEventListener('input', () => setBlinds(+jarOpen.value));
jarLamp.addEventListener('input', () => setLamp(+jarLamp.value));
jarAc.addEventListener('input', () => setAircon(+jarAc.value));
for (const el of [jarOpen, jarLamp, jarAc]) el.addEventListener('change', saveState);
jarEl.real.addEventListener('click', () => setJarFast(false)); jarEl.fast.addEventListener('click', () => setJarFast(true)); jarEl.lapse.addEventListener('click', lapseJar);
jarEl.day.addEventListener('click', () => skipJar(1)); jarEl.week.addEventListener('click', () => skipJar(7)); jarEl.month.addEventListener('click', () => skipJar(30.42)); jarEl.year.addEventListener('click', () => skipJar(365));
jarEl.trim.addEventListener('click', trimByHand);
jarEl.replant.addEventListener('click', () => { askJarReplant(true); jarEl.no.focus({ preventScroll: true }); });
jarEl.no.addEventListener('click', () => { askJarReplant(false); jarEl.replant.focus({ preventScroll: true }); });
jarEl.yes.addEventListener('click', () => { replantJar(jarPicked); jarTiles.plants.main.focus({ preventScroll: true }); openJarDrawer(null); });
jarEl.all.addEventListener('click', () => setAllAuto(!jarAllAuto()));
document.getElementById('jarRetry').addEventListener('click', () => { jarEl.fail.hidden = true; loadJarRoom(); });
document.getElementById('jarBack').addEventListener('click', () => setPlay(FIRST_PLACE));
