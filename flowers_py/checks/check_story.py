"""Flower Sim's "What's happening" card (geometry/story.py): its words, its rules, and that the page's is the same.

1. Words: every flower has its lines; every message fits the card and has no gaps in it.
2. Rules, over whole runs (Autoplay, a player clicking at random, nobody) at 1x, 2x and 4x: a message stays
   long enough to read; every trouble that lasts is told of soon; no "rotting" before roots are lost; your own
   action is answered at once; at 4x no facts turn over; a run ends with its summary.
3. The page (web/garden/story.js on web/garden/sim.js, in node, if installed) shows the same messages at the same moments.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, HERE)
import catalog  # noqa: E402
from geometry import sim as S, story as T  # noqa: E402
from geometry.facts import ABOUT, FACTS, care_for  # noqa: E402
from geometry.symptoms import symptom_card  # noqa: E402

SEEDS, DT = 6, 0.1
LONGEST = 260          # letters in a message: what the card is laid out for
ok = True


def expect(cond, what):
    global ok
    ok = ok and bool(cond)
    print(("  ok   " if cond else "  FAIL ") + what)


def tell(scenario, player, speed, watch=None):
    """Play a run with the card on, frame by frame: [(frame, key, title, text, note, part)] as the messages change."""
    sim = S.Sim(scenario)
    sim.auto = player == "auto"
    story, rng, told, was = T.Story(sim), S.Rng(scenario["seed"] + 7), [], None
    for frame in range(4000):
        if player == "clicks" and frame % 60 == 30:
            sim.act(rng.pick(list(S.RESOURCES)))
        sim.step(DT * speed)
        now = story.update(DT, speed, sim.stage())
        if now is not was:
            told.append([frame, *now.values()])
        if watch:
            watch(sim, story, frame, now is not was)
        was = now
        if (sim.result is not None and now["kind"] == "end") or sim.time > 300.0:
            break
    return told


print("words:")
flowers = [f.type for f in catalog.FLOWERS]
expect(set(FACTS) == set(flowers) and all(len(v) == 3 and all(v) for v in FACTS.values()),
       f"all {len(flowers)} flowers have where they are from, what they need and a fact")
expect(all(care_for(f, k) for k, (_, names) in ABOUT.items() for f in names.split()),
       "every flower named under a stress has a sentence about it")
expect(all(p in T.LIT or p == "" for _, _, p, *_ in [*T.TROUBLE.values(), *T.STAGES.values(), *T.BETTER.values(), *T.ACTIONS.values()]),
       "every part named can light up")

print("rules:")
longest, gaps, short, late, early, slow, turned, ends, runs = "", 0, 0, 0, 0, 0, 0, 0, 0
kinds, py, worst_late = {}, {}, []
for mode in S.MODE_ORDER:
    for seed in range(1, SEEDS + 1):
        scenario = S.make_scenario(mode, seed)
        for player in ("auto", "clicks", "idle"):
            for speed in S.SPEEDS:
                state = {"since": 0, "wrong": {}, "logged": 0, "acted": None, "last": None}

                def watch(sim, story, frame, changed):
                    global longest, gaps, short, late, early, slow, turned
                    now = story.now
                    if changed:
                        kinds[now["kind"]] = kinds.get(now["kind"], 0) + 1
                        words = now["title"] + now["text"] + now["note"]
                        longest = max(longest, words, key=len)
                        gaps += "{" in words or not now["text"]
                        if state["last"] and now["kind"] != "end" and (frame - state["since"]) * DT < T.MIN_SHOW - 0.05:
                            short += 1
                        if speed >= T.FAST and state["last"] and state["last"]["kind"] == now["kind"] == "fact":
                            turned += 1
                        state.update(since=frame, last=now)
                    if now["key"] == "rot" and changed and sim.harmed["too_wet"] < 1.0:
                        early += 1
                    label = symptom_card("roots", sim.cond.stress, "", sim.harmed)
                    early += bool(label) and label[0] == "Rotting roots" and sim.harmed["too_wet"] < 1.0
                    if player == "clicks" and len(sim.log) > state["logged"]:
                        state["acted"], state["logged"] = (frame, "act " + sim.log[-1][1]), len(sim.log)
                    if state["acted"]:
                        if now["key"] == state["acted"][1]:
                            state["acted"] = None
                        elif (frame - state["acted"][0]) * DT > T.MIN_SHOW + 0.15 and sim.result is None and speed < T.FAST:
                            slow, state["acted"] = slow + 1, None
                    wrong = story._troubles()
                    for k in list(state["wrong"]):
                        if k not in wrong:
                            del state["wrong"][k]
                    for k in wrong[:1]:   # the worst of them, on the card (or an action answering it) before long
                        state["wrong"].setdefault(k, frame)
                        if now["kind"] in ("trouble", "better", "action", "end"):
                            state["wrong"][k] = frame
                        if (frame - state["wrong"][k]) * DT > T.HOLD_MAX + 0.2:
                            late += 1
                            worst_late.append((mode, seed, player, speed, frame, k, now["kind"], now["key"]))

                told = tell(scenario, player, speed, watch)
                py[f"{mode} {seed} {player} {speed}"] = told
                runs += 1
                ends += mode == "sandbox" or told[-1][2] == "end"
expect(not gaps and len(longest) <= LONGEST, f"every message is whole; the longest has {len(longest)} letters (at most {LONGEST})")
print("         " + longest)
expect(not short, f"no message goes before {T.MIN_SHOW} s")
expect(not late, "a problem is on the card (or an action answering it) within the time one message takes to read")
if late:
    print("        ", late, worst_late[:3])
expect(not early, "no \"rotting\" on the card or the label before roots are lost")
expect(not slow, "a player's own action is answered at once")
expect(not turned, "at 4x the facts don't turn over")
expect(ends == runs, f"all {runs} runs end with their summary (Sandbox has no end)")
expect(all(kinds.get(k) for k in ("start", "stage", "trouble", "better", "action", "fact", "end")), f"every kind is seen: {kinds}")

print("the page tells the same (web/garden/story.js in node):")
node = shutil.which("node")
if not node:
    print("  (node not found: the page's copy not compared)")
else:
    data = os.path.join(tempfile.gettempdir(), "flower_story_data.json")
    with open(data, "w", encoding="utf-8") as f:
        json.dump({"sim": S.sim_data(), "story": T.story_data(), "seeds": SEEDS, "dt": DT}, f)
    js = r"""
