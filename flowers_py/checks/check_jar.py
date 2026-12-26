"""The Jar's light, blinds, air, plants and their care (web/jar/climate.js, care.js, guests.js, spin.js,
time.js, words.js, bowl_words.js, tank_words.js, vessels.js, plants.js, tumble.js and the plants' own files, in node, if installed): the browser page only.

1. The sun: up from dawn to dusk, highest at noon, from the left to the right; no light at night.
2. The blinds: shut, they keep the direct sun out; opening them never lets in less soft light;
   turning them takes the direct sun away before the soft light.
3. Auto, at every hour of every weather (geometry/weather.py): never too much direct sun, shut at
   night, never dim by day, and wide open under rain.
4. The air, hour by hour. On Auto, in every weather: fog at night, a clear glass in the afternoon, never too
   hot or too cold, and the lid shut but for its weekly hour. With the
   lid shut hardly any water is lost. By hand: cooling the room fogs the glass, opening the blinds to the sun heats the
   jar, the lid ajar clears it and slowly dries the soil, and Auto puts right too much mist, heat and dry soil.
5. The plants and their care, for three years, with the code that takes the page's jar over the days it missed
   (web/jar/time.js). On Auto, in every weather, none dies and nothing is the matter; they grow at the pace of real ones,
   baby's tears first and the fern last. By hand: dry soil makes the nerve plant droop first, water sets it right within hours; the
   sun scorches the spike moss first; dry air browns only the fern; a cold jar droops the nerve plant and, shut, grows
   mold; too much water yellows leaves and grows mold; untrimmed, baby's tears and the fig take over. Auto puts every one of
   these right; left for weeks they die, and Auto plants young ones. What they breathe: little CO2 by day, much at night, and
   hardly a change in the oxygen. Spores and gnats come in through the open lid only; gnats breed in wet soil, not in dry.
   The lamp: on Auto it helps out an hour or two early and late in the day, burns 12 to 14 hours a day behind shut blinds, and never at night; by its light alone the
   jar fills nearly as fast as by daylight, and without it nothing grows. It gives no heat.
6. Its "What's happening" card, played as the page does it. On Auto, for fifteen days of every weather: no trouble,
   every fact and what happens by itself (fog, a clear glass, fresh air) told, no message gone before it can
   be read. By hand: what you do is told at once; each trouble is told within seconds, says what to do, or that
   Auto is on it, and goes when it is over. While many days go by at once: how they grow, and then what
   happened meanwhile. All texts are short enough for the card.
7. The plants, for several jars, on computers and phones: bare soil at first, every leaf there in a full jar, more
   with every step of growth; no leaf goes through the glass or into the soil, hanging or not; trimmed by half,
   about half of each is left, and the old leaves go first; mold only where there is soil; the same seed gives
   the same jar; another seed gives another one: other numbers, places, sizes and colours, but always all six.
8. Turning it: slowly, as fast as a calm hand does, nothing happens; faster, the moss slides first, then the nerve plant and spike moss
   tip over, and flung round, all do, leaves break off and the soil piles up. At 30 frames a second as at 120, and with a frame
   that took long, the same. On Auto everything is pressed in and has taken root within two months, and none dies; left lying, they die,
   the moss last. The card says so at once. Nothing goes back: after a day, a week, a month and a year every plant is where it landed and the
   soil still lies as it fell (none of it lost); fallen stems turn up at their tips only, broken pieces become plants, and every time comes
   on top of the last. When it is built anew, no leaf jumps. Saved and loaded it is the same; planted anew, as if it had never been turned.
9. Shaking it: the soil runs level, in a new jar and in one that was flung round, the flatter the longer, also at 12 frames a second; a slight unevenness
   stays. None of it is lost and it never lies below the pebbles; no plant leans more, slides or breaks, and what fell stays where it is. The jar starts and stops without a
   jerk. Saved and loaded it is the same, and the card says whether it is level yet.
   Its glass goes with it: its edges are worked out from the jar's own middle, not from the table's.
10. The Jar behind the loading screen (web/shared/loading.js): it is only seen once its pictures come evenly; its entrance waits for that, and is shown once.
11. The panel: eight tiles with a name, an icon and how it stands; an Auto on all but Soil; Replant asks first; the shake stops by itself, and a double-click starts it.
12. The ground, for 600 jars: every replanted one has another, plainly so (how thick the pebbles lie, how the soil rises and falls), the same
   seed always the same, and the soil always covers the pebbles.
13. The containers (web/jar/vessels.js): all with a lid have the jar's foot, so that the ground, turning and shaking are the same in each; the plants stay inside
   the glass and don't grow over the rim; the jar's own are what they were; and in each, on Auto, none dies in a year of every weather. What was stored before there were
   others, or can't be read, is the jar. Replant shows them all, and plants in the one that is chosen.
14. The menu: when there is little room its rows draw together, so that the last one isn't cut off.
15. The open bowl and its own six plants, which like it dry: they stand inside it, only the string of pearls hangs over its rim; each bowl is another; turned too
   fast, they land and are built anew without a jump. A year on Auto, in every weather: watered every two to three weeks, no fog, no mold, the room's own air, and none dies. By hand: dry soil
   shows late, and kills only after months; too much water yellows the leaves and kills sooner; strong sun burns the zebra plant and the pearls first. Its card and its panel speak of the bowl: no lid, no spray.
16. The two tanks of flat glass: the six plants stay inside it and out of its corners, the soil covers the pebbles and stays under the door; the spray and the scissors go in where the
   tank is open, however it is turned. A year on Auto, in every weather: none dies; both want more water than the jar. The one with vents is never aired. Their cards and the panel speak of a tank, and of a door
   where there is one; a tank is never shaken.
17. The Wardian case, the greenhouse and the many-sided vessel: the plants stay inside every pane, also the leaning ones; only the string of pearls hangs out, over the edge of the open side. The spray, the can and the
   scissors go in through the part of the roof that opens, or the open side. A year on Auto, in every weather: none dies; the case hardly wants water, the greenhouse much more often. Their cards speak of a roof, a vent or an open side.
"""
import json
import os
import re
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(os.path.dirname(HERE), "web")   # the page's own files
sys.path.insert(0, HERE)
import build_web  # noqa: E402
from geometry import clock as CLOCK  # noqa: E402
from geometry import conditions as CONDITIONS  # noqa: E402
from geometry import weather as W  # noqa: E402

ok = True


def expect(cond, what):
    global ok
    ok = ok and bool(cond)
    print(("  ok   " if cond else "  FAIL ") + what)


JS = r"""
const [path, effects] = process.argv.slice(1);
const C = require(path).makeJarClimate(), out = { ok: C.DIRECT_OK, more: C.DIRECT_BOWL, least: C.LEAST_OPEN, hours: [], sun: [], kinds: {} };
for (let h = 0; h < 24; h += 0.25) { out.hours.push(h); out.sun.push(C.sunAt(h)); }
for (const [kind, e] of Object.entries(JSON.parse(effects))) {
  out.kinds[kind] = out.hours.map(h => {
    const o = C.outside(h, e.particles, e.gloom), at = open => C.lightIn(open, o.sun, o.strength, o.daylight);
    const open = C.autoBlinds(o.sun, o.strength, o.daylight);
    return { day: o.daylight, strength: o.strength, open, auto: at(open), bowl: at(C.autoBlinds(o.sun, o.strength, o.daylight, 1)), steps: [0, 20, 40, 60, 80, 100].map(at) };
  });
}
console.log(JSON.stringify(out));
"""
AIR = r"""
const [path, given] = process.argv.slice(1), { makeJarClimate, makeJarAir } = require(path), C = makeJarClimate(), A = makeJarAir(), { effects, climate, keys } = JSON.parse(given);
const shift = hour => { const k = keys.map(([h, t]) => [h, t]); let i = k.length - 1; while (i > 0 && k[i][0] > hour) i--; return k[i][1]; };   // (the time of day's warmth, in steps)
function run(kind, hours, o = {}, from = 8, s = A.fresh()) {
  const e = effects[kind], r = { hour: [], fog: [], air: [], room: [], soil: [], water: [], opened: 0, ajar: 0, mists: 0, s }; let lid = false, watering = false, rest = 0;
  for (let i = 0; i < hours * 20; i++) {
    const h = o.at ?? (from + i / 20) % 24, q = C.outside(h, e.particles, e.gloom), light = C.lightIn(o.open ?? C.autoBlinds(q.sun, q.strength, q.daylight), q.sun, q.strength, q.daylight);
    const want = o.lid ?? A.autoLid(s, h); if (want && !lid) r.opened++; lid = want; r.ajar += lid / 20;
    if ((rest -= 0.05) <= 0 && o.mist !== false) { watering = A.autoMist(s, watering); if (watering) { A.mist(s); r.mists++; rest = 1; } }
    A.step(s, 0.05, { out: climate[kind].temp + shift(h), direct: light.direct, soft: light.soft, target: o.target ?? A.autoTarget(h), lid: +lid });
    if (i % 10 === 0) { r.hour.push(h); r.fog.push(s.fog); r.air.push(s.air); r.room.push(s.room); r.soil.push(s.soil); r.water.push(s.soil + A.FOG_WATER * s.fog); }
  }
  return r;
}
const start = () => run('clear', 26).s, wet = start(); for (let i = 0; i < 7; i++) A.mist(wet);
const twice = run('clear', 28, { lid: false }).s; A.mist(twice); A.mist(twice);
const coarse = A.fresh(), fine = A.fresh(), now = { out: 5, direct: 0.3, soft: 0.8, target: 18, lid: 0 };
A.step(coarse, 10, now); for (let i = 0; i < 1000; i++) A.step(fine, 0.01, now);
console.log(JSON.stringify({ heavy: A.HEAVY, dry: A.DRY, ac: A.AC, auto: Object.fromEntries(Object.keys(effects).map(k => [k, run(k, 24 * 15)])), shut: run('clear', 24 * 10, { lid: false, mist: false }),
  cooled: run('clear', 8, { target: 16, lid: false }, 10, start()), usual: run('clear', 8, { lid: false }, 10, start()), sun: run('sunny', 24, { open: 100, lid: false }, 5, start()), sunAuto: run('sunny', 24, { open: 100 }, 5, start()),
  ajar: run('clear', 24 * 10, { lid: true, mist: false }, 10, start()), misted: run('clear', 24, {}, 10, wet), sprayed: run('clear', 6, { lid: false, mist: false }, 12, twice), day: run('clear', 48, { lid: false, mist: false, at: 11 }, 11, Object.assign(start(), { fog: 0.6 })), dried: run('clear', 12, {}, 10, Object.assign(start(), { soil: 20 })), steps: [coarse, fine] }));
"""
# The jar turned by hand: px a second for so many seconds, then let go (as web/jar/main.js does it). j: {shaken, care, air, seed}
DRAG = r"""
const FAR = [0.25, 0.42, 0.45, 0.40, 0.60, 0.50];
function drag(j, speed, secs, fps = 60, hiccup = false) {
  const m = Z.still(0); let turn = 0, most = 0, t = 0, k = 0;
  while (t < secs + 2.5) {
    const dt = hiccup && k++ === 9 ? 0.3 : 1 / fps, on = Math.min(dt, Math.max(0, secs - t)), v = speed * 0.008; t += dt;
    turn += v * on * Math.min(1, t / 0.08); const w = Math.max(-14, Math.min(14, v)), a = Math.max(0, t - dt - secs), b = Math.max(0, t - secs); turn += w * (Math.exp(-3.5 * a) - Math.exp(-3.5 * b)) / 3.5;
    Z.feel(m, turn, dt); most = Math.max(most, Z.whirl(j.shaken, Math.min(dt, 0.25), m, { far: FAR, grown: j.care.grown, dead: j.care.dead, soil: j.air.soil, seed: j.seed }).rim);
  }
  return most;
}
"""
TIME = r"""
const [folder, given] = process.argv.slice(1), need = name => require(folder + '/' + name + '.js'), { makeJarClimate, makeJarAir } = need('climate'), { effects, climate, keys } = JSON.parse(given);
const C = makeJarClimate(), A = makeJarAir(), K = need('care').makeJarCare(), G = need('guests').makeJarGuests(), Z = need('spin').makeJarSpin(), T = need('time').makeJarTime(C, A, K, G, Z), W = need('words').makeJarWords(K, A), ALL = Object.keys(effects), kept = {};
// What it is like outside, from ten in the morning on: one weather, or (mixed) another one every few hours
const mixed = at => { let x = Math.imul(Math.floor(at / 3.2) + 7, 0x85ebca6b); x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35); return ALL[((x ^ (x >>> 16)) >>> 0) % ALL.length]; };
const sky = (kind, from = 0) => k => { const at = 10 + from + k, q = Math.floor(at % 24 * 4), w = kind === 'mixed' ? mixed(at) : kind; return kept[w + q] ??= { hour: q / 4, ...C.outside(q / 4, effects[w].particles, effects[w].gloom), temp: climate[w].temp + keys[Math.floor(q / 4)][1] }; };
const HAND = { lidAuto: false, mistAuto: false, trimAuto: false };
const fresh = (o = {}, seed = 1) => ({ air: A.fresh(), care: K.fresh(), guests: G.fresh(seed), shaken: Z.fresh(), seed, speeds: K.ALL.map(() => 1), days: 0, hours: 0, open: 60, want: 60, auto: true, ac: 23, acAuto: true, ajar: false, lamp: 0, lampAuto: true, lidAuto: true, mistAuto: true, watering: false, rest: 0, trimAuto: true, ...o });
const old = fresh(); T.run(old, 24 * 300, sky('clear')); old.hours = 24 * 300;
const grown = (o = {}) => Object.assign(JSON.parse(JSON.stringify(old)), o);
""" + DRAG + r"""
const lightNow = (j, q) => ({ ...C.lightIn(j.auto ? C.autoBlinds(q.sun, q.strength, q.daylight) : j.want, q.sun, q.strength, q.daylight), lamp: C.lampLight(j.lamp) });
"""
CARE = TIME + r"""
// some hours, looked at every two
function watch(j, kind, hours) {
  const r = { done: T.zero(), says: [], first: {}, death: {}, worst: { limp: 0, burnt: 0, mold: 0, yellow: 0, tears: 0, fig: 0, gnats: 0 }, soil: [99, 0] };
  for (let t = 0; t < hours; t += 2) {
    const n = r.done.died.length; T.run(j, 2, sky(kind, j.hours), r.done); j.hours += 2; const c = j.care, say = K.says(c, T.careNow(j, lightNow(j, sky(kind, j.hours)(0))));
    for (const i of r.done.died.slice(n)) r.death[i] ??= (t + 2) / 24;
    for (const k of ['limp', 'burnt']) { const most = Math.max(...c[k]); r.worst[k] = Math.max(r.worst[k], most); if (most > 0.12) r.first[k] ??= [c[k].indexOf(most), (t + 2) / 24]; }
    for (const k of ['mold', 'yellow', 'tears', 'fig']) { r.worst[k] = Math.max(r.worst[k], c[k]); if (c[k] > 0.12) r.first[k] ??= [null, (t + 2) / 24]; }
    r.worst.gnats = Math.max(r.worst.gnats, j.guests.gnats); r.soil = [Math.min(r.soil[0], j.air.soil), Math.max(r.soil[1], j.air.soil)];
    if (say && !r.says.some(x => x[0] === say[0])) r.says.push(say);
  }
  r.end = JSON.parse(JSON.stringify(j.care)); return r;
}
const out = { auto: {}, cases: {}, start: K.START, order: K.NAMES };
for (const kind of [...ALL, 'mixed']) { const j = fresh(), full = K.ALL.map(() => null), r = { done: T.zero(), months: [] }; out.auto[kind] = r;
  for (let m = 0; m < 36; m++) { const w = watch(j, kind, 730); for (const k of ['mists', 'trims', 'airings']) r.done[k] += w.done[k]; r.done.died.push(...w.done.died); r.bad = (r.bad || []).concat(w.says.filter(x => x[1]).map(x => x[0])); r.soil = Math.min(r.soil ?? 99, w.soil[0]); j.care.grown.forEach((g, i) => { if (g >= 0.95) full[i] ??= m + 1; }); r.months.push(j.care.grown.slice()); }
  r.full = full; }
for (const [name, kind, days, o, before] of [['dry', 'clear', 14, { ...HAND, ajar: true }], ['sun', 'sunny', 3, { ...HAND, auto: false, want: 100, open: 100 }], ['cold', 'clear', 8, { ...HAND, acAuto: false, ac: 16 }],
  ['wet', 'clear', 9, HAND, j => { for (let i = 0; i < 6; i++) A.mist(j.air); }], ['dark', 'clear', 20, { ...HAND, auto: false, want: 0, open: 0, lampAuto: false }], ['wild', 'clear', 200, { trimAuto: false }]]) {
  const j = grown(o); if (before) before(j); const bad = watch(j, kind, 24 * days);
  const far = JSON.parse(JSON.stringify(j)), after = Object.assign(j, { auto: true, lampAuto: true, acAuto: true, lidAuto: true, mistAuto: true, trimAuto: true }), six = JSON.parse(JSON.stringify(after)); T.run(six, 6, sky('clear', six.hours));
  const well = watch(after, 'clear', 24 * 60), lost = name === 'wild' ? null : watch(far, kind, 24 * 150), again = lost && Object.assign(far, { auto: true, lampAuto: true, acAuto: true, lidAuto: true, mistAuto: true, trimAuto: true });
  out.cases[name] = { ...bad, hours6: six.care, well, lost, again: again && (T.run(again, 24, sky('clear', far.hours)), again.care) };
}
// The lamp: a year with the blinds shut, by its Auto, off, or lit day and night by hand; and how many hours a day Auto has it on, in every weather
const SHUT = { auto: false, want: 0, open: 0 }, burns = (j, kind, days) => { let n = 0, night = 0; for (let h = 0; h < 24 * days; h++) { T.run(j, 1, sky(kind, j.hours)); j.hours++; const at = (10 + j.hours - 1) % 24; if (j.lamp) { n++; if (at < 6 || at >= 20.5) night++; } } return [n / days, night]; };
const year = o => { const j = fresh(o), r = { done: T.zero(), full: [K.fullOf(j.care)] }; for (let m = 0; m < 12; m++) { T.run(j, 730, sky('clear', j.hours), r.done); j.hours += 730; r.full.push(K.fullOf(j.care)); } return r; };
const noon = sky('clear', 3)(0), night = sky('clear', 15)(0), air = lamp => { const s = A.fresh(); for (let i = 0; i < 8; i++) A.step(s, 1, { out: 15, direct: 0, soft: 0.03, lamp, target: 22, lid: 0 }); return s.air; };
out.lamp = { days: Object.fromEntries(ALL.map(k => [k, burns(fresh(), k, 10)])), shut: burns(fresh(SHUT), 'clear', 10), year: { open: year({}), lamp: year(SHUT), dark: year({ ...SHUT, lampAuto: false }) }, warm: [air(0), air(C.lampLight(100))],
  told: [0, 80].map(lamp => K.tooDark(K.fresh(), { ...C.lightIn(0, noon.sun, noon.strength, noon.daylight), lamp: C.lampLight(lamp) }, true)), rests: K.tooDark(K.fresh(), { ...C.lightIn(0, night.sun, night.strength, night.daylight), lamp: 0 }, false),
  flicker: Array.from({ length: 41 }, (_, i) => i / 100 + 0.1).filter(x => (C.autoLamp(12, { direct: 0, soft: x }, 0) > 0) !== (C.autoLamp(12, { direct: 0, soft: x }, 80) > 0)).length };
// The gases: a young and a grown jar, over a day; with the lid ajar
const gases = j => Array.from({ length: 24 }, (_, h) => { T.run(j, 1, sky('clear', j.hours)); j.hours++; return [(11 + h) % 24, j.air.co2, j.air.o2]; });
const young = fresh(); T.run(young, 48, sky('clear')); young.hours = 48; out.gas = { young: gases(young), old: gases(grown()), ajar: gases(grown({ ...HAND, ajar: true })) };
// Gnats: a pair of them in a wet shut jar, on Auto, and in dry soil; who comes in, with the lid ajar, shut, or on Auto
const brood = (o, soil, days) => { const j = grown(o); j.guests.gnats = 2; j.guests.came = 1; j.air.soil = soil; const r = []; for (let d = 0; d < days; d++) { T.run(j, 24, sky('clear', j.hours)); j.hours += 24; r.push(j.guests.gnats); } return r; };
out.gnats = { shut: brood(HAND, 72, 120), auto: brood({}, 60, 70), dry: brood(HAND, 34, 40), came: { ajar: 0, shut: 0, most: 0 } };
{ const j = grown({ lidAuto: false, mistAuto: false }); Object.assign(j.guests, { gnats: 14, larvae: 25, pupae: 8, eggs: 40 }); j.lidAuto = j.mistAuto = true; out.gnats.many = []; for (let d = 0; d < 60; d++) { T.run(j, 24, sky('clear', j.hours)); j.hours += 24; out.gnats.many.push(j.guests.gnats); } }
for (let seed = 1; seed <= 20; seed++) {
  const a = grown({ ...HAND, seed, guests: G.fresh(seed), ajar: true }), b = grown({ ...HAND, seed, guests: G.fresh(seed) }), c = fresh({}, seed); T.run(a, 24 * 14, sky('clear')); T.run(b, 24 * 365, sky('clear')); out.gnats.came.ajar += a.guests.came > 0; out.gnats.came.shut += b.guests.came;
  if (seed <= 8) for (let m = 0; m < 24; m++) { T.run(c, 730, sky('clear', m * 730)); out.gnats.came.most = Math.max(out.gnats.came.most, c.guests.gnats); }
}
{ const v = G.fresh(1), s = [v.spores]; G.step(v, 48, { lid: 1, soil: 50 }); s.push(v.spores); G.step(v, 24 * 90, { lid: 0, soil: 50 }); s.push(v.spores); out.spores = s; }
out.speeds = [1, 2, 3, 4].map(K.speeds);
const cut = Object.assign(K.fresh(), { tears: 0.9, fig: 0.7, burnt: [0.2, 0, 0.6, 0, 0, 0], dead: [0, 1, 0, 0, 0, 0], vigor: [1, 0, 1, 1, 1, 1], grown: [0.9, 0.9, 0.9, 0.9, 0.9, 0.9] }), bit = JSON.parse(JSON.stringify(cut)); K.trim(cut); for (let i = 0; i < 50; i++) K.trim(bit, i / 50, (i + 1) / 50);
// Turned: slowly, faster and faster, with other frame rates; then two months on Auto, or left lying
out.spin = { speeds: {}, frames: [], after: {} };
const told = j => { const s = j.shaken; return { lean: Z.ALL.map(i => Z.leanOf(s, i)), loose: s.loose, fell: s.fell, heap: Z.heapOf(s), dirt: s.dirt, tidy: Z.autoTidy(s) }; };
for (const v of [250, 600, 1000, 1300, 1700, 2600]) { const j = grown(), rim = drag(j, v, 0.4); out.spin.speeds[v] = { rim, ...told(j) }; }
for (const [fps, late] of [[60], [30], [120], [60, true]]) { const j = grown(); drag(j, late ? 700 : 1400, 0.4, fps, late); out.spin.frames.push(told(j)); }
{ const j = grown(); drag(j, 2600, 0.4); const s = JSON.parse(JSON.stringify(j)), r = watch(j, 'clear', 24 * 60); out.spin.after.auto = { ...r, shaken: told(j) }; const l = Object.assign(s, HAND), q = watch(l, 'clear', 24 * 120); out.spin.after.left = { ...q, shaken: told(l) };
  out.spin.after.dry = [true, false].map(flung => { const o = grown(HAND); o.air.soil = 25; if (flung) drag(o, 2600, 0.4); const r = watch(o, 'clear', 24 * 45); return { death: r.death, loose: Math.min(...o.shaken.loose.slice(0, 5)), soil: r.soil }; });   // (the same, but the soil is dry; and one that wasn't turned)
  const calm = grown(), shook = grown(), g = grown().care.grown[0]; T.run(calm, 24 * 30, sky('clear', calm.hours)); for (let d = 0; d < 30; d++) { shook.shaken.upset = 1; T.run(shook, 24, sky('clear', shook.hours)); shook.hours += 24; } out.spin.slower = [calm.care.grown[0] - g, shook.care.grown[0] - g]; }
// What stays of it: a jar flung round, then a day, a week, a month and a year; and then flung round once more
{ const j = grown({ seed: 7 }), copy = x => JSON.parse(JSON.stringify(x)), sum = a => a.reduce((p, q) => p + q, 0), on = (o, days) => { T.run(o, 24 * days, sky('clear', o.hours)); o.hours += 24 * days; }, q = out.stay = { steps: [], sums: [] };
  const look = o => { const s = o.shaken; q.steps.push({ moved: Z.soilNow(s).reduce((m, x) => m + Math.abs(x), 0) / Z.soilNow(s).filter(x => x).length, lean: Z.ALL.map(i => Z.leanOf(s, i)), go: copy(s.events.map(e => e.go)), pieces: s.events.map(e => e.pieces.length), rooted: Z.rooted(s, o.care), grown: o.care.grown.slice(), soil: s.soil && s.soil.slice() }); q.sums.push(sum(Z.soilNow(s))); };
  const before = j.care.grown.slice(); drag(j, 2600, 0.4); q.sums.push(sum(Z.soilNow(j.shaken))); on(j, 0.02); look(j); q.before = before; for (const days of [1, 7, 30.42, 365]) { on(j, days); look(j); } drag(j, -2300, 0.4); on(j, 0.02); look(j);
  const s = j.shaken, r = Z.unpack(copy(Z.pack(s))); q.kept = [Math.max(...r.soil.map((x, i) => Math.abs(x - s.soil[i]))), JSON.stringify(r.events.map(e => [e.go, e.pieces, e.lost])) === JSON.stringify(s.events.map(e => [e.go, e.pieces, e.lost]))];
  const other = grown({ seed: 7 }); drag(other, 1900, 0.6); on(other, 0.02); q.other = other.shaken.soil.reduce((m, x, i) => Math.max(m, Math.abs(x - q.steps[0].soil[i])), 0); for (const o of q.steps) delete o.soil;
  const often = grown({ seed: 3 }); for (let k = 0; k < 36; k++) { drag(often, k % 2 ? 2400 : -2000, 0.2, 30); on(often, 0.02); } q.often = [often.shaken.events.length, sum(Z.soilNow(often.shaken)), often.shaken.soil.every(Number.isFinite), often.shaken.events.reduce((n, e) => n + e.pieces.length, 0), JSON.stringify(Z.pack(often.shaken)).length];
  const was = Z.unpack({ out: [0.6, 0.7, 0, 0, 0, 1], round: [0, 0.2, 0, 0, 0, 0], loose: [0.5, 0.6, 0, 0, 0, 1], fell: [0.1, 0, 0, 0, 0, 0], old: [0, 0, 0, 0, 0, 0], heap: 0.5, dirt: 0.3, upset: 0 }), odd = [null, 7, 'x', {}, { events: [[1]], soil: 'zz', out: [1] }].map(o => Z.unpack(o)), c = K.fresh();   // (saved by the version before; and what isn't a jar at all)
  q.was = [Z.leanOf(was, 1), Z.land(was, c), was.events.length, Z.leanOf(was, 1)]; q.odd = odd.every(s => s.events.length === 0 && s.soil === null && s.out.length === 6); }
const coarse = K.fresh(), fine = K.fresh(), now = { soil: 20, humid: 0.55, air: 16.5, direct: 0.6, soft: 0.5, fog: 0.8, lid: 0 }; K.step(coarse, 6, now); for (let i = 0; i < 1200; i++) K.step(fine, 0.005, now);
const once = fresh(), parts = fresh(); T.run(once, 24 * 30, sky('mixed')); for (let i = 0; i < 24 * 30; i++) T.run(parts, 1, sky('mixed', i));
console.log(JSON.stringify({ ...out, cut, bit, steps: [coarse, fine], pieces: [once, parts].map(j => [...j.care.grown, j.air.soil, j.air.co2 / 1000, j.days]) }));
"""
# A year on Auto in each container, and in a jar that was stored before there were others
VESSELS = TIME + r"""
const V = need('vessels'), part = +process.argv[3], out = {}, bowl = (o = {}) => fresh({ roomy: V.jarRoominess('bowl'), air: A.fresh(true), care: K.fresh(1), shaken: Z.fresh(1), ...o });
for (const kind of [null, ...Object.keys(V.JAR_VESSELS)].filter((_, i) => i % 3 === part)) for (const w of [...ALL, 'mixed']) {
  const j = kind && V.jarSetOf(kind) ? bowl() : fresh(kind ? { roomy: V.jarRoominess(kind) } : {}), done = T.zero(), f = sky(w), r = { soil: [100, 0], co2: [1e9, 0], mold: 0 };
  for (let h = 0; h < 24 * 365; h += 6) { T.run(j, 6, k => f(h + k), done); r.soil = [Math.min(r.soil[0], j.air.soil), Math.max(r.soil[1], j.air.soil)]; r.co2 = [Math.min(r.co2[0], j.air.co2), Math.max(r.co2[1], j.air.co2)]; r.mold = Math.max(r.mold, j.care.mold); }
  (out[kind || 'old'] ??= {})[w] = { ...r, full: K.fullOf(j.care), died: done.died.length, airings: done.airings, mists: done.mists, poured: done.poured, limp: Math.max(...j.care.limp), fog: j.air.fog, came: done.came, grown: j.care.grown.slice() };
}
// The bowl by hand: what is the matter first, and when; when the first dies; and whether Auto puts it right
const hand = part ? undefined : {}, look = (j, k) => K.state(j.care, T.careNow(j, lightNow(j, sky('clear')(k))));
if (hand) for (const [name, o, each] of [['dry', { mistAuto: false }], ['daily', { mistAuto: false }, j => A.mist(j.air, 1, true)], ['sun', { auto: false, want: 100 }], ['dark', { auto: false, want: 0, lampAuto: false }], ['cool', { acAuto: false, ac: 16 }]]) {
  const j = bowl({ trimAuto: false, ...o }), r = hand[name] = { first: null, dies: null, seen: [], fog: 0 }; let saved = null;
  for (let d = 0; d < 260 && r.dies === null; d++) { if (each) each(j); T.run(j, 24, k => sky('clear')(24 * d + k)); const s = look(j, 24 * d + 2); r.fog = Math.max(r.fog, j.air.fog); if (s) { r.first ??= [d, ...s]; if (!r.seen.includes(s[0])) r.seen.push(s[0]); saved ??= { d, j: JSON.parse(JSON.stringify(j)) }; } if (j.care.dead.includes(1)) r.dies = [d, j.care.dead.indexOf(1)]; }
  r.burnt = j.care.burnt.slice(); if (saved) { const b = Object.assign(saved.j, { auto: true, lampAuto: true, acAuto: true, mistAuto: true, trimAuto: true }), done = T.zero(); T.run(b, 24 * 90, sky('clear', 24 * saved.d), done); r.well = [done.died.length, look(b, 2)]; }
}
console.log(JSON.stringify({ hand, pours: A.BOWL, out, dry: A.DRY, roomy: Object.fromEntries(Object.keys(V.JAR_VESSELS).map(k => [k, V.jarRoominess(k)])) }));
"""

