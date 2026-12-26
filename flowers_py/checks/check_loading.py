"""Check the loading screen (web/shared/loading.js) and the way from one place to another.

    python checks/check_loading.py

1. The flower: 48 pictures of 34 by 15 characters, each another, and the last leads on to the first; the page moves exactly that many along.
2. When it is there: at once when a place is left, at least 0.4 s, and until the place is ready, not longer. Nothing is drawn meanwhile, and what the
   other places can do ahead waits for a quiet moment.
3. Nothing but the menu, and a message that something failed, is seen beside it. A page that opens in the Sim or the Jar has it from the start.
4. The sand (WindClock, web/garden/bouquet.js) is for choosing another flower: with it the change takes as long as ever; where nobody sees it there is none.
5. Flower Sim's next plant is built ahead, and used; a page that opens in the Sim builds no flower for the Garden.
"""
import json
import os
import re
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(os.path.dirname(HERE), "web")

ok = True


def expect(cond, what):
    global ok
    ok = ok and bool(cond)
    print(("  ok   " if cond else "  FAIL ") + what)


def read(name):
    with open(os.path.join(WEB, *name.split("/")), encoding="utf-8") as f:
        return f.read()


RUN = r"""
const fs = require('fs'), [web] = process.argv.slice(1), read = f => fs.readFileSync(web + '/' + f, 'utf8'), out = {};
// The loading screen by a clock of its own.
let now = 0, timers = [];
const classes = new Set(), flower = { textContent: '' }, document = { hidden: false, getElementById: () => flower, body: { classList: { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c) } } };
let play = 'a', ready = false, asked = [], can = false;
const PLACES = { a: { ready: () => ready, ahead: () => { asked.push('a'); return true; } }, b: { ready: () => ready, ahead: () => { asked.push('b'); return can; } }, c: { ready: () => ready } };
const L = new Function('document', 'performance', 'clamp', 'PLACES', 'place', 'setTimeout', 'clearTimeout', 'play', read('shared/loading.js').replace(/\bplay\b/g, 'play()') + '; return { isLoading, showLoading, stepLoading, getOthersReady, flowerOfCharacters, LOADING_LEAST };')(
  document, { now: () => now }, (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), PLACES, () => PLACES[play], (f, ms) => { timers = [{ f, at: now + ms }]; return 1; }, () => { timers = []; }, () => play);
const run = ms => { for (const to = now + ms; now < to;) { now += 10; L.stepLoading(); const due = timers.filter(x => x.at <= now); timers = timers.filter(x => x.at > now); due.forEach(x => x.f()); } };
out.before = [L.isLoading(), classes.has('loading')];
play = 'b'; L.showLoading(); out.atOnce = [L.isLoading(), classes.has('loading')];
ready = true; run(L.LOADING_LEAST - 20); out.short = L.isLoading(); run(40); out.gone = !L.isLoading() && !classes.has('loading');
asked = []; run(1400); out.soon = asked.slice(); run(200); out.ahead = asked.slice(); run(5000); out.once = asked.slice();
play = 'c'; L.showLoading(); ready = false; run(6000); out.waits = L.isLoading(); out.quiet = asked.length; ready = true; run(20); out.then = !L.isLoading();
asked = []; run(1600); const first = asked.length; run(3000); out.again = asked.filter(x => x === 'b').length; can = true; run(1600); const b = asked.length; run(5000); out.done = asked.length === b;
out.flower = flower.textContent.split('\n'); const turned = a => L.flowerOfCharacters(a); out.around = turned(0) === turned(2 * Math.PI) || turned(0).split('').filter((c, i) => c !== turned(2 * Math.PI)[i]).length; const differ = (a, b) => [...turned(a)].filter((c, i) => c !== turned(b)[i]).length;
out.step = Array.from({ length: 48 }, (_, i) => differ(2 * Math.PI * i / 48, 2 * Math.PI * ((i + 1) % 48) / 48));
// The clock of the sand.
const text = read('garden/bouquet.js'), from = text.indexOf('class WindClock'), WIND = { duration: 2.8, arriveAfter: 1.2, hold: 2.4 };
const WindClock = new Function('WIND', text.slice(from, text.indexOf('const MAX_STEP')) + '; return WindClock;')(WIND);
const change = (grow, leaving, settle, built) => { const c = new WindClock(leaving, grow); if (settle === 0) c.settle(); let t = 0; for (;;) { if (t >= built) c.ready(); if (settle !== null && t >= settle) c.settle(); if (c.step(1 / 60)[2]) return t; t += 1 / 60; if (t > 30) return null; } };
out.sand = { grow: change(true, true, null, 0.5), blow: change(false, true, null, 0.5) }; out.none = { grow: change(true, true, 0, 0.5), blow: change(false, true, 0, 0.5), at: change(false, false, 0, 0) }; out.midway = change(false, true, 1, 0.5);
console.log(JSON.stringify(out));
"""


