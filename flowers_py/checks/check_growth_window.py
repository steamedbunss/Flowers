"""Check whole-plant growth in the app window (ui/window.py, render/viewer.py):

  * the first plant grows; the Growth button says so;
  * what the window shows at a moment of growth is what has been born by
    then: the lit pixels lie on the born points (moved and projected like the
    shader does) or the box, and where only unborn points would be it stays
    dark; it fills in over time;
  * Space pauses the growth;
  * the labels come as their parts grow (geometry/labels.py "born");
  * grown, it is exactly the plant shown whole;
  * a change-over: the old plant blows away, then the new one grows in place
    (never blown in); the menu unlocks once it has started; a change while a
    plant is still growing works too;
  * Speed 2x (the 1×/2× button, key 2): the growth clock runs twice as fast from
    that moment (no jump), a new plant has grown in about 4 s, the growing
    tips glow as long as at 1x; back to 1x the same way;
  * Growth off (G): the next bouquet blows in whole and its roots grow after;
    the 1×/2× button is greyed out (2 does nothing); the choices are in the
    saved state and restored;
  * the frame rate is the same while growing as grown.

    python checks/check_growth_window.py [--save DIR]
"""
import argparse
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))

results = []
LIT = 60  # a pixel is lit above this (R+G+B); the soil is hidden for these pictures


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail else ""), flush=True)


def wait_for(condition, timeout=30.0):
    from qtpy.QtTest import QTest
    waited = 0
    while not condition() and waited < timeout * 1000:
        QTest.qWait(10)
        waited += 10
    return condition()