WORDS = TIME + r"""
const SHOOK = { tap: 1.1, shake: 0.2 };   // (the button held only for a moment, and for long: how uneven the soil still is, in cm)
const AUTO = { blinds: true, lamp: true, ac: true, lid: true, mist: true, trim: true }, NONE = { blinds: false, lamp: false, ac: false, lid: false, mist: false, trim: false };
// A jar with its card, dt seconds at a time (Fast: a day in 240 s). acts: {seconds: what is done then}; pass: {why, days, seconds}: so many days at once
function play(kind, seconds, { auto = AUTO, open = null, st = null, acts = {}, pass = null } = {}) {
  st = st || Object.assign(fresh(), { mists: 0, trims: 0, mine: false, passed: null }); st.tale ||= new W.Story();
  Object.assign(st, { auto: auto.blinds, want: open ?? 60, lampAuto: auto.lamp, acAuto: auto.ac, lidAuto: auto.lid, mistAuto: auto.mist, trimAuto: auto.trim });
  const dt = 0.25, log = [], was = st.care.grown.slice(), sum = T.zero(), from = st.days; let last = null, since = 0;
  for (let t = 0; t < seconds; t += dt) {
    const act = acts[t], passing = pass && t >= 10 && t < 10 + pass.seconds, h = passing ? pass.days * 24 / pass.seconds * dt : pass ? dt / 3600 : dt / 10, done = T.zero(), q = sky(kind, st.hours)(0);
    if (act === 'lamp') { st.lamp = st.lamp ? 0 : 80; st.switched = (st.switched || 0) + 1; } if (act === 'open') st.ajar = true; if (act === 'shut') st.ajar = false;
    if (act === 'mist') { st.mists++; st.mine = true; } if (act === 'trim') { K.trim(st.care); Z.tidy(st.shaken, st.care); st.trims++; st.mine = true; }
    if (act === 'fling') { drag(st, 1700, 0.4); st.shakes = (st.shakes || 0) + 1; } if (act in SHOOK) { st.levels = (st.levels || 0) + 1; st.rough = SHOOK[act]; } st.rim = act === 'turn' ? 0.9 : 0;
    T.run(st, h, sky(kind, st.hours), done); st.hours += h;
    if (passing) { for (const k of ['mists', 'poured', 'trims', 'airings', 'came']) sum[k] += done[k]; sum.died.push(...done.died); } else { if (done.mists + done.trims) st.mine = false; st.mists += done.mists; st.trims += done.trims; }
    if (pass && t + dt >= 10 + pass.seconds && !st.passed) st.passed = { why: pass.why, days: st.days - from, ...sum, grew: st.care.grown.map((g, i) => g - was[i]) };
    const now = T.careNow(st, lightNow(st, q));
    const m = st.tale.update(dt, { now, vessel: st.vessel, care: { ...st.care, dead: st.care.dead.slice() }, air: { ...st.air }, guests: { ...st.guests }, hours: st.hours, days: st.days, day: q.daylight, weather: kind, lid: st.ajar, grown: K.fullOf(st.care), up: true, seed: 1, mists: st.mists, trims: st.trims, shakes: st.shakes || 0, levels: st.levels || 0, rough: st.rough || 0, untidy: Z.canTidy(st.shaken), rooted: Z.rooted(st.shaken, st.care), trimming: false, rim: st.rim, lamp: st.lamp, switched: st.switched || 0, mine: st.mine, auto, touch: false, pass: passing && !st.passed ? pass.why : null, passed: st.passed });
    if (act === 'mist') A.mist(st.air);
    if (m !== last && (!last || m.key !== last.key || m.title !== last.title)) { if (last) log[log.length - 1].for = t - since; log.push({ at: t, key: m.key, kind: m.kind, title: m.title, text: m.text, note: m.note }); since = t; }
    else if (m !== last) log[log.length - 1].note2 = m.note;
    last = m;
  }
  log[log.length - 1].for = seconds - since; return { log, st };
}
const out = { auto: {}, texts: [], hand: {}, passes: {} };
for (const k of ALL) out.auto[k] = play(k, 240 * 15).log;
const some = { auto: AUTO }, note = { auto: NONE };
for (const [what, f] of Object.entries(W.TROUBLE)) for (const n of [some, note]) for (const i of ['dead', 'dry', 'up', 'sun', 'heat', 'soil', 'fallen', 'crooked', 'rooting'].includes(what) ? [0, 1, 2, 3, 4, 5] : [what === 'cold' ? 1 : what === 'air' ? 0 : null]) { const [a, b, c] = f(i, n); out.texts.push([a, b, c]); }
for (const n of [some, note]) out.texts.push(W.gnatTrouble(n).slice(1));
for (const [a, b, c] of [...Object.values(W.EVENTS), ...Object.values(W.PASSING)]) out.texts.push([a, b, c]);
for (const [a, b] of W.FACTS) out.texts.push([a, b, '']);
for (const p of W.PARTS) out.texts.push([p.name, p.text, p.note]);
out.ages = [0.2, 1, 12, 60, 62, 200, 366, 400, 800, 3000].map(d => [W.age(d), W.brief(d)]);
out.now = Object.keys(W.NOW); out.trouble = Object.keys(W.TROUBLE); out.facts = W.FACTS.filter(f => !f[3]).map(f => f[0]);
const day = (o = {}) => { const st = Object.assign(grown(), { mists: 0, trims: 0, mine: false, passed: null }, o); return play('clear', 240, { st }).st; };
out.hand.acts = play('clear', 60, { auto: NONE, st: day(), acts: { 10: 'open', 20: 'shut', 30: 'mist' } }).log;
out.hand.lamp = play('clear', 40, { auto: NONE, open: 0, st: day(), acts: { 10: 'lamp', 20: 'lamp' } }).log;
out.hand.helped = play('clear', 60, { auto: { ...AUTO, blinds: false }, open: 0, st: day() }).log;
out.days = [0, 0.3, 0.99, 1, 136.2, 1233].map(W.dayOf);
const dry = day(); dry.air.soil = 24; out.hand.dry = play('clear', 200, { auto: NONE, st: dry, acts: { 150: 'mist', 154: 'mist', 158: 'mist' } }).log;
const taken = day(); taken.air.soil = 24; play('clear', 100, { auto: NONE, st: taken }); out.hand.auto = play('clear', 60, { st: taken }).log;
out.hand.sun = play('sunny', 240, { auto: NONE, open: 100, st: day() }).log;
const wild = day(); wild.care.tears = 0.66; out.hand.wild = play('clear', 240, { auto: NONE, st: wild, acts: { 200: 'trim' } }).log;
const wet = day(); for (let i = 0; i < 6; i++) A.mist(wet.air); out.hand.wet = play('clear', 240 * 8, { auto: NONE, st: wet, acts: { [240 * 7]: 'open' } }).log;
const lost = day(); lost.care.vigor[1] = 0.0001; lost.care.limp[1] = 1; lost.air.soil = 20; out.hand.dead = play('clear', 60, { auto: NONE, st: lost, acts: { 40: 'trim' } }).log;
out.hand.spin = play('clear', 90, { auto: NONE, st: day(), acts: { 5: 'turn', 30: 'fling', 70: 'trim' } }).log;
out.hand.shaken = play('clear', 60, { auto: NONE, st: day(), acts: { 20: 'tap', 40: 'shake' } }).log; out.lies = [0, 0.39, 0.5, 1.3].map(W.lies);
const flies = day(); Object.assign(flies.guests, { gnats: 6, larvae: 10, came: 1 }); out.hand.gnats = play('clear', 30, { auto: NONE, st: flies }).log;
const last = day(); Object.assign(last.guests, { gnats: 0.36, came: 1 }); out.hand.gone = play('clear', 60, { auto: NONE, st: last }).log;
for (const [why, days, seconds, o] of [['lapse', 365, 52, fresh()], ['skip', 30.42, 1.5, grown()], ['away', 45, 7.5, grown()], ['away', 200, 8, grown()]]) out.passes[why + days] = play('clear', 90, { st: Object.assign(o, { mists: 0, trims: 0, mine: false, passed: null }), auto: days === 200 ? NONE : AUTO, pass: { why, days, seconds } }).log;
// The bowl's words, and its card
const V = need('vessels'), B = W.SETS[1], dish = (o = {}) => { const st = Object.assign(fresh({ roomy: V.jarRoominess('bowl'), air: A.fresh(true), care: K.fresh(1), shaken: Z.fresh(1) }), { mists: 0, trims: 0, mine: false, passed: null }, o); st.care.grown = [0.6, 0.7, 0.6, 0.9, 0.9, 0.6]; return st; }, wetter = (st, soil) => { st.air.soil = soil; return st; };
out.bowl = { auto: Object.fromEntries(ALL.map(k => [k, play(k, 240 * 12, { st: wetter(dish(), 18) }).log])), hand: {}, texts: [], facts: B.FACTS.filter(f => !f[3]).map(f => f[0]), same: [Object.keys(B.TROUBLE).sort().join() === Object.keys(W.TROUBLE).sort().join(), Object.keys(B.EVENTS).sort().join() === Object.keys(W.EVENTS).sort().join(), B.PARTS.length === W.PARTS.length] };
for (const [what, f] of Object.entries(B.TROUBLE)) if (!['mold', 'drying', 'air', 'cold'].includes(what)) for (const n of [some, note]) for (let i = 0; i < 6; i++) if (what !== 'crooked' || i !== 4) out.bowl.texts.push(f(i, n));   // (those four can't be in an open bowl, and the pearls never tip over)
for (const [k, [a, b, c]] of Object.entries(B.EVENTS)) if (!['fog', 'chill', 'clear', 'airing', 'airOut', 'ajar', 'shut'].includes(k)) out.bowl.texts.push([a, b, c]); for (const n of [some, note]) out.bowl.texts.push(B.gnats(n).slice(1), B.hot(n).slice(1)); for (const [a, b] of B.FACTS) out.bowl.texts.push([a, b, '']); for (const x of B.PARTS) if (x.name !== 'Air') out.bowl.texts.push([x.name, x.text, x.note]); for (const x of B.START) out.bowl.texts.push([x[0], x[1], x[2] || '']); out.bowl.texts.push(B.AWAY);
for (const [name, soil] of [['needed', 8], ['extra', 24], ['much', 40]]) out.bowl.hand[name] = play('clear', 20, { auto: NONE, st: wetter(dish(), soil), acts: { 10: 'mist' } }).log;
const thirsty = wetter(dish(), 2); thirsty.care.limp = [0.3, 0.3, 0.2, 0.3, 0.8, 0]; out.bowl.hand.dry = play('clear', 30, { auto: NONE, st: thirsty }).log; const soaked = wetter(dish(), 75); soaked.care.yellow = 0.5; out.bowl.hand.wet = play('clear', 30, { auto: NONE, st: soaked }).log;
out.bowl.lapse = play('clear', 90, { st: dish(), auto: AUTO, pass: { why: 'lapse', days: 365, seconds: 52 } }).log;
// The tanks' words, and their card
for (const kind of ['aquarium', 'tank', 'case', 'greenhouse']) {
  const at = (o = {}) => Object.assign(day(), { vessel: kind, roomy: V.jarRoominess(kind), tale: null }, o), Q = W.of({ vessel: kind, care: { set: 0 } }), texts = [], dry = at(); dry.air.soil = 24;
  for (const [what, f] of Object.entries(Q.TROUBLE)) for (const n of [some, note]) if (!['fallen', 'crooked', 'rooting'].includes(what)) texts.push(f(1, n));   // (a tank isn't shaken)
  for (const [k, [a, b, c]] of Object.entries(Q.EVENTS)) if (!['shaken', 'leveled', 'partly', 'swirl', 'righted'].includes(k)) texts.push([a, b, c]);
  for (const [a, b] of [...Q.FACTS, ...Q.GROWING]) texts.push([a, b, '']); for (const x of Q.PARTS) texts.push([x.name, x.text, x.note]); for (const x of [...Q.START, Q.AWAY]) texts.push([x[0], x[1], x[2] || '']);
  const gnats = at(); Object.assign(gnats.guests, { gnats: 6, larvae: 10, came: 1 }); const hot = at(); hot.air.air = 33;
  (out.tanks ??= {})[kind] = { texts, facts: Q.FACTS.filter(f => !f[3]).map(f => f[0]), numbers: Q.FACTS.every((f, i) => typeof (f[2] ?? 0) === 'number' && (!f[3] || typeof f[3] === 'function')), auto: Object.fromEntries(['clear', 'rain', 'snow'].map(k => [k, play(k, 240 * 14, { st: at() }).log])),
    acts: play('clear', 60, { auto: NONE, st: at(), acts: { 10: 'open', 20: 'shut', 30: 'mist' } }).log, gnats: play('clear', 30, { auto: NONE, st: gnats }).log, hot: play('clear', 20, { auto: NONE, st: hot }).log, dry: play('clear', 60, { st: dry }).log, lapse: play('clear', 90, { st: at(), auto: AUTO, pass: { why: 'lapse', days: 365, seconds: 52 } }).log };
}
// The many-sided vessel's: the bowl's words, with its own name
{ const G = W.of({ vessel: 'geometric', care: { set: 1 } }), it = (o = {}) => dish({ vessel: 'geometric', tale: null, ...o }), texts = []; for (const [what, f] of Object.entries(G.TROUBLE)) if (!['mold', 'drying', 'air', 'cold', 'fallen', 'crooked', 'rooting', 'litter'].includes(what)) for (const n of [some, note]) for (let i = 0; i < 6; i++) texts.push(f(i, n));
  for (const [k, [a, b, c]] of Object.entries(G.EVENTS)) if (!['fog', 'chill', 'clear', 'airing', 'airOut', 'ajar', 'shut', 'shaken', 'leveled', 'partly', 'swirl', 'righted', 'rooted'].includes(k)) texts.push([a, b, c]); for (const [a, b] of [...G.FACTS, ...G.GROWING]) texts.push([a, b, '']); for (const x of G.PARTS) texts.push([x.name, x.text, x.note]); for (const x of [...G.START, G.AWAY]) texts.push([x[0], x[1], x[2] || '']);
  out.many = { texts, what: G.what, facts: G.FACTS.filter(f => !f[3]).map(f => f[0]), auto: Object.fromEntries(['clear', 'rain', 'snow'].map(k => [k, play(k, 240 * 14, { st: wetter(it(), 18) }).log])), acts: play('clear', 20, { auto: NONE, st: wetter(it(), 24), acts: { 10: 'mist' } }).log, lapse: play('clear', 90, { st: it(), auto: AUTO, pass: { why: 'lapse', days: 365, seconds: 52 } }).log }; }
console.log(JSON.stringify(out));
"""
CM = 40 / 1.52   # one of the jar's own lengths, in centimeters (web/jar/plants.js)
LOAD = r"""
const P = new Function(['vessels', 'spin', 'grow', 'wild', 'wild_dry', 'fern', 'nerve', 'fig', 'tears', 'mosses', 'jade', 'rosettes', 'pearls', 'cactus', 'tumble', 'plants', 'care'].map(read).join('\n') + '; const JAR_SPIN = makeJarSpin(), S = JAR_SHAPE; ' + read('glass').match(/const holdsOf = [\s\S]*?\n  \};/)[0] + ' return { JAR_VESSELS, makeJarVessel, jarVesselOf, jarReach, JAR_SHAPE, JAR_PLANTS, JAR_CARED, makeJarPlants, layJarGround, jarTumble, jarUpright, jarChain, jarPast, jarClocks, jarField, jarGoes, jarGroundNow, makeJarSpin, makeJarCare, holdsOf };')(), S = P.JAR_SHAPE, Z = P.makeJarSpin(), K = P.makeJarCare();   // (as in the page: one after the other)
"""
PLANTS = r"""
const fs = require('fs'), [folder, randomPath] = process.argv.slice(1), read = name => fs.readFileSync(folder + '/' + name + '.js', 'utf8');
""" + LOAD.strip() + r"""
const { Rng } = require(randomPath), [phone, computer] = new Function('return [' + read('main').match(/plants: phone \? (\{.*?\}) : (\{.*?\}),/).slice(1).join() + ']')();   // how many leaves each gets
const hash = d => { let h = 7; for (const m of d.models) { m.pose(1); for (const a of [m.matrix, m.stem ? m.stem.position : []]) for (let i = 0; i < a.length; i += 5) h = (Math.imul(h, 31) + a[i] * 1e5) | 0; } return h; };
const out = { names: P.JAR_PLANTS, jars: [] }, part = +process.argv[3];   // (part: which of its parts, 0..4; they need nothing from each other and run side by side)
""" + DRAG + r"""
// Where each leaf is, as the page shows it: the plants d as they were built, turned by hand since (shaken, care)
function seen(d, { shaken, care }) {
  const { events } = d.past, chain = [...events, ...shaken.events.slice(events.length), P.jarChain(shaken).at(-1)], soil = Z.soilNow(shaken), base = d.past.soil, diff = soil && soil.map((x, i) => x - (base ? base[i] : 0)), shift = diff && diff.some(x => Math.abs(x) > 1e-4) ? P.jarField(diff) : null, out = [];
  for (const [kind, first] of [[5, true], [0], [1], [2], [3], [4], [5]]) {   // (the moss comes first: broken leaves may lie on it)
    const top = events.length && !d.models[5].moved ? d.ground : P.jarGroundNow(d.shape, d.models[5], shift), m = d.models[kind], G = P.jarClocks(chain.slice(0, -1), kind, care.grown[kind]).slice(0, events.length + 1);
    P.jarUpright(m); m.pose(care.grown[kind], 0, 0, G); P.jarTumble(d.shape, m, kind, { chain, old: shaken.old[kind], shift }, top); if (first) continue;
    const r = { leaves: [], fallen: 0, odd: 0, out: -9, low: 9 }, M = m.matrix;
    for (let i = 0; i < m.n; i++) if (m.there[i]) {
      const j = 16 * i, lies = m.fresh[i] < -0.5 ? 1 : 0; r.leaves.push([M[j + 12], M[j + 13], M[j + 14], M[j], M[j + 1], M[j + 2], lies]); r.fallen += lies;
      for (const k of [0, 1]) { const p = [0, 1, 2].map(e => M[j + 12 + e] + k * M[j + e]); if (!p.every(Number.isFinite)) r.odd++; r.out = Math.max(r.out, Math.hypot(p[0], p[2]) - d.shape.inner(p[1])); r.low = Math.min(r.low, p[1] - d.shape.soil(p[0], p[2]) - (shift ? shift(p[0], p[2]) : 0)); }
    }
    if (m.stem) for (const x of m.stem.position) if (!Number.isFinite(x)) r.odd++;
    out.push(r);
  }
  return out;
}
// For the leaves a: how far off the nearest like it is among b, for the middle one and for 95 of 100; and the share that has none within 1 (0.25 cm)
function off(a, b) {
  const cell = 0.02, grid = new Map(), key = (x, y, z) => ((Math.floor(x / cell) + 100) * 1000 + Math.floor(y / cell) + 100) * 1000 + Math.floor(z / cell) + 100; for (const q of b) { const k = key(q[0], q[1], q[2]); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(q); }
  const d = a.map(q => { let best = 0.05; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let l = -1; l < 2; l++) for (const r of grid.get(key(q[0] + i * cell, q[1] + j * cell, q[2] + l * cell)) || []) if (r[6] === q[6]) best = Math.min(best, Math.hypot(q[0] - r[0], q[1] - r[1], q[2] - r[2], q[3] - r[3], q[4] - r[4], q[5] - r[5])); return best; }).sort((x, y) => x - y);
  return [d[Math.floor(d.length * 0.5)], d[Math.floor(d.length * 0.95)], d.filter(x => x > 0.01).length / d.length];
}
// A jar's plants flung round, landed, built anew, some weeks on, and turned once more
function turned(seed, detail) {
  const j = { shaken: Z.fresh(), care: Object.assign(K.fresh(), { grown: [0.8, 0.8, 0.9, 0.95, 0.9, 0.7] }), air: { soil: 60 }, seed }, build = (s = j.shaken) => P.makeJarPlants(Rng, seed, detail, P.jarPast(s, Z.soilNow(s))), r = { turns: [], names: P.JAR_PLANTS.slice(0, 6) }; let d = build();
  const high = q => [0, 1].map(k => { const l = q[k].leaves.filter(x => !x[6]); return l.reduce((sum, x) => sum + x[1] - d.shape.soil(x[0], x[2]), 0) / l.length; });   // how high the leaves of the fern and the nerve plant stand over the soil
  const count = d => [d.plan.nerves.length, d.plan.spikes.length, d.plan.domes.length]; r.stood = count(d);
  for (const [speed, days] of [[1500, 5], [2600, 40], [-1900, 0]]) {
    drag(j, speed, 0.4); const a = seen(d, j), before = high(a); Z.land(j.shaken, j.care); const b = seen(d, j); d = build(); const e = seen(d, j);
    const t = { speed, land: a.map((x, k) => off(x.leaves, b[k].leaves)), built: b.map((x, k) => off(x.leaves, e[k].leaves)), back: e.map((x, k) => off(x.leaves, b[k].leaves)), fallen: e.map(x => x.fallen), odd: [...a, ...b, ...e].reduce((sum, x) => sum + x.odd, 0), out: Math.max(...[...a, ...e].map(x => x.out)), low: Math.min(...[...a, ...e].map(x => x.low)), lost: j.shaken.events.at(-1).lost };
    for (let h = 0; h < 24 * days; h += 6) Z.settle(j.shaken, 6, j.care, { soil: 60, fog: 0.1 }); t.high = [r.upright ??= before, high(e), high(seen(d, j))]; r.turns.push(t);
  }
  const pieces = j.shaken.events.flatMap(e => e.pieces); r.pieces = [1, 2, 5].map(i => pieces.filter(p => p[0] === i).length); r.stand = count(d);
  const loaded = Z.unpack(JSON.parse(JSON.stringify(Z.pack(j.shaken)))), now = seen(d, j), saved = seen(build(loaded), { ...j, shaken: loaded }); r.saved = now.map((x, k) => off(x.leaves, saved[k].leaves));
  j.care.grown = [1, 1, 1, 1, 1, 1]; const full = seen(d, j), calm = seen(build(Z.fresh()), { ...j, shaken: Z.fresh() }); r.others = full.map((x, k) => off(x.leaves, calm[k].leaves)[2]); r.fresh = hash(build(Z.fresh()));
  const bent = [0, 1].map(as => [0, 1].map(b => P.jarGoes(as, [0, 0, 0], [0, 0, 0], 0, [[0.9, 0, b]])).map(g => [0, 0.4].map(far => g.turn([0, 1, 0], far)[1]))); r.bent = bent;   // for a stem that was tipped over, at its foot and 10 cm on: how much of its up is up (then, and later)
  return r;
}
// A jar shaken as with Soil in its panel, for so many seconds: as it was planted, or flung round before
function shaken(seed, flung, secs, fps = 60) {
  const j = { shaken: Z.fresh(), care: Object.assign(K.fresh(), { grown: [0.8, 0.8, 0.9, 0.95, 0.9, 0.7] }), air: { soil: 60 }, seed }, build = () => P.makeJarPlants(Rng, seed, phone, P.jarPast(j.shaken, Z.soilNow(j.shaken))), s = j.shaken, sum = () => (Z.soilNow(s) || [0]).reduce((a, b) => a + b, 0);
  if (flung) { drag(j, 2600, 0.4); Z.land(s, j.care); } let d = build(); const ground = P.holdsOf(d), leans = () => Z.ALL.map(i => Z.leanOf(s, i)), broken = () => s.fell.concat(s.events.map(e => e.lost)).flat();
  const was = { rough: Z.rough(s, ground), sum: sum(), lean: leans(), broken: broken(), events: s.events.length, mixed: s.mixed }, q = Z.quiet(), m = Z.still(0), r = { rough: [was.rough], loose: 0, jerk: 0, low: 9, odd: 0 }; let at = 0, first = 0, t = 0;
  for (; t < secs + 3; t += 1 / fps) { Z.shake(q, 1 / fps, t < secs, 0.7); Z.whirl(s, 1 / fps, m, { far: FAR, grown: j.care.grown, dead: j.care.dead, soil: 60, ground, seed }, q); const x = Z.shakenBy(q); if (t === 0) first = Math.abs(x); r.jerk = Math.max(r.jerk, Math.abs(x - at) * fps); at = x; if (Math.floor(t + 1 / fps) > Math.floor(t)) r.rough.push(Z.rough(s, ground)); }
  const soil = Z.soilNow(s); r.first = first; r.rest = at; r.lean = Math.max(...leans().map((x, i) => Math.abs(x - was.lean[i]))); r.broke = JSON.stringify(broken()) === JSON.stringify(was.broken); r.loose = Math.max(...s.loose);
  const swung = r.now = Z.rough(s, ground), before = flung && seen(d, j); r.landed = Z.land(s, j.care); r.again = Z.land(s, j.care); r.events = s.events.length - was.events; r.lost = sum() - was.sum; r.mixed = s.mixed - was.mixed; r.kept = Math.abs(Z.rough(s, ground) - swung);
  Z.soilNow(s).forEach((x, i) => { if (Math.hypot(...Z.WHERE[i]) < Z.R * 0.95) r.low = Math.min(r.low, ground.high[i] + x - ground.low); }); r.soil = Z.soilNow(s);
  const l = Z.unpack(JSON.parse(JSON.stringify(Z.pack(s)))); r.saved = Math.max(...l.soil.map((x, i) => Math.abs(x - s.soil[i]))); if (flung) { d = build(); r.built = before.map((x, k) => off(x.leaves, seen(d, j)[k].leaves)); } return r;
}
if (part === 0) { out.shaken = { fresh: [1, 7, 99, 2026, 31].map(seed => shaken(seed, false, 10)), flung: [1, 7, 99, 2026, 31].map(seed => shaken(seed, true, 10)), short: shaken(7, true, 0.9), frames: [12, 30, 120].map(fps => shaken(7, true, 5, fps)), none: Z.unsettled(Z.fresh()) }; { const a = shaken(7, true, 5); out.shaken.off = out.shaken.frames.map(b => a.soil.reduce((m, x, i) => Math.max(m, Math.abs(x - b.soil[i])), 0)); }
for (const r of [...out.shaken.fresh, ...out.shaken.flung, ...out.shaken.frames, out.shaken.short]) delete r.soil; }
for (const [seed, small] of [[[1, 0], [99, 1]], [[7, 0], [7, 1]], [[2026, 0]], [], []][part]) {
  const d = P.makeJarPlants(Rng, seed, small ? phone : computer), { plan } = d, round = x => Math.round(x * 1000) / 1000;
  const jar = { seed, small, plan: [plan.nerves.map(o => [o.kind, round(o.size)]), plan.spikes.map(o => [o.kind, round(o.size)]), plan.domes.map(o => round(o.r)), plan.tears.from.length, plan.tears.kind, plan.fig.kind, plan.fern.map(round)], models: [] };
  for (const m of d.models) {
    const r = { n: m.n, there: [], out: -9, low: 9, odd: 0, limp: 0, cut: 0, high: [], old: 0 };
    const look = (g, limp, cut) => {
      const there = m.pose(g, limp, cut), M = m.matrix; let high = 0;
      for (let i = 0; i < m.n; i++) if (m.there[i]) for (const [k, w] of [[0, 0], [1, 0], [0.5, 0.35], [0.5, -0.35]]) {   // its foot, its tip, and near its two edges
        const p = [0, 1, 2].map(c => M[16 * i + 12 + c] + k * M[16 * i + c] + w * M[16 * i + 4 + c]); high += p[1] / (4 * there);
        r.out = Math.max(r.out, Math.hypot(p[0], p[2]) - S.inner(p[1])); r.low = Math.min(r.low, p[1] - S.soil(p[0], p[2]));
      }
      for (const a of [M, m.stem ? m.stem.position : [], m.stem ? m.stem.normal : []]) for (const x of a) if (!Number.isFinite(x)) r.odd++;
      r.high.push(high); return there;
    };
    for (const g of [0, 0.2, 0.4, 0.6, 0.8, 1]) r.there.push(look(g, 0, 0));
    look(1, 0.55, 0); look(1, 1, 0); r.cut = look(1, 0, 0.5); for (let i = 0; i < m.n; i++) if (m.there[i] && m.leaflets[i].turn < 0.5) r.old++;
    jar.models.push(r);
  }
  const mold = [0, 0.5, 1].map(g => Array.from({ length: d.mold.n }, (_, i) => d.mold.spot(i, g)).filter(Boolean)); jar.mold = mold.map(a => a.length);
  jar.moldLow = Math.min(...mold[2].map(p => p[1] - S.soil(p[0], p[2]))); jar.moldOut = Math.max(...mold[2].map(p => Math.hypot(p[0], p[2]) - S.inner(p[1])));
  jar.hash = hash(d); jar.again = hash(P.makeJarPlants(Rng, seed, small ? phone : computer)); jar.turned = turned(seed, small ? phone : computer); out.jars.push(jar);
}
// The same six plants in every container: how near they come to the glass and to the lid, full grown and hanging
if (part === 3) out.vessels = Object.keys(P.JAR_VESSELS).filter(kind => P.JAR_VESSELS[kind].lid && !P.JAR_VESSELS[kind].box).map(kind => {
  const V = P.makeJarVessel(kind), J = P.makeJarVessel('jar'), r = { kind, foot: 0, wide: 0, out: -9, near: 9, high: 0, odd: 0, same: true, all: true, rim: [V.SHOULDER < V.NECK, V.NECK < V.TOP, V.MOUTH < V.R, Math.abs(V.inner(V.TOP) - V.MOUTH) < 1e-9] };
  for (let y = V.FLOOR; y <= 0.8; y += 0.01) r.foot = Math.max(r.foot, Math.abs(V.inner(y) - J.inner(y))); for (let y = 0.2; y < V.TOP; y += 0.005) r.wide = Math.max(r.wide, V.inner(y + 0.005) - V.inner(y));
  for (const seed of [1, 7, 99, 2026, 31, 7919]) {
    const d = P.makeJarPlants(Rng, seed, phone, undefined, kind); if (kind === 'jar') r.same &&= hash(d) === hash(P.makeJarPlants(Rng, seed, phone)); r.all &&= d.models.length === P.makeJarPlants(Rng, seed, phone).models.length;
    for (const m of d.models) for (const limp of [0, 1]) {
      m.pose(1, limp, 0); const M = m.matrix; if (m.n && !m.there.some(Boolean)) r.all = false;
      for (let i = 0; i < m.n; i++) if (m.there[i]) for (const [k, w] of [[0, 0], [1, 0], [0.5, 0.35], [0.5, -0.35]]) { const p = [0, 1, 2].map(c => M[16 * i + 12 + c] + k * M[16 * i + c] + w * M[16 * i + 4 + c]); if (!p.every(Number.isFinite)) r.odd++; r.out = Math.max(r.out, Math.hypot(p[0], p[2]) - V.inner(p[1])); r.high = Math.max(r.high, p[1]); }
    }
  }
  r.near = V.TOP - r.high; return r;
});
// The same six in the two tanks: inside flat glass and its corners, from bare soil to full; and where the mister and the scissors come in, however the tank is turned
if (part === 0) out.tanks = Object.keys(P.JAR_VESSELS).filter(kind => P.JAR_VESSELS[kind].box && !P.JAR_VESSELS[kind].eaves).map(kind => {
  const r = { kind, out: -9, high: 0, odd: 0, there: true, thin: 9, brim: 0, lip: 0, corner: 9, hashes: new Set(), again: true, spray: true, helpers: true }; let V;
  for (const seed of [1, 7, 99, 2026, 31, 7919]) {
    const d = P.makeJarPlants(Rng, seed, phone, undefined, kind); V = d.shape; r.hashes.add(hash(d)); if (seed === 1) r.again = hash(d) === hash(P.makeJarPlants(Rng, seed, phone, undefined, kind));
    for (const m of d.models) for (const limp of [0, 1]) {
      m.pose(0, limp, 0); if (m.there.some(Boolean)) r.there = false; m.pose(1, limp, 0); const M = m.matrix; if (m.n && !m.there.some(Boolean)) r.there = false;
      for (let i = 0; i < m.n; i++) if (m.there[i]) for (const [k, w] of [[0, 0], [1, 0], [0.5, 0.35], [0.5, -0.35]]) { const p = [0, 1, 2].map(c => M[16 * i + 12 + c] + k * M[16 * i + c] + w * M[16 * i + 4 + c]); if (!p.every(Number.isFinite)) r.odd++; r.out = Math.max(r.out, Math.abs(p[0]) - V.RX, Math.abs(p[2]) - V.RZ); r.high = Math.max(r.high, p[1]); r.corner = Math.min(r.corner, Math.hypot(V.RX - Math.abs(p[0]), V.RZ - Math.abs(p[2]))); }
    }
    for (let i = 0; i <= 24; i++) for (let j = 0; j <= 24; j++) { const x = V.RX * (i / 12 - 1), z = V.RZ * (j / 12 - 1), h = V.soil(x, z); r.thin = Math.min(r.thin, h - V.PEBBLES); r.brim = Math.max(r.brim, h); if (j === 24) r.lip = Math.max(r.lip, h); }
  }
  for (let q = 0; q < 1; q += 0.01) { const [x, z, a, b] = V.along(q, 0); if (Math.abs((V.share(x - 1e-6 * a, z - 1e-6 * b) - q + 1.5) % 1 - 0.5) > 1e-3 || Math.abs(Math.hypot(a, b) - 1) > 1e-9 || !V.past(x, 0.5, z, 0.001) || V.past(...V.hold([1.2 * x, 0.5, 1.2 * z], 0.01), 0.009)) r.helpers = false; }
  for (let turn = -3.1; turn < 3.1; turn += 0.1) {   // (through the open half of the top; or in at the door, over the vents and under the top)
    const { nozzle, way = [-0.60, -0.62, -0.03], front, shift } = P.jarReach(kind, turn), c = Math.cos(turn), s = Math.sin(turn), own = (x, z) => [x * c - z * s, x * s + z * c], side = c < 0 ? -1 : 1;
    if (front) { const k = (V.RZ - nozzle[2]) / way[2], x = nozzle[0] + k * way[0], y = nozzle[1] + k * way[1]; if (!(k > 0 && Math.abs(x) < V.RX && y > V.LIP && y < V.TOP)) r.spray = false; }
    else { const k = (V.TOP - nozzle[1]) / way[1], [x, z] = own(nozzle[0] + k * way[0], nozzle[2] + k * way[2]), [a, b] = own(...shift); if (!(k > 0 && Math.abs(x) < V.RX && z * side > 0 && z * side < V.RZ && Math.abs(a) < 0.1 && b * side > 0.1 && b * side < V.RZ - 0.1)) r.spray = false; }
  }
  r.near = V.TOP - r.high; r.free = V.TOP - r.brim; r.door = V.LIP; r.hashes = r.hashes.size; return r;
});
// The two glass houses and the many-sided vessel: how far anything reaches beyond a pane, walls and roof; and what comes in through the part of the roof that opens, or the open side
if (part === 2) out.houses = ['case', 'greenhouse', 'geometric'].map(kind => {
  const r = { kind, out: -9, high: 0, odd: 0, there: true, thin: 9, brim: 9, hashes: new Set(), again: true, hangs: 0, low: 9, way: false, cut: false, helpers: true }, own = P.JAR_VESSELS[kind].sash; let V;
  const beyond = p => V.FACES ? V.FACES.over(...p, 0) : Math.max(Math.abs(p[0]) - V.RX, Math.abs(p[2]) - V.deep(Math.min(p[1], V.TOP)), p[1] - V.TOP);
  for (const seed of [1, 7, 99, 2026, 31, 7919]) {
    const d = P.makeJarPlants(Rng, seed, phone, undefined, kind); V = d.shape; r.hashes.add(hash(d)); if (seed === 1) r.again = hash(d) === hash(P.makeJarPlants(Rng, seed, phone, undefined, kind));
    d.models.forEach((m, k) => { for (const limp of [0, 1]) {
      m.pose(0, limp, 0); if (m.there.some(Boolean)) r.there = false; m.pose(1, limp, 0); const M = m.matrix, pearls = V.FACES && (k === 4 || k === 8); if (m.n && !m.there.some(Boolean)) r.there = false;
      for (let i = 0; i < m.n; i++) if (m.there[i]) for (const [a, w] of [[0, 0], [1, 0], [0.5, 0.35], [0.5, -0.35]]) { const p = [0, 1, 2].map(c => M[16 * i + 12 + c] + a * M[16 * i + c] + w * M[16 * i + 4 + c]), b = beyond(p); if (!p.every(Number.isFinite)) r.odd++; if (pearls) { if (b > 0.01) { r.hangs++; r.low = Math.min(r.low, p[1]); if (p[2] < 0) r.out = 9; } } else r.out = Math.max(r.out, b); r.high = Math.max(r.high, p[1]); }
    } });
    for (let a = 0; a < 6.28; a += 0.05) for (let q = 0; q <= 1; q += 0.1) { const c = Math.cos(a), s = Math.sin(a), far = V.FACES ? V.FACES.far(c, s, 0.42) : Math.min(V.RX / Math.max(1e-6, Math.abs(c)), V.RZ / Math.max(1e-6, Math.abs(s))), h = V.soil(q * far * c, q * far * s); r.thin = Math.min(r.thin, h - V.PEBBLES); r.brim = Math.min(r.brim, (V.FACES ? V.BRIM : V.EAVES) - h); }
  }
  for (let i = 0; i < 400; i++) { const p = [1.6 * Math.sin(i * 1.7), 0.2 + 1.6 * ((i * 0.618) % 1), 1.6 * Math.cos(i * 2.3)]; if (!V.FACES && V.past(...V.hold(p, 0.01), 0.009)) r.helpers = false; }
  const { nozzle, way, over } = P.jarReach(kind, 0), cuts = [-0.06, 0.49, -0.02];   // (cuts: where the scissors' points go first (web/jar/aircon.js), like over in the room's lengths: 0.62 of them to one of the jar's)
  const inTo = (a, b, opens) => { for (let t = 0; t <= 1; t += 0.002) { const p = [0, 1, 2].map(c => a[c] + t * (b[c] - a[c])); if (beyond(p) <= 0) return t > 0 && opens(p); } return false; }, held = over.map(x => x / 0.62), points = cuts.map(x => x / 0.62);
  if (own) {   // (along the spray, from the nozzle outside to where it meets the roof; and the scissors over the same opening)
    const l = V.TOP - V.EAVES, opens = p => { const k = (V.TOP - p[1]) / l; return Math.abs(p[0]) < own.x && p[2] > 0 && k > own.from && k < own.to; };
    r.way = inTo(nozzle, [0, 1, 2].map(c => nozzle[c] + 1.5 * way[c]), opens); r.cut = inTo(held, points, opens);
  } else { const opens = p => p[2] > 0 && p[1] > V.FACES.LOW + 0.65 * Math.abs(p[0]) && p[1] < V.TOP - 0.02; r.way = beyond(nozzle) < 0 && inTo([0, 1, 2].map(c => nozzle[c] - 0.8 * way[c]), nozzle, opens); r.cut = inTo(held, points, opens); }   // (the spout reaches in, and its can stays outside, before the open side)
  r.near = V.TOP - r.high; r.hashes = r.hashes.size; return r;
});
// The open bowl's own six, new, grown and thirsty; then flung round, landed and built anew
if (part === 4) out.bowls = [1, 7, 99, 2026, 31, 7919].map((seed, k) => {
  const j = { shaken: Z.fresh(1), care: Object.assign(K.fresh(1), { grown: [0.8, 0.8, 0.8, 0.95, 0.9, 0.8] }), air: { soil: 25 }, seed }, build = (s = j.shaken) => P.makeJarPlants(Rng, seed, k ? phone : computer, P.jarPast(s, Z.soilNow(s)), 'bowl'), d = build(), V = d.shape, r = { seed, hash: hash(d), again: hash(build()), odd: 0, there: [], out: [], low: [], high: 0, over: 0 };
  for (const [kind, m] of d.models.entries()) { let out = -9, low = 9;
    r.there.push([0, 0.3, 0.45, 0.6, 0.75, 1].map(g => { m.pose(g, 0, 0); let area = 0; for (let i = 0; i < m.n; i++) if (m.there[i]) area += Math.hypot(...m.matrix.slice(16 * i, 16 * i + 3)) * Math.hypot(...m.matrix.slice(16 * i + 4, 16 * i + 7)); return area; }));
    for (const limp of [0, 1]) { m.pose(1, limp, 0); const M = m.matrix; for (let i = 0; i < m.n; i++) if (m.there[i]) for (const q of [0, 1]) { const p = [0, 1, 2].map(c => M[16 * i + 12 + c] + q * M[16 * i + c]); if (!p.every(Number.isFinite)) r.odd++; const o = Math.hypot(p[0], p[2]) - V.inner(p[1]); out = Math.max(out, o); r.high = Math.max(r.high, p[1]); if (Math.hypot(p[0], p[2]) < V.R - 0.02) low = Math.min(low, p[1] - V.soil(p[0], p[2])); if ((kind === 4 || kind === 8) && Math.hypot(p[0], p[2]) > V.MOUTH + 0.02 && p[1] < V.TOP) r.over++; if ((kind === 4 || kind === 8) && p[1] < 0) r.under = true; } }
    r.out.push(out); r.low.push(low); }
  let brim = 9, thin = 9; for (let a = 0; a < 48; a++) { const c = Math.cos(a / 48 * 6.2832), z = Math.sin(a / 48 * 6.2832); brim = Math.min(brim, V.TOP - V.soil((V.R - 0.01) * c, (V.R - 0.01) * z)); for (let q = 0; q <= 5; q++) thin = Math.min(thin, V.soil(V.R * q / 5 * c, V.R * q / 5 * z) - V.PEBBLES); } r.brim = brim; r.thin = thin;
  drag(j, 2600, 0.4); const a = seen(d, j); Z.land(j.shaken, j.care); const b = seen(d, j), n = build(), e = seen(n, j); r.land = a.map((x, k) => off(x.leaves, b[k].leaves)); r.built = b.map((x, k) => off(x.leaves, e[k].leaves)); r.fallen = e.map(x => x.fallen); r.lean = Z.ALL.map(i => Z.leanOf(j.shaken, i)); r.moved = [...a, ...b, ...e].reduce((sum, x) => sum + x.odd, 0); r.torn = 0;
  for (const m of n.models) if (m.stem) { const p = m.stem.position, w = 3 * m.stem.around; for (const [from, many] of m.stem.tubes) for (let q = 1; q < many; q++) { const i = (from + q) * w; r.torn = Math.max(r.torn, Math.hypot(p[i] - p[i - w], p[i + 1] - p[i - w + 1], p[i + 2] - p[i - w + 2])); } }   // (the longest piece of stem between two of its rings)
  const kept = Z.unpack(JSON.parse(JSON.stringify(Z.pack(j.shaken))), 1); r.saved = e.map((x, k) => off(x.leaves, seen(build(kept), { ...j, shaken: kept })[k].leaves)); return r;
});
// One container after another, as the page's one shape: none leaves anything of itself behind
if (part === 3) { const kinds = Object.keys(P.JAR_VESSELS), one = {}, text = V => JSON.stringify([Object.keys(V).sort().map(k => typeof V[k] === 'function' ? k : [k, V[k]]), Array.from({ length: 60 }, (_, i) => V.inner(V.FLOOR + (V.TOP - V.FLOOR) * i / 59))]); out.after = kinds.flatMap(a => kinds.map(b => { Object.assign(one, P.makeJarVessel(a)); Object.assign(one, P.makeJarVessel(b)); return [a, b, text(one) === text(P.makeJarVessel(b)) && !text(one).includes('null,null')]; })).filter(x => !x[2]); }
out.stored = [undefined, null, 'jar', 'bottle', 'nothing', '__proto__', 'constructor', 7].map(P.jarVesselOf);
// Clicks on the jar, by the page's own function: what they lead to, and when (milliseconds)
const clicks = (free, list) => {
  const did = [], due = []; let now = 0;
  const { click } = new Function('performance', 'setTimeout', 'clearTimeout', 'jar', 'tapJar', 'closeJarCard', 'shakeJar', 'play', read('main').match(/const JAR_TWICE = [\s\S]*?\nfunction clickJar[\s\S]*?\n}/)[0] + ' return { click: clickJar };')(
    { now: () => now }, (f, ms) => due.push({ f, at: now + ms }), id => { due[id - 1].f = null; }, { free }, () => did.push([now, 'card']), () => did.push([now, 'shut']), () => did.push([now, 'shake']), 'jar');
  const until = t => { for (const d of due) if (d.f && d.at <= t) { now = d.at; d.f(); d.f = null; } now = t; };
  for (const [t, x] of list) { until(t); click(x, 100); } until(5000); return did;
};
out.clicks = { one: clicks(true, [[0, 100]]), two: clicks(true, [[0, 100], [120, 104]]), late: clicks(true, [[0, 100], [400, 100]]), slow: clicks(true, [[0, 100], [600, 100]]), apart: clicks(true, [[0, 100], [100, 300]]), follow: clicks(false, [[0, 100], [120, 100]]) };
// The ground alone, of many jars: how thick the pebbles lie, how deep the soil over them is at its thinnest, how high it reaches, and how much it rises and falls
const laid = seed => { P.layJarGround(Rng, seed); const high = []; for (let a = 0; a < 24; a++) for (let d = 0; d <= 6; d++) high.push(S.soil(S.R * d / 6 * Math.cos(a / 24 * 6.2832), S.R * d / 6 * Math.sin(a / 24 * 6.2832))); return { pebbles: S.PEBBLES - S.FLOOR, thin: Math.min(...high) - S.PEBBLES, top: Math.max(...high), rise: Math.max(...high) - Math.min(...high), odd: high.filter(x => !Number.isFinite(x)).length, kind: S.ground.stones.kind, coal: S.ground.coal > 0, all: JSON.stringify([S.PEBBLES, S.ground, high]) }; };
if (part === 3) { out.grounds = Array.from({ length: 600 }, (_, i) => laid(i * 7919 + 1)); out.sameGround = out.grounds.slice(0, 40).every((g, i) => laid(i * 7919 + 1).all === g.all); out.others = new Set(out.grounds.map(g => g.all)).size; for (const g of out.grounds) delete g.all; }
// Flung round again and again: how much of the baby's tears is left, and how high over the soil its highest leaf is
if (part === 2) { const j = { shaken: Z.fresh(), care: Object.assign(K.fresh(), { grown: [0.8, 0.8, 0.9, 0.95, 0.9, 0.7] }), air: { soil: 60 }, seed: 7 }, build = () => P.makeJarPlants(Rng, 7, phone, P.jarPast(j.shaken, Z.soilNow(j.shaken))); let d = build(); out.often = [];
  for (const speed of [0, 2600, -2200, 2300, -2000, 2400, -2500]) { if (speed) drag(j, speed, 0.4); Z.land(j.shaken, j.care); d = build(); const l = seen(d, j)[3].leaves.filter(x => !x[6]); out.often.push([l.length, Math.max(...l.map(x => x[1] - d.shape.soil(x[0], x[2])))]); } }
console.log(JSON.stringify(out));
"""