def main():
    node = shutil.which("node")
    if not node:
        print("  (node not found: skipped)")
        return 0
    run = subprocess.run([node, "-e", RUN, WEB], capture_output=True, text=True, encoding="utf-8")
    if run.returncode:
        expect(False, "node ran web/shared/loading.js: " + run.stderr.strip()[-400:])
        return 1
    r = json.loads(run.stdout)
    css, template, places, loop = read("shared/page.css"), read("template.html"), read("shared/places.js"), read("shared/loop.js")

    print("the flower:")
    lines = r["flower"]
    pictures = ["\n".join(lines[i:i + 15]) for i in range(0, len(lines), 15)]
    expect(len(pictures) == 48 and all(len(x) == 34 for x in lines) and len(set(pictures)) == 48, "48 pictures of 34 by 15 characters, each another")
    expect(r["around"] is True or r["around"] < 12, "once around it is where it began")
    expect(min(r["step"]) > 8 and max(r["step"]) < 34 * 15 * 0.45, f"from one to the next {min(r['step'])} to {max(r['step'])} characters change, also from the last to the first")
    steps = [int(n) for n in re.findall(r"#loading \.turn>[^{]*\{[^}]*steps\((\d+)\)", css)]
    bar = re.search(r'<span class="turn" aria-hidden="true"><span>(.*?)</span></span> loading', template, re.S)
    expect(sorted(steps) == [4, 48] and bar and bar[1].split("\n") == ["|", "/", "-", "\\"], "the styles move them on one by one: 48 of the flower, | / - \\ beside the word")
    tall = [(int(a), int(b)) for a, b in re.findall(r"#loading div\.turn\{height:calc\((\d+) \* (\d+)px\)\}", css)]
    expect(len(tall) == 3 and all(a == 15 and f"/{b}px" in css or f"line-height:{b}px" in css for a, b in tall), "and one picture is seen at a time, in all three sizes")
    expect("@media(prefers-reduced-motion:reduce){#loading{transition:none}#loading .turn>*{animation:none}}" in css, "for those who like less motion it stands still")

    print("when it is there:")
    expect(r["before"] == [False, False] and r["atOnce"] == [True, True], "at once")
    expect(r["short"] and r["gone"], "for 0.4 s at least, and gone then if the place is ready")
    expect(r["waits"] and r["then"], "as long as it isn't, it stays; not longer")
    expect(re.search(r"play = p; showLoading\(\);.*?PLACES\[from\]\.leave\(p\); place\(\)\.enter\(atOnce\)", places, re.S), "it comes before the place is left")
    expect("stepLoading();\n  if (!isLoading() && seen.draw(now, dt)) countPicture(" in loop, "nothing is drawn behind it but what the place itself wants to")
    expect(r["soon"] == [] and r["ahead"] == ["a"] and r["quiet"] == len(r["once"]) and r["once"] == ["a"], "1.5 s later, when it is quiet, the other places are asked to get ready: not the one that is seen, and not while it loads")
    expect(r["again"] >= 2 and r["done"], "one that can't yet is asked again, until it could")

    print("what is seen beside it:")
    hides = "body.loading>:not(#loading):not(#flowerMenu):not(.fail),body.loading #flowerMenu>:not(#sidebar),body.loading:has(>.fail:not([hidden])) #loading>*{visibility:hidden}"
    expect(hides in css, "the menu, and a message that something failed: then instead of the flower")
    expect('id="pyFail" class="fail"' in read("garden/garden.html") and 'id="jarFail" class="fail"' in read("jar/jar.html"), "both messages are such")
    expect(template.index("classList.add('loading')") < template.index("<!--@FILE:garden/garden.html#view@-->") and "/^#(sim|jar)$/i" in template, "a page that opens in the Sim or the Jar has it before anything of the Garden is there")

    print("the sand:")
    s, n = r["sand"], r["none"]
    expect(2.7 < s["grow"] < 2.95 and 3.9 < s["blow"] < 4.2, f"another flower: the old one blows away and the new one grows after {s['grow']:.1f} s, or has blown in after {s['blow']:.1f} s")
    expect(max(abs(n["grow"] - 0.5), abs(n["blow"] - 0.5)) < 0.04 and n["at"] < 0.04, "where nobody sees it the new one is there as soon as it is built")
    expect(abs(r["midway"] - 1) < 0.04, "left in the middle of it: it is over at once")
    flowers = read("garden/bouquet.js")
    expect("if (isLoading() || !flowersHere(play)) clock.settle();" in flowers and "if (!cur) change.clock.settle();" in flowers, "that is: behind the loading screen, while the Jar is there, and for the first flower of all")
    both = "".join(read(f"{side}/{name}") for side in ("garden", "jar") for name in sorted(os.listdir(os.path.join(WEB, side))) if name.endswith(".js"))
    expect(not re.search(r"\b(blow|blown)(Away|Back|On|ing)\s*[(:=]", both), "no flower blows away or back because of the Jar")

    print("ready ahead:")
    sim = read("garden/sim_panel.js")
    expect("early && early.mode === mode ? early.simSeed : newSimSeed()" in sim and "if (early && early.key === key) {" in flowers and "ahead: () => buildAhead()" in read("garden/place.js"), "Flower Sim opens with the plant that was built for it")
    expect("if (openedPlace() !== 'sim') requestScene(" in flowers and "|| change || !cur) requestScene(" in sim, "a page that opens in the Sim builds only that one")
    print("ALL PASS" if ok else "SOME FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
