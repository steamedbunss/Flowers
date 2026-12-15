"""Drive the app window's box and growing roots with simulated input (no real pointer moves).

    python checks/check_frames_window.py [--save DIR]

Checks: the box shows from the start (no Frame button: it's the only one),
with the camera moved back and the resting turn; the stems end at the
ground; once the bouquet has blown in, its roots start hidden and grow into
the soil over about 5 s; the soil is a brown block of earth that covers
nothing, and the roots stand apart from it (paused pictures with and without
the soil and the roots; tulip, then rose, anemone and California poppy);
they blow away with the bouquet when it changes and
the new bouquet's roots grow again; the box stays put during a change and
turns with Drag 360; an old saved frame choice is ignored.
"""
import argparse
import os
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from qtpy.QtTest import QTest  # noqa: E402
from qtpy.QtWidgets import QApplication  # noqa: E402

from checks.window_capture import capture_window  # noqa: E402
from geometry.roots import GROW_SECONDS  # noqa: E402
from render.viewer import LEAVING  # noqa: E402
from ui.window import FlowerWindow  # noqa: E402

results = []


def check(name, ok, detail=""):
    results.append(ok)
    print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail else ""), flush=True)


def wait_for(condition, timeout=20.0):
    waited = 0
    while not condition() and waited < timeout * 1000:
        QTest.qWait(20)
        waited += 20
    return condition()


def grow_mask(mask, k=1):
    """The mask grown by k pixels (8 neighbors)."""
    out = mask.copy()
    for _ in range(k):
        m = out.copy()
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                m |= np.roll(np.roll(out, dy, 0), dx, 1)
        out = m
    return out


def inner(mask, k=1):
    """Pixels k or more pixels inside the mask (away from soft point and line edges)."""
    return ~grow_mask(~mask, k)


def luma(img):
    return img[..., :3] @ np.array([0.2126, 0.7152, 0.0722])


