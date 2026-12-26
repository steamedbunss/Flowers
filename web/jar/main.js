// The Jar: a jar of plants on a table by a window, in the same page as the Garden and Flower Sim (web/shared/places.js), on a canvas
// of its own over theirs. three.js draws it (the flowers stay as they are) and comes down
// in a quiet moment in the Garden or Flower Sim, or when the Jar is opened. It has a clock and a forecast of its own (jar.cal), which go by the real hour; the Garden's wait meanwhile, as its plant does.
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.min.js';
const JAR_CLIMATE = makeJarClimate(), JAR_AIR = makeJarAir(), JAR_CARE = makeJarCare(), JAR_GUESTS = makeJarGuests(), JAR_SPIN = makeJarSpin(), JAR_TIME = makeJarTime(JAR_CLIMATE, JAR_AIR, JAR_CARE, JAR_GUESTS, JAR_SPIN);
const jarCanvas = document.getElementById('jarView'), calmMotion = matchMedia('(prefers-reduced-motion:reduce)');
const JAR_SOONEST = 9.9;   // milliseconds from one picture to the next, at least: on a screen that shows 120 a second every other one is left out, so that they come evenly, 60 a second
const JAR_LONG = 6.4, JAR_SPROUT = 4.5;   // seconds: the entrance; new plants growing in
const JAR_NEAR = 0.5;   // how near the view goes by itself once the jar stands (0: the whole room, 1: the plants)
const jar = {
  open: 60, want: 60, auto: true,        // the blinds: how open, where they are going, whether Auto turns them
  lampAuto: true, lamp: 0, lampWas: 80, glowing: 0, switched: 0,   // the lamp on the table: on Auto?, how bright it is to be (0 off .. 100), how bright it was before it was turned off, how bright it shines (0..1), how often it was switched by hand
  hour: null, out: null, light: null,    // the hour outside; what it is like there; what comes in, and the lamp's light
  room: null, renderer: null, loading: false, tries: 0, three: null, lost: 0,   // three: three.js; lost: how often the graphics card was reset
  clock: JAR_LONG, side: 1, covers: false, last: 0, drawn: 0,   // clock: how far the entrance is; covers: the flowers are not seen; drawn: the frame it was last drawn for
  arrived: false, even: 0, began: 0,     // whether its entrance has been seen, since the page was opened: once is enough; how many pictures behind the loading screen were drawn in good time, one after another; and when the first of this room was
  drawing: false,                        // the graphics card is still at one of those
  yaw: 0, pitch: 0, tx: 0, ty: 0, drag: null, touches: new Map(), pinch: null,
  panelTall: 166, tall: null,            // its panel's height, pixels (panel.js), and as the view goes by it: it follows gently when a drawer opens
  free: false, roam: 0, gaze: { turn: 0, lift: 0.2, toTurn: 0, toLift: 0.2 },   // the free camera (View, Drag 360): whether it is chosen, how far it has taken over (0..1), where it looks from and where it is going
  turn: 0, spin: 0, slowTo: null, near: 0, goNear: 0, steer: false,   // how the visitor turned the jar (spin: it runs out; slowTo: where a heavy tank is still turning to); how near they are (0..1), and whether they chose that
  air: null,                             // the jar's air and water (makeJarAir); null: not worked out yet
  acAuto: true, ac: JAR_AIR.AC.day,      // the air conditioner: on Auto?, what it is set to
  lidAuto: true, ajar: false, lid: 0,    // the lid: on Auto?, whether it is to be ajar, how far it has moved (0..1)
  mistAuto: true, watering: false, rest: 0, misting: null,   // the mister: on Auto?, whether Auto is watering, hours until it may again; seconds into a misting
  care: JAR_CARE.fresh(), trimAuto: true, trimming: null,   // the plants' growth and health (makeJarCare); the scissors: on Auto?, seconds into a trimming
  guests: null, speeds: null,            // spores and gnats (makeJarGuests); how quick each plant is
  shaken: JAR_SPIN.fresh(), feels: JAR_SPIN.still(0), swing: JAR_SPIN.rest(), still: 99, rim: 0, shakes: 0,   // what turning it did to what is in it (makeJarSpin); how it turns now, how its plants swing; seconds since anything last gave way, the hardest pull since the last rest (in weights), and how often it was shaken
  shaking: false, shakeOn: 0, shook: JAR_SPIN.quiet(), levels: 0, rough: 0,   // shaken gently to and fro, which levels the soil: whether that goes on, for how many seconds it has, how far it is, how often that was done; and how uneven the soil lies, in cm
  mists: 0, trims: 0, mine: false, hours: 0,   // for its card (card.js): how often it was misted and trimmed, whether the last time was by hand; the hours that went by so far
  vessel: 'jar', into: 'jar', roomy: jarRoominess('jar'), away: 0,   // what they stand in (JAR_VESSELS, web/jar/vessels.js), what the next are to stand in, how roomy it is; and how far it has been lifted off the table to be changed for another (0..1)
  seed: Math.floor(Math.random() * 4294967296), days: 0, sprout: 0, next: null, planting: null, anew: null,   // the plants: which, their age in days, whether they stand (0..1: they are being put in); next: the seed to replant with; planting: what is left to do for that (web/jar/glass.js); anew: the same for building them anew where they have landed
  cal: null,                             // its clock: the hour of its day and the weather outside
  fast: false, at: null,                 // its time: a day in 4 minutes, or real time; and the moment (Date.now()) up to which it was worked out
  glow: null, picture: null,             // its stored light, and how its picture is made (light.js, picture.js)
  photo: null,                           // the photo being taken (photo.js)
  learning: null,                        // the graphics card gets ready for plants it hasn't drawn yet (replantJar)
  pass: null, passed: null,              // many days going by at once (passJarTime), and what the last such pass brought
};
const newJarPlants = (seed, vessel = jar.vessel) => Object.assign(jar, { seed, vessel, roomy: jarRoominess(vessel), speeds: JAR_CARE.speeds(seed), care: JAR_CARE.fresh(jarSetOf(vessel)), guests: JAR_GUESTS.fresh(seed), shaken: JAR_SPIN.fresh(jarSetOf(vessel)), days: 0 });
const jarBare = () => !!jar.roomy.bare;   // it has no lid: the room's air is over its plants
const jarBoxed = () => !!(JAR_VESSELS[jar.vessel].box || JAR_VESSELS[jar.vessel].faces);   // it is of flat glass, with corners: not to be flung round or shaken: it only turns, slowly, to be looked at
const jarLocalHour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; };
newJarPlants(jar.seed); jar.cal = new CLOCK.GameClock(jar.seed, jarLocalHour());
// It is kept in localStorage, so that it goes on growing while the page is closed (the other settings are this tab's own).
const JAR_KEY = 'flower-garden-jar', jarStore = (() => { try { return window.localStorage; } catch (e) { return null; } })();
const storedJar = () => { try { return JSON.parse(jarStore.getItem(JAR_KEY)); } catch (e) { return null; } };
function restoreJar(s) {
  if (s && Number.isFinite(s.open)) Object.assign(jar, { open: clamp(s.open, 0, 100), want: clamp(s.open, 0, 100), auto: s.auto !== false });
  if (s && Number.isFinite(s.lamp)) Object.assign(jar, { lamp: clamp(s.lamp, 0, 100), lampAuto: s.lampAuto !== false, lampWas: clamp(Number.isFinite(s.lampWas) ? s.lampWas : 80, 5, 100) });
  if (s && Number.isFinite(s.seed) && Number.isFinite(s.days)) { newJarPlants(s.seed, jarVesselOf(s.vessel)); Object.assign(jar, { away: 0, days: Math.max(0, s.days), sprout: s.sprouted ? 1 : 0 }); }
  if (s && s.air && Object.values(s.air).every(Number.isFinite) && Number.isFinite(s.ac)) {
    Object.assign(jar, { air: { ...JAR_AIR.fresh(jarBare()), ...s.air }, acAuto: s.acAuto !== false, ac: clamp(s.ac, JAR_AIR.AC.low, JAR_AIR.AC.high), lidAuto: s.lidAuto !== false, ajar: !!s.ajar, lid: s.ajar ? 1 : 0, mistAuto: s.mistAuto !== false, trimAuto: s.trimAuto !== false });
  }
  if (s && s.shaken) jar.shaken = JAR_SPIN.unpack(s.shaken, jarSetOf(jar.vessel));
  if (s && s.care) for (const [k, v] of Object.entries(jar.care)) if (k !== 'set') {   // (whatever isn't as expected starts afresh)
    const was = s.care[k];
    if (Array.isArray(v) ? Array.isArray(was) && was.length === v.length && was.every(Number.isFinite) : Number.isFinite(was)) jar.care[k] = k === 'wild' ? was.map(x => clamp(x, 0, 1000)) : Array.isArray(v) ? was.map(x => clamp(x)) : clamp(was);
  }
  if (s && s.guests) for (const k of Object.keys(jar.guests)) if (Number.isFinite(s.guests[k])) jar.guests[k] = Math.max(0, s.guests[k]);
  if (s && Array.isArray(s.cal) && s.cal.length === 2 && s.cal.every(Number.isFinite)) jar.cal = new CLOCK.GameClock(s.cal[0], Math.max(0, s.cal[1]));
  if (s) { jar.fast = !!s.fast; jar.free = !!s.free; jar.at = Number.isFinite(s.at) ? Math.min(s.at, Date.now()) : null; }
}
restoreJar(storedJar() || (savedState && savedState.jar));
const JAR_ROUND = v => Math.round(v * 1e5) / 1e5, jarRounded = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v.map(JAR_ROUND) : JAR_ROUND(v)]));
const jarSaved = () => ({ open: Math.round(jar.auto ? jar.open : jar.want), auto: jar.auto, lamp: jar.lamp, lampAuto: jar.lampAuto, lampWas: jar.lampWas, seed: jar.next ?? jar.seed, vessel: jar.next === null ? jar.vessel : jar.into, sprouted: jar.next === null && jar.sprout >= 1, days: jar.next === null ? JAR_ROUND(jar.days) : 0,
  acAuto: jar.acAuto, ac: jar.ac, lidAuto: jar.lidAuto, ajar: jar.ajar, mistAuto: jar.mistAuto, trimAuto: jar.trimAuto,
  care: jarRounded(jar.next === null ? jar.care : JAR_CARE.fresh(jarSetOf(jar.into))), shaken: JAR_SPIN.pack(jar.next === null ? jar.shaken : JAR_SPIN.fresh(jarSetOf(jar.into))), guests: jarRounded(jar.next === null ? jar.guests : JAR_GUESTS.fresh(jar.next)),
  cal: [jar.cal.seed, JAR_ROUND(jar.cal.hours)], fast: jar.fast, free: jar.free, at: jar.at, air: jar.air && jarRounded(jar.air) });
