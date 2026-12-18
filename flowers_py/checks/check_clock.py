"""The Garden's clock (geometry/clock.py): its days, its forecast, the page's copy, and that it moves the plant.

1. Days: the look blends smoothly round the clock (no jumps), the sun only shines
   by day, the time's names come in order; a forecast never repeats a kind
   twice running, Sunny only starts by day, every slot is as long as it should be.
2. The same everywhere: a seed always gives the same days, and the page's copy
   (web/clock.js, in node, if installed) gives the same forecast, looks,
   names and readouts.
3. It moves the plant: three in-game days of the Garden's conditions under the
   clock (each flower in its best soil) bring stress and take it away again,
   instead of leaving the plant stuck in one state.
"""
import json
import os
import shutil
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import catalog  # noqa: E402
from geometry import clock as K  # noqa: E402
from geometry.conditions import SHOWS, STRESSES, Conditions, Needs  # noqa: E402
from geometry.lighting import LOOKS  # noqa: E402
from geometry.weather import WeatherState  # noqa: E402

ok = True
SEEDS = (1, 7, 12345, 4294967295)
DAYS = 10


def expect(cond, what):
    global ok
    ok = ok and bool(cond)
    print(("  ok   " if cond else "  FAIL ") + what)


def flat(look, dark_sun=True):
    """The look's numbers in a row (dark_sun False: the sun's place weighed by how bright it is, as it is seen;
    unseen at night, it moves from where it set to where it will rise)."""
    out = []
    for key in sorted(look):
        if key == "sun" and not dark_sun:
            out += [float(v) * look["sun_amount"] for v in look["sun"]]
            continue
        v = look[key]
        stack = [v]
        while stack:
            x = stack.pop(0)
            if isinstance(x, (tuple, list)):
                stack = list(x) + stack
            else:
                out.append(float(x))
    return out


print("days:")
hours = [h / 20.0 for h in range(24 * 20 + 1)]
looks = [flat(K.look_at(h), dark_sun=False) for h in hours]
jump = max(max(abs(a - b) for a, b in zip(l0, l1)) for l0, l1 in zip(looks, looks[1:]))
expect(jump < 0.12, f"the look changes smoothly round the clock (biggest step in 3 min: {jump:.3f})")
expect(max(abs(a - b) for a, b in zip(looks[0], looks[-1])) < 1e-9, "midnight looks the same from both sides")
night = [K.look_at(h)["sun_amount"] for h in (21.0, 23.0, 0.0, 2.0, 3.0)]
expect(all(v == 0.0 for v in night), "no sun from 21:00 to 03:00")
own = max(max(abs(a - b) for a, b in zip(flat(K.look_at(h), False), flat(LOOKS[n], False))) for h, n in K.KEYS)
expect(own < 1e-12, "each time's own look at its hour (03:00 and 21:00 night, 06:00 dawn, 12:00 day, 18:00 dusk)")
expect(abs(K.look_at(12.0)["sun_amount"] - 1.0) < 1e-12 and K.look_at(12.0)["temp"] == 0.0, "noon is the day's look")
names = [K.name_at(h) for h in hours]
order = [n for i, n in enumerate(names) if i == 0 or n != names[i - 1]]
expect(order == ["night", "dawn", "day", "dusk", "night"], f"the times come in order ({' > '.join(order)})")

for seed in SEEDS[:2]:
    c = K.GameClock(seed, 0.0)
    c._extend(24.0 * DAYS)
    kinds, starts = c.kinds, c.starts + [c.end]
    expect(all(a != b for a, b in zip(kinds, kinds[1:])), f"seed {seed}: never the same weather twice running")
    sunny_ok = all(K.SUN_HOURS[0] <= s % 24.0 < K.SUN_HOURS[1] for k, s in zip(kinds, starts) if k == "sunny")
    expect(sunny_ok, f"seed {seed}: Sunny only starts between {K.SUN_HOURS[0]:02.0f}:00 and {K.SUN_HOURS[1]:02.0f}:00")
    lengths_ok = all(K.SLOT_HOURS[0] * K.SHORT.get(k, 1.0) <= b - a <= K.SLOT_HOURS[1] * K.SHORT.get(k, 1.0)
                     for k, a, b in zip(kinds, starts, starts[1:]))
    expect(lengths_ok, f"seed {seed}: {len(kinds)} slots in {DAYS} days, each as long as it should be")
    again = K.GameClock(seed, 0.0)
    again.step(24.0 * K.HOUR_SECONDS * 3.3)
    c.hours = again.hours
    expect(again.weather == c.weather and again.text() == c.text(), f"seed {seed}: the same days every time ({again.text()})")

