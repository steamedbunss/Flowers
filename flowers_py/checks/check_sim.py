"""Flower Sim's model (geometry/sim.py): its rules, that it plays the same every time, and fairness.

1. Rules: stress hurts the plant and ease heals it; soggy soil rots the roots;
   a hardy plant goes dormant in hard cold and stops growing; Sandbox never
   dies; Cover keeps rain off, the Heat lamp warms; each action has a tooltip;
   the Garden's conditions are unchanged by the new Cover/Heat inputs.
2. The same every time: the same seed makes the same scenario; the frame rate
   doesn't change a run; a run's log of actions replays it exactly; the random
   numbers are mulberry32's, the same as JavaScript's (node, if installed).
3. Fair: for every mode, seeds 1..SEEDS each make a scenario a careful player
   (bot_action) wins, and doing nothing loses most of them.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from geometry import sim as S  # noqa: E402
from geometry.conditions import Conditions, Needs  # noqa: E402

SEEDS = 40
ok = True


def expect(cond, what):
    global ok
    ok = ok and bool(cond)
    print(("  ok   " if cond else "  FAIL ") + what)


def scenario(**changes):
    base = S.make_scenario("sandbox", 1)
    base.update(mode="rescue", charges={"water": 3, "cover": 2, "heat": 2, "feed": 2, "mulch": 1, "stake": 1})
    base.update(changes)
    return base


def rules():
    print("rules:")
    lily = S._needs("lily")
    low, high = lily.water
    sc = scenario(flower="lily", soil="loam", water=(low + high) / 2, temp=18.0, health=50.0, roots=100.0,
                  nutrients=sum(lily.feed) / 2,
                  forecast=[("clear", 999.0)], stress=dict.fromkeys(("too_wet", "too_dry", "too_cold", "too_hot"), 0.0))
    s = S.play(sc, S.idle, until=20.0)
    expect(s.health > 60.0 and s.state() == "recovering", f"a plant at ease heals ({s.health:.1f} after 20 s from 50)")
    dry = dict(sc, water=0.0, forecast=[("sunny", 999.0)])
    s = S.play(dry, S.idle, until=40.0)
    expect(s.health < 45.0 and s.state() in ("stressed", "wilting", "dead"), f"dry soil hurts it ({s.health:.1f}, {s.state()})")
    s = S.play(dry, lambda sim: "water" if sim.cond.water < 40 else None, until=40.0)
    expect(s.cond.water > 25.0 and s.log, f"Water wets the soil ({s.cond.water:.0f} %, {len(s.log)} used)")
    soggy = dict(sc, water=100.0, forecast=[("rain", 999.0)])
    s = S.play(soggy, S.idle, until=60.0)
    expect(s.roots < 85.0, f"soggy soil rots the roots ({s.roots:.0f} after 60 s of rain)")
    s2 = S.play(soggy, lambda sim: "cover" if sim.active["cover"] <= 0 else None, until=60.0)
    expect(s2.cond.water < s.cond.water - 10, f"Cover keeps the rain off ({s2.cond.water:.0f} % vs {s.cond.water:.0f} %)")
    cold = dict(sc, flower="tulip", soil="loam", forecast=[("snow", 999.0)], temp=-4.0, growth=0.3)
    s = S.play(cold, S.idle, until=40.0)
    expect(s.dormant and abs(s.growth - 0.3) < 0.02, f"a hardy tulip in snow goes dormant and stops growing (growth {s.growth:.3f})")
    s = S.play(cold, lambda sim: "heat" if sim.active["heat"] <= 0 else None, until=40.0)
    expect(s.cond.temp > 5.0, f"the Heat lamp warms it ({s.cond.temp:.1f} °C in snow)")
    s = S.play(dict(dry, mode="sandbox", charges=None), S.idle, until=200.0)
    expect(s.health >= 1.0 and s.result is None, f"Sandbox: nothing dies ({s.health:.0f} after 200 s dry)")
    s = S.play(dict(dry, health=5.0), S.idle, until=100.0)
    expect(s.result == "lost" and s.state() == "dead", f"elsewhere it can die ({s.result}: {s.reason})")
    expect(all(len(S.TOOLTIPS[k]) > 40 for k in S.RESOURCES), "each action has a tooltip")
    a, b = Conditions(Needs("lily")), Conditions(Needs("lily"))
    for kind in ("sunny", "rain", "snow", "storm"):
        a.step(5.0, kind, 0.01, "sandy")
        b.step(5.0, kind, 0.01, "sandy", 0.0, 0.0)
    expect((a.water, a.temp) == (b.water, b.temp), "the Garden's conditions are as before (no cover, no heat)")


def same():
    print("the same every time:")
    expect(S.make_scenario("growth", 7) == S.make_scenario("growth", 7), "the same seed, the same scenario")
    expect(S.make_scenario("growth", 7) != S.make_scenario("growth", 8), "another seed, another scenario")
    sc = S.make_scenario("survival", 3)
    a, b = S.Sim(sc), S.Sim(sc)
    for _ in range(int(60 / 0.016)):
        a.step(0.016)
        if a.ticks % 10 == 0 and not a.log:
            a.act("water")
    b.act("water")
    b.log[0] = a.log[0]
    for _ in range(int(60 / 0.5)):
        b.step(0.5)
    expect(a.ticks == b.ticks and a.health == b.health and a.cond.water == b.cond.water,
           f"the frame rate doesn't change a run ({a.ticks} ticks, health {a.health:.3f} / {b.health:.3f})")
    run = S.play(sc, S.bot_action)
    again = S.replay(sc, run.log, run.ticks)
    expect((again.health, again.roots, again.growth, again.result) == (run.health, run.roots, run.growth, run.result),
           f"a run's actions replay it exactly ({len(run.log)} actions, {run.result})")

PAGE_SEEDS = 8


def end_of(sim):
    """What a run ends with, to compare the desktop's with the page's exactly."""
    return [sim.ticks, sim.health, sim.roots, sim.growth, sim.cond.water, sim.cond.temp, sim.result, sim.bloom,
            sim.dormant, [list(a) for a in sim.log]]


def page():
    """The page's model (web/garden/sim.js, in node) plays every run exactly as the desktop's: the same scenarios,
    the same careful and idle runs to the last bit, and replays."""
    print(f"the page plays the same (web/garden/sim.js in node; seeds 1..{PAGE_SEEDS} of each mode):")
    node = shutil.which("node")
    if not node:
        print("  (node not found: the page's model not compared)")
        return
    py = {"rng": [], "runs": {}}
    r = S.Rng(12345)
    py["rng"] = [r.uint() for _ in range(5)]
    for mode in S.MODE_ORDER:
        for seed in range(1, PAGE_SEEDS + 1):
            sc = S.make_scenario(mode, seed)
            hints = []
            def told(sim, act):   # the hint's words every 5 s, then act on it (the bot) or not (idle)
                h = S.hint(sim)
                if sim.ticks % 50 == 0:
                    hints.append(h[1])
                return h[0] if act else None
            bot, idle = S.play(sc, lambda s: told(s, True)), S.play(sc, lambda s: told(s, False))
            again = S.replay(sc, bot.log)
            while again.result is None and again.ticks < bot.ticks:
                again.step(0.37)
            py["runs"][f"{mode} {seed}"] = json.loads(json.dumps(
                {"scenario": sc, "bot": end_of(bot), "idle": end_of(idle), "replay": end_of(again), "hints": hints}))
    here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    data = os.path.join(tempfile.gettempdir(), "flower_sim_data.json")
    with open(data, "w", encoding="utf-8") as f:
        json.dump(S.sim_data(), f)
    js = r"""