function saveJar(leaving = false) {   // what saveState (web/shared/save.js) keeps of it: nothing if localStorage has it. (Only the tab that shows the Jar writes: another's would be out of date.)
  if (!jarStore) return jarSaved();
  if ((play === 'jar' || leaving) && jar.at !== null) try { jarStore.setItem(JAR_KEY, JSON.stringify(jarSaved())); } catch (e) { return jarSaved(); }
  return null;
}
setInterval(() => { if (play === 'jar') saveJar(); }, 15000);
for (const [on, type] of [[window, 'pagehide'], [document, 'visibilitychange']]) on.addEventListener(type, () => { if (play === 'jar' && (type === 'pagehide' || document.hidden)) saveJar(); });
// How grown the plants are, 0 to 1: each of the six, and the jar as a whole.
const jarShown = () => { const up = Math.pow(jar.sprout, 0.75); return jar.care.grown.map(g => g * up); };
const jarGrown = () => JAR_CARE.fullOf(jar.care) * Math.pow(jar.sprout, 0.75), jarFullness = () => JAR_CARE.filled(jar.care) * Math.pow(jar.sprout, 0.75);   // how full grown the plants are, and how much of the jar they fill
function replantJar(into = jar.vessel) {
  endJarPass(); restJar(); jar.into = into; jar.next = Math.floor(Math.random() * 4294967296); jar.goNear = Math.max(jar.goNear, JAR_NEAR); saveState(); if (!jar.room) return;
  const fresh = jar.room.vessel.greens.unknown(jarSetOf(into)); if (fresh) { const now = jar.learning = jar.picture.learn(fresh, jarBreath).catch(e => console.warn('The new plants could not be drawn beforehand:', e)).then(() => { if (jar.learning === now) jar.learning = null; }); }   // (plants of a kind that wasn't drawn yet)
}