const { makeSimModel } = require(process.argv[1]), { makeStoryModel } = require(process.argv[2]), { Rng } = require(process.argv[4]);
const all = JSON.parse(require('fs').readFileSync(process.argv[3], 'utf8'));
const M = makeSimModel(all.sim, Rng), { Story } = makeStoryModel(all.story, all.sim, M.severity), out = {};
for (const mode of M.D.MODE_ORDER) for (let seed = 1; seed <= all.seeds; seed++) {
  const scenario = M.makeScenario(mode, seed);
  for (const player of ['auto', 'clicks', 'idle']) for (const speed of M.D.SPEEDS) {
    const sim = new M.Sim(scenario), told = [], rng = new Rng(scenario.seed + 7);
    sim.auto = player === 'auto';
    const story = new Story(sim);
    let was = null;
    for (let frame = 0; frame < 4000; frame++) {
      if (player === 'clicks' && frame % 60 === 30) sim.act(rng.pick(M.D.RESOURCES));
      sim.step(all.dt * speed);
      const now = story.update(all.dt, speed, sim.stage());
      if (now !== was) told.push([frame, now.key, now.kind, now.title, now.text, now.note, now.part]);
      was = now;
      if ((sim.result !== null && now.kind === 'end') || sim.time > 300.0) break;
    }
    out[`${mode} ${seed} ${player} ${speed}`] = told;
  }
}
process.stdout.write(JSON.stringify(out));
"""
    run = subprocess.run([node, "-e", js, os.path.join(HERE, "..", "web", "garden", "sim.js"), os.path.join(HERE, "..", "web", "garden", "story.js"), data, os.path.join(HERE, "..", "web", "shared", "random.js")],
                         capture_output=True, text=True, encoding="utf-8")
    if run.returncode:
        expect(False, "node ran web/garden/story.js: " + run.stderr.strip()[-300:])
    else:
        page = json.loads(run.stdout)
        wrong = [k for k in py if py[k] != page.get(k)]
        expect(not wrong, f"the same {sum(map(len, py.values()))} messages at the same moments in {len(py)} runs"
               + (f"; differs: {wrong[:4]}" if wrong else ""))
        for k in wrong[:1]:
            i = next((i for i, (a, b) in enumerate(zip(py[k], page[k])) if a != b), 0)
            print("    py:", py[k][i], "\n    js:", page[k][i])

print("ALL PASS" if ok else "SOME FAILED")
if __name__ == "__main__":
    sys.exit(0 if ok else 1)