# Nobody trims: eight years of it, in a jar, a tank and a greenhouse; and the plants for it, in every damp container (in three parts)
OVER = TIME + r"""
const fs = require('fs'), read = name => fs.readFileSync(folder + '/' + name + '.js', 'utf8'), [randomPath, which] = process.argv.slice(3), part = +which, V = need('vessels'), P = (() => {
""" + LOAD + r"""return P; })(), { Rng } = require(randomPath), [phone] = new Function('return [' + read('main').match(/plants: phone \? (\{.*?\}) : (\{.*?\}),/).slice(1).join() + ']')();
const copy = x => JSON.parse(JSON.stringify(x)), kind = ['jar', 'tank', 'greenhouse', 'bowl', 'geometric'][part], dry = part > 2, out = { kind, plants: [], strings: [] };
const years = (trimAuto, many) => {
  const j = fresh({ roomy: V.jarRoominess(kind), trimAuto, ...(dry ? { air: A.fresh(true), care: K.fresh(1), shaken: Z.fresh(1) } : {}) }), done = T.zero(), r = { full: [K.filled(j.care)], wild: [], thin: [], bad: [], more: false };
  for (let m = 1; m <= 12 * many; m++) {
    T.run(j, 730, sky('mixed', j.hours), done); j.hours += 730; r.more ||= K.wilds(j.care); const s = K.state(j.care, T.careNow(j, lightNow(j, sky('mixed', j.hours)(4)))); if (s && !K.GOOD.includes(s[0])) r.bad.push([m, ...s]); (r.told ??= new Set()).add(s && s[0]);
    if (m % 12 === 0) { r.full.push(K.filled(j.care)); r.wild.push(j.care.wild.slice()); r.thin.push(j.care.thin.slice()); }
  }
  r.died = done.died; r.dead = j.care.dead; r.gone = j.care.gone; r.told = [...r.told]; return [r, j];
};
{ const [tidy] = years(true, 8), [left, j] = years(false, 8), at = copy(j.care), bit = copy(j.care); out.tidy = tidy; out.left = left;
  K.trim(at); for (let i = 0; i < 50; i++) K.trim(bit, i / 50, (i + 1) / 50); out.trimmed = { tame: K.tame(at), full: K.filled(at), wild: at.wild, thin: at.thin, dead: at.dead, same: Math.max(...['wild', 'thin', 'gone', 'grown'].flatMap(k => at[k].map((x, i) => Math.abs(x - bit[k][i])))) };
  const [a, b] = [j, copy(j)]; T.run(a, 24 * 60, sky('clear', a.hours)); for (let i = 0; i < 60; i++) T.run(b, 24, sky('clear', b.hours + 24 * i)); out.pieces = Math.max(...a.care.wild.map((x, i) => Math.abs(x - b.care.wild[i])), ...a.care.thin.map((x, i) => Math.abs(x - b.care.thin[i]))); }
// Its plants: the same six below; what comes on top, year after year
for (const kind of ['jar', 'bottle', 'tall', 'low', 'aquarium', 'tank', 'case', 'greenhouse'].filter((_, i) => i % 3 === part)) for (const seed of [1, 7]) {
  const six = d => { let h = 7; for (const m of d.models.slice(0, 6)) { m.pose(1); for (let i = 0; i < m.matrix.length; i += 5) h = (Math.imul(h, 31) + m.matrix[i] * 1e5) | 0; } return h; };
  const tame = six(P.makeJarPlants(Rng, seed, phone, undefined, kind)), d = P.makeJarPlants(Rng, seed, phone, undefined, kind, true), r = { kind, seed, same: six(d) === tame, names: d.models.map((_, i) => P.JAR_PLANTS[i]), odd: 0, beyond: 0, under: 0, many: [], fresh: [], week: [] }, G = d.shape; let was = null;
  const pose = y => [7, 8, 9].map(k => { d.models[k].pose(k === 9 ? Math.max(0, 0.8 * (y - 0.4)) : 1 + y); return d.models[k]; }), places = m => Array.from({ length: m.n }, (_, i) => m.there[i] ? [0, 1, 2].map(c => m.matrix[16 * i + 12 + c]) : null);
  const moved = (a, b) => { let n = 0, all = 0; b.forEach((p, i) => { if (p) { all++; if (!a[i] || Math.hypot(...p.map((x, c) => x - a[i][c])) > 0.03) n++; } }); return all ? n / all : 0; };
  for (const y of [0, 0.5, 1, 2, 3, 4, 5, 8]) {
    const now = pose(y).map(m => { const M = m.matrix; let n = 0;
      for (let i = 0; i < m.n; i++) if (m.there[i]) { n++; for (const k of [0, 1]) { const p = [0, 1, 2].map(c => M[16 * i + 12 + c] + k * M[16 * i + c]); if (!p.every(Number.isFinite)) r.odd++; else { if (G.past(...p, -0.012) || p[1] > G.TOP) r.beyond++; if (p[1] < G.soil(p[0], p[2]) - 0.04) r.under++; } } }
      if (m.stem) for (const x of m.stem.position) if (!Number.isFinite(x)) r.odd++; return [n, places(m)]; });
    r.many.push(now.map(x => x[0])); if (y === 5) r.fresh = now.map((x, k) => moved(was[k][1], x[1])); was = now;
    if (y === 4) r.week = pose(4 + 7 / 365).map((m, k) => moved(now[k][1], places(m)));
  }
  out.plants.push(r);
}
// The open bowl's and the many-sided one's: stonecrop over the rim, strings of pearls down to the table and along it
if (dry) for (const seed of [1, 7]) {
  const six = d => { let h = 7; for (const m of d.models.slice(0, 6)) { m.pose(1); for (let i = 0; i < m.matrix.length; i += 5) h = (Math.imul(h, 31) + m.matrix[i] * 1e5) | 0; } return h; };
  const tame = P.makeJarPlants(Rng, seed, phone, undefined, kind), d = P.makeJarPlants(Rng, seed, phone, undefined, kind, true), G = d.shape, r = { seed, same: six(d) === six(tame), tame: tame.shape.SPREAD, spread: G.SPREAD, names: d.models.map((_, i) => P.JAR_PLANTS[i]), odd: 0, under: 0, sunk: 0, far: 0, leaves: 0, touch: 0, many: [], out: [], lie: [] }; let was = null;
  for (const y of [0, 0.5, 1, 2, 3, 4, 5, 8]) {
    const row = [7, 8].map(k => { const m = d.models[k], M = m.matrix, at = []; m.pose(1 + y); let n = 0, out_ = 0, lie = 0;
      for (let i = 0; i < m.n; i++) if (m.there[i]) { n++; r.leaves++; const p = [0, 1, 2].map(c => M[16 * i + 12 + c]), tip = p.map((x, c) => x + M[16 * i + c]); at[i] = p; if (![...p, ...tip].every(Number.isFinite)) { r.odd++; continue; }
        const a = Math.hypot(p[0], p[2]), far = G.FACES ? G.FACES.far(p[0] / a, p[2] / a, p[1]) : G.inner(p[1]), open = G.FACES ? G.FACES.over(...p, 0) > 0.004 : p[1] > G.TOP - 0.004, outside = open || a > far + 0.012; if (outside) out_++; if (!open && a > far + 0.003 && a < far + 0.012) r.touch++;
        if (p[1] < 0 || tip[1] < 0) r.under++; if (p[1] < 0.03) lie++; if (!outside && p[1] < G.soil(p[0], p[2]) - 0.04) r.sunk++; r.far = Math.max(r.far, Math.hypot(tip[0], tip[2])); }
      if (m.stem) for (const x of m.stem.position) if (!Number.isFinite(x)) r.odd++; return [n, out_, lie, at]; });
    r.many.push(row.map(x => x[0])); r.out.push(row.map(x => x[1])); r.lie.push(row.map(x => x[2]));
    if (y === 5) r.fresh = row.map((x, k) => { let n = 0, all = 0; x[3].forEach((p, i) => { const a = was[k][3][i]; all++; if (!a || Math.hypot(...p.map((v, c) => v - a[c])) > 0.03) n++; }); return n / all; }); was = row;
  }
  out.strings.push(r);
}
console.log(JSON.stringify(out));
"""