// Something that is made in steps, a few of them with each frame, so that the page goes on meanwhile: smaller ones if the visitor has gone elsewhere.
const jarBreath = () => document.hidden ? new Promise(done => setTimeout(done)) : jarNextFrame();   // (web/jar/photo.js)
async function jarSlowly(steps) {
  for (let from = performance.now();;) { const r = steps.next(); if (r.done) return r.value; if (performance.now() - from > (play === 'jar' ? 24 : 6)) { await jarBreath(); from = performance.now(); } }
}
async function loadJarRoom() {  // three.js, then the room; a message if either can't be
  if (jar.room || jar.loading) return;
  jar.loading = true; jarEl.fail.hidden = true; if (play === 'jar') showLoading();
  try {
    const T = jar.three || (jar.three = await import(THREE_URL + (jar.tries++ ? '?try=' + jar.tries : '')).catch(e => { throw new Error('three.js did not download (' + (e.message || e) + ')'); }));
    const [bvh, scans] = await Promise.all([import('three-mesh-bvh').catch(e => { console.warn('The Jar goes without its finer light:', e); return null; }), loadJarScans(T)]);   // (the first: finds what a ray of light meets, among very many leaves)
    const phone = Math.min(innerWidth, innerHeight) <= 600;
    let renderer, glow = null;
    try { renderer = new T.WebGLRenderer({ canvas: jarCanvas, antialias: false, powerPreference: 'high-performance' }); }
    catch (e) { throw new Error('this browser has no WebGL 2'); }
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
    const leaf = phone ? { around: 18, rings: 2, along: 8, across: 3, nerve: [10, 4], tear: 8, scales: 7, tuft: 9, fat: [7, 10], shoot: [5, 5, 3], pearl: [8, 6], knob: [5, 11, 2], picture: 256, dew: 260, blocks: { 1: [4, 3, 2], 4: [2, 2, 2] } } : { around: 36, rings: 3, along: 14, across: 5, nerve: [20, 8], tear: 11, scales: 10, tuft: 20, fat: [10, 14], shoot: [6, 6, 4], pearl: [12, 8], knob: [7, 18, 3], picture: 512, dew: 800, blocks: {} };   // (web/jar/shapes.js, leaves.js)
    leaf.pictures = jar.pictures = jar.pictures || await jarSlowly(paintJarLeaves(T, leaf)); await jarBreath();
    const room = makeJarRoom(T, JAR_CLIMATE, { sand: phone ? 12000 : 30000, shadow: phone ? 1536 : 2048, drops: phone ? 512 : 1024, spray: phone ? 500 : 1100, shade: phone ? 768 : 1536, taps: phone ? 6 : 10, crumbs: phone ? 350 : 900, wide: 512,
      ground: phone ? { spots: 64, top: 120, round: 128, bits: 0.45, stones: 1 } : { spots: 96, top: 220, round: 256, bits: 1, stones: 2 },   // (web/jar/ground.js)
      plants: phone ? { tears: 2700, big: 1.40, close: 0.0165, sprays: 0.7, mold: 0.5, shoots: 56 } : { tears: 5600, big: 1, close: 0.0112, sprays: 1, mold: 1, shoots: 96 },   // (web/jar/plants.js)
      leaf }, scans);
    const pace = makeJarPace(renderer.getContext()); if (bvh && jar.lost < 2) try { glow = makeJarGlow(T, bvh, renderer, room, room.light, { cube: phone ? 64 : 128, fine: !phone, easy: !!jar.lost }, pace); } catch (e) { console.warn('The Jar goes without its finer light:', e); }
    if (!glow) glow = makeJarDimGlow(T, room.light, room); room.vessel.shineOn(glow); const picture = makeJarPicture(T, renderer, room, glow, pace);   // (web/jar/light.js, picture.js)
    await jarBreath(); const { seed } = jar; await jarSlowly(room.vessel.planting(seed, jar.care, jar.shaken, jar.vessel)); await jarBreath(); await picture.ready(jarBreath);
    if (renderer.getContext().isContextLost()) throw new Error('the graphics card was reset'); if (jar.seed !== seed) room.vessel.plant(jar.seed, jar.care, jar.shaken, jar.vessel);   // (another jar meanwhile: from another tab)
    Object.assign(jar, { room, glow, picture, planting: null, drawn: 0, even: 0 });
    jar.ray = new T.Raycaster(); jar.point = new T.Vector2(); jar.point3 = new T.Vector3(); jar.renderer = renderer;
    if (jar.clock < JAR_LONG) jar.clock = 0;   // the entrance waited for it
  } catch (e) {
    console.error('The Jar could not load:', e);
    jarEl.fail.querySelector('.why').textContent = 'Details: ' + (e.message || e) + '.';
    jarEl.fail.hidden = play !== 'jar';
  }
  jar.loading = false;
}
let jarFetched = false;
function fetchJarTools() {   // (PLACES.jar.ahead) what the Jar draws with comes down, about 390 KB, but doesn't run yet
  if (!jarFetched && !jar.three && !(navigator.connection && navigator.connection.saveData)) for (const href of [THREE_URL, THREE_URL.replace('module', 'core'), JAR_LIBS['three-mesh-bvh']]) document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', href }));
  return jarFetched = true;
}
// The graphics card can be reset, by too much work or by another program. All pictures on it are gone then, the painted ones, too: the Jar is
// built once more, and goes easier on the card from then on.
jarCanvas.addEventListener('webglcontextlost', e => {
  e.preventDefault(); if (!jar.room) return;
  console.warn('The graphics card was reset; the Jar is built once more.'); endJarDrag(); hideJarLabels(); jar.lost++;
  jar.renderer.dispose(); jar.anew = jar.room = jar.renderer = jar.glow = jar.picture = jar.size = null; if (play === 'jar' && !jar.photo) showLoading();
});
jarCanvas.addEventListener('webglcontextrestored', () => { if (!jar.room && !jar.photo) loadJarRoom(); });

// Opened and left (setPlay). atOnce: the page came back to it (a reload), or no entrance is wanted.
function enterJar(atOnce) {
  const s = storedJar();   // (it may have been open in another tab meanwhile)
  if (s && Number.isFinite(s.at) && s.at > (jar.at ?? 0) + 2000) { const was = jar.seed; restoreJar(s); if (jar.room && (jar.seed !== was || jar.planting)) { jar.planting = jar.anew = null; jar.room.vessel.plant(jar.seed, jar.care, jar.shaken, jar.vessel); } }
  jar.side = Math.random() < 0.5 ? -1 : 1; jar.steer = false;
  jar.clock = atOnce || jar.arrived || calmMotion.matches ? JAR_LONG : 0; jar.near = jar.goNear = jar.clock ? JAR_NEAR : 0; jar.spin = 0; jar.feels = JAR_SPIN.still(jar.turn);
  jar.want = Math.round(jar.auto ? jar.open : jar.want);
  if (jar.at === null && !jar.fast) jar.cal.hours += jarMod(jarLocalHour() - jar.cal.hour);   // (its first time: it is planted now)
  jar.last = performance.now(); jar.even = 0;
  jarCanvas.hidden = false;
  loadJarRoom();
}
function leaveJar() {
  jarCanvas.hidden = true; jar.covers = false;
  closeJarPhoto(); restJar();
  endJarDrag(); forgetJarClick(); jar.touches.clear(); jar.pinch = null; hideJarLabels();
  endJarPass(); saveJar(true);
  jarEl.fail.hidden = true;
}