print("the page gives the same (web/clock.js in node):")
node = shutil.which("node")
if not node:
    print("  (node not found: the page's clock not compared)")
else:
    here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    probe = [h * 0.37 for h in range(0, 24 * 3 * 3)]
    js = r"""
const [simPath, clockPath, data, simData, looks, seeds, probe] = process.argv.slice(1);
const { makeSimModel } = require(simPath), { makeClockModel } = require(clockPath);
const SIM = makeSimModel(JSON.parse(simData));
const K = makeClockModel(JSON.parse(data), SIM.Rng, JSON.parse(looks));
const out = { looks: [], names: [], clocks: {} };
for (const h of JSON.parse(probe)) { out.looks.push(K.lookAt(h)); out.names.push(K.nameAt(h)); }
for (const seed of JSON.parse(seeds)) {
  const c = new K.GameClock(seed, 0.0), texts = [];
  for (let i = 0; i < 400; i++) { c.step(1.7, i % 3 ? 1.0 : 4.0); texts.push(c.text(true)); }
  out.clocks[seed] = { kinds: c.kinds, starts: c.starts, texts };
}
console.log(JSON.stringify(out));
"""
    from geometry import sim as S
    run = subprocess.run([node, "-e", js, os.path.join(here, "web", "sim.js"), os.path.join(here, "web", "clock.js"),
                          json.dumps(K.clock_data()), json.dumps(S.sim_data()), json.dumps(LOOKS),
                          json.dumps(list(SEEDS)), json.dumps(probe)], capture_output=True, text=True, encoding="utf-8")
    if run.returncode != 0:
        expect(False, "node ran web/clock.js: " + run.stderr.strip()[-300:])
    else:
        page = json.loads(run.stdout)
        worst = max(max(abs(a - b) for a, b in zip(flat(K.look_at(h)), flat(lk))) for h, lk in zip(probe, page["looks"]))
        expect(worst < 1e-12, f"the same looks at {len(probe)} hours (worst difference {worst:.1e})")
        expect([K.name_at(h) for h in probe] == page["names"], "the same time names")
        for seed in SEEDS:
            c, texts = K.GameClock(seed, 0.0), []
            for i in range(400):
                c.step(1.7, 1.0 if i % 3 else 4.0)
                texts.append(c.text(True))
            p = page["clocks"][str(seed)]
            n = min(len(c.kinds), len(p["kinds"]))
            same = (c.kinds[:n] == p["kinds"][:n] and max(abs(a - b) for a, b in zip(c.starts[:n], p["starts"][:n])) < 1e-9
                    and texts == p["texts"])
            expect(same, f"seed {seed}: the same forecast ({n} slots) and readouts ({texts[-1]})")

print("it moves the plant (3 in-game days, each flower in its best soil):")
DT = 0.1
stuck, summaries = [], []
for flower in catalog.FLOWERS:
    needs = Needs(flower.type, *catalog.needs_of(flower.type))
    cond = Conditions(needs)
    cond.plant(needs)
    c = K.GameClock(2024, K.START_HOUR)
    w = WeatherState(c.weather)
    rose, eased = set(), set()
    for _ in range(int(3 * K.DAY_SECONDS / DT)):
        c.step(DT)
        if c.weather != w.kind:
            w.set_kind(c.weather)
        w.step(DT)
        cond.step(DT, w.kind, w.melted, catalog.soil_of(flower.type), shift=K.look_at(c.hour)["temp"])
        for name in STRESSES:
            if cond.stress[name] >= SHOWS:
                rose.add(name)
            elif name in rose and cond.stress[name] < SHOWS * 0.5:
                eased.add(name)
    if not rose or not eased:
        stuck.append(flower.title)
    summaries.append(f"{flower.title}: {', '.join(sorted(rose)) or 'never stressed'}")
expect(not stuck, f"every flower is stressed and recovers at least once ({len(catalog.FLOWERS)} flowers"
       + (f"; not: {', '.join(stuck)}" if stuck else "") + ")")
print("       " + "\n       ".join(summaries[:6]) + ("\n       ..." if len(summaries) > 6 else ""))

print("ALL PASS" if ok else "SOME FAILED")
sys.exit(0 if ok else 1)
