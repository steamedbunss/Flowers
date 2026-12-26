"""The Garden's life cycle (geometry/lifecycle.py): the stages, each kind of life, and the page's copy.

1. The kinds: every flower listed is real and in one list only; bulbs have something stored underground.
2. A life: it grows quickly to full bloom, then goes through every stage in order for as long as each lasts, and
   round again (an annual from seed, the others from the roots that lived on).
3. The look never jumps: growing, fading, withering, dying back and starting again, small steps of the clock are
   small steps of the look (but where nothing shows: the start of the next round).
4. Stress makes a plant bloom poorer and wither sooner, never stops its life; and it heals.
5. The life bar: any day can be shown and gives that day's look; let go before full bloom it grows on quickly.
6. The same everywhere: the page's copy (web/garden/lifecycle.js, in node, if installed) lives the same lives.
"""
import json
import os
import random
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, HERE)
import catalog  # noqa: E402
from geometry import lifecycle as L  # noqa: E402

ok = True
GROWTH = {"stages": [["Roots", 0.003], ["Stem", 1.0], ["Leaves", 2.461], ["Flower", 3.403]], "end": 7.8}
ODD = {"stages": [["Stem", 1.0], ["Flower", 1.0]], "end": 2.0}   # no leaves, no roots: nothing to divide by


def expect(cond, what):
    global ok
    ok = ok and bool(cond)
    print(("  ok   " if cond else "  FAIL ") + what)


def grown(kind, growth=GROWTH):
    return L.Life(kind, growth, growth["end"] + L.CRUMBLE)


print("the kinds:")
listed = [f for flowers in catalog.LIFE.values() for f in flowers]
expect(len(listed) == len(set(listed)) and set(listed) <= set(catalog.BY_TYPE), "every flower listed is real, and listed once")
stores = {"bulb", "scaly-bulb", "corm", "tuber", "claws", "fingers"}
odd = [f for f in catalog.LIFE["bulb"] if catalog.ROOT_TYPES.get(f) not in stores]
expect(not odd, "every bulb has a bulb, corm or tuber" + (f" (not: {', '.join(odd)})" if odd else ""))
counts = {k: sum(L.kind_of(f.type) == k for f in catalog.FLOWERS) for k in L.KINDS}
expect(all(counts.values()), f"every kind has its flowers ({counts})")
expect(all(L.stage_text(f.type, i) for f in catalog.FLOWERS for i in range(len(L.STAGES))), "every stage says something")
expect(all(len(d) == len(L.STAGES) for d in L.DAYS.values()) and all(sum(d) == int(sum(d)) for d in L.DAYS.values()),
       "each life is a whole number of days (" + ", ".join(f"{k} {sum(d):.0f}" for k, d in L.DAYS.items()) + ")")

print("a life:")
for kind in L.KINDS:
    life, clock = L.Life(kind, GROWTH), 0.0
    while life.quick and clock < 30:
        clock += 1 / 60
        life.follow(clock)
        life.step(0.0)
    expect(not life.quick and life.stage == L.BLOOM and abs(clock - 8.8) < 0.05 and life.look()[2] == (0.0,) * 4,
           f"{kind}: in full bloom after {clock:.1f} s")
    seen, held, h = [], {}, 0.05
    for _ in range(int(24 * 2.6 * life.length / h)):
        life.step(h)
        if not seen or seen[-1] != (life.cycle, life.stage):
            seen.append((life.cycle, life.stage))
        held[life.cycle, life.stage] = held.get((life.cycle, life.stage), 0) + h / 24
    first = 0 if kind == "annual" else 1
    want = [(0, s) for s in range(4, 9)] + [(1, s) for s in range(first, 9)] + [(2, first)]
    expect(seen[:len(want)] == want, f"{kind}: every stage in order, then round again from {L.STAGES[first][1]}")
    expect(all(abs(held[1, s] - L.DAYS[kind][s]) < 0.01 for s in range(first, 9)), f"{kind}: each stage as long as it should be")

print("the look never jumps:")
for kind in L.KINDS:
    life = grown(kind)
    before, worst, at = None, 0.0, None
    for _ in range(int(24 * 2.5 * life.length / 0.02)):
        life.step(0.02)
        grow, roots, vital = life.look()
        shoots = grow > 1.01   # (the stems start at 1 s; a round may be one small step into Sprout)
        now = (life.cycle, shoots, grow, roots, vital)
        if before is not None and before[0] == life.cycle:
            step = max([abs(grow - before[2]), abs(roots - before[3])] + [abs(a - b) for a, b in zip(vital, before[4])])
            if step > worst:
                worst, at = step, L.KEYS[life.stage]
        elif before is not None:
            expect(not before[1] and not shoots, f"{kind}: round {life.cycle} starts with nothing above the ground")
            if kind != "annual":
                expect(before[3] == roots and before[4][0] < 0.01, f"{kind}: ... and its roots alive and well")
            else:
                expect(before[3] < 0.1 and roots < 0.1, f"{kind}: ... and from seed, no roots")
        before = now
    expect(worst < 0.05,   # (dying back runs the 8.8 s back in about 5 hours: 0.03 a step)
           f"{kind}: the biggest change in 1.2 minutes of the clock is {worst:.3f} (in {at})")