// (PLACES.jar.ready) A new room's first pictures take the graphics card longer, and it has to be found out how much light it can follow beside
// them (light.js): that stays behind the loading screen, but not for ever, as a slow card is never quick enough.
const jarIsReady = () => !!jar.room && jar.drawn > 0 && (jar.even >= 6 && jar.glow.known || jar.drawn - jar.began > 1500);

// The entrance by its clock: the table comes in close up from one side, the view draws back until it stands in
// the middle, the window forms behind it and lets the light in, the air conditioner appears, the blinds come down, and the
// jar is set down with its mister.
function jarEntrance(c) {
  const out = (a, b) => { const k = clamp((c - a) / (b - a)); return 1 - (1 - k) ** 3; };
  return { table: out(0.15, 2.1), side: jar.side, zoom: smooth01(1.2, 3.1, c), window: clamp((c - 2.4) / 1.7), glow: smooth01(3.5, 4.4, c), aircon: smooth01(3.7, 4.6, c), bottle: smooth01(5.1, 6.3, c), drop: smooth01(4.2, 5.4, c), jar: smooth01(4.9, 6.1, c), close: smooth01(4.9, JAR_LONG, c) };
}
const jarHourNow = () => !timeAuto ? JAR_CLIMATE.HOUR_OF[timeOfDay] : jar.pass && jar.pass.why === 'lapse' ? JAR_NOON : jar.cal.hour;
function stepJarHour(dt) {  // to the hour outside, the short way round (onward if there's little in it)
  const to = jarHourNow();
  if (jar.hour === null) { jar.hour = to; return; }
  let by = (((to - jar.hour) % 24) + 24) % 24;
  if (by > 14) by -= 24;
  jar.hour = (jar.hour + by * (1 - Math.exp(-dt * 2.2)) + 24) % 24;
}

// The Jar's time. It goes by the calendar: an hour takes an hour, the light outside is that of the hour it is where the visitor is, and what
// went by while the page was closed (or showed the Garden) is worked out when they come back. Fast, a day takes 4 minutes, as in the
// Garden (the Time list's speeds count here, too). And many days can pass at once: a time-lapse of a year, a week or a month skipped, or
// what was missed. A time of day chosen by hand holds the light, not the time.
const JAR_NOON = 11, JAR_YEAR = 365 * 24, JAR_LAPSE = 52, JAR_AWAY = 24, JAR_MOST = 10 * JAR_YEAR;   // a time-lapse's hour of the day (one picture a day), and how many seconds a year takes; hours: longer away than JAR_AWAY is shown as it passes, and longer than JAR_MOST isn't counted
const jarMod = x => ((x % 24) + 24) % 24;
const jarSkyKept = new Map();   // (what it is like outside in each weather, by the quarter of an hour)
function jarSkyAt(kind, hour) {
  const quarter = Math.floor(jarMod(hour) * 4), key = kind + quarter; let q = jarSkyKept.get(key);
  if (!q) { const e = WEATHER.effects[kind], at = quarter / 4; q = { hour: at, ...JAR_CLIMATE.outside(at, e.particles, e.gloom), temp: COND.climate[kind].temp + (CLOCK.lookAt(at).temp || 0) }; jarSkyKept.set(key, q); }
  return q;
}
function jarSky(from = 0) {   // for makeJarTime's run: the forecast (or the weather chosen by hand), from that many hours from now
  const c = jar.cal, start = c.hours + from; let i = 0;
  return k => {
    const at = start + k; if (!weatherAuto) return jarSkyAt(weather.kind, at);
    c.extend(at + 0.001); while (i + 1 < c.starts.length && c.starts[i + 1] <= at) i++;
    return jarSkyAt(c.kinds[i], at);
  };
}
function takeJarOn(hours, done) {   // by this many hours at once, with all that happens meanwhile
  if (!(hours > 0) || !jar.air) return;
  landJar();
  JAR_TIME.run(jar, hours, jarSky(), done); jar.cal.hours += hours; jar.hours += hours;
}
function toJarNow() {   // in real time: on to the hour it is here
  if (jar.fast) return;
  const by = jarMod(jarLocalHour() - jar.cal.hour);
  if (by < 23.9) takeJarOn(by);   // (else it is only a few minutes ahead)
}
function passJarTime(hours, seconds, why) {   // why: 'lapse', 'skip' or 'away'
  if (!jar.air || jar.next !== null) return;
  if (why === 'skip' && jar.pass && jar.pass.why === 'skip') { jar.pass.left += hours; jar.pass.total += hours; jar.pass.rate *= 1.5; return; }   // (pressed again)
  endJarPass(); restJar();
  jar.misting = jar.trimming = null;
  jar.pass = { why, left: hours, total: hours, rate: hours / seconds, due: 0, done: JAR_TIME.zero(), from: jar.days, was: jar.care.grown.map((g, i) => g + jar.care.wild[i]) };
  if (why === 'lapse') takeJarOn(jarMod(JAR_NOON - jar.cal.hour), jar.pass.done);
}
function stepJarPass(dt) {
  const p = jar.pass; p.due = Math.min(p.left, p.due + dt * p.rate * (p.why === 'lapse' ? CLOCK_DATA.speeds[clockSpeed] : 1));
  const by = p.due >= p.left - 1e-6 ? p.left : Math.floor(p.due / 24) * 24;   // (whole days: every picture is taken at the same hour)
  takeJarOn(by, p.done); p.left -= by; p.due -= by;
  if (p.left <= 1e-6) endJarPass();
}
function endJarPass() {
  const p = jar.pass; if (!p) return;
  jar.pass = null; jar.passed = { why: p.why, days: jar.days - p.from, ...p.done, grew: jar.care.grown.map((g, i) => g + jar.care.wild[i] - p.was[i]) };
  toJarNow(); saveState();
}
function jarHoursNow(dt) {   // how many hours this frame is to take it on
  const now = Date.now(), gone = Math.max(0, now - (jar.at ?? now)) / 3.6e6;
  if (gone > JAR_AWAY && jar.clock < JAR_LONG) return 0;   // (they are shown once the jar stands there)
  jar.at = now;
  if (jar.sprout < 1 || jar.next !== null || jar.pass) return 0;
  if (gone > JAR_AWAY) { const hours = Math.min(gone, JAR_MOST); passJarTime(hours, Math.min(8, Math.max(1.5, hours / 24 / 6)), 'away'); return 0; }
  if (paused) return 0;
  return jar.fast ? dt * 24 / CLOCK_DATA.daySeconds * CLOCK_DATA.speeds[clockSpeed] + (gone > 0.02 ? gone : 0) : gone;
}

