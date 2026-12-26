"""Check the size of Flower Sim's dock, which its edges are dragged for (web/garden/dock_size.js).

    python checks/check_dock.py

1. The limits: 75 % at least; at most 150 %, never past the window's sides, never so tall that the flower loses its half. The normal size always fits.
2. Dragging: the edge or corner taken hold of stays under the pointer; past a limit the dock waits there. All of it has one number: no edge changes
   only its width or only its height.
3. A double click goes back to the normal size. A size is kept for the next visit; a smaller window makes it smaller only for as long as it is small.
4. The styles: width, what is in it and its corners all follow that number, by the same measures as the script's.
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
const fs = require('fs'), [web] = process.argv.slice(1), code = fs.readFileSync(web + '/garden/dock_size.js', 'utf8'), out = {};
const element = () => { const el = { on: {}, dataset: {}, at: {}, addEventListener: (k, f) => { el.on[k] = f; }, setAttribute: (k, v) => { el.at[k] = v; }, setPointerCapture() {} }; return el; };
// The page's own things, for a window of this size and what an earlier visit kept.
function open(w, h, kept) {
  const page = { w, h, vars: {}, edges: {}, saved: 0, now: 0, frames: [], prefs: kept ? { dock: kept } : {} }, dockOf = {};
  const panel = { firstChild: { getBoundingClientRect: () => ({ width: 1 }) }, classList: { add() {}, remove() {} }, style: { setProperty: (k, v) => { page.vars[k] = v; } },
    get offsetHeight() { return Math.round(200 * page.size()); }, getBoundingClientRect: () => ({ width: 3 }), appendChild: el => { page.made = page.made || []; page.made.push(el); return el; } };
  const media = q => ({ get matches() { return page.w <= +q.match(/(\d+)px/)[1]; } });
  const names = ['matchMedia', 'simPanel', 'simPrefs', 'saveSimPrefs', 'simText', 'clamp', 'document', 'performance', 'requestAnimationFrame', 'page'];
  const text = code.replace(/\binnerWidth\b/g, 'page.w').replace(/\binnerHeight\b/g, 'page.h');
  const D = new Function(...names, text + '; return { DOCK, dockLimits, dockWide, fitDock, size: () => dockSize };')(media, panel, page.prefs, () => { page.saved++; }, element,
    (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), { documentElement: { style: { zoom: '' } } }, { now: () => page.now }, f => page.frames.push(f), page);
  page.size = D.size; page.D = D;
  for (const el of page.made) page.edges[el.dataset.at] = el;
  page.box = () => { const w = D.dockWide() * D.size(), t = 200 * D.size(); return { w: page.w / 2 - w / 2, e: page.w / 2 + w / 2, n: page.h - 20 - t, wide: w, tall: t }; };
  page.drag = (at, dx, dy, steps = 8) => { const e = page.edges[at].on; e.pointerdown({ button: 0, pointerId: 1, clientX: 0, clientY: 0 });
    for (let i = 1; i <= steps; i++) e.pointermove({ pointerId: 1, clientX: dx * i / steps, clientY: dy * i / steps }); e.pointerup({ pointerId: 1 }); return D.size(); };
  page.twice = at => { page.edges[at].on.dblclick({}); for (let i = 0; i < 60 && page.frames.length; i++) { page.now += 16; page.frames.splice(0).forEach(f => f(page.now)); } return D.size(); };
  return page;
}
out.limits = [[1440, 900], [1920, 1080], [2560, 1440], [1100, 800], [1440, 560], [3000, 500]].map(([w, h]) => [w, h, ...open(w, h).D.dockLimits(), open(w, h).D.dockWide()]);
const a = open(1920, 1080), was = a.box(); out.edges = Object.keys(a.edges).sort();
out.follow = [['w', 1, 0], ['e', -1, 0], ['n', 0, 1], ['nw', 1, 0.17], ['ne', -1, 0.17], ['ne', 0.05, -1]].map(([at, x, y]) => { const p = open(1920, 1080), b = p.box(); p.drag(at, 100 * x, 40 * y); const c = p.box();
  const up = !x || Math.abs(y) > Math.abs(x);   // (a corner: the way it is pulled more)
  return [at, up ? 0 : (at.includes('w') ? c.w - b.w : c.e - b.e) - 100 * x, up ? c.n - b.n - 40 * y : 0, c.wide / c.tall - b.wide / b.tall]; });
const jump = open(1920, 1080), e = jump.edges.ne.on; e.pointerdown({ button: 0, pointerId: 1, clientX: 0, clientY: 0 }); out.jump = 0;
for (let i = 0, last = 1; i <= 360; i++) { const at = i * Math.PI / 180; e.pointermove({ pointerId: 1, clientX: 60 * Math.cos(at), clientY: 20 * Math.sin(at) }); if (i) out.jump = Math.max(out.jump, Math.abs(jump.size() - last)); last = jump.size(); }
out.most = a.drag('w', -2000, 0); out.least = a.drag('n', 0, 2000); out.back = [a.drag('e', 40, 0) > out.least, a.edges.n.at['aria-valuemin'], a.edges.n.at['aria-valuemax']];
const over = open(1920, 1080).edges.w.on; out.kept = a.prefs.dock === a.size(); out.twice = a.twice('w'); out.forgot = !('dock' in a.prefs);
const click = open(1920, 1080); click.drag('w', 0, 0); out.click = [click.size(), click.saved];
const c = open(1920, 1080, 1.4); out.again = c.size(); c.w = 1440; c.D.fitDock(); out.small = c.size(); c.w = 1920; c.D.fitDock(); out.large = c.size(); c.w = 900; c.D.fitDock(); out.rows = c.size();
const s = open(1920, 1080, 1.4); s.drag('w', 30, 0); s.w = 1440; s.D.fitDock(); s.w = 1920; s.D.fitDock(); out.afterDrag = s.size() === s.prefs.dock;
out.whole = [0.8, 0.913, 1.077].map(v => { const p = open(1400, 900, v); return p.D.dockWide() * p.size(); });
out.DOCK = a.D.DOCK;
console.log(JSON.stringify(out));
"""


