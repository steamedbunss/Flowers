"""Check the part labels: what each flower gets, and how they behave in the app window.

    python checks/check_labels.py [--save DIR] [--quick]

Part 1, the data (geometry/labels.py), for every flower in the catalog:
  every bouquet has Petal-or-Floret, Leaf, Stem and its root type's label;
  Stamen and Pistil only on lily / tulip / cup shapes, Disk only on daisy /
  gerbera / sunflower shapes, Center only on round shapes, Floret only on
  cluster / spike shapes; every anchor is a real point of the bouquet (same
  place and seed, so it moves like that point), above the ground (roots:
  in the soil); every card has a title and text.
Part 2, the app window (simulated input sent to our own widgets only):
  off at first; the Labels button and L turn them on; they sit inside the
  window, don't overlap and keep clear of the menu; the lines point at the
  flowers; hovering a label holds Follow cursor and lights up its part
  (and fades it back after); for every part, the pixels that brighten are on
  that part's own points and everything else (box included) dims; a click
  opens its card (its part stays lit) and
  Esc / the x / a click elsewhere closes it; they fade out while bouquets
  change and come back as the new plant grows (each once its part has
  started, the roots' once the roots have grown); the
  choice is remembered; the frame rate stays the same.
"""
import argparse
import os
import sys
import time

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

results = []

SHOWING = 0.95    # the share of a lit part's pixels that must show (it is drawn in front of everything)

PER_SHAPE = {"stamen": {"lily", "tulip", "cup"}, "pistil": {"lily", "tulip", "cup"},
             "disk": {"daisy", "gerbera", "sunflower"}, "center": {"round"}, "floret": {"cluster", "spike"}}


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail else ""), flush=True)


def check_data(quick):
    import catalog
    from geometry import frames
    from geometry.part_info import ROOTS
    from geometry.scene import build_scene

    flowers = catalog.FLOWERS[::6] if quick else catalog.FLOWERS
    wrong, missing, stray, not_points, ground, empty = [], [], [], [], [], []
    sets = {}
    t0 = time.perf_counter()
    for flower in flowers:
        data = build_scene(flower.type, 1)
        labels = data["labels"]
        parts = [label["part"] for label in labels]
        sets.setdefault(flower.shape, set()).update(parts)
        for part, shapes in PER_SHAPE.items():
            if part in parts and flower.shape not in shapes:
                wrong.append(f"{flower.type}:{part}")
        need = ["leaf", "stem", "roots"] + (["petal"] if flower.shape not in ("cluster", "spike") else ["floret"])
        need += {"lily": ["stamen", "pistil"], "sunflower": ["disk"], "gerbera": ["disk"],
                 "round": ["center"]}.get(flower.shape, [])
        missing += [f"{flower.type}:{p}" for p in need if p not in parts]
        if len(set(parts)) != len(parts):
            stray.append(flower.type)
        for label in labels:
            if not label["title"] or len(label["text"]) < 40:
                empty.append(f"{flower.type}:{label['part']}")
            a = np.asarray(label["anchors"], dtype=float)
            if label.get("still"):   # a soil layer's: on the block's sides at its depth (checks/check_frames.py)
                low, high = frames.inside()
                on_side = (np.isclose(a[:, 0], low[0]) | np.isclose(a[:, 0], high[0]) | np.isclose(a[:, 2], low[2])
                           | np.isclose(a[:, 2], high[2]))
                if not (on_side.all() and (a[:, 1] < frames.GROUND).all() and (a[:, 1] > low[1]).all()):
                    ground.append(f"{flower.type}:{label['part']}")
                continue
            pts, seeds = (data["root_points"], data["root_seeds"]) if label["roots"] else (data["points"], data["seeds"])
            d = np.linalg.norm(pts[None, :, :].astype(float) - a[:, None, :3], axis=2)
            rows = d.argmin(axis=1)
            if d.min(axis=1).max() > 1e-4 or np.abs(seeds[rows] - a[:, 3]).max() > 1e-5:
                not_points.append(f"{flower.type}:{label['part']}")
            below = a[:, 1] < frames.GROUND if label["roots"] else a[:, 1] > frames.GROUND
            if not below.all():
                ground.append(f"{flower.type}:{label['part']}")
            if label["roots"] and label["title"] != ROOTS[catalog.ROOT_TYPES[flower.type]][0]:
                wrong.append(f"{flower.type}: roots titled {label['title']}")
    seconds = time.perf_counter() - t0
    print("labels by shape:", {shape: sorted(parts) for shape, parts in sorted(sets.items())})
    check(f"{len(flowers)} flowers: each part only on the shapes that have it", not wrong, ", ".join(wrong[:8]))
    check("every bouquet has its common labels and its shape's own", not missing, ", ".join(missing[:8]))
    check("one label per kind of part", not stray, ", ".join(stray[:8]))
    check("every anchor is a real point of the bouquet (place and seed)", not not_points, ", ".join(not_points[:8]))
    check("anchors above the ground; root anchors in the soil", not ground, ", ".join(ground[:8]))
    check("every card has a title and text", not empty, ", ".join(empty[:8]))
    check("building took", True, f"{seconds / len(flowers) * 1000:.0f} ms per bouquet")