// The air in the jar, h hours on.
const jarOutside = () => COND.climate[weather.kind].temp + (look.temp || 0);   // °C outside the window
function stepJarAir(dt, h) {
  const s = jar.air, moving = jar.misting === null && jar.trimming === null && !jar.shook.k, pest = JAR_GUESTS.pest(jar.guests);
  if (jar.acAuto) jar.ac = JAR_AIR.autoTarget(jar.hour);
  if (jar.lidAuto && moving && !jarBare()) jar.ajar = JAR_AIR.autoLid(s, jar.hour, jar.care.mold, pest, jar.roomy.vent);
  jar.rest = Math.max(0, jar.rest - h);
  if (jar.mistAuto && moving && jar.rest <= 0 && jar.sprout >= 1) {
    jar.watering = JAR_AIR.autoMist(s, jar.watering, pest, jarBare());
    if (jar.watering) { jar.rest = 1; mistJar(); }
  }
  if (jar.misting !== null) {   // the water comes with the puffs
    const was = jar.misting; jar.misting += dt;
    for (const p of JAR_PUFFS) JAR_AIR.mist(s, 0.5 * (clamp((jar.misting - p) / 0.4) - clamp((was - p) / 0.4)), jarBare());
    if (jar.misting >= JAR_MISTING) { jar.misting = null; saveState(); }
  }
  const want = jar.ajar || (jar.misting !== null && jar.misting < 2.5) || (jar.trimming !== null && jar.trimming < 3.7) ? 1 : 0;   // (the mister and the scissors need the mouth open)
  jar.lid = calmMotion.matches ? want : jar.lid + clamp(want - jar.lid, -dt / 0.8, dt / 0.8);
  JAR_AIR.step(s, h, { ...JAR_TIME.airNow(jar, { temp: jarOutside() }, jar.light), lid: jarBare() ? 1 : jar.ajar ? jar.lid : 0 });   // (a misting's moment lets nothing out)
}
function settleJarAir() {  // as warm and damp as it would be now if it had stood here for two days with everything on Auto; what it breathes is still the room's air
  const set = jarSetOf(jar.vessel), j = { ...jar, air: JAR_AIR.fresh(jarBare()), care: JAR_CARE.fresh(set), guests: JAR_GUESTS.fresh(jar.seed), shaken: JAR_SPIN.fresh(set), auto: true, lampAuto: true, acAuto: true, lidAuto: false, ajar: false, mistAuto: false, trimAuto: false, rest: 0 }, { co2, o2 } = j.air;
  JAR_TIME.run(j, 48, jarSky(-48)); jar.air = Object.assign(j.air, { co2, o2 });
}
function mistJar(byHand = false) {  // by hand or by Auto: the mister comes over (without motion: the water is just there)
  if (jar.misting !== null || jar.trimming !== null || !jar.air || jar.shook.k) return;
  jar.mists++; jar.mine = byHand;
  if (calmMotion.matches) JAR_AIR.mist(jar.air, 1, jarBare()); else jar.misting = 0;
}

// The plants and what lives with them, by the same hours as the air (h); then the scissors, by the animation's time (dt).
const jarNow = () => JAR_TIME.careNow(jar, jar.light);
function stepJarCare(dt, h) {
  if (jar.sprout >= 1 && jar.next === null) { JAR_CARE.step(jar.care, h, jarNow()); JAR_GUESTS.step(jar.guests, h, JAR_TIME.guestsNow(jar)); JAR_SPIN.settle(jar.shaken, h, jar.care, jar.air); jar.days += h / 24; }
  if (jar.trimAuto && jar.sprout >= 1 && jar.misting === null && jar.trimming === null && !jarHeld() && jar.still > JAR_LEFT && (JAR_CARE.autoTrim(jar.care) || JAR_SPIN.autoTidy(jar.shaken))) trimJar();
  if (jar.trimming === null) return;
  const was = jar.trimming; jar.trimming += dt;
  if (jarTrimmed(jar.trimming) > jarTrimmed(was)) tidyJar(jarTrimmed(was), jarTrimmed(jar.trimming));
  if (jar.trimming >= JAR_TRIMMING) { jar.trimming = null; jar.trims++; saveState(); }
}
const tidyJar = (p, q) => JAR_TIME.tidy(jar, p, q), jarUntidy = () => JAR_CARE.canTrim(jar.care) || JAR_SPIN.canTidy(jar.shaken);
function trimJar(byHand = false) {  // by hand or by Auto: the scissors come over (without motion: it is just done)
  if (jar.misting !== null || jar.trimming !== null || jar.sprout < 1 || jar.shook.k) return; landJar(); if (!jarUntidy()) return;
  jar.mine = byHand;
  if (calmMotion.matches) { tidyJar(); jar.trims++; } else jar.trimming = 0;
}