const { makeSimModel } = require(process.argv[1]), { Rng } = require(process.argv[4]);
const M = makeSimModel(JSON.parse(require('fs').readFileSync(process.argv[2], 'utf8')), Rng);
const end = s => [s.ticks, s.health, s.roots, s.growth, s.cond.water, s.cond.temp, s.result, s.bloom, s.dormant, s.log];
const r = new Rng(12345), out = { rng: [r.uint(), r.uint(), r.uint(), r.uint(), r.uint()], runs: {} };
for (const mode of M.D.MODE_ORDER) for (let seed = 1; seed <= +process.argv[3]; seed++) {
  const hints = [], told = act => s => { const h = M.hint(s); if (s.ticks % 50 === 0) hints.push(h[1]); return act ? h[0] : null; };
  const sc = M.makeScenario(mode, seed), bot = M.play(sc, told(true)), idle = M.play(sc, told(false));
  const again = M.replay(sc, bot.log);
  while (again.result === null && again.ticks < bot.ticks) again.step(0.37);
  out.runs[mode + ' ' + seed] = { scenario: sc, bot: end(bot), idle: end(idle), replay: end(again), hints };
}
console.log(JSON.stringify(out));
"""
    run = subprocess.run([node, "-e", js, os.path.join(here, "..", "web", "garden", "sim.js"), data, str(PAGE_SEEDS), os.path.join(here, "..", "web", "shared", "random.js")],
                         capture_output=True, text=True, encoding="utf-8")
    if run.returncode:
        expect(False, "web/garden/sim.js runs in node: " + run.stderr.strip()[-400:])
        return
    out = json.loads(run.stdout)
    expect(out["rng"] == py["rng"], f"the random numbers are the same ({py['rng'][:2]}...)")
    for what in ("scenario", "bot", "idle", "replay", "hints"):
        wrong = [k for k in py["runs"] if py["runs"][k][what] != out["runs"][k][what]]
        expect(not wrong, f"{what}: the same in all {len(py['runs'])} runs" + (f"; differs: {wrong[:4]}" if wrong else ""))
        if wrong:
            k = wrong[0]
            a, b = py["runs"][k][what], out["runs"][k][what]
            if isinstance(a, list) and isinstance(b, list):   # from where they part
                i = next((i for i, (x, y) in enumerate(zip(a, b)) if x != y), min(len(a), len(b)))
                a, b = a[i:], b[i:]
            print("    py:", json.dumps(a)[:300])
            print("    js:", json.dumps(b)[:300])


def fair():
    print(f"fair (seeds 1..{SEEDS}):")
    for mode in ("rescue", "growth", "survival"):
        won = idle_lost = 0
        ends = []
        for seed in range(1, SEEDS + 1):
            sc = S.make_scenario(mode, seed)
            run = S.play(sc, S.bot_action)
            won += run.result == "won"
            ends.append(run.time)
            idle_lost += S.play(sc, S.idle).result == "lost"
        expect(won == SEEDS and idle_lost >= SEEDS // 2,
               f"{mode}: a careful player wins {won}/{SEEDS}, doing nothing loses {idle_lost}/{SEEDS}; "
               f"a careful run takes {min(ends):.0f}..{max(ends):.0f} s")


if __name__ == "__main__":
    rules()
    same()
    page()
    fair()
    print("ALL PASS" if ok else "SOME FAILED")
    sys.exit(0 if ok else 1)