def main():
    node = shutil.which("node")
    if not node:
        print("  (node not found: skipped)")
        return 0
    run = subprocess.run([node, "-e", RUN, WEB], capture_output=True, text=True, encoding="utf-8")
    if run.returncode:
        expect(False, "node ran web/garden/dock_size.js: " + run.stderr.strip()[-600:])
        return 1
    r, css = json.loads(run.stdout), read("garden/garden.css")

    print("the limits:")
    most = {(w, h): m for w, h, _, m, _ in r["limits"]}
    expect(all(least == 0.75 for _, _, least, _, _ in r["limits"]), "at least 75 % in every window")
    expect(all(1 <= m <= 1.5 for m in most.values()) and most[1920, 1080] == 1.5, "at most 150 %, and the normal size always fits")
    expect(all(m == 1 or wide * m <= w - 56 + 0.01 for w, h, _, m, wide in r["limits"]) and abs(most[1440, 900] - 1384 / 1180) < 1e-9, "never past the window's sides (1440 wide: 117 %)")
    expect(all(m == 1 or 200 * m + 28 <= 0.45 * h + 0.01 for w, h, _, m, _ in r["limits"]) and most[1440, 560] < 1.1201, "never so tall that the flower loses its half")

    print("dragging:")
    expect(r["edges"] == ["e", "n", "ne", "nw", "w"], "the left, right and top edges and the two top corners are there to drag")
    worst = max(abs(v) for _, x, y, _ in r["follow"] for v in (x, y))
    expect(worst < 1.6, f"what is taken hold of stays under the pointer (to {worst:.1f} px)")
    expect(r["jump"] < 0.006, f"the pointer led round a corner: no jump (at most {100 * r['jump']:.1f} % at a time)")
    expect(all(abs(shape) < 1e-9 for *_, shape in r["follow"]), "whichever it is, the dock keeps its shape")
    expect(r["most"] == 1.5 and abs(r["least"] - 0.75) < 0.002 and r["back"] == [True, "75", "150"], "past a limit it waits there, and comes back from it")
    expect(r["click"] == [1, 0], "a press without a move changes nothing")

    print("the size kept:")
    expect(r["kept"] and r["twice"] == 1 and r["forgot"], "kept when let go of; a double click: the normal size, and nothing kept")
    expect(abs(r["again"] - 1.4) < 0.002 and abs(r["small"] - 1384 / 1180) < 0.002 and r["large"] == r["again"] and r["afterDrag"], "the next visit has it; a smaller window makes it smaller, a larger one gives it back")
    expect(r["rows"] == 1, "in a window where the dock has its parts in rows it is the normal size")
    expect(all(abs(w / 2 - round(w / 2)) < 1e-6 for w in r["whole"]), "whole pixels on both sides of the middle")

    print("the styles:")
    panel, inner, d = re.search(r"\n  #simPanel\{([^}]*)\}", css)[1], re.search(r"\n  #simDock\{([^}]*)\}", css)[1], r["DOCK"]
    expect(f"width:calc(min({d['wide']}px,100vw - {d['beside']}px)*var(--dock,1))" in panel and "border-radius:calc(14px*var(--dock,1))" in panel, "its width and corners are the normal ones times the number")
    expect("zoom:var(--dock,1)" in inner and "height" not in panel + inner, "what is in it is zoomed by the same number, and nothing sets a height of its own")
    stacks = re.search(r"dockStacks = matchMedia\('\(max-width:(\d+)px\)'\)", read("garden/dock_size.js"))[1]
    expect("@media(max-width:" + stacks + "px){.dock-edge{display:none}#simDock{grid-template-columns:minmax(0,1fr)" in css, "where the parts are in rows there is nothing to drag")
    expect(".dock-edge')) return;" in read("garden/camera.js"), "the flower's view holds still meanwhile")
    print("ALL PASS" if ok else "SOME FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