// Turning it: what is in it swings, and gives way when it is turned too hard. gone: the seconds since the last frame, however many (dt is no more than 0.1)
// And shaking it (Soil in its panel, or a double-click with the free camera): it goes gently to and fro until the soil has run level.
const jarHeld = () => !!jar.drag && jar.drag.what === 'jar' && !jar.drag.looks, jarCanShake = () => !jarBoxed() && !!jar.room && !!jar.air && jar.clock >= JAR_LONG && jar.sprout >= 1 && jar.next === null && !jar.pass && jar.misting === null && jar.trimming === null;
const JAR_LEVEL = { least: 1, most: 12, flat: 0.2 };   // seconds it is shaken at least and at most; and how level (cm) is enough: a jar that was flung round takes 3 to 7 seconds
function shakeJar(on = !jar.shaking) { jar.shaking = on && jarCanShake(); jar.shakeOn = 0; }   // until the soil lies level, or till it is told to stop
function restJar() { jar.shaking = false; if (jar.shook.k) { jar.shook = JAR_SPIN.quiet(); jar.levels++; } }   // at once
const JAR_LEFT = 9;   // seconds: Auto lets the visitor see what they did before it tidies up
function stepJarSpin(dt, gone) {
  if (jarBoxed()) { jar.shaking = false; jar.feels = JAR_SPIN.still(jar.turn); jar.rough = jar.rim = 0; for (const k in jar.swing) jar.swing[k] = 0; jar.still += dt; return; }
  if (jar.shaking) { jar.shakeOn += dt; jar.shaking = jarCanShake() && jar.shakeOn < JAR_LEVEL.most && (jar.shakeOn < JAR_LEVEL.least || jar.rough > JAR_LEVEL.flat); }
  const m = JAR_SPIN.feel(jar.feels, jar.turn, gone), up = jar.sprout >= 1 && jar.next === null && jar.room, was = jar.shook.k, q = JAR_SPIN.shake(jar.shook, Math.min(gone, 0.25), jar.shaking, jar.turn), busy = jarHeld() || Math.abs(m.w) > 0.3 || q.k > 0;
  if (was && !q.k) jar.levels++;
  JAR_SPIN.swing(jar.swing, calmMotion.matches ? 0 : dt, m, q); jar.still = q.k ? 0 : jar.still + dt;
  if (!up) return;
  const { now, holds } = jar.room.vessel.plants, mean = (list, at) => list.reduce((s, o) => s + Math.hypot(...at(o)), 0) / list.length;
  const far = jar.far && jar.far.now === now ? jar.far.far : (jar.far = { now, far: [Math.hypot(...now.fern), mean(now.nerves, p => [p[0], p[1]]), mean(now.spikes, p => [p[0], p[1]]), 0.4, 0.6, mean(now.domes, o => [o.at[0], o.at[2]])] }).far;
  const { rim, gave } = JAR_SPIN.whirl(jar.shaken, Math.min(gone, 0.25), m, { far, grown: jar.care.grown, dead: jar.care.dead, soil: jar.air ? jar.air.soil : 60, ground: holds, seed: jar.seed }, q);
  if (q.k || jar.shaken.slid || jar.roughFor !== jar.shaken.times + now.seed) { jar.rough = JAR_SPIN.rough(jar.shaken, holds); jar.roughFor = jar.shaken.times + now.seed; }
  if (busy) jar.rim = Math.max(jar.rim, rim);
  if (gave) { if (jar.still > 2) jar.shakes++; jar.still = 0; }
  if (!busy && jar.still > 1.5) jar.rim = 0;
  if (!busy && jar.still > 1.4) landJar();
}
function landJar() { if (jar.sprout >= 1 && jar.next === null && JAR_SPIN.land(jar.shaken, jar.care)) saveState(); }   // where everything lies now is its place from here on
// Once all has landed, the plants and the soil are built anew from there, a little with each frame; until then those from before are seen, moved to the same places (and it waits until the light has reached them there: the new ones take it over). (Shaken meanwhile, it begins again.)
function stepJarAnew() {
  const { vessel } = jar.room; if (jar.anew && (jar.anew.times !== jar.shaken.times || jar.next !== null)) { jar.anew = null; vessel.stop(); } jar.picture.apart = !!jar.anew;
  if (!jar.anew) { if (jar.next !== null || jar.planting || jar.sprout < 1 || !vessel.stale(jar.shaken, jar.care) || !(jar.glow.passes > 24 || jar.still > 5)) return; jar.anew = { times: jar.shaken.times, steps: vessel.planting(jar.seed, jar.care, jar.shaken, jar.vessel) }; }
  for (const from = performance.now(); jar.anew && performance.now() - from < 3;) if (jar.anew.steps.next().done) jar.anew = null;
}
const JAR_LIFTS = 0.9;   // seconds: a container goes up out of sight, or comes down
function stepJarPlants(dt) {  // they are put in, or cleared out for others; dt: the animation's (0 while paused)
  if (jar.next !== null) {  // out with the old ones, then the new
    jar.sprout = Math.max(0, jar.sprout - dt / 0.7);
    if (jar.sprout > 0) return;
    if (jar.into !== JAR_SHAPE.kind && jar.away < 1) { jar.away = calmMotion.matches ? 1 : Math.min(1, jar.away + dt / JAR_LIFTS); if (jar.away < 1) return; }   // (into another container: the old one goes the way it came)
    if (jar.learning) return;
    if (!jar.planting || jar.seed !== jar.next) {
      const wasBare = jarBare(); newJarPlants(jar.next, jar.into); jar.planting = jar.room.vessel.planting(jar.seed, jar.care, jar.shaken, jar.vessel);
      Object.assign(jar.air, { soil: JAR_AIR.fresh(jarBare()).soil, fog: 0, shut: 0, ...JAR_AIR.ROOM });   // (fresh soil, a dry glass, the room's air)
      jar.watering = false; if (jarBare() || wasBare || jar.lidAuto) { jar.ajar = false; Object.assign(jar.air, { lid: 0, ajar: 0 }); }   // (a lid begins shut, unless it was opened by hand)
    }
    for (const from = performance.now(); jar.planting && performance.now() - from < 7;) if (jar.planting.next().done) jar.planting = jar.next = null;   // (some of it with each frame: about half a second in all)
    if (jar.planting) return;
  }
  if (jar.away > 0) { jar.away = calmMotion.matches ? 0 : Math.max(0, jar.away - dt / JAR_LIFTS); if (jar.away > 0) return; }
  if (jar.clock < 6) return;   // (once the jar stands on the table)
  jar.sprout = calmMotion.matches ? 1 : Math.min(1, jar.sprout + dt / JAR_SPROUT);
}

// The free camera: it goes round the jar as it is dragged, from table height to straight above; the wheel or two fingers go nearer, as always.
const JAR_LOWEST = -0.05, JAR_HIGHEST = 1.45;   // radians
function setJarFree(on) {
  if (on === jar.free) return; jar.free = on; endJarDrag(); jarCanvas.style.cursor = '';
  if (!on) { const g = jar.gaze, by = TAU * Math.round(g.turn / TAU); g.turn -= by; g.toTurn = g.turn; g.toLift = g.lift; }   // (back the short way round)
  showViewValue(); saveState();
}
function stepJarGaze(dt) {
  const g = jar.gaze, to = jar.free && jar.clock >= JAR_LONG ? 1 : 0;
  if (to && !jar.roam) { const { turn, lift } = jar.room.at; Object.assign(g, { turn, lift, toTurn: turn, toLift: lift }); }   // (from where the view is now)
  jar.roam = calmMotion.matches ? to : clamp(to - jar.roam, -dt / 0.9, dt / 0.9) + jar.roam;
  const k = 1 - Math.exp(-dt * 16); g.turn += (g.toTurn - g.turn) * k; g.lift += (g.toLift - g.lift) * k;
}