def wait_for(condition, timeout=30.0):
    from qtpy.QtTest import QTest
    waited = 0
    while not condition() and waited < timeout * 1000:
        QTest.qWait(20)
        waited += 20
    return condition()


def check_part_pixels(win, save, key):
    """Light up each labeled part straight away (labels off, motion paused) and
    compare with the plain picture: the pixels that brighten must be on that
    part's own points (moved and projected like the shader does), and the
    rest of the picture (the bouquet, the roots, the box) must dim."""
    from qtpy.QtCore import Qt
    from qtpy.QtTest import QTest

    from geometry.helpers import PART_IDS
    from render.labels import to_screen
    from render.motion import HI_DIM, SOIL_FIRST_ID, displace, hair_tips

    view = win.view
    key(Qt.Key_Space)  # pause the motion ...
    key(Qt.Key_M)      # ... and hold the view still (Drag 360: it only turns when dragged)
    QTest.qWait(500)
    d, t = view.current.data, view.time
    R = np.asarray(view.matrix, dtype=float)[:3, :3]
    width, height = win.plotter.render_window.GetSize()
    s = float(win.plotter.devicePixelRatioF())
    pts = displace(d["points"].astype(float), d["seeds"], t)
    hair_root = displace(d["hair_points"].astype(float), d["hair_seeds"], t)
    hair_tip = hair_tips(hair_root, d["hair_vectors"].astype(float), d["hair_seeds"], t)
    roots = displace(d["root_points"].astype(float), d["root_seeds"], t)

    def mask(points, radius=3):
        x, y = to_screen(points @ R.T, view.zoom, view.shift, view.distance, width, height)
        x, y = np.round(x).astype(int), np.round(y).astype(int)
        ok = (x >= 0) & (x < width) & (y >= 0) & (y < height)
        m = np.zeros((height, width), bool)
        m[y[ok], x[ok]] = True
        grown = m.copy()
        for dy in range(-radius, radius + 1):
            for dx in range(-radius, radius + 1):
                grown |= np.roll(np.roll(m, dy, axis=0), dx, axis=1)
        return grown

    keep = np.ones((height, width), bool)  # leave out the menu and the header
    keep[:int(90 * s)] = False
    for x0, y0, x1, y1 in win.menu.avoid_rects():
        keep[max(int(y0 * s), 0):int(y1 * s) + 1, max(int(x0 * s), 0):int(x1 * s) + 1] = False

    def soil_layer(k):
        """The points of soil layer k (by its picture's alpha) on the faces of the block that face the camera."""
        from geometry import frames, soil as soil_pic
        block = view.frame.data["soil"]   # the block (its shape is the same for every soil) ...
        picture, q = frames.soil_block(view.frame.soil_kind)["texture"], np.asarray(block["quads"])   # ... its picture now
        corners, uv = block["points"].astype(float), block["uv"].astype(float)
        middle = corners.mean(axis=0)
        u, v = np.meshgrid(np.linspace(0.01, 0.99, 240), np.linspace(0.01, 0.99, 120))
        u, v = u.ravel()[:, None], v.ravel()[:, None]
        out = []
        for quad in q:
            c, w = corners[quad], uv[quad]
            normal = np.cross(c[1] - c[0], c[3] - c[0])
            normal *= np.sign(normal @ (c.mean(axis=0) - middle))
            eye = np.array([0.0, 0.0, view.distance])
            if (R @ normal) @ (eye - R @ c.mean(axis=0)) <= 0:
                continue   # facing away: hidden
            def mix(x):
                return (1 - u) * (1 - v) * x[0] + u * (1 - v) * x[1] + u * v * x[2] + (1 - u) * v * x[3]
            p3, t = mix(c), mix(w)
            px = np.clip((t[:, 0] * picture.shape[1]).astype(int), 0, picture.shape[1] - 1)
            py = np.clip((t[:, 1] * picture.shape[0]).astype(int), 0, picture.shape[0] - 1)
            layer = np.round((255 - picture[py, px, 3].astype(float)) / soil_pic.LAYER_ALPHA)
            out.append(p3[layer == k])
        return np.vstack(out)

    base_rgb = save("plain")[:height, :width]
    base = base_rgb.sum(axis=2)
    report, good = [], True
    for label in win.labels.labels:
        pid = label["id"]
        view.set_highlight(pid, 1.0)
        QTest.qWait(150)
        img_rgb = save(f"lit_{label['part']}")[:height, :width]
        img = img_rgb.sum(axis=2)
        view.set_highlight(0, 0.0)
        soil = pid >= SOIL_FIRST_ID
        if soil:
            own = soil_layer(pid - SOIL_FIRST_ID)
        elif pid == PART_IDS["roots"]:
            own = roots
        else:
            hairs = d["hair_part_ids"] == pid
            own = np.vstack([pts[d["part_ids"] == pid], hair_root[hairs], hair_tip[hairs]])
        on_part = mask(own)
        brighter = keep & (img > base * 1.04 + 4)
        others = keep & ~mask(own, 5) & (base > 40)
        inside = brighter[on_part].sum() / max(brighter.sum(), 1)
        dimmed = (img[others] < base[others] * 0.8).mean() if others.any() else 1.0
        # How much of the part shows: of the pixels its own points land on (not
        # its hairs), the share that show it. A pixel where something else hides
        # it is just that something dimmed (by HI_DIM); a pixel showing the part
        # is anything else (brighter, or a dark stem now over a bright petal).
        body = own if soil else pts[d["part_ids"] == pid] if pid != PART_IDS["roots"] else roots
        footprint = keep & mask(body, 0)
        if soil:   # where the roots and the bouquet aren't in front of it
            footprint &= ~mask(np.vstack([roots, pts]), 2)
        just_dimmed = np.abs(img_rgb - base_rgb * (1 - HI_DIM)).max(axis=2) <= 12
        showing = (footprint & ~just_dimmed & (img_rgb.max(axis=2) > 20)).sum() / max(footprint.sum(), 1)
        ok = brighter.sum() > 30 and inside > 0.97 and dimmed > 0.9 and showing > SHOWING
        good &= bool(ok)
        report.append(f"{label['title']} {brighter.sum()} px, {inside:.1%} on it, {showing:.0%} of it showing, "
                      f"{dimmed:.0%} of the rest dimmer")
    QTest.qWait(150)
    after = save("plain_again").sum(axis=2)[:height, :width]
    back = np.abs(after - base)[keep].mean()
    key(Qt.Key_M)      # Follow cursor again
    key(Qt.Key_Space)  # the motion goes on
    check("each part lights up only its own pixels; the rest dims", good, "; ".join(report))
    check("then the picture is as before", back < 0.5, f"mean change {back:.2f}")