def soil_checks(name, save, win, view, covering=True):
    """Pictures of the still view with and without the soil, and with and without the roots:
    - covering: nothing drawn without the soil changes inside (its pixels 2 or more away from
      soft edges; the see-through hairs are left out, they show what is behind them) by more
      than 30: earth may peep through a gap between points (about 12), but earth over a root
      would change it by about 66 or more (the dimmest, woody roots); and the soil shows, a
      brown block;
    - the roots stand apart: their pixels against the darkest band within 3 pixels around them
      (their dark edge), and against the soil right behind them."""
    soil, layer = view.frame.soil_actor, view.current
    both = save(f"soil_{name}")
    hairs = layer.hair_actor
    if hairs is not None:
        hairs.SetVisibility(False)
    win.plotter.render()
    QTest.qWait(200)
    no_hairs = save(f"soil_{name}_without_hairs")
    soil.SetVisibility(False)
    win.plotter.render()
    QTest.qWait(200)
    no_soil = save(f"soil_{name}_without_soil")
    soil.SetVisibility(True)
    if hairs is not None:
        hairs.SetVisibility(True)
    for actor in (layer.roots_actor, layer.edge_actor):
        actor.SetVisibility(False)
    win.plotter.render()
    QTest.qWait(200)
    no_roots = save(f"soil_{name}_without_roots")
    for actor in (layer.roots_actor, layer.edge_actor):
        actor.SetVisibility(True)
    win.plotter.render()
    drawn = inner(no_soil[..., :3].max(axis=2) > 40)
    if covering:
        change = np.abs(no_hairs[..., :3] - no_soil[..., :3]).max(axis=2)
        deep = inner(no_soil[..., :3].max(axis=2) > 40, 2)
        shows = no_soil[..., :3].max(axis=2) == 0
        earth = both[..., :3][shows & (change > 0)]
        warm = float(np.median(earth[:, 0] - earth[:, 2])) if len(earth) else 0
        check("the soil shows: a brown block", len(earth) > 100000 and warm > 8,
              f"{len(earth)} soil pixels, median color {np.median(earth, axis=0).astype(int).tolist()}")
        check("the soil covers nothing (not a root, nor anything else)", deep.sum() > 5000
              and int(change[deep].max()) <= 30, f"{int(deep.sum())} drawn pixels, worst change {int(change[deep].max())}")
    roots = drawn & (np.abs(both[..., :3] - no_roots[..., :3]).max(axis=2) > 0)
    lb, lr = luma(both), luma(no_roots)
    others = grow_mask(drawn & ~roots, 1)
    bands = [np.median(lb[grow_mask(roots, k) & ~grow_mask(roots, k - 1) & ~others]) for k in (1, 2, 3)]
    root, edge, behind = float(np.median(lb[roots])), float(min(bands)), float(np.median(lr[roots]))
    check(f"{name}: the roots stand apart from the soil", roots.sum() > 2000 and root >= 3 * max(edge, 1)
          and root >= 1.5 * behind,
          f"{int(roots.sum())} root pixels, brightness {root:.0f}: {root / max(edge, 1):.0f}x their dark edge "
          f"({edge:.0f}), {root / max(behind, 1):.1f}x the soil behind them ({behind:.0f})")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--save")
    args = parser.parse_args()

    def save(name):
        img = capture_window(win)
        if args.save:
            os.makedirs(args.save, exist_ok=True)
            img.save(os.path.join(args.save, name + ".png"))
        return np.asarray(img).astype(int)

    def soil_pixels(img):
        """Lit, warm (root-colored, not the box's gray-blue) pixels in the window's lower part (the soil)."""
        low = img[int(img.shape[0] * 0.62):, :, :3]
        return int(np.count_nonzero((low.max(axis=2) > 70) & (low[..., 0] - low[..., 2] > 20)))

    app = QApplication.instance() or QApplication(sys.argv)  # noqa: F841
    win = FlowerWindow(1300, 760)
    win.show_box()
    win.request_scene("tulip", 11)
    win.show()
    view, menu, ctrl = win.view, win.menu, win.controller
    ok = wait_for(lambda: not win.busy and view.frame is not None)
    check("the bouquet blows in, in the box", ok and view.frame.actor is not None)
    check("no Frame button: the box is the only choice", not hasattr(menu, "frame_button")
          and not hasattr(menu, "frames"))
    check("camera moved back to 12, the view fits the box", view.distance == 12.0 and view.stage is not None,
          f"zoom {view.zoom:.2f}, shift {view.shift:.3f}")
    # (within Follow's reach of the resting turn: the window follows wherever the pointer is)
    check("Follow cursor turns around the box's resting turn", abs(ctrl.yaw - ctrl.rest_yaw) < 0.4
          and abs(ctrl.pitch - ctrl.rest_pitch) < 0.22 and ctrl.rest_yaw > 0.3,
          f"rest {np.degrees(ctrl.rest_yaw):.0f} / {np.degrees(ctrl.rest_pitch):.0f} deg")
    lines = view.frame.data["lines"]
    check("box: one whole box, 12 edges", len(lines) == 24)
    stems_low = view.data["points"][:, 1].min()
    check("stems end at the ground", stems_low >= -2.2 - 1e-6, f"lowest point y {stems_low:.3f}")

    # The roots grow once the bouquet has settled.
    layer = view.current
    check("the bouquet has roots, growing since it settled", layer.roots_actor is not None
          and layer.grow_clock is not None, f"{len(layer.data['root_points'])} root points")
    QTest.qWait(250)
    early = save("1_roots_start")
    QTest.qWait(2000)
    middle = save("2_roots_half")
    QTest.qWait(int((GROW_SECONDS - 2.25) * 1000) + 500)
    late = save("3_roots_grown")
    a, b, c = soil_pixels(early), soil_pixels(middle), soil_pixels(late)
    check("the roots grow into the soil over time", a < b < c and c > 3 * max(a, 50),
          f"soil pixels {a} -> {b} -> {c}")

    # The soil block: paused, in Drag 360 (a still view), pictures with and
    # without the soil, and with and without the roots.
    soil_actor = view.frame.soil_actor
    check("the soil is a block of earth (6 faces with its picture, and the next one's for a change of soil)",
          soil_actor is not None and len(view.frame.data["soil"]["quads"]) == 6
          and soil_actor.GetProperty().GetNumberOfTextures() == 2)
    win.toggle_mode()
    win.toggle_pause()
    QTest.qWait(1500)
    soil_checks("tulip", save, win, view)
    win.toggle_pause()
    win.toggle_mode()
    # A new bouquet: the roots blow away with the old one, the new one's grow again.
    old = view.current
    box_actor = view.frame.actor
    win.request_scene("sunflower", 5)
    QTest.qWait(600)
    check("the roots blow away with the bouquet", old.values.get("uPhase") == LEAVING
          and old.roots_actor is not None)
    save("4_changing")
    wait_for(lambda: not win.busy)
    new = view.current
    check("the new bouquet's roots start growing, and the box stayed",
          new is not old and new.grow_clock is not None and view.frame.actor is box_actor)
    QTest.qWait(int(GROW_SECONDS * 1000) + 500)
    save("5_sunflower_grown")

    # Drag 360: the box turns with the bouquet.
    win.toggle_mode()
    ctrl.pointer_down(600, 300)
    for x in range(600, 1000, 20):
        ctrl.pointer_move(x, 300, 1300, 760)
        QTest.qWait(16)
    ctrl.pointer_up()
    QTest.qWait(200)
    m = np.array([[box_actor.GetUserMatrix().GetElement(i, j) for j in range(3)] for i in range(3)])
    check("Drag 360 turns the box with the bouquet", np.allclose(m, view.matrix[:3, :3], atol=1e-6)
          and abs(ctrl.yaw - ctrl.rest_yaw) > 1.0, f"yaw {np.degrees(ctrl.yaw):.0f} deg")
    save("6_dragged")
    win.toggle_mode()

    # Roots of other types against the soil: woody (the dimmest roots), a corm, a taproot.
    win.toggle_mode()
    win.toggle_pause()
    for name, seed in (("rose", 3), ("anemone", 2), ("california-poppy", 4)):
        win.request_scene(name, seed)
        QTest.qWait(300)
        wait_for(lambda: not win.busy, 60)
        view.current.set_grow(29.0)   # fully grown
        QTest.qWait(800)
        soil_checks(name, save, win, view, covering=False)
    win.toggle_pause()
    win.toggle_mode()

    # An old saved state with a frame choice is fine.
    win2 = FlowerWindow(400, 500)
    win2.restore({"frame": "none", "mode": "follow"})
    check("an old saved frame choice is ignored", "frame" not in win2.state())
    win2.close()

    win.close()
    print("ALL PASS" if all(results) else f"{results.count(False)} FAILED")
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main())