const jarPlaced = () => { const e = jarEntrance(jar.clock); return jar.away > 0 ? { ...e, jar: Math.min(e.jar, 1 - smooth01(0, 1, jar.away)) } : e; };
function stepJar(now) {  // every frame (web/shared/loop.js), before the flowers are drawn
  if (play !== 'jar') return;
  if (jar.photo) { jar.last = now; return; }   // (a photo is being taken: web/jar/photo.js)
  if (now - jar.last < JAR_SOONEST || jar.drawing) return;
  const gone_ = Math.max((now - jar.last) / 1000, 0), dt = Math.min(gone_, 0.1); jar.last = now;
  const seen = !!jar.room && !isLoading();   // (behind the loading screen it is drawn, but its entrance waits)
  if (seen && jar.clock < JAR_LONG) { jar.clock = Math.min(JAR_LONG, jar.clock + dt); if (jar.clock >= JAR_LONG) jar.goNear = JAR_NEAR; }
  if (seen && jar.clock >= JAR_LONG) jar.arrived = true;
  jar.covers = true;
  stepJarHour(dt);
  jar.out = JAR_CLIMATE.outside(jar.hour, weather.amounts, weather.gloom);
  const { sun, strength, daylight } = jar.out;
  const want = jar.auto ? JAR_CLIMATE.autoBlinds(sun, strength, daylight, jarSetOf(jar.vessel)) : jar.want, by = want - jar.open;
  jar.open += Math.sign(by) * Math.min(Math.abs(by), Math.max(Math.abs(by) * 5, 4) * dt * (jar.auto ? 0.5 : 2.5));
  jar.light = JAR_CLIMATE.lightIn(jar.open, sun, strength, daylight);
  if (jar.lampAuto) jar.lamp = JAR_CLIMATE.autoLamp(jar.hour, jar.light, jar.lamp);
  jar.light.lamp = JAR_CLIMATE.lampLight(jar.lamp);
  { const to = jar.lamp / 100, by = to - jar.glowing; jar.glowing = Math.abs(by) < 0.004 || calmMotion.matches ? to : jar.glowing + by * (1 - Math.exp(-dt * 11)); }
  if (jar.hour !== null) {
    if (!jar.air) settleJarAir();
    const h = jarHoursNow(dt), move = paused ? 0 : dt;
    if (jar.pass) { stepJarPass(move); jar.lid += clamp((jar.ajar && !jar.lidAuto ? 1 : 0) - jar.lid, -dt / 0.8, dt / 0.8); }
    else if (h > 0.3) takeJarOn(h);   // (the window was hidden for a while)
    else { stepJarAir(move, h); stepJarCare(move, h); jar.cal.hours += h; jar.hours += h; }
  }
  showJarPanel(); stepJarCard(paused ? 0 : dt);
  if (!jar.room) return;
  const calm = calmMotion.matches ? 0 : 1, k = 1 - Math.exp(-dt * 4);
  jar.yaw += (jar.tx * 0.16 * calm - jar.yaw) * k; jar.pitch += (jar.ty * 0.06 * calm - jar.pitch) * k;
  stepJarPlants(paused || !seen ? 0 : dt);
  stepJarGaze(dt);
  jar.near += (jar.goNear - jar.near) * (1 - Math.exp(-dt * (jar.steer ? 7 : 1.8)));   // (by itself it goes gently)
  if (jar.slowTo !== null) { const by = jar.slowTo - jar.turn, most = JAR_HEAVY * dt; if (Math.abs(by) < 0.0005 || !jarBoxed()) jar.slowTo = null; else jar.turn += clamp(by * (1 - Math.exp(-dt * 7)), -most, most); }
  if (!jarHeld()) { jar.turn += jar.spin * dt; jar.spin *= Math.exp(-dt * 3.5); }
  stepJarSpin(dt, gone_); stepJarAnew();
  jar.tall = jar.tall === null || Math.abs(jar.panelTall - jar.tall) < 0.5 ? jar.panelTall : jar.tall + (jar.panelTall - jar.tall) * (1 - Math.exp(-dt * 9));
  const width = innerWidth, height = innerHeight, size = jar.size; if (size && (size[0] !== width || size[1] !== height)) jar.picture.fresh();
  const dpr = Math.min(devicePixelRatio || 1, 2) * jar.picture.scale, busy = jarHeld() || Math.abs(jar.spin) > 0.2 || jar.slowTo !== null || jar.shook.k > 0;
  if (!size || size[0] !== width || size[1] !== height || size[2] !== dpr) { jar.renderer.setPixelRatio(dpr); jar.renderer.setSize(width, height, false); jar.size = [width, height, dpr]; }
  const moved = jar.room.update({ hour: jar.hour, sun, strength, daylight, soft: jar.light.soft, direct: jar.light.direct, lamp: jar.glowing, light: lightTheme(), open: jar.open, enter: jarPlaced(), weather, t,
                                  yaw: jar.yaw * (1 + jar.near), pitch: jar.pitch * (1 + jar.near), near: jar.near, roam: smooth01(0, 1, jar.roam), gaze: jar.gaze, turn: jar.turn, aside: calm * JAR_SPIN.shakenBy(jar.shook) * JAR_SIZE, grown: jarShown(), gnats: JAR_GUESTS.many(jar.guests), calm: !calm || paused,
                                  air: jar.air, lid: jarBare() ? 1 : jar.lid, target: jar.ac, misting: jar.misting, trimming: jar.trimming, care: jar.care, shaken: jar.shaken, swing: jar.swing, busy, dt, clear: width > 760 ? 336 : width > height ? 350 : 0, cover: width <= 760 && height > width ? [54, jar.tall + 22 + (jarStory.hidden ? 0 : 48)] : null }, width, height, dpr);
  if (moved) jar.renderer.shadowMap.needsUpdate = true;
  jar.room.vessel.light(jarMarks.part === JAR_WORDS.AIRY ? null : jarMarks.part, jarMarks.amount);
  { const { shades } = jar.room; jar.room.vessel.shade(jar.renderer, jar.room.scene, shades ? jar.room.sunWay : null, shades); }
  const { sky, lamp, desk } = jar.room.lights, key = [jar.hour.toFixed(1), jar.open.toFixed(1), weather.kind, weather.gloom.toFixed(2), lightTheme(), sky.intensity.toFixed(1), lamp.intensity.toFixed(1), desk.intensity.toFixed(1), jar.clock < JAR_LONG ? jar.clock.toFixed(1) : '', JAR_SHAPE.kind, Math.floor(now / 20000)].join();
  jar.picture.render(key, jar.room.vessel.group.rotation.y, now); if (!jar.drawn) jar.began = now; jar.drawn = now;
  if (!seen) { jar.drawing = true; jar.picture.inTime().then(quick => { jar.drawing = false; jar.even = quick ? jar.even + 1 : 0; }); }   // (one at a time)
  stepJarLabels(dt, width, height);
}