print("stress:")
for kind in L.KINDS:
    calm, hard = grown(kind), grown(kind)
    for life, stress in ((calm, 0.0), (hard, 1.0)):
        life.hours = 0.0
        while life.stage < L.REST:
            life.step(0.1, stress)
            life.hours += 0.1
            if life.stage == L.BLOOM:
                life.poor = life.look()[2][2]
    expect(hard.hours < 0.75 * calm.hours and hard.poor > 0.75 and calm.poor == 0.0,
           f"{kind}: from bloom to rest in {hard.hours / 24:.1f} days instead of {calm.hours / 24:.1f}, its bloom {hard.poor:.2f} poorer")
    for _ in range(1200):
        hard.step(0.5, 1.0)
    expect(hard.cycle >= 2, f"{kind}: always stressed, it still lives on (round {hard.cycle})")
    for _ in range(200):
        hard.step(0.5, 0.0)
    expect(hard.strain < 0.01, f"{kind}: once things are right it heals")

print("the life bar:")
for kind in L.KINDS:
    life = grown(kind)
    good = True
    for k in range(201):
        day = life.length * k / 200
        life.scrub(day)
        look = life.look()
        good &= life.days == day and 0 <= look[0] <= 8.8 and all(0 <= v <= 1 for v in look[2])
        life.release()
        good &= life.quick == (day < life.track[-1][0])
        if life.quick:   # its growth clock picks up exactly where the bar left it
            life.follow(look[0])
            good &= abs(life.days - day) < 1e-9
    expect(good, f"{kind}: every day of it can be shown, and it lives on from there")
life = grown("bulb")
life.cycle = 2
life.scrub(2.0)
kept = life.look()[1]
life.scrub(0.1)
expect(kept == 8.8 and life.cycle == 0 and life.look()[1] < 1.0, "dragged back to Seed, a bulb in a later round is a seed again")
for kind in L.KINDS:
    odd = L.Life(kind, ODD)
    for k in range(100):
        odd.follow(k / 20)
        odd.scrub(k / 100 * odd.length)
        odd.look()
expect(True, "a plant without leaves or roots of its own lives too")

print("the page lives the same (web/garden/lifecycle.js in node):")
node = shutil.which("node")
if not node:
    print("  (node not found: the page's copy not compared)")
else:
    rng = random.Random(5)
    plans = []   # what happens to each plant: [what, with what]
    for kind in L.KINDS:
        for growth in (GROWTH, ODD):
            plan = [["follow", 0.05 * i] for i in range(0, 200, 7)]
            for _ in range(1500):
                r = rng.random()
                plan.append(["scrub", rng.uniform(-1, 11)] if r < 0.02 else ["release", 0] if r < 0.03
                            else ["follow", rng.uniform(0, 10)] if r < 0.05 else ["step", rng.uniform(0, 1.5), rng.random() ** 2])
            plans.append([kind, growth, plan])

    def live(kind, growth, plan):
        life, out = L.Life(kind, growth), []
        for what, *args in plan:
            if what == "follow" and not life.quick:
                continue
            getattr(life, what)(*(args if what != "release" else ()))
            grow, roots, vital = life.look()
            out.append([life.days, life.cycle, life.strain, int(life.quick), life.stage, grow, roots, *vital, life.text()])
        return out

    js = r"""
const fs = require('fs'), { makeLifeModel } = require(process.argv[1]);
const [data, plans, flowers] = JSON.parse(fs.readFileSync(0, 'utf8')), M = makeLifeModel(data);
const lives = plans.map(([kind, growth, plan]) => {
  const life = new M.Life(kind, growth), out = [];
  for (const [what, ...args] of plan) {
    if (what === 'follow' && !life.quick) continue;
    life[what](...(what === 'release' ? [] : args));
    const now = life.look();
    out.push([life.days, life.cycle, life.strain, life.quick ? 1 : 0, life.stage, now.grow, now.roots, ...now.vital, life.text()]);
  }
  return out;
});
const texts = flowers.map(f => [M.kindOf(f), ...data.stages.map((_, i) => M.stageText(f, i))]);
console.log(JSON.stringify({ lives, texts }));
"""
    flowers = [f.type for f in catalog.FLOWERS]
    run = subprocess.run([node, "-e", js, os.path.join(HERE, "..", "web", "garden", "lifecycle.js")],
                         input=json.dumps([L.life_data(), plans, flowers]), capture_output=True, text=True, encoding="utf-8")
    if run.returncode != 0:
        expect(False, "node ran web/garden/lifecycle.js: " + run.stderr.strip()[-300:])
    else:
        page = json.loads(run.stdout)
        for (kind, growth, plan), theirs in zip(plans, page["lives"]):
            mine = live(kind, growth, plan)
            worst = max((abs(a - b) for m, t in zip(mine, theirs) for a, b in zip(m[:-1], t[:-1])), default=0.0)
            expect(len(mine) == len(theirs) and worst < 1e-9 and [m[-1] for m in mine] == [t[-1] for t in theirs],
                   f"{kind}{' (odd plant)' if growth is ODD else ''}: {len(mine)} moments the same (worst difference {worst:.1e})")
        same = all(t == [L.kind_of(f)] + [L.stage_text(f, i) for i in range(len(L.STAGES))] for f, t in zip(flowers, page["texts"]))
        expect(same, f"the same kind and words for all {len(flowers)} flowers")

print("ALL PASS" if ok else "SOME FAILED")
sys.exit(0 if ok else 1)