def main(save_dir):
    from qtpy.QtCore import QEvent, Qt
    from qtpy.QtGui import QKeyEvent
    from qtpy.QtTest import QTest
    from qtpy.QtWidgets import QApplication

    from checks.window_capture import capture_window
    from render.labels import to_screen
    from render.motion import displace, hair_tips, open_up
    from render.viewer import ARRIVING, STEADY, SceneLayer
    from ui.window import FlowerWindow

    app = QApplication.instance() or QApplication(sys.argv)  # noqa: F841
    win = FlowerWindow(1000, 900)
    win.show_box()
    win.request_scene("lily", 3)
    win.show()
    view, plotter = win.view, win.plotter
    wait_for(lambda: not win.busy and view.frame is not None and win.change is None)
    # A black sky: no backdrop gradient, sun or clouds (render/viewer.py set_backdrop, render/weather.py).
    # They are bright, never dim and aren't the plant, and both come back each frame unless held off.
    black = view.set_backdrop
    view.set_backdrop = lambda center, edge: black((0, 0, 0), (0, 0, 0))
    view.set_backdrop(None, None)
    view.weather_layer.set_amounts = lambda amounts: None
    for actor in view.weather_layer.actors:
        actor.SetVisibility(False)
    s = float(plotter.devicePixelRatioF())

    def save(name):
        img = capture_window(win)
        if save_dir:
            os.makedirs(save_dir, exist_ok=True)
            img.save(os.path.join(save_dir, name + ".png"))
        return np.asarray(img).astype(int)

    def key(k):
        QApplication.sendEvent(win, QKeyEvent(QEvent.KeyPress, k, Qt.NoModifier))

    def rate(seconds=1.5):
        f0 = win.frames
        QTest.qWait(int(seconds * 1000))
        return (win.frames - f0) / seconds

    layer = view.current
    check("the first plant grows; the button says Growth: On",
          layer.whole and layer.grow_clock is not None and layer.grow_clock < 3
          and win.menu.tree.toggles[("plant", "growth")], f"clock {layer.grow_clock:.2f} s")
    if not win.labels_on:   # (they are on at first)
        win.toggle_labels()
    fps_growing = rate()

    # -- the picture at moments of growth ------------------------------------------
    key(Qt.Key_M)  # Drag 360: the view holds still
    width, height = plotter.render_window.GetSize()
    keep = np.ones((height, width), bool)  # leave out the menu, the header, the growth slider and the labels
    keep[:int(90 * s)] = False
    bar = win.menu.growth_bar.geometry()
    for x0, y0, x1, y1 in win.menu.avoid_rects() + [(bar.left(), bar.top(), bar.right(), bar.bottom())]:
        keep[max(int(y0 * s), 0):int(y1 * s) + 1, max(int(x0 * s), 0):int(x1 * s) + 1] = False
    d = layer.data

    def mask(points, R, radius):
        x, y = to_screen(points @ R.T, view.zoom, view.shift, view.distance, width, height)
        x, y = np.round(x).astype(int), np.round(y).astype(int)
        ok = (x >= 0) & (x < width) & (y >= 0) & (y < height)
        m = np.zeros((height, width), bool)
        m[y[ok], x[ok]] = True
        out = m.copy()
        for dy in range(-radius, radius + 1):
            for dx in range(-radius, radius + 1):
                out |= np.roll(np.roll(m, dy, axis=0), dx, axis=1)
        return out

    def without_labels():
        """keep, less the labels' boxes (with their glow) and lines, as placed now."""
        out = keep.copy()
        for o in win.labels.placed:
            if o["alpha"] < 0.01:
                continue
            g = 18  # the soft glow around the label reaches this far
            out[max(int(o["y"]) - g, 0):int(o["y"] + o["h"]) + g, max(int(o["x"]) - g, 0):int(o["x"] + o["w"]) + g] = False
            (x0, y0), (x1, y1) = o["start"], o["tip"]
            for k in np.linspace(0, 1, 400):
                x, y = int(x0 + k * (x1 - x0)), int(y0 + k * (y1 - y0))
                out[max(y - 4, 0):y + 5, max(x - 4, 0):x + 5] = False
        return out

    lines = np.asarray(view.frame.data["lines"], dtype=float).reshape(-1, 2, 3)
    box_points = (lines[:, :1] + np.linspace(0, 1, 400)[None, :, None] * (lines[:, 1:] - lines[:, :1])).reshape(-1, 3)

    # The soil (the same at every moment, checked in check_frames_window.py) is
    # hidden here: these pictures are compared with where the plant's points are.
    view.frame.soil_actor.SetVisibility(False)
    moments, report, good = [], [], True
    for at in (2.0, 3.5, 5.0, 6.5):
        wait_for(lambda: layer.grow_clock >= at)
        key(Qt.Key_Space)  # pause: motion and growth stand still
        QTest.qWait(250)
        clock, t = layer.grow_clock, view.time
        R = np.asarray(view.matrix, dtype=float)[:3, :3]
        labels_now = [(label["born"], o["alpha"]) for label, o in zip(win.labels.labels, win.labels.placed)
                      if not label["roots"]]
        img = save(f"grow_{at:.1f}")[:height, :width]
        here = without_labels()
        key(Qt.Key_Space)
        # where the buds and leaves are as they open (render/motion.py open_up), then moved
        opened, _ = open_up(d["points"].astype(float), d["open"], d["born"], clock)
        hair_opened, hair_scale = open_up(d["hair_points"].astype(float), d["hair_open"], d["hair_born"], clock)
        pts = displace(opened, d["seeds"], t)
        hr = displace(hair_opened, d["hair_seeds"], t)
        ht = hair_tips(hr, d["hair_vectors"].astype(float) * hair_scale[:, None], d["hair_seeds"], t)
        rts = displace(d["root_points"].astype(float), d["root_seeds"], t)
        born, hborn, rborn = d["born"], d["hair_born"], d["root_born"]
        shown = np.vstack([pts[born <= clock], hr[hborn <= clock], ht[hborn <= clock], rts[rborn <= clock]])
        unborn = np.vstack([pts[born > clock + 0.05], rts[rborn > clock + 0.05]])
        box = mask(box_points, R, 2)
        on_shown = mask(shown, R, 3)
        lit = here & (img.sum(axis=2) > LIT)
        stray = (lit & ~on_shown & ~box).sum() / max(lit.sum(), 1)
        only_unborn = here & mask(unborn, R, 0) & ~mask(shown, R, 5) & ~box
        dark = (img.sum(axis=2)[only_unborn] <= LIT).mean() if only_unborn.any() else 1.0
        moments.append((clock, int(lit.sum()), labels_now))
        good &= stray < 0.02 and dark > 0.97
        report.append(f"{clock:.1f} s: {lit.sum()} px lit, {stray:.1%} off the born points, "
                      f"{dark:.0%} of the unborn places dark ({only_unborn.sum()} px)")
    view.frame.soil_actor.SetVisibility(True)
    check("it shows what has been born, and fills in", good and all(b[1] > a[1] for a, b in zip(moments, moments[1:])),
          "; ".join(report))
    fade = 0.7  # labels fade in over about this long
    right = all(alpha > 0.3 if born < clock - fade else alpha < 0.05 if born > clock else True
                for clock, _, now in moments for born, alpha in now)
    check("the labels come as their parts grow", right and moments[0][2] and moments[-1][2],
          "; ".join(f"{c:.1f} s: {sum(a > 0.3 for _, a in now)} of {len(now)}" for c, _, now in moments))

    # -- pause ------------------------------------------------------------------------
    key(Qt.Key_Space)
    c0 = layer.grow_clock
    QTest.qWait(800)
    c1 = layer.grow_clock
    key(Qt.Key_Space)
    QTest.qWait(500)
    c2 = layer.grow_clock
    check("Space pauses the growth", c1 == c0 and c2 > c1 + 0.3, f"{c0:.2f} -> {c1:.2f} paused, {c2:.2f} on")

    # -- grown: the same as shown whole --------------------------------------------------
    wait_for(lambda: layer.life is not None and not layer.life.quick, 20)   # in full bloom: the days take over
    fps_grown = rate()
    key(Qt.Key_Space)
    win.toggle_labels()  # labels off for this one: they ease into place, even paused (this is about the plant)
    QTest.qWait(800)
    grown = save("grown")[:height, :width]
    here = without_labels()
    win.toggle_growth()  # off: the plant is shown whole (the wider button nudges the labels: left out)
    QTest.qWait(250)
    whole = save("whole")[:height, :width]
    here &= without_labels()
    win.toggle_labels()
    key(Qt.Key_Space)
    diff = np.abs(grown - whole).sum(axis=2)[here]
    stray = int((diff > 3).sum())  # the graphics card now and then draws a lone pixel differently
    check("grown, it is exactly the plant shown whole", stray <= 5 and not layer.whole,
          f"{stray} of {diff.size} pixels differ, largest difference {diff.max()}")
    check("the frame rate is the same while growing", fps_growing > 0.9 * fps_grown,
          f"{fps_growing:.0f} fps growing, {fps_grown:.0f} grown")
    key(Qt.Key_G)  # on again (for the next plant), by key
    check("G turns growth on and off", win.growth_on and win.menu.tree.toggles[("plant", "growth")])
    key(Qt.Key_M)  # Follow cursor again

    # -- a change-over ---------------------------------------------------------------------
    def watch_change():
        seen = {"blown_in": False, "grew_while_leaving": False, "locked_while_growing": False, "frames": 0}
        while win.change is not None or win.busy:
            QTest.qWait(10)
            seen["frames"] += 1
            inc, clock = view.incoming, win.change["clock"] if win.change else None
            if inc is not None and inc.values.get("uPhase") == ARRIVING:
                seen["blown_in"] = True
            if clock is not None and clock.leave is not None and inc is not None and inc.grow_clock is not None:
                seen["grew_while_leaving"] = True
            if seen["frames"] > 3000:
                break
        return seen

    old = view.current
    win.request_scene("lily", 4)
    seen = watch_change()
    new = view.current
    check("a change-over: the old plant blows away, then the new one grows in place",
          new is not old and new.whole and new.grow_clock is not None and new.grow_clock < 1.0
          and not seen["blown_in"] and not seen["grew_while_leaving"] and not win.busy,
          f"growing {new.grow_clock:.2f} s when the menu unlocked")
    wait_for(lambda: new.grow_clock > 3)
    win.request_scene("lily", 5)  # while it is still growing
    seen = watch_change()
    newer = view.current
    check("a change while a plant is still growing", newer is not new and newer.data["seed"] == 5 and newer.whole
          and not seen["blown_in"], f"growing {newer.grow_clock:.2f} s")
    wait_for(lambda: newer.grow_clock > 1)

    # -- speed 2x ----------------------------------------------------------------------------
    def rate_now(layer, seconds=1.0):
        """Growth-clock seconds per second of animation, measured now."""
        c0, t0 = layer.grow_clock, view.time
        QTest.qWait(int(seconds * 1000))
        return (layer.grow_clock - c0) / max(view.time - t0, 1e-6)

    one = rate_now(newer)
    before = newer.grow_clock
    key(Qt.Key_2)
    after = newer.grow_clock
    two = rate_now(newer)
    check("2 turns on 2x: the button says so, the clock runs twice as fast",
          view.grow_speed == 2 and win.menu.tree.tags[("plant", "speed")] == "2×" and abs(one - 1) < 0.05
          and abs(two - 2) < 0.1, f"{one:.2f} -> {two:.2f} clock s per s")
    check("... from that moment: what has grown stays", 0 <= after - before < 0.1,
          f"clock {before:.2f} -> {after:.2f} at the switch")
    glow = newer.values.get("uGrowGlow")
    check("the growing tips glow as long (0.35 s of time is 0.7 s of clock)", glow is not None and abs(glow - 0.7) < 1e-6,
          f"uGrowGlow {glow}")
    win.request_scene("lily", 7)
    watch_change()
    fast = view.current
    t0, c0 = view.time, fast.grow_clock
    last = max(float(fast.data["born"].max()), float(fast.data["hair_born"].max(initial=0)),
               float(fast.data["root_born"].max()))
    wait_for(lambda: fast.grow_clock >= last, 20)
    took = view.time - t0 + c0 / 2
    check("a new plant at 2x has grown in about 4 s", fast.whole and abs(took - last / 2) < 0.3
          and fast.values.get("uGrowGlow") == 0.7, f"{took:.2f} s for {last:.2f} s of growth")
    win.menu.tree.click("plant", "speed")
    check("the 1×/2× button turns it back to 1x", view.grow_speed == 1 and win.menu.tree.tags[("plant", "speed")] == "1×"
          and fast.values.get("uGrowGlow") == 0.35)
    key(Qt.Key_2)  # 2x for the saved-state check below
    newer = fast

    # -- growth off --------------------------------------------------------------------------
    key(Qt.Key_G)
    check("G turns growth off; the plant still growing shows whole",
          not win.growth_on and not newer.whole and not win.menu.tree.toggles[("plant", "growth")])
    key(Qt.Key_2)
    check("Growth off: the 1×/2× button is greyed out and 2 does nothing",
          not win.menu.tree.item_enabled("plant", "speed") and view.grow_speed == 2)
    win.request_scene("lily", 6)
    seen = watch_change()
    off = view.current
    QTest.qWait(300)
    check("Growth off: the next bouquet blows in whole, then its roots grow",
          seen["blown_in"] and not off.whole and off.grow_clock is not None and not off.roots_grown,
          f"roots clock {off.grow_clock:.2f} s")
    state = win.state()
    win.toggle_growth()
    win.restore(state)
    check("the choices are saved and restored", state.get("growth") is False and not win.growth_on
          and state.get("speed") == 2 and view.grow_speed == 2)
    win.restore(dict(state, growth=True, speed=1))
    check("... both ways", win.growth_on and view.grow_speed == 1 and win.menu.tree.item_enabled("plant", "speed")
          and win.menu.tree.tags[("plant", "speed")] == "1×")
    win.restore(dict(state, growth=True, speed=5))
    check("an unknown saved speed is 1x", view.grow_speed == 1)
    assert STEADY == 0 and SceneLayer.GROWN > 1000
    win.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--save", default=None, help="save the screenshots here")
    args = parser.parse_args()
    main(args.save)
    print("ALL PASS" if all(results) else f"{results.count(False)} FAILED")
    sys.exit(0 if all(results) else 1)