// The pointer in the room: a click skips the entrance; dragging the jar turns it; dragging the blinds up opens
// them, down shuts them. With the free camera, dragging anything moves the camera instead (looks). A click on the lamp turns it on or off, one on the lid moves it, one on the mister sprays, one on the scissors trims, one on a
// plant tells about it (labels.js), and two quick ones on the jar shake it if the camera is free. The wheel, or two fingers, go nearer to the jar and back.
const JAR_WHIRL = 14, JAR_HEAVY = 1.3;   // rad/s: no faster does it go on by itself once it is let go; no faster does a tank follow the hand
const JAR_POINTS = { jar: 'grab', blinds: 'ns-resize', lamp: 'pointer', lid: 'pointer', mister: 'pointer', snips: 'pointer' };
function jarUnder(e) {  // 'jar', 'blinds', 'lamp', 'lid', 'mister', 'snips' or null
  if (!jar.room || jar.clock < JAR_LONG) return null;
  jar.point.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);   // (setFromCamera counts the shift)
  jar.ray.setFromCamera(jar.point, jar.room.camera);
  if (jar.ray.intersectObject(jar.room.mister.hit).length) return 'mister';
  if (jar.ray.intersectObject(jar.room.snips.hit).length) return 'snips';
  if (jar.ray.intersectObject(jar.room.vessel.lid).length) return 'lid';
  if (jar.ray.intersectObject(jar.room.vessel.hit).length) return 'jar';
  if (jar.ray.intersectObject(jar.room.desk.hit).length) return 'lamp';
  return jar.ray.intersectObject(jar.room.blindsHit).length ? 'blinds' : null;
}
// A click on the jar tells about what is there (labels.js). With the free camera two quick ones shake it, or stop that; so there the first waits a moment, or its card would flash up each time.
const JAR_TWICE = { wait: 250, within: 450, near: 24 };   // milliseconds the card waits, and from the first click to the second at most; pixels between them
let jarClicked = null;
const forgetJarClick = () => { if (jarClicked) clearTimeout(jarClicked.timer); jarClicked = null; };
function clickJar(x, y) {
  const was = jarClicked, now = performance.now(); forgetJarClick();
  if (!jar.free) return tapJar(x, y);
  if (was && now - was.at < JAR_TWICE.within && Math.hypot(x - was.x, y - was.y) < JAR_TWICE.near) { closeJarCard(); shakeJar(); return; }
  jarClicked = { x, y, at: now, timer: setTimeout(() => { if (play === 'jar' && jar.free) tapJar(x, y); }, JAR_TWICE.wait) };
}
function endJarDrag() {
  if (!jar.drag) return;
  const { id, what } = jar.drag;
  if (jarCanvas.hasPointerCapture(id)) jarCanvas.releasePointerCapture(id);
  jar.drag = null; jarCanvas.style.cursor = '';
  if (what === 'blinds' && !jar.free) saveState();
}
const skipJarEntrance = () => { if (jar.room && jar.clock < JAR_LONG) { jar.clock = JAR_LONG; jar.goNear = JAR_NEAR; return true; } return false; };
const pinchWidth = () => { const [a, b] = [...jar.touches.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
jarCanvas.addEventListener('pointerdown', e => {
  if (play !== 'jar' || e.button !== 0) return;
  jar.touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (jar.touches.size === 2) { endJarDrag(); jar.pinch = { width: pinchWidth(), near: jar.goNear }; jar.steer = true; return; }
  if (jar.touches.size > 2 || skipJarEntrance()) return;
  const what = jarUnder(e);
  if (what !== 'jar') { closeJarCard(); forgetJarClick(); } else if (!jar.free) jar.shaking = false;   // (taken in hand, it is no longer shaken)
  if (!what && !jar.free) return;
  jar.drag = { id: e.pointerId, what, looks: jar.free, x: e.clientX, y: e.clientY, open: jar.open, turn: jar.turn, at: performance.now(), moved: false }; if (!jar.free) { jar.spin = 0; jar.slowTo = null; }
  jarCanvas.setPointerCapture(e.pointerId); jarCanvas.style.cursor = JAR_POINTS[what] === 'pointer' ? 'pointer' : 'grabbing';
});
jarCanvas.addEventListener('pointermove', e => {
  const d = jar.drag;
  if (jar.touches.has(e.pointerId)) jar.touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (jar.pinch && jar.touches.size === 2) { jar.goNear = clamp(jar.pinch.near + Math.log(pinchWidth() / jar.pinch.width) * 0.9); return; }
  if (!d) { if (e.pointerType === 'mouse') { const on = JAR_POINTS[jarUnder(e)] || ''; jarCanvas.style.cursor = jar.free && on !== 'pointer' ? 'grab' : on; } return; }
  if (e.pointerId !== d.id) return;
  if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < (e.pointerType === 'mouse' ? 4 : 10)) return;   // a click is not a drag, nor is a tap
  if (!d.moved) { d.moved = true; if (d.looks) { d.x = e.clientX; d.y = e.clientY; jarCanvas.style.cursor = 'grabbing'; } }
  if (d.looks) { const g = jar.gaze; g.toTurn -= (e.clientX - d.x) * 0.004; g.toLift = clamp(g.toLift + (e.clientY - d.y) * 0.004, JAR_LOWEST, JAR_HIGHEST); d.x = e.clientX; d.y = e.clientY; return; }
  if (JAR_POINTS[d.what] === 'pointer') return;
  if (d.what === 'blinds') { setBlinds(d.open + (d.y - e.clientY) / innerHeight * 260); return; }
  const turn = d.turn + (e.clientX - d.x) * 0.008, now = performance.now(); if (jarBoxed()) { jar.slowTo = turn; return; }
  jar.spin = clamp((turn - jar.turn) / Math.max((now - d.at) / 1000, 0.008), -JAR_WHIRL, JAR_WHIRL) * (calmMotion.matches ? 0 : 1); d.at = now; jar.turn = turn;
});
for (const type of ['pointerup', 'pointercancel']) jarCanvas.addEventListener(type, e => {
  jar.touches.delete(e.pointerId); if (jar.touches.size < 2) jar.pinch = null;
  if (jar.drag && jar.drag.id === e.pointerId && type === 'pointerup' && !jar.drag.moved) { if (jar.drag.what === 'lid') setLidAjar(!jar.ajar); else if (jar.drag.what === 'mister') mistByHand(); else if (jar.drag.what === 'snips') trimByHand(); else if (jar.drag.what === 'lamp') switchLamp(); else if (jar.drag.what === 'jar') clickJar(e.clientX, e.clientY); }
  if (jar.drag && jar.drag.id === e.pointerId) { if (jarHeld() && performance.now() - jar.drag.at > 80) jar.spin = 0; if (calmMotion.matches) jar.feels = JAR_SPIN.still(jar.turn); endJarDrag(); }
});
jarCanvas.addEventListener('wheel', e => {
  if (play !== 'jar' || jar.clock < JAR_LONG) return;
  e.preventDefault(); jar.steer = true;
  jar.goNear = clamp(jar.goNear - e.deltaY * (e.deltaMode ? 0.03 : e.ctrlKey ? 0.008 : 0.0012));
}, { passive: false });
addEventListener('pointermove', e => { if (play === 'jar' && !jar.drag) { jar.tx = e.clientX / innerWidth * 2 - 1; jar.ty = e.clientY / innerHeight * 2 - 1; } });