def main():
    node = shutil.which("node")
    if not node:
        print("(node not found: the Jar's light not checked)")
        print("ALL PASS")
        return 0
    run = subprocess.run([node, "-e", JS, os.path.join(WEB, "jar", "climate.js"), json.dumps(W.EFFECTS)],
                         capture_output=True, text=True, encoding="utf-8")
    if run.returncode != 0:
        expect(False, "node ran web/jar/climate.js: " + run.stderr.strip()[-300:])
        print("SOME FAILED")
        return 1
    d = json.loads(run.stdout)
    hours, sun = d["hours"], dict(zip(d["hours"], d["sun"]))

    print("the sun:")
    up = [h for h in hours if sun[h]["up"]]
    expect(4 < up[0] < 7 and 17 < up[-1] < 20, f"up from {up[0]} to {up[-1]}")
    expect(max(up, key=lambda h: sun[h]["el"]) == 12, "highest at noon")
    expect(all(sun[a]["az"] < sun[b]["az"] for a, b in zip(up, up[1:])), "goes from the left to the right")

    for kind, rows in d["kinds"].items():
        print(f"{kind}:")
        night = [r for h, r in zip(hours, rows) if h < 4 or h >= 20.5]
        day = [r for h, r in zip(hours, rows) if 8 <= h <= 16]
        expect(all(r["open"] == 0 and r["auto"]["direct"] == 0 for r in night), "Auto: shut at night")
        worst = max(r["auto"]["direct"] for r in rows)
        expect(worst <= d["ok"] + 1e-9, f"Auto: at most {worst:.2f} direct sun")
        expect(min(r["open"] for r in day) >= d["least"], f"Auto: at least {min(r['open'] for r in day)} % open by day")
        expect(max(r["bowl"]["direct"] for r in rows) <= d["more"] + 1e-9 and all(r["bowl"]["soft"] >= r["auto"]["soft"] - 1e-9 for r in rows), f"for the bowl's plants more, at most {max(r['bowl']['direct'] for r in rows):.2f}")
        expect(all(r["steps"][0]["direct"] == 0 for r in rows), "shut: no direct sun")
        expect(all(a["soft"] <= b["soft"] + 1e-9 for r in rows for a, b in zip(r["steps"], r["steps"][1:])), "more open: never less soft light")
        if kind in ("rain", "storm", "fog", "snow"):
            expect(all(r["open"] == 100 for r in day), "Auto: wide open by day")
        if kind in ("clear", "sunny"):
            low = rows[hours.index(8.0)]
            half = low["steps"][3]
            expect(low["steps"][5]["direct"] > d["ok"] > half["direct"] and half["soft"] > 0.3,
                   f"08:00, turned from 100 to 60 %: direct sun {low['steps'][5]['direct']:.2f} to {half['direct']:.2f}, soft light still {half['soft']:.2f}")

    run = subprocess.run([node, "-e", AIR, os.path.join(WEB, "jar", "climate.js"),
                          json.dumps({"effects": W.EFFECTS, "climate": CONDITIONS.CLIMATE, "keys": [[k, CLOCK.look_at(k)["temp"]] for k in range(24)]})],
                         capture_output=True, text=True, encoding="utf-8")
    if run.returncode != 0:
        expect(False, "node ran the jar's air: " + run.stderr.strip()[-300:])
        print("SOME FAILED")
        return 1
    d = json.loads(run.stdout)
    for kind, r in d["auto"].items():
        print(f"the air, {kind}, 15 days on Auto:")
        late = [(h, f, a) for h, f, a in list(zip(r["hour"], r["fog"], r["air"]))[-10 * 48:]]
        dawn, noon = max(f for h, f, a in late if 3 <= h <= 7), max(f for h, f, a in late if 14 <= h <= 17)
        expect(dawn > 0.2 and noon < 0.06, f"fog at night (up to {dawn:.2f}), in the afternoon {noon:.2f}")
        expect(17 <= min(a for _, _, a in late) and max(a for _, _, a in late) <= 28, f"{min(a for _, _, a in late):.0f} to {max(a for _, _, a in late):.0f} \u00b0C")
        expect(r["opened"] <= 3, f"the lid opened {r['opened']} times")
        expect(min(r["soil"]) > d["dry"] - 1, "the soil stayed moist")
    d_dry = d["dry"]
    print("the air, by hand:")
    w = d["shut"]["water"]
    expect(0.3 < w[0] - w[-1] < 1.5, f"lid shut for ten days: hardly any water is lost ({w[0] - w[-1]:.1f} %)")
    expect(d["cooled"]["fog"][-1] > 0.3 and d["usual"]["fog"][-1] < 0.03, f"the room cooled to 16 \u00b0C from ten o'clock: fog {d['cooled']['fog'][-1]:.2f} at six, on Auto {d['usual']['fog'][-1]:.2f}")
    expect(max(d["sun"]["air"]) > 30 > max(d["sunAuto"]["air"]), f"blinds open to the sun: {max(d['sun']['air']):.0f} \u00b0C; with the lid on Auto {max(d['sunAuto']['air']):.0f}")
    expect(max(d["ajar"]["fog"][4:]) < 0.02 and 35 < d["ajar"]["soil"][-1] < 52, f"lid ajar: clear in two hours, and after ten days the soil is at {d['ajar']['soil'][-1]:.0f} %")
    expect(d["misted"]["fog"][0] > d["heavy"] and d["misted"]["opened"] == 1 and min(d["misted"]["fog"][:12]) < 0.15, "misted too much: Auto opens the lid until the glass is clear")
    expect(d["sprayed"]["fog"][0] > 0.1 and d["sprayed"]["fog"][-1] < 0.03, "two sprays at noon: the glass clears again by evening")
    expect(max(d["day"]["fog"][24:]) < 0.03, "the time of day kept at Day: the glass clears and stays clear")
    expect(d["dried"]["mists"] >= 3 and d["dried"]["soil"][-1] > d["dry"], f"dry soil: Auto mists it {d['dried']['mists']} times, to {d['dried']['soil'][-1]:.0f} %")
    expect(all(abs(d["steps"][0][k] - d["steps"][1][k]) < 0.15 for k in ("room", "air", "ground", "fog", "soil")), "ten hours at once: as in small steps")

    given = json.dumps({"effects": W.EFFECTS, "climate": CONDITIONS.CLIMATE, "keys": [[k, CLOCK.look_at(k)["temp"]] for k in range(24)]})
    run = subprocess.run([node, "-e", CARE, os.path.join(WEB, "jar"), given], capture_output=True, text=True, encoding="utf-8")
    if run.returncode != 0:
        expect(False, "node ran web/jar/care.js, guests.js and time.js: " + run.stderr.strip()[-300:])
        print("SOME FAILED")
        return 1
    d = json.loads(run.stdout)
    fern, nerve, spike, tears, fig, cushion = range(6)

    print("the plants, three years on Auto:")
    for kind, r in d["auto"].items():
        done, full = r["done"], r["full"]
        expect(not done["died"] and not r["bad"] and r["soil"] > d_dry - 1, f"{kind}: none died, no trouble; misted {done['mists']} times, trimmed {done['trims']}, aired {done['airings']}" + "".join(f"; {x}" for x in r["bad"][:3]))
        expect(5 <= done["mists"] <= 40 and 4 <= done["trims"] <= 24 and 130 <= done["airings"] <= 200, "now and then a little water, a trim every few months, fresh air once a week")
        expect(full[tears] <= 13 and all(6 <= full[i] <= 20 for i in (spike, fig)) and 15 <= full[nerve] <= 34 and full[fern] is None and full[cushion] is None,
               f"grown up after: baby's tears {full[tears]} months, creeping fig {full[fig]}, spike moss {full[spike]}, the nerve plant {full[nerve]}; the fern and cushion moss not yet")
    m = d["auto"]["mixed"]["months"]
    expect(all(x < 0.13 for x in (b - a for a, b in zip(d["start"], m[0]))), "in the first month they hardly change")
    expect(all(b >= a for p, q in zip(m, m[1:]) for a, b in zip(p, q)), "and never shrink")
    s = d["speeds"]
    expect(all(0.75 <= x <= 1.25 for r in s for x in r) and len({x for r in s for x in r}) == 24, "no two plants, and no two jars, are equally quick")

    print("their care, by hand:")
    c = d["cases"]

    def well(c):
        return max(c["limp"]) < 0.05 and max(c["burnt"]) < 0.05 and max(c["mold"], c["yellow"]) < 0.1 and max(c["tears"], c["fig"]) <= 0.65 and not any(c["dead"])

    def day(r, i):
        return r["lost"]["death"].get(str(i), 1e9) + days[name]

    days = {"dry": 14, "sun": 3, "cold": 8, "wet": 9, "dark": 20}
    f = c["dry"]["first"]
    expect(f["limp"][0] == nerve and 5 < f["limp"][1] < 14 and c["dry"]["hours6"]["limp"][nerve] < 0.4 * c["dry"]["end"]["limp"][nerve],
           f"the lid left ajar: the nerve plant droops first, after {f['limp'][1]:.0f} days ({c['dry']['end']['limp'][nerve]:.2f}); six hours after water {c['dry']['hours6']['limp'][nerve]:.2f}")
    f = c["dry"]["lost"]["first"]["burnt"]
    expect(f[0] == fern, f"dry air: the fern browns first, after {14 + f[1]:.0f} days")
    f = c["sun"]["first"]["burnt"]
    expect(f[0] == spike and f[1] < 2 and max(c["sun"]["end"]["burnt"]) == c["sun"]["end"]["burnt"][spike] > 0.3, f"direct sun: the spike moss scorches first and most, on day {f[1]:.1f}")
    expect(c["cold"]["first"]["limp"][0] == nerve and max(c["cold"]["end"]["limp"][2:]) == 0 and c["cold"]["end"]["mold"] > 0.12, f"16 \u00b0C, lid shut: only the nerve plant droops; mold after {c['cold']['first']['mold'][1]:.0f} days")
    expect(2 < c["wet"]["first"]["mold"][1] < 8 and c["wet"]["end"]["mold"] > 0.2 and c["wet"]["worst"]["yellow"] > 0.25, f"sprayed too much, lid shut: yellow leaves, and mold after {c['wet']['first']['mold'][1]:.0f} days")
    expect(any("dark" in text for text, _ in c["dark"]["says"]) and not c["dark"]["done"]["died"], "the blinds shut for three weeks: too dark, but they live on their reserves")
    expect(c["wild"]["worst"]["tears"] > 0.9 and c["wild"]["worst"]["fig"] > 0.6, "not trimmed for half a year: baby's tears and the fig take over")
    expect(all(any(bad for _, bad in r["says"]) for r in c.values()), "each is told as trouble")
    expect(max(len(text) for r in c.values() for g in (r, r["lost"]) if g for text, _ in g["says"]) <= 44, "in at most 44 letters: it fits the panel")
    expect(all(well(r["well"]["end"]) and not r["done"]["died"] and not r["well"]["done"]["died"] for r in c.values()), "two months on Auto put every one of them right, and none is lost")
    first = {}
    for name in days:
        r = c[name]
        first[name] = min((day(r, i) for i in range(6)), default=1e9)
    expect(20 < first["dry"] < 40 and 8 < first["sun"] < 25 and 20 < first["wet"] < 60 and 30 < first["cold"] < 90 and 50 < first["dark"] < 110,
           "left alone, they die: the first in direct sun after {sun:.0f} days, dry {dry:.0f}, soaked {wet:.0f}, cold and moldy {cold:.0f}, in the dark {dark:.0f}".format(**first))
    expect(day(dict(c["dry"]), cushion) > 60, "cushion moss lives longest without water")
    expect(all(not any(r["again"]["dead"]) for r in c.values() if r["again"]), "back on Auto, young ones take the place of the dead")
    a = d["cut"]
    expect(a["tears"] == a["fig"] == max(a["burnt"]) == 0 and a["cut"][spike] > 0.6 and a["dead"][nerve] == 0 and a["grown"][nerve] == d["start"][nerve] and a["grown"][fern] == 0.9,
           "trimming: nothing out of its place, no brown leaves, those cut off grow back, a dead plant makes room for a young one")
    expect(max(abs(a - b) for k in ("cut", "burnt", "grown", "dead") for a, b in zip(d["cut"][k], d["bit"][k])) < 1e-9 and d["bit"]["tears"] < 1e-9, "trimmed bit by bit: the same")
    a, b = d["steps"]
    expect(all(abs(x - y) < 0.03 for k in ("limp", "burnt") for x, y in zip(a[k], b[k])) and abs(a["mold"] - b["mold"]) < 0.03, "six hours at once: as in small steps")
    expect(max(abs(a - b) for a, b in zip(*d["pieces"])) < 1e-6, "a month at once: the same as hour by hour")

    print("the lamp:")
    a = d["lamp"]
    on = {k: n for k, (n, _) in a["days"].items()}
    expect(on["clear"] < 2 and on["sunny"] < 2 and all(n <= 13 for n in on.values()), "Auto, blinds on Auto: hours a day it helps out: " + ", ".join(f"{k} {n:.1f}" for k, n in on.items()))
    expect(12 <= a["shut"][0] <= 14, f"Auto, blinds shut: {a['shut'][0]:.1f} hours a day (houseplants want 12 to 14)")
    expect(all(n == 0 for _, n in [*a["days"].values(), a["shut"]]), "Auto: never on at night")
    expect(a["flicker"] >= 5, "Auto: it does not go on and off as the light wavers")
    y = a["year"]
    expect(not y["lamp"]["done"]["died"] and y["lamp"]["full"][-1] > 0.9 * y["open"]["full"][-1], f"a year with the blinds shut: by the lamp {100 * y['lamp']['full'][-1]:.0f} % full, by daylight {100 * y['open']['full'][-1]:.0f} %")
    expect(y["dark"]["done"]["died"] and y["dark"]["full"][-1] < y["dark"]["full"][0] + 0.02, f"without the lamp: nothing grows ({100 * y['dark']['full'][-1]:.0f} %), and they die")
    expect(all(q >= p - 1e-9 for r in (y["open"], y["lamp"]) for p, q in zip(r["full"], r["full"][1:])) and y["open"]["full"][2] - y["open"]["full"][1] > 2 * (y["open"]["full"][12] - y["open"]["full"][11]), "the fuller the jar, the slower it fills")
    expect(abs(a["warm"][0] - a["warm"][1]) < 0.05, "it does not heat the jar")
    expect(a["told"] == [True, False] and not a["rests"], "too dark to grow: told at noon behind shut blinds, not by the lamp's light, nor at night")

    print("turned by hand:")
    s = {int(k): v for k, v in d["spin"]["speeds"].items()}
    expect(all(max(s[v]["lean"] + s[v]["fell"] + s[v]["loose"]) == 0 and s[v]["heap"] == 0 for v in (250, 600)), f"slowly ({s[250]['rim']:.1f} and {s[600]['rim']:.1f} times their weight): nothing moves")
    expect(max(range(6), key=lambda i: s[1000]["lean"][i]) == cushion and max(s[1000]["lean"][:5]) < 0.05 and s[1000]["lean"][cushion] > 0.03, f"faster ({s[1000]['rim']:.1f}): cushion moss slides first")
    expect(min(s[1700]["lean"][nerve], s[1700]["lean"][spike], s[1700]["lean"][cushion]) > 0.55 and s[1700]["lean"][tears] < 0.1, f"fast ({s[1700]['rim']:.1f}): the nerve plant, spike moss and cushion moss tip over, baby's tears holds")
    expect(min(s[2600]["lean"]) > 0.5 and max(s[2600]["fell"]) > 0.2 and s[2600]["heap"] > 0.6 and s[2600]["dirt"] > 0.4, f"flung round ({s[2600]['rim']:.1f}): all are loose, leaves have broken off, the soil lies at the glass")
    a, b, e, late = d["spin"]["frames"]
    expect(all(abs(x - y) < 0.22 for o in (b, e) for x, y in zip(a["lean"], o["lean"])), "at 30 and at 120 frames a second about the same")
    expect(max(late["lean"] + late["fell"]) == 0, "a frame that took long does no harm")
    a, b = d["spin"]["after"]["auto"], d["spin"]["after"]["left"]
    expect(not a["done"]["died"] and a["done"]["trims"] >= 1 and not a["shaken"]["tidy"] and max(a["shaken"]["loose"]) < 0.05 and well(a["end"]), "two months on Auto: all are pressed in, and have taken root again")
    expect(a["shaken"]["heap"] > 0.6 * s[2600]["heap"], "but Auto does not level the soil")
    expect(not b["done"]["died"] and max(b["shaken"]["loose"]) < 0.05 and b["worst"]["limp"] > 0.5 and b["shaken"]["lean"][4] > 0.5, "left lying on moist soil: they droop, then take root where they lie; only the fig doesn't take hold of the glass again")
    a, b = d["spin"]["after"]["dry"]
    expect(a["loose"] > 0.4 and len(a["death"]) > len(b["death"]) and min(a["death"].values()) < min([*b["death"].values(), 45]) - 3, f"on dry soil they can't: the first dies after {min(a['death'].values()):.0f} days (in a jar that wasn't turned: {min([*b['death'].values(), 45]):.0f})")
    a, b = d["spin"]["slower"]
    expect(0.3 * a < b < 0.8 * a, f"shaken every day, the fern grows by {100 * b / a:.0f} % of what it does in peace")
    a = d["stay"]
    first, day_, week, month, year, more = a["steps"]
    expect(max(abs(x) for x in a["sums"]) < 0.02, "no soil is lost and none comes")
    expect(all(x["go"] == first["go"] and x["pieces"] == first["pieces"] for x in (day_, week, month, year)), "after a day, a week, a month and a year every plant is still where it landed")
    expect(first["moved"] > day_["moved"] > month["moved"] > year["moved"] > 0.8 * first["moved"] > 0.02, "the soil settles a little, but never lies level again: it is " + ", ".join(f"{x['moved'] * CM:.2f}" for x in (first, week, month, year)) + " cm higher or lower than it was, at once, after a week, a month, a year")
    expect(all(p < q for p, q in zip(first["grown"], a["before"])) and all(p > q for p, q in zip(year["grown"], first["grown"])), "what broke off is missing at first, and grows on from there")
    expect(first["rooted"] == 0 and month["rooted"] >= 5 and year["rooted"] == sum(first["pieces"]), f"of the broken pieces {first['rooted']} have grown on at once, {month['rooted']} after a month, {year['rooted']} after a year")
    expect(len(more["go"]) == 2 and more["go"][0] == first["go"][0] and more["moved"] > year["moved"], "flung round once more: that comes on top")
    expect(a["other"] > 0.02, f"turned another way, it lands another way: the soil differs by up to {a['other'] * CM:.1f} cm")
    expect(a["kept"][0] <= 0.0003 and a["kept"][1], "saved and loaded: the same")
    many, volume, finite, pieces, letters = a["often"]
    expect(many == 30 and abs(volume) < 0.05 and finite and pieces <= 21 and letters < 30000, f"flung round 36 times: still a jar, no more than {pieces} pieces root, and it takes {letters // 1000 + 1} KB to save")
    expect(a["was"][0] > 0.6 and a["was"][1] and a["was"][2] == 1 and a["was"][3] > 0.6 and a["odd"], "a jar saved by the version before still loads; what is no jar at all does no harm")

    print("what they breathe:")
    g = {k: {round(h) % 24: (co2, o2) for h, co2, o2 in v} for k, v in d["gas"].items()}
    noon, dawn = g["old"][13][0], g["old"][6][0]
    expect(100 < noon < 300 and 700 < dawn < 3000, f"a grown jar: CO2 {noon:.0f} ppm by day, {dawn:.0f} before dawn (measured with seedlings: under 200, over 600)")
    expect(g["young"][6][0] > 2000, f"fresh soil breathes more, and there are few leaves: up to {g['young'][6][0]:.0f} ppm")
    expect(all(20.4 < o2 < 21.1 for v in g.values() for _, o2 in v.values()), "the oxygen hardly changes")
    expect(max(abs(co2 - 500) for co2, _ in list(g["ajar"].values())[3:]) < 260, "lid ajar: near the room's 500 ppm")

    print("what comes in through the lid:")
    a = d["spores"]
    expect(a[1] > 2 * a[0] and a[2] < 1.4 * a[0], "spores: more with the lid open, and with it shut they settle")
    n = d["gnats"]
    expect(max(n["shut"]) > 10 and n["shut"][13] < 6, f"two gnats in a wet, shut jar: {n['shut'][13]:.0f} after two weeks, {max(n['shut']):.0f} at the most")
    expect(n["dry"][-1] == 0 and max(n["dry"][10:]) < 1, "in dry soil: soon gone")
    expect(max(n["auto"]) < 4 and n["auto"][-1] == 0, "on Auto: they never become many")
    gone = next((i + 1 for i, x in enumerate(n["many"]) if x == 0), 1e9)
    expect(20 < gone < 60, f"put on Auto when there are many: gone after {gone} days")
    expect(n["came"]["shut"] == 0 and 5 <= n["came"]["ajar"] <= 16 and n["came"]["most"] < 4, f"none get into a shut jar; with the lid ajar for two weeks they came into {n['came']['ajar']} of 20; on Auto, two years: never more than {n['came']['most']:.0f}")

    run = subprocess.run([node, "-e", WORDS, os.path.join(WEB, "jar"), given], capture_output=True, text=True, encoding="utf-8")
    if run.returncode != 0:
        expect(False, "node ran web/jar/words.js: " + run.stderr.strip()[-300:])
        print("SOME FAILED")
        return 1
    d = words = json.loads(run.stdout)
    print("its card, on Auto:")
    for kind, log in d["auto"].items():
        titles = [m["title"] for m in log]
        bad = [m["title"] for m in log if m["kind"] == "trouble"]
        missing = [t for t in d["facts"] + ["Fog on the glass", "The glass clears", "Time for fresh air", "The blinds close for the night"] if t not in titles]
        short = [m["title"] for m in log[:-1] if m["for"] < 2.5]
        expect(not bad and not missing and not short and log[0]["title"] == "Six plants in a jar" and all(a != b for a, b in zip(titles, titles[1:])),
               f"{kind}: {len(log)} messages, no trouble, all told" + "".join(f"; {name}: {x[:3]}" for name, x in (("trouble", bad), ("missing", missing), ("too short", short)) if x))
    print("its card, by hand:")
    c = d["hand"]

    def when(log, title, kind=None):
        return next((m["at"] for m in log if m["title"] == title and kind in (None, m["kind"])), 1e9)

    a = c["acts"]
    expect([when(a, t, "action") for t in ("The lid is ajar", "The lid is shut", "A little extra water")] == [10, 20, 30], "what you do is told at once")
    a = c["lamp"]
    expect(when(a, "The lamp is on", "action") == 10 and when(a, "The lamp is off", "action") == 20, "the lamp switched on and off: told at once")
    expect(sum(m["title"] == "Auto turns on the lamp" for m in c["helped"]) == 1, "the blinds shut by hand: it says that Auto turns on the lamp, once")
    expect(d["days"] == ["1", "1", "1", "2", "137", "1,234"], "its days: the first is Day 1, then " + ", ".join(d["days"][3:]))
    dry = c["dry"]
    thirsty = when(dry, "The nerve plant is thirsty", "trouble")
    expect(thirsty < 40 and next(m for m in dry if m["at"] == thirsty)["note"].startswith("Mist the jar"), f"dry soil: the nerve plant is thirsty (after {thirsty:.0f} s), and what to do")
    expect(when(dry, "That was needed", "action") == 150 and when(dry, "The nerve plant is picking up", "better") < 185, "misted: that was needed; it picks up")
    expect(c["auto"][0]["note"].startswith("Auto is misting") or any("Auto is misting" in m.get("note2", "") for m in c["auto"][:2]), "put back on Auto: it says that Auto is on it")
    expect(when(c["sun"], "Direct sun on the jar") < when(c["sun"], "Spike moss is scorched", "trouble") < 1e9, "the blinds open to the sun: first a warning, then the scorched spike moss")
    expect(when(c["wild"], "Baby\u2019s tears is taking over", "trouble") < 60 and when(c["wild"], "Trimmed", "action") == 200 and c["wild"][-1]["kind"] != "trouble", "baby's tears takes over; trimmed, all is well")
    expect(480 < when(c["wet"], "White mold", "trouble") < 1680 <= when(c["wet"], "The mold is drying up", "better") < 1700, "too wet: mold; with the lid open it dries up")
    a = c["dead"]
    expect(when(a, "The nerve plant has died", "trouble") < 20 and 40 <= when(a, "A young one is planted") < 44, "one has died; trimmed, a young one stands there")
    a = c["spin"]
    expect(5 <= when(a, "Gently", "event") < 10 and when(a, "That was too fast", "action") == 30 and any(m["title"].endswith("has come loose") and m["kind"] == "trouble" and m["at"] < 45 for m in a) and when(a, "Pressed in again", "action") == 70 and a[-1]["kind"] in ("better", "action", "fact"),
           "turned fast: a warning; flung round: told at once, then what came loose; trimmed: pressed in again")
    a = c["shaken"]
    expect(when(a, "Not level yet", "action") == 20 and when(a, "Shaken level", "action") == 40 and d["lies"] == ["Level", "Level", "Rough", "Hilly"], "shaken: told at once, and whether the soil is level yet")
    a = next((m for m in c["gnats"] if m["title"] == "Fungus gnats"), None)
    expect(a and a["at"] < 20 and a["note"].startswith("Don") and when(c["gone"], "The gnats are gone") < 60, "many gnats: told, with what to do; and when the last one is gone")
    print("its card, while many days go by:")
    p = d["passes"]
    for name, first, last in (("lapse365", "A year in a minute", "A year later"), ("skip30.42", None, "A month later"), ("away45", "While you were away", "While you were away"), ("away200", "While you were away", "While you were away")):
        log = p[name]
        ends = [m for m in log if m["key"] == "passed"]
        during = [m["title"] for m in log if 10 <= m["at"] < 62]
        expect(len(ends) == 1 and ends[0]["title"] == last and (first is None or first in during), f"{name}: {ends and ends[0]['text']} {ends and ends[0]['note']}")
    a = [m["title"] for m in p["lapse365"]]
    expect(all(t in a for t in ("The gaps are closing", "Nearly full", "Creeping fig climbs", "Baby\u2019s tears is quick")) and not any(t in a for t in ("Fog on the glass", "Time for fresh air", "The blinds close for the night", "Auto turns on the lamp")), "the year tells of the plants' growth, not of its days and nights")
    expect("died" in next(m for m in p["away200"] if m["key"] == "passed")["text"], "away for long without the Autos: it tells who died")
    d["texts"] += [[m["title"], m["text"], m["note"]] for log in p.values() for m in log]
    expect(all(len(brief) <= 11 for _, brief in d["ages"]), "its age: " + "; ".join(x for x, _ in d["ages"]))
    own = {"gone", "wild", "wild0", "wild3", "wild4"}   # (only on a label: nothing is the matter)
    expect(own < set(d["now"]) and (set(d["now"]) - own) | {"mold", "drying", "both", "litter", "over"} == set(d["trouble"]), "every trouble has its words, on the card and on the plant's label")
    longest = [max(d["texts"], key=lambda t: len(t[i])) for i in range(3)]
    expect(len(longest[0][0]) <= 34 and len(longest[1][1]) <= 150 and len(longest[2][2]) <= 70, "short enough: " + ", ".join(str(len(longest[i][i])) for i in range(3)) + " letters at most")

    # five parts of the plants' own script, a year in every container (in three), and years without a trim (in three), side by side
    folder, start = os.path.join(WEB, "jar"), lambda *args: subprocess.Popen([node, "-e", *args], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8")
    runs = [start(PLANTS, folder, os.path.join(WEB, "shared", "random.js"), str(part)) for part in range(5)] + [start(VESSELS, folder, given, str(part)) for part in range(3)] + [start(OVER, folder, given, os.path.join(WEB, "shared", "random.js"), str(part)) for part in range(5)]
    said = [run.communicate() for run in runs]
    for run, (_, error) in zip(runs, said):
        if run.returncode != 0:
            expect(False, "node ran web/jar/plants.js and vessels.js: " + error.strip()[-300:])
            print("SOME FAILED")
            return 1
    parts = [json.loads(text) for text, _ in said]
    over, dry = parts[-5:-2], parts[-2:]
    del parts[-5:]
    years, d = [parts.pop() for _ in range(3)], {}
    v = {**years[0], **years[1], **years[2], "out": {kind: r for year in years for kind, r in year["out"].items()}}
    for part in parts:
        d.update({**part, "jars": d.get("jars", []) + part["jars"]})
    for jar in d["jars"]:
        plants = [(name, m) for name, m in zip(d["names"], jar["models"]) if name != "roots"]
        print(f"jar {jar['seed']}, {'a phone' if jar['small'] else 'a computer'}: {sum(m['n'] for _, m in plants)} leaves")
        worst = {key: f(plants, key=lambda x: x[1][key]) for key, f in (("n", min), ("out", max), ("low", min))}
        expect(len(plants) == 8 and worst["n"][1]["n"] >= 100, f"all six, and what overgrows (fewest leaves: {worst['n'][0]}, {worst['n'][1]['n']})")
        expect(all(m["odd"] == 0 for m in jar["models"]), "every number is a number")
        expect(all(m["there"][0] == 0 and m["there"][-1] == m["n"] for _, m in plants), "bare soil at first, every leaf there in a full jar")
        expect(all(a < b or a == m["n"] for _, m in plants for a, b in zip(m["there"], m["there"][1:])), "more with every step of growth")
        expect(worst["out"][1]["out"] < 0.010, f"inside the glass, hanging or not (nearest: {worst['out'][0]}, {worst['out'][1]['out']:.3f}; the glass is 0.020 thick)")
        expect(worst["low"][1]["low"] > -0.035, f"on the soil (deepest: {worst['low'][0]}, {worst['low'][1]['low']:.3f})")
        expect(all(m["high"][6] < m["high"][5] - 0.004 for name, m in plants if name in ("fern", "nerve", "tears")), "thirsty, the fern, the nerve plant and baby's tears hang lower")
        expect(all(0.1 * m["n"] < m["cut"] < 0.75 * m["n"] and m["old"] == 0 for _, m in plants), "trimmed by half, a part of each is left, and none of the leaves that turn first")
        expect(jar["mold"][0] == 0 < jar["mold"][1] < jar["mold"][2] and jar["moldLow"] > -0.03 and jar["moldOut"] < 0, "mold: none at first, then more and more, on the soil")
        expect(jar["hash"] == jar["again"], "the same seed: the same jar")
        t = jar["turned"]
        gently, flung, again = t["turns"]
        same = lambda pairs, most=0.02: all(a < 0.002 and b < 0.006 and c < most for a, b, c in pairs)  # noqa: E731
        print("  turned by hand:")
        expect(all(x["odd"] == 0 and x["out"] < 0.012 and x["low"] > -0.035 for x in t["turns"]), f"what tipped over and what broke off stays inside the glass ({max(x['out'] for x in t['turns']):.3f}) and on the soil ({min(x['low'] for x in t['turns']):.3f})")
        expect(sum(gently["fallen"]) == 0 and min(flung["fallen"]) > 20, f"turned fast, nothing breaks off; flung round, {sum(flung['fallen'])} leaves lie on the soil")
        expect(all(same(x["land"]) and same(x["built"]) and same(x["back"]) for x in t["turns"]), "it lands, and is built anew: every leaf stays where it was, none goes, none comes")
        expect(all(c > b + 0.002 for b, c in zip(flung["high"][1], flung["high"][2])) and flung["high"][2][0] < 0.8 * flung["high"][0][0], "weeks later they stand higher (the fern's leaves: " + ", ".join(f"{x[0] * CM:.1f}" for x in flung["high"]) + " cm before, fallen, later), but not as before")
        expect(all(then[0] < 0.6 and then[1] < 0.6 and later[0] == then[0] and later[1] > 0.99 for then, later in t["bent"]), "a fallen stem turns up at its tip and stays bent at its foot")
        expect(all(n - s == p for s, n, p in zip(t["stood"], t["stand"], t["pieces"])) and sum(t["pieces"]) >= 6, f"{sum(t['pieces'])} broken pieces have become plants where they fell")
        expect(min(t["others"]) > 0.9, f"full grown, it is another jar than one that was never turned: {100 * min(t['others']):.0f} of 100 leaves are elsewhere")
        expect(same(t["saved"]), "saved and loaded: the same")
        expect(t["fresh"] == jar["hash"], "planted anew: as if it had never been turned")
    expect(len({jar["hash"] for jar in d["jars"]}) == len(d["jars"]) and len({str(jar["plan"]) for jar in d["jars"]}) == 4, "another seed: another jar, planted another way (and the same way on a phone)")
    print("the containers:")
    for r in d["vessels"]:
        expect(all(r["rim"]) and r["foot"] < 0.001 and r["wide"] <= 1e-9, f"{r['kind']}: the jar's own foot, up to over the highest soil, and it only draws in above it")
        expect(r["odd"] == 0 and r["all"] and r["out"] < 0.010 and r["near"] > 0, f"  all six inside the glass (nearest {r['out']:.3f}) and not over its rim ({r['near'] * CM:.1f} cm to spare)")
    expect(d["vessels"][0]["kind"] == "jar" and d["vessels"][0]["same"], "the jar's plants are what they were")
    for r in d["tanks"]:
        expect(r["odd"] == 0 and r["there"] and r["helpers"] and r["out"] < 0.015 and r["near"] > 0, f"{r['kind']}: all six inside its flat glass (nearest {r['out']:.3f}; it is 0.020 thick), under its top ({r['near'] * CM:.1f} cm to spare), and one grows {r['corner'] * CM:.1f} cm from a corner")
        expect(r["thin"] > 0.04 and r["free"] > 0.35 and (not r["door"] or r["lip"] < r["door"]), f"  soil covers the pebbles everywhere (at its thinnest {r['thin'] * CM:.1f} cm deep)" + (f" and stays under the door ({(r['door'] - r['lip']) * CM:.1f} cm at least)" if r["door"] else ""))
        expect(r["hashes"] == 6 and r["again"] and r["spray"], "  another seed: another tank; however it is turned, spray and scissors go in where it is open")
    for r in d["houses"]:
        many = r["kind"] == "geometric"
        expect(r["odd"] == 0 and r["there"] and r["helpers"] and r["out"] < 0.014 and r["near"] > 0, f"{r['kind']}: all six inside its panes, those that lean, too (nearest {r['out']:.3f}; they are 0.014 thick), {r['near'] * CM:.1f} cm under its top" + (f"; only the string of pearls hangs out ({r['hangs']} places), over the edge of the open side" if many else ""))
        expect((r["hangs"] > 100 and r["low"] > 0) if many else r["hangs"] == 0, "  and it ends above the table" if many else "  nothing hangs out")
        expect(r["thin"] > 0.04 and r["brim"] > 0.02, f"  soil covers the pebbles everywhere (at its thinnest {r['thin'] * CM:.1f} cm deep), and stays under {'the open side' if many else 'the roof'} ({r['brim'] * CM:.1f} cm at least)")
        expect(r["hashes"] == 6 and r["again"] and r["way"] and r["cut"], "  another seed: another one; " + ("the can pours in through the open side" if many else "spray and scissors go in through the part of the roof that opens"))
    expect(not d["after"], "one after another, none leaves anything of its shape behind" + str(d["after"][:3] or ""))
    expect(d["stored"] == ["jar", "jar", "jar", "bottle", "jar", "jar", "jar", "jar"], "stored before there were others, or not to be read: the jar")
    print("nobody trims:")
    six = d["order"] if "order" in d else ["fern", "nerve", "spike", "tears", "fig", "cushion"]
    fern, tears, fig, cushion = (six.index(x) for x in ("fern", "tears", "fig", "cushion"))
    for r in over:
        tidy, left, cut = r["tidy"], r["left"], r["trimmed"]
        expect(not tidy["more"] and not tidy["died"] and not tidy["bad"] and max(tidy["full"]) < 0.65 and max(max(x) for x in tidy["thin"]) < 0.05,
               f"{r['kind']}, eight years on Auto: nothing leaves its place, none gets too little light, and it stays {100 * min(tidy['full'][2:]):.0f} to {100 * max(tidy['full'][2:]):.0f} % full")
        full = left["full"]
        expect(all(a < b + 0.03 for a, b in zip(full, full[1:])) and full[2] < 0.8 and full[4] > 0.85 and 0.9 < full[8] <= 1, "  without a trim: " + ", ".join(f"{100 * x:.0f}" for x in full) + " % full, year by year")
        expect(all(left["wild"][7][k] - left["wild"][4][k] > 0.8 for k in (fern, tears, fig)), "  and what grows goes on growing in its last years")
        expect(left["thin"][3][cushion] > 0.9 and left["dead"][cushion] and left["gone"][cushion] > 0.9 and not any(left["dead"][k] for k in (fern, tears, fig)), "  the low cushion moss goes first, for want of light, and rots away; the fern, the baby's tears and the fig live")
        expect("over" in left["told"] and all(m <= 24 for m, what, *_ in left["bad"] if what != "dead") and sum(what == "dead" for _, what, *_ in left["bad"]) <= 6, "  it is told that it is overgrown, and that one has died, and after some months nobody is asked to do anything about it")
        expect(cut["tame"] and max(cut["wild"]) == 0 and not any(cut["dead"]) and cut["full"] < 0.65 and cut["same"] < 1e-6 and r["pieces"] < 0.01, f"  trimmed after eight years: tidy again, {100 * cut['full']:.0f} % full, with a young one for each that died")
    wild = [q for r in over for q in r["plants"]]
    expect(len(wild) == 16 and all(q["same"] and q["names"][7:] == ["more tears", "more fig", "more fern"] for q in wild), "the plants for it: in all eight damp containers, the same six below and three that go on")
    expect(all(q["odd"] == q["beyond"] == q["under"] == 0 for q in wild), "in eight years no leaf of theirs is outside the glass, nor in the soil")
    expect(all(a[1] > 0 and a[2] == 0 for q in wild for a in q["many"][:2]) and all(min(a[1:]) > 900 for q in wild for a in q["many"][4:]), "a few shoots at first; from the third year on more than 900 leaves of the fig, and of the fern")
    week, year = max(max(q["week"]) for q in wild), min(min(q["fresh"]) for q in wild)
    expect(week < 0.03 and year > 0.15, f"a week changes hardly a leaf (at most {100 * week:.0f} in 100), a year at least {100 * year:.0f}: old shoots go, new ones come")
    jade, echeveria, stonecrop, pearls = 0, 1, 3, 4
    for r in dry:
        tidy, left, cut, full = r["tidy"], r["left"], r["trimmed"], r["left"]["full"]
        expect(not tidy["more"] and not tidy["died"] and not tidy["bad"] and max(tidy["full"]) < 0.65 and max(max(x) for x in tidy["thin"]) < 0.05,
               f"{r['kind']}, eight years on Auto: nothing leaves its place, none gets too little light, and it stays {100 * min(tidy['full'][2:]):.0f} to {100 * max(tidy['full'][2:]):.0f} % full")
        expect(all(a < b + 0.05 for a, b in zip(full, full[1:])) and full[2] < 0.65 and full[4] > 0.8 and 0.9 < full[8] <= 1, "  without a trim: " + ", ".join(f"{100 * x:.0f}" for x in full) + " % full, year by year")
        expect(all(left["wild"][7][k] - left["wild"][4][k] > 0.8 for k in (jade, stonecrop, pearls)), "  and what grows goes on growing in its last years")
        expect(left["thin"][3][echeveria] > 0.6 and left["dead"][echeveria] and left["gone"][echeveria] > 0.9 and not any(left["dead"][k] for k in (jade, stonecrop, pearls)), "  the echeverias go first, for want of light, and wither away; the jade plant, the stonecrop and the pearls live")
        expect("over" in left["told"] and all(m <= 24 for m, what, *_ in left["bad"] if what != "dead") and sum(what == "dead" for _, what, *_ in left["bad"]) <= 6, "  it is told that it is overgrown, and that one has died, and after some months nobody is asked to do anything about it")
        expect(cut["tame"] and max(cut["wild"]) == 0 and not any(cut["dead"]) and cut["full"] < 0.65 and cut["same"] < 1e-6 and r["pieces"] < 0.01, f"  trimmed after eight years: tidy again, {100 * cut['full']:.0f} % full, with young ones for those that died")
    loose = [q for r in dry for q in r["strings"]]
    expect(len(loose) == 4 and all(q["same"] and q["tame"] == 0 and q["names"][7:9] == ["more tears", "more fig"] for q in loose), "the plants for it: the same six below, and two that go on")
    expect(all(q["odd"] == q["under"] == q["sunk"] == 0 and q["far"] < 1.32 for q in loose), f"in eight years no leaf of theirs is under the table or in the soil, and none gets further than {max(q['far'] for q in loose) * CM:.0f} cm from the middle: before the lamp's foot and the scissors")
    expect(all(q["touch"] < 0.02 * q["leaves"] for q in loose), f"at most {max(100 * q['touch'] / q['leaves'] for q in loose):.1f} in 100 touch the glass, where they go over the rim")
    expect(all(max(q["many"][0]) < 700 and min(min(a) for a in q["many"][4:]) > 1000 and min(a[1] for a in q["lie"][4:]) > 150 and min(a[0] for a in q["out"][4:]) > 60 for q in loose), "a few shoots at first; from the third year on more than 1,000 of each even on a phone, stonecrop over the rim, and pearls on the table")
    expect(min(min(q["fresh"]) for q in loose) > 0.15, f"from one year to the next, at least {100 * min(min(q['fresh']) for q in loose):.0f} in 100 are other ones: old shoots go, new ones come")
    for kind, r in v["out"].items():
        rows, size = list(r.values()), v["roomy"].get(kind)
        if kind not in ("old", "bowl", "geometric"):
            expect(all(x["died"] == 0 and x["mold"] < 0.1 and x["limp"] < 0.05 and x["soil"][0] > v["dry"] - 1 and x["full"] > 0.75 for x in rows),
                   f"{kind} ({size['size']:.2f} of the jar's air, {size['mouth']:.2f} of its mouth), a year on Auto in {len(rows)} weathers: none died; soil never under {min(x['soil'][0] for x in rows):.0f} %, misted {min(x['mists'] for x in rows)} to {max(x['mists'] for x in rows)} times")
    expect(v["out"]["old"] == v["out"]["jar"] and v["roomy"]["jar"] == {"size": 1, "mouth": 1}, "the jar's air is what it was")
    wet, big = v["out"]["bottle"]["clear"], v["out"]["jar"]["clear"]
    expect(wet["soil"][0] > big["soil"][0] + 3 and wet["mists"] < big["mists"] and wet["co2"][1] > 1.5 * big["co2"][1], f"a bottle's narrow mouth: it stays damper, and more CO2 gathers in it ({wet['co2'][1]:.0f} ppm at most; the jar {big['co2'][1]:.0f})")
    a = d["often"]
    expect(a[-1][0] < 0.2 * a[0][0] and a[-1][1] < 0.03, f"flung round six times, {a[-1][0]} of {a[0][0]} leaves of baby's tears are left, and none floats: the highest is {a[-1][1] * CM:.1f} cm over the soil (before: {a[0][1] * CM:.1f} cm)")
    print("the open bowl:")
    bowls = d["bowls"]
    expect(all(b["odd"] == b["moved"] == 0 and b["hash"] == b["again"] for b in bowls) and len({b["hash"] for b in bowls}) == len(bowls), "every number is a number; the same seed the same bowl, another seed another one")
    more = [b / a for w in bowls for t in w["there"][:6] for a, b in zip(t[1:], t[2:])]
    expect(all(t[0] == 0 for w in bowls for t in w["there"][:6]) and min(more) > 1.02, f"bare soil at first, and none of the six stops growing before it is full grown (each step at least {100 * (min(more) - 1):.0f} % more leaf)")
    expect(all(o < 0.012 for b in bowls for i, o in enumerate(b["out"]) if i not in (4, 8, 6)) and all(b["over"] > 50 for b in bowls), f"all stay inside the glass (nearest {max(o for b in bowls for i, o in enumerate(b['out']) if i not in (4, 8, 6)):.3f}), only the string of pearls hangs over its rim")
    expect(all(b["low"][i] > -0.04 for b in bowls for i in (0, 1, 2, 3)) and not any(b.get("under") for b in bowls) and max(b["high"] for b in bowls) < 1.35, f"on the soil, and nothing hangs through the table; the highest stands {max(b['high'] for b in bowls) * CM:.0f} cm high")
    expect(all(b["brim"] > 0.03 and b["thin"] > 0.05 for b in bowls), f"its soil covers the pebbles and stays under its rim ({min(b['brim'] for b in bowls) * CM:.1f} cm at least)")
    expect(all(x[0] < 0.002 and x[1] < 0.012 and x[2] < 0.05 for b in bowls for k in ("land", "built", "saved") for x in b[k]) and all(max(b["lean"][:3]) > 0.5 and sum(b["fallen"]) > 10 for b in bowls), f"flung round, they tip over and up to {max(sum(b['fallen']) for b in bowls)} leaves break off; landed, built anew and loaded, every leaf stays where it was, to a few millimeters")
    expect(max(b["torn"] for b in bowls) < 0.15, f"  no stem is stretched (the longest piece: {max(b['torn'] for b in bowls) * CM:.1f} cm)")
    rows = v["out"]["bowl"]
    expect(all(x["died"] == 0 and x["mold"] == 0 and x["fog"] == 0 and x["limp"] < 0.05 and x["soil"][0] > v["pours"]["dry"] - 1 and x["soil"][1] < 46 and x["came"] <= 4 for x in rows.values()), f"a year on Auto in {len(rows)} weathers: none died, no mold, no fog; soil {min(x['soil'][0] for x in rows.values()):.0f} to {max(x['soil'][1] for x in rows.values()):.0f} %")
    expect(v["out"]["geometric"] == rows and v["roomy"]["geometric"] == v["roomy"]["bowl"], "  the many-sided vessel, open at one side: the same")
    apart = [365 / x["poured"] for x in rows.values()]
    expect(13 < min(apart) and max(apart) < 28, f"  watered every {min(apart):.0f} to {max(apart):.0f} days (indoors, succulents want it every two to three weeks)")
    expect(all(490 < c < 510 for x in rows.values() for c in x["co2"]), "  the room's own air: 500 ppm of CO2, day and night")
    expect(all(x["grown"][4] > 0.9 and x["grown"][3] > 0.75 and max(x["grown"][0], x["grown"][5]) < 0.66 for x in rows.values()), "  the pearls and stonecrop are quick, the jade plant and the cactus slow")
    h = v["hand"]
    expect(h["dry"]["first"][0] >= 14 and h["dry"]["first"][1:] == ["dry", 4] and h["dry"]["dies"][0] > 60, f"never watered: the pearls wrinkle first, after {h['dry']['first'][0]} days; the first dies after {h['dry']['dies'][0]}")
    expect(h["daily"]["first"][1] == "yellow" and h["daily"]["dies"][0] < 45 < h["dry"]["dies"][0], f"watered every day: yellow leaves after {h['daily']['first'][0]} days, and the first dies after {h['daily']['dies'][0]}: sooner than without any")
    expect(h["sun"]["first"][2] == 2 and sorted(range(6), key=lambda i: -h["sun"]["burnt"][i])[:2] in ([2, 4], [4, 2]) and h["sun"]["burnt"][5] == 0 or h["sun"]["burnt"][5] < 0.2, "blinds flat to the sun: the zebra plant burns first, then the pearls, the cactus hardly")
    expect(h["dark"]["first"][1] == "dark" and h["dark"]["dies"][0] > 75 and h["cool"]["first"] is None, f"in the dark they live on their reserves, for {h['dark']['dies'][0]} days; 16 \u00b0C is no trouble")
    expect(all(h[k]["well"] == [0, None] for k in ("dry", "daily", "sun", "dark")), "three months on Auto put every one of these right")
    c = words["bowl"]
    expect(all(c["same"]), "its card has words for everything the jar's has")
    for kind, log in c["auto"].items():
        titles = [m["title"] for m in log]
        bad, missing = [m["title"] for m in log if m["kind"] == "trouble"], [t for t in c["facts"] + ["The blinds close for the night", "Auto waters the bowl"] if t not in titles]
        expect(log[0]["title"] == "Six plants in a bowl" and not bad and not missing, f"  {kind}: {len(log)} messages, no trouble, all told" + "".join(f"; {name}: {x[:3]}" for name, x in (("trouble", bad), ("missing", missing)) if x))
    expect([when(c["hand"][k], t, "action") for k, t in (("needed", "That was needed"), ("extra", "It could have waited"), ("much", "That is a lot of water"))] == [10, 10, 10], "watered by hand: whether it was needed, could have waited or was too much")
    expect(any(m["title"] == "String of pearls is thirsty" and m["note"].startswith("Press Water") for m in c["hand"]["dry"]) and any(m["title"] == "Yellow, soft leaves" and m["note"].startswith("Don") for m in c["hand"]["wet"]), "dry and soaked soil are told, with what to do")
    expect(any(m["title"] == "The pearls are quick" for m in c["lapse"]) and next(m for m in c["lapse"] if m["key"] == "passed")["text"].startswith("Auto watered it") and 13 <= int(re.search(r"watered it (\d+) times", next(m for m in c["lapse"] if m["key"] == "passed")["text"])[1]) <= 28, "a year at once: it tells how these six grow, and how often it was watered")
    said_ = [" ".join(t) for t in c["texts"]] + [" ".join((m["title"], m["text"], m["note"])) for log in [*c["auto"].values(), *c["hand"].values(), c["lapse"]] for m in log]
    wrong = [t for t in said_ if re.search(r"\bjar|\bmist|\blid\b|undefined|\bfern\b|moss", t, re.I)]
    longest = [max(len(t[i]) for t in c["texts"]) for i in range(3)]
    expect(not wrong and longest[0] <= 34 and longest[1] <= 150 and longest[2] <= 70, f"it never speaks of a jar, a lid or a spray, and is short enough ({longest})" + "".join("; " + t[:80] for t in [*wrong[:2], *(t[0] for t in c["texts"] if len(t[0]) > 34)]))
    print("the tanks:")
    kinds = {"aquarium": ("tank", "Six plants in a fish tank", "The lid is pushed back", "The lid is shut", ""), "tank": ("tank", "Six plants behind a door", "The door is open", "The door is shut", r"|\blid\b"),
             "case": ("case", "Six plants in a Wardian case", "The roof is open", "The roof is shut", r"|\blid\b|\btank"), "greenhouse": ("greenhouse", "Six plants in a greenhouse", "The vent is open", "The vent is shut", r"|\blid\b|\btank")}
    for kind, (what, says, opened, shut, never) in kinds.items():
        t, rows, size = words["tanks"][kind], list(v["out"][kind].values()), v["roomy"][kind]
        few, most = {"case": (15, 200), "greenhouse": (5, 20)}.get(kind, (5, 40))
        expect(all(few < 365 / x["mists"] < most for x in rows), f"{kind}: it loses more water than the jar: sprayed {min(x['mists'] for x in rows)} to {max(x['mists'] for x in rows)} times a year (the jar {min(x['mists'] for x in v['out']['jar'].values())} to {max(x['mists'] for x in v['out']['jar'].values())})")
        for weather, log in t["auto"].items():
            titles = [m["title"] for m in log]
            bad, missing = [m["title"] for m in log if m["kind"] == "trouble"], [f for f in t["facts"] if f not in titles]
            expect(log[0]["title"] == says and not bad and not missing and ("Time for fresh air" in titles) == ("vent" not in size), f"  {weather}: {len(log)} messages, no trouble, all told" + (", aired once a week" if "vent" not in size else ", never aired: its vents do that") + "".join(f"; {name}: {x[:3]}" for name, x in (("trouble", bad), ("missing", missing)) if x))
        expect([when(t["acts"], x, "action") for x in (opened, shut, "A little extra water")] == [10, 20, 30], "  opened, shut and sprayed by hand: told at once")
        expect(t["numbers"] and any(m["title"] == "Fungus gnats" for m in t["gnats"]) and any(m["title"] == f"The {what} is getting hot" for m in t["hot"]) and any(m["title"] == f"Auto mists the {what}" for m in t["dry"]) and next(m for m in t["lapse"] if m["key"] == "passed")["note"].startswith(f"The {what} is 1 year"), "  gnats, heat, dry soil and a year at once are told in its own words")
        said_ = [" ".join(x) for x in t["texts"]] + [" ".join((m["title"], m["text"], m["note"])) for log in [*t["auto"].values(), t["acts"], t["gnats"], t["hot"], t["dry"], t["lapse"]] for m in log]
        wrong = [x for x in said_ if re.search(r"\bjars?\b|undefined|\bShake|Press Soil" + never, x)]
        longest = [max(len(x[i]) for x in t["texts"]) for i in range(3)]
        expect(not wrong and longest[0] <= 34 and longest[1] <= 150 and longest[2] <= 70, f"  it never speaks of a jar{' or a lid' if never else ''}, and is short enough ({longest})" + "".join("; " + x[:110] for x in wrong[:3]))
    c = words["many"]
    for weather, log in c["auto"].items():
        titles = [m["title"] for m in log]
        bad, missing = [m["title"] for m in log if m["kind"] == "trouble"], [t for t in c["facts"] + ["Auto waters the terrarium"] if t not in titles]
        expect(log[0]["title"] == "Six plants behind eleven panes" and not bad and not missing, f"the many-sided one, {weather}: {len(log)} messages, no trouble, all told" + "".join(f"; {name}: {x[:3]}" for name, x in (("trouble", bad), ("missing", missing)) if x))
    said_ = [" ".join(x) for x in c["texts"]] + [" ".join((m["title"], m["text"], m["note"])) for log in [*c["auto"].values(), c["acts"], c["lapse"]] for m in log]
    wrong = [x for x in said_ if re.search(r"\bjars?\b|\bbowl|\bmist|\blid\b|\brim\b|undefined|\bfern\b|moss|\bShake|Press Soil", x)]
    longest = [max(len(x[i]) for x in c["texts"]) for i in range(3)]
    expect(not wrong and longest[0] <= 34 and longest[1] <= 150 and longest[2] <= 70 and when(c["acts"], "It could have waited", "action") == 10, f"  it never speaks of a jar, a bowl, a lid or a spray, and is short enough ({longest})" + "".join("; " + x[:110] for x in wrong[:3]))
    print("shaken:")
    s = d["shaken"]
    level = s["fresh"] + s["flung"]
    cm = lambda rows, at: f"{min(r['rough'][at] for r in rows):.1f} to {max(r['rough'][at] for r in rows):.1f}"  # noqa: E731
    expect(all(r["now"] < 0.4 and r["now"] > 0.02 for r in level), f"ten seconds level the soil of a new jar ({cm(s['fresh'], 0)} cm off before) and of one that was flung round ({cm(s['flung'], 0)}): {min(r['now'] for r in level):.2f} to {max(r['now'] for r in level):.2f} cm are left")
    expect(all(b < a for r in level for a, b in zip(r["rough"][1:9], r["rough"][2:10]) if a > 0.3) and 0.4 < s["short"]["now"] < 0.7 * s["short"]["rough"][0], f"the longer the flatter; one short press does only a part of it ({s['short']['rough'][0]:.1f} to {s['short']['now']:.1f} cm)")
    expect(all(abs(r["lost"]) * CM / 1089 < 0.002 and r["low"] > 0 for r in level), "none of it is lost, and the pebbles stay covered")
    expect(all(r["lean"] < 1e-9 and r["broke"] for r in level) and max(r["loose"] for r in s["fresh"]) < 0.25, "no plant leans more or loses a leaf, and a calm jar's roots hardly come loose")
    expect(all(r["events"] == 0 and r["landed"] and not r["again"] and r["kept"] < 0.02 for r in s["flung"]) and all(a < 0.002 and b < 0.006 and c < 0.02 for r in s["flung"] for a, b, c in r["built"]), "what fell stays where it is, and is built anew without a jump")
    expect(all(r["first"] * CM < 0.1 and r["rest"] == 0 and r["jerk"] * CM < 80 for r in level), f"it starts and stops without a jerk (at most {max(r['jerk'] for r in level) * CM:.0f} cm a second)")
    expect(max(s["off"]) * CM < 0.25, f"at 12, 30 and 120 frames a second: the same, to {max(s['off']) * CM * 10:.1f} mm")
    expect(all(r["saved"] < 0.001 for r in level) and all(r["mixed"] >= 0 for r in level) and not s["none"], "saved and loaded: the same; what was mixed stays mixed")
    read = lambda name: open(os.path.join(WEB, *name.split("/")), encoding="utf-8").read()  # noqa: E731
    glass = read("jar/glass.js")
    shader = glass[glass.index("const JAR_GLASS_F"):glass.index("const JAR_TINT_F")]
    expect("vO = vP - vec3(modelMatrix[3].x, 0., modelMatrix[3].z)" in glass and "length(vO.xz)" in shader and "vP.xz" not in shader and "room_(h + vP - vO" in shader, "its glass goes with it: the edges are worked out from the jar's middle")
    print("behind the loading screen:")
    template, css, place, main_js, light, picture = read("template.html"), read("jar/jar.css"), read("jar/place.js"), read("jar/main.js"), read("jar/light.js"), read("jar/picture.js")
    page = build_web.with_markup(template)
    expect("ready: () => jarIsReady()" in place and "(jar.even >= 6 && jar.glow.known || jar.drawn - jar.began > 1500)" in main_js, "it is ready once six pictures were quick, one after another, or after 1.5 s: a slow card never is")
    expect("if (now - jar.last < JAR_SOONEST || jar.drawing) return;" in main_js and "if (!seen) { jar.drawing = true; jar.picture.inTime().then(" in main_js and "if (!quick) pace.slips++" in picture and "glow.gently();" in picture and light.count("gently()") == 2 and light.count("known") >= 2, "meanwhile one picture at a time, and the card itself says how long it took: or its work would pile up unseen")
    expect("if (seen && jar.clock < JAR_LONG) {" in main_js and "stepJarPlants(paused || !seen ? 0 : dt);" in main_js, "the entrance and the growing in wait until they can be seen")
    expect("jar.clock = atOnce || jar.arrived || calmMotion.matches ? JAR_LONG : 0;" in main_js and "if (seen && jar.clock >= JAR_LONG) jar.arrived = true;" in main_js, "the entrance is shown once; later the jar stands there at once")
    leave = main_js[main_js.index("function leaveJar()"):]
    expect("jarCanvas.hidden = true; jar.covers = false;" in leave[:200] and "opacity" not in css[css.index("#jarView{"):css.index("}", css.index("#jarView{"))], "left, it is gone at once, also before its room is ready")
    print("its panel:")
    panel, words_js = read("jar/panel.js"), read("jar/words.js")
    box = page[page.index('<section id="jarPanel"'):]; box = box[:box.index("</section>")]
    tiles = re.findall(r'<div class="jar-tile" data-tile="(\w+)">(.*?)</div>', box)
    expect([t for t, _ in tiles] == ["time", "blinds", "lamp", "air", "lid", "water", "soil", "plants"] and all(re.search(r"<b>[A-Z][a-z ]+</b><span><svg .*?</svg><em></em></span>", x) for _, x in tiles), "eight tiles, each with a name, an icon and how it stands")
    expect([t for t, x in tiles if "jar-dot" not in x] == ["soil"] and set(re.findall(r"^  (\w+): \[\(\) =>|  (\w+): \[\(\) =>|, (\w+): \[\(\) =>", panel[panel.index("const JAR_DOTS"):panel.index("const JAR_WET")], re.M)) and all(f"{t}: [() =>" in panel for t, _ in tiles if t != "soil"), "all but Soil have an Auto in their corner")
    drawers = set(re.findall(r'class="jar-drawer[^"]*" data-of="(\w+)" hidden', box))
    clicks = set(re.findall(r"(\w+): (?:\(\) =>|mistByHand)", panel[panel.index("const JAR_CLICKS"):panel.index("for (const [name, { main, dot }]")]))
    expect(drawers == {"time", "blinds", "lamp", "air", "plants"} and clicks == {"lid", "water", "soil"} and all(f'aria-controls="jar{t.capitalize()}Drawer"' in x and f'id="jar{t.capitalize()}Drawer"' in box for t, x in tiles if t in drawers), "Lid, Water and Soil do it at once; the others open what they need, shut at first")
    used = set(re.findall(r"'(jar[A-Z]\w+)'", panel[:panel.index("const jarTiles")])) | set(re.findall(r"getElementById\('(jar\w+)'\)", panel))
    expect(all(f'id="{i}"' in page for i in used) and len(used) > 20, f"all {len(used)} parts it looks for are on the page")
    seen = re.sub(r"<[^>]*>", " ", re.sub(r'<div id="jar\w+Drawer".*?(?=\n  <div id="jar)', "", box, flags=re.S)).split()
    expect(len([w for w in seen if w != "+"]) <= 11, f"few words: {len(seen)} on the page itself, and one more in each tile")
    expect("jarEl.replant.addEventListener('click', () => { askJarReplant(true)" in panel and panel.count("replantJar(") == 1 and "jarEl.yes.addEventListener('click', () => { replantJar(jarPicked)" in panel and 'id="jarSure" role="group" aria-label="Clear this jar?" hidden' in box, "Replant asks before the jar is gone")
    expect('id="jarKinds" role="group" aria-label="What to plant in"' in box[box.index('id="jarSure"'):] and "Object.entries(JAR_VESSELS).map(" in panel and "if (asks) pickJarKind(jar.next === null ? jar.vessel : jar.into)" in panel and "setJarAuto(b, k === kind)" in panel, "and shows what to plant in, the one that stands there chosen")
    saved = main_js[main_js.index("seed: jar.next ?? jar.seed, vessel:"):]
    expect(saved.startswith("seed: jar.next ?? jar.seed, vessel: jar.next === null ? jar.vessel : jar.into,") and "newJarPlants(s.seed, jarVesselOf(s.vessel))" in main_js and len(re.findall(r"vessel\.plant(?:ing)?\(jar\.seed, jar\.care, jar\.shaken, jar\.vessel\)", main_js)) >= 4 and page.index("FILE:jar/vessels.js") < page.index("FILE:jar/plants.js"), "it is stored, and every jar is planted in its own")
    expect("(k === 'lidAuto' && jarBare())" in panel and "bare ? 'None' :" in panel and "off: bare || !jar.ajar, idle: bare" in panel and "jarTiles.lid.dot.hidden = bare" in panel and "jar.ajar = false" in main_js, "the open bowl has no lid: its tile says None and does nothing, and Auto is on without it")
    expect("i === JAR_WORDS.AIRY ? !jarBare()" in read("jar/labels.js") and "JAR_WORDS.of(jar).PARTS[o.i].name" in read("jar/labels.js"), "its plants have their own names, and Air none")
    expect("jarBoxed() ? 'Fixed' :" in panel and "JAR_OPENS = { door: 'Door', sash: 'Roof', vent: 'Vent' }" in panel and "JAR_VESSELS[jar.vessel].faces" in main_js and re.search(r"jarCanShake = .*!jarBoxed\(\)", main_js) and "if (jarBoxed()) { jar.slowTo = turn; return; }" in main_js, "a tank isn't shaken, turns slowly after the hand, nor is anything else of flat glass; what opens has its own name: Door, Roof or Vent")
    print("the menu:")
    side, page_css = read("shared/sidebar.js"), read("shared/page.css")
    tight, loose = re.search(r"contains\('tight'\) \? (\d+) : (\d+);", side).groups()
    expect(f"#sideTree.tight .st-head{{height:{tight}px}}" in page_css and int(tight) < int(loose) and re.search(r"\.st-item\{height:(\d+)px", page_css)[1] > re.search(r"\.tight \.st-item\{height:(\d+)px", page_css)[1], "little room: its rows draw together, as it reckons")
    expect(all("sideFit(); sideShow();" in side[side.index(f"function {f}("):][:700] for f in ("sideOpenGroup", "sideCloseGroup")), "whenever a list opens or shuts")
    wet = dict(re.findall(r"'([a-z ]+)': \['(\w+)', '\w+'\]", panel))
    named = re.search(r"const soilWord = (.*)", read("jar/climate.js"))[1]
    expect(set(wet) == set(re.findall(r"'([a-z ]+)'", named)) and all(css.count(f'.jar-tile[data-wet="{w}"]{{--wet:') == 2 for w in wet.values()) and len(set(re.findall(r"--wet:(#\w+)", css))) == 10, "the drop has five colours, dark and light, one for each word for the soil")
    flat, most = (float(re.search(rf"JAR_LEVEL = .*?{k}: ([\d.]+)", main_js)[1]) for k in ("flat", "most"))
    secs = [next(i for i, x in enumerate(r["rough"]) if x <= flat) for r in level]
    expect(max(secs) + 2 < most, f"it is shaken until the soil lies level: for {min(secs)} to {max(secs)} seconds, and never longer than {most:.0f}")
    c = d["clicks"]
    expect(c["one"] == [[250, "card"]] and c["two"] == [[120, "shut"], [120, "shake"]] and c["late"] == [[250, "card"], [400, "shut"], [400, "shake"]], "with the free camera a click tells about the jar a moment later, and two shake it")
    expect(c["slow"] == [[250, "card"], [850, "card"]] and c["apart"] == [[350, "card"]] and c["follow"] == [[0, "card"], [120, "card"]], "two slow ones, or two in different places, don't, nor two while the view follows the cursor")
    expect("Hold Shake" not in words_js and words_js.count("'Press Trim in Plants") == 8 and "'Press Soil" in words_js, "the card says where to press")
    g = d["grounds"]
    span = lambda key: f"{min(x[key] for x in g) * CM:.1f} to {max(x[key] for x in g) * CM:.1f} cm"  # noqa: E731
    print(f"the ground of {len(g)} jars:")
    expect(d["others"] == len(g) and d["sameGround"], "every replanted jar has another one, and the same seed always the same")
    expect(all(x["odd"] == 0 and x["thin"] > 0.05 and x["top"] < 0.80 and x["pebbles"] > 0.06 for x in g), f"soil covers the pebbles everywhere (at its thinnest {span('thin')} deep) and leaves room to grow (at most {max(x['top'] for x in g) * CM:.0f} cm high in a jar of 46)")
    spread = lambda key: sorted(x[key] for x in g)[len(g) * 9 // 10] / sorted(x[key] for x in g)[len(g) // 10]  # noqa: E731
    expect(spread("pebbles") > 1.4 and spread("rise") > 2, f"one can see that they differ: pebbles {span('pebbles')} thick, the soil rises and falls by {span('rise')}")
    expect(len({x["kind"] for x in g}) >= 5 and 0.2 < sum(x["coal"] for x in g) / len(g) < 0.5, f"pebbles of {len({x['kind'] for x in g})} kinds, charcoal under the soil in {100 * sum(x['coal'] for x in g) // len(g)} of 100")
    print("ALL PASS" if ok else "SOME FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