def check_window(save_dir):
    from qtpy.QtCore import QEvent, QPointF, Qt
    from qtpy.QtGui import QKeyEvent, QMouseEvent
    from qtpy.QtTest import QTest
    from qtpy.QtWidgets import QApplication

    from checks.window_capture import capture_window
    from ui.window import FlowerWindow

    app = QApplication.instance() or QApplication(sys.argv)  # noqa: F841
    win = FlowerWindow(1300, 760)
    started_on = win.labels_on   # on at first; off before any flower shows (the pixel tests), on and off in turn below
    if win.labels_on:
        win.toggle_labels()
    # The backdrop glow off: the dimming test counts the bright pixels, and the backdrop never dims.
    win.set_lights("normal", ("lamp", "fill", "bounce"))
    win.show_box()
    win.request_scene("lily", 3)
    win.show()
    view, plotter, labels, ctrl = win.view, win.plotter, win.labels, win.controller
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

    def mouse(kind, x, y, button=Qt.NoButton):  # logical px in the 3D view, sent to it only
        buttons = Qt.LeftButton if kind == QEvent.MouseButtonPress else Qt.NoButton
        event = QMouseEvent(kind, QPointF(x, y), plotter.mapToGlobal(QPointF(x, y)), button, buttons, Qt.NoModifier)
        QApplication.sendEvent(plotter, event)

    def click(x, y):
        mouse(QEvent.MouseButtonPress, x, y, Qt.LeftButton)
        mouse(QEvent.MouseButtonRelease, x, y, Qt.LeftButton)

    def key(k):
        QApplication.sendEvent(win, QKeyEvent(QEvent.KeyPress, k, Qt.NoModifier))

    def label_center(i=0):  # logical px, where the label is now
        o = labels.placed[i]
        return (o["x"] + o["w"] / 2) / s, (o["y"] + o["h"] / 2) / s

    def shown():
        return [o for o in labels.placed if o["alpha"] > 0.3]

    def rate(seconds=2.0):
        f0 = win.frames
        QTest.qWait(int(seconds * 1000))
        return (win.frames - f0) / seconds

    check("labels are on at first (then turned off here)", started_on and not win.labels_on and not shown()
          and not win.menu.tree.toggles[("view", "labels")])
    QTest.qWait(6500)  # the roots grow
    # Labels off and on in turn, three times: load from other programs then
    # falls on both sides alike (one long run each side was at its mercy).
    off_rates, on_rates = [], []
    for _ in range(3):
        off_rates.append(rate(1.5))
        win.toggle_labels()
        QTest.qWait(300)
        on_rates.append(rate(1.5))
        win.toggle_labels()
        QTest.qWait(600)
    fps_off, fps_on = sorted(off_rates)[1], sorted(on_rates)[1]  # the middle of three
    win.menu.tree.click("view", "labels")
    QTest.qWait(1000)
    placed = shown()
    titles = [label["title"] for label in labels.labels]
    check("the Labels button turns them on, all of them", win.labels_on and len(placed) == len(titles) == 10
          and win.menu.tree.toggles[("view", "labels")], ", ".join(titles))
    check("the frame rate stays the same", fps_on > 0.9 * fps_off,
          f"{fps_off:.0f} -> {fps_on:.0f} fps (off {', '.join(f'{r:.0f}' for r in off_rates)}; "
          f"on {', '.join(f'{r:.0f}' for r in on_rates)})")
    t0 = time.perf_counter()
    for i in range(100):
        win._update_labels(view.time + i / 60, time.perf_counter())
    cost = (time.perf_counter() - t0) * 10
    budget = 0.35 * len(labels.labels)   # ms: drawing grows with the labels (10 with the soil's)
    check("placing and drawing them takes little of a frame", cost < budget,
          f"{cost:.2f} ms for {len(labels.labels)} labels (at most {budget:.1f})")

    w, h = plotter.width() * s, plotter.height() * s
    inside = all(o["x"] >= 9 * s and o["x"] + o["w"] <= w - 9 * s and o["y"] >= 60 * s and o["y"] + o["h"] <= h - 9 * s
                 for o in placed)
    overlap = any(a["x"] < b["x"] + b["w"] and b["x"] < a["x"] + a["w"] and a["y"] < b["y"] + b["h"] and b["y"] < a["y"] + a["h"]
                  for i, a in enumerate(placed) for b in placed[i + 1:])
    menu = [tuple(v * s for v in r) for r in win.menu.avoid_rects(pad=0)]
    on_menu = any(o["x"] < x1 and o["x"] + o["w"] > x0 and o["y"] < y1 and o["y"] + o["h"] > y0
                  for o in placed for x0, y0, x1, y1 in menu)
    check("labels inside the window, apart, clear of the menu", inside and not overlap and not on_menu)

    key(Qt.Key_Space)  # hold still: the roots are thin and sway between the picture and the tips
    QTest.qWait(250)
    img = save("labels_on")
    key(Qt.Key_Space)
    near = []
    for o in labels.placed:  # colored (not white or gray) pixels around each arrow tip: the flower is there
        x, y = int(round(o["tip"][0])), int(round(o["tip"][1]))
        box = img[max(y - 7, 0):y + 8, max(x - 7, 0):x + 8]
        colored = (box.max(axis=2) - box.min(axis=2)) > 30
        near.append(int((colored | (box.max(axis=2) > 12)).sum() if labels.labels[len(near)].get("still")   # dark soil
                        else colored.sum()))
    check("every line points at the flower or its soil (roots are a pixel or two wide)",
          all(n > (2 if label["roots"] else 5) for n, label in zip(near, labels.labels)), ", ".join(f"{t} {n}" for t, n in zip(titles, near)))

    label = placed[0]
    cx, cy = (label["x"] + label["w"] / 2) / s, (label["y"] + label["h"] / 2) / s
    mouse(QEvent.MouseMove, 100, 100)
    before = (ctrl.target_x, ctrl.target_y)
    mouse(QEvent.MouseMove, cx, cy)
    check("hovering a label holds Follow cursor, pointing hand", (ctrl.target_x, ctrl.target_y) == before
          and plotter.cursor().shape() == Qt.PointingHandCursor, str(labels.hit(cx * s, cy * s)))
    mouse(QEvent.MouseMove, 100, 100)
    check("off the labels it follows again", (ctrl.target_x, ctrl.target_y) != before or plotter.cursor().shape() != Qt.PointingHandCursor)

    QTest.qWait(400)  # the last part fades back first
    for _ in range(8):  # the labels sway with the flowers: keep the pointer on this one
        mouse(QEvent.MouseMove, *label_center(1))
        QTest.qWait(50)
    lit = win.highlight
    mouse(QEvent.MouseMove, 100, 100)
    QTest.qWait(400)
    check("hovering a label lights up its part, leaving fades it back",
          lit == (labels.labels[1]["id"], 1.0) and win.highlight == (0, 0.0), f"{titles[1]}: {lit} -> {win.highlight}")

    click(*label_center())
    QTest.qWait(300)
    check("clicking a label opens its card, its part stays lit", labels.open == 0 and labels.card_rect is not None
          and win.highlight == (labels.labels[0]["id"], 1.0), titles[0])
    x0, y0, x1, y1 = labels.card_rect
    card_inside = x0 >= 9 * s and x1 <= w - 9 * s and y0 >= 9 * s and y1 <= h - 9 * s
    covers = any(i != labels.open and o["alpha"] > 0.3 and o["x"] < x1 and o["x"] + o["w"] > x0
                 and o["y"] < y1 and o["y"] + o["h"] > y0 for i, o in enumerate(labels.placed))
    check("the card is inside the window and covers no label", card_inside and not covers)
    save("card")
    yaw = ctrl.yaw
    click((x0 + x1) / 2 / s, (y0 + y1) / 2 / s)
    check("clicking the card keeps it open, no drag", labels.open == 0 and not ctrl.dragging)
    QTest.qWait(200)
    key(Qt.Key_Escape)
    check("Esc closes the card", labels.open is None)
    click(*label_center())
    QTest.qWait(200)
    cx0, cy0, cx1, cy1 = labels.close_rect
    click((cx0 + cx1) / 2 / s, (cy0 + cy1) / 2 / s)
    check("the x closes it", labels.open is None)
    click(*label_center())
    QTest.qWait(200)
    opened = labels.open == 0
    click(650, 700)
    mouse(QEvent.MouseButtonRelease, 650, 700, Qt.LeftButton)
    check("a click elsewhere closes it", opened and labels.open is None and abs(ctrl.yaw - yaw) < 0.5)

    key(Qt.Key_L)
    QTest.qWait(800)
    check("L turns them off", not win.labels_on and not [o for o in labels.placed if o["alpha"] > 0.02])
    check_part_pixels(win, save, key)
    key(Qt.Key_L)
    QTest.qWait(800)
    check("and on again", win.labels_on and len(shown()) == 10)

    click(*label_center())
    opened = labels.open == 0
    win.request_scene("sunflower", 2)
    QTest.qWait(900)
    check("labels and card fade out while bouquets change", opened and not shown() and labels.open is None)
    wait_for(lambda: not win.busy and win.change is None)
    layer = view.current
    QTest.qWait(1200)
    parts = [label["part"] for label in labels.labels]
    early = len(shown())
    # The new plant grows (geometry/growth.py): each label once its part has grown.
    wait_for(lambda: layer.grow_clock > max(label["born"] for label in labels.labels) + 1.0, 20)
    QTest.qWait(300)
    check("the new bouquet's labels come back as its parts grow", "disk" in parts and early < len(parts),
          f"{early} of {len(parts)} early: " + ", ".join(parts))
    check("then all of them, the roots' too", len(shown()) == len(parts) and layer.roots_grown)
    save("sunflower")

    state = win.state()
    check("the choice is remembered", state.get("labels") is True)
    win.close()
    win2 = FlowerWindow(1300, 760)
    win2.restore(state)
    check("restored on", win2.labels_on and win2.menu.tree.toggles[("view", "labels")])
    win2.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--save")
    parser.add_argument("--quick", action="store_true")
    args = parser.parse_args()
    # The window first: building bouquets in this process leaves ~280k Python
    # objects behind that the garbage collector keeps rescanning, which costs
    # frames (with or without labels). The app's window never builds them: its
    # worker process does.
    check_window(args.save)
    check_data(args.quick)
    print("ALL PASS" if all(results) else f"{results.count(False)} FAILED")
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main())
