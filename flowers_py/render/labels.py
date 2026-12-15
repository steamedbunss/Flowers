"""Where the part labels and their arrows go on screen, every frame.

The page (web/template.html, layoutLabels) does the same in JavaScript; keep
the two alike. Sizes are pixels; `scale` is pixels per logical (CSS) pixel.

Each label (geometry/labels.py) has a few anchors: points of the bouquet
with their motion seeds. Every frame, for each label:

1. Its anchors are moved like the points they are (render/motion.py
   displace, the roots too; the soil's layers stay put), turned by R and projected like the
   shader does:  x = (q.x f / aspect / w + 1) W / 2,
                 y = (1 - (q.y + shift) f / w) H / 2,   w = D - q.z.
   The arrow points at the anchor nearest the viewer (largest q.z); another
   one takes over only once it is SWITCH nearer, so the arrow doesn't flicker
   between two petals. The tip is drawn exactly there, unsmoothed, so it
   stays on its part.
2. Facing: compared with the bouquet's middle axis at the same height, an
   anchor on the far side (q.z behind the axis) dims the label to 35%.
3. Place: a label goes on the side of the bouquet its tip is on, just
   outside the bouquet's outline at that height (OUTLINE points of the
   bouquet, turned and projected), GAP away.
4. Stacking: on each side, labels sorted by height are pushed apart (SPACE),
   kept below the header and the menu (`avoid` rectangles) and inside the
   window (EDGE).
5. Labels glide to their place (EASE per second) and fade in and out (FADE).
"""
import math

import numpy as np

from .motion import HEAD_OPEN, LEAF_OPEN, displace, droop, open_up, wilt_of

GAP = 26.0        # logical px between the bouquet's outline and a label
SPACE = 6.0       # logical px between stacked labels
EDGE = 10.0       # logical px kept free at the window's edges
TOP = 64.0        # logical px kept free at the top (the header)
SWITCH = 0.12     # scene units nearer the viewer for another anchor to take over
DIM = 0.35        # a label whose part faces away is shown this strong
EASE = 10.0       # per second: how fast labels glide to their place
FADE = 8.0        # per second: how fast they fade in and out
CARD_GAP = 8.0    # logical px between a label and its card


def smoothstep(a, b, x):
    t = min(max((x - a) / (b - a), 0.0), 1.0)
    return t * t * (3 - 2 * t)


def _anchor_rows(anchors):
    a = np.asarray(anchors, dtype=float)
    a = a.reshape(len(anchors), -1) if len(anchors) else np.zeros((0, 11))
    return np.hstack([a, np.zeros((len(a), 11 - a.shape[1]))])   # no born / opening: zeros


def _group(label):
    """Which anchors move together: the bouquet's (False), the roots' (True), the soil's ("still")."""
    return "still" if label.get("still") else bool(label["roots"])


def to_screen(q, f, shift, distance, width, height):
    """Turned points (N x 3) to window pixels (x right, y down)."""
    w = distance - q[:, 2]
    x = (q[:, 0] * f / (width / height) / w + 1.0) * 0.5 * width
    y = (1.0 - (q[:, 1] + shift) * f / w) * 0.5 * height
    return x, y


class LabelLayout:
    """The labels of one bouquet. update() places them for a frame."""

    def __init__(self, labels, outline, axis_xz, root_outline=()):
        self.labels = labels
        # [x, y, z, seed, born, pivot, axis] (older label data has no born or opening: zeros)
        self.anchors = [_anchor_rows(label["anchors"]) for label in labels]
        # All anchors in three arrays (bouquet, roots, the still soil's), moved together each frame.
        self._groups = {}
        self._group_of = [_group(label) for label in labels]
        for roots in (False, True, "still"):
            which = [i for i, g in enumerate(self._group_of) if g == roots]
            if which:
                stacked = np.vstack([self.anchors[i] for i in which])
                starts = np.cumsum([0] + [len(self.anchors[i]) for i in which])
                self._groups[roots] = (stacked, {i: (starts[k], starts[k + 1]) for k, i in enumerate(which)})
        # When the last bud or leaf with an anchor has opened (after that its anchors stay as built).
        bouquet = self._groups.get(False, (np.zeros((0, 11)),))[0]
        self._opened_by = float((bouquet[:, 4] + np.where(np.linalg.norm(bouquet[:, 8:11], axis=1) > 1.5, LEAF_OPEN,
                                                            HEAD_OPEN)).max(initial=0.0))
        self.outline = np.asarray(outline, dtype=float).reshape(-1, 3)
        self.root_outline = np.asarray(root_outline, dtype=float).reshape(-1, 3)
        self.axis_xz = axis_xz
        n = len(labels)
        self.chosen = [0] * n
        self.pos = [None] * n
        self.alpha = [0.0] * n

    def update(self, t, matrix, f, shift, distance, width, height, sizes, scale=1.0, avoid=(), dt=1 / 60,
               show=True, roots_shown=True, grown=math.inf, floor=None, gust=0.0, stress=(0.0, 0.0, 0.0, 0.0), vital=(0.0, 0.0, 0.0),
               stress2=(0.0, 0.0, 0.0, 0.0), sway=1.0):
        """Place the labels for this frame. matrix: R (3 x 3 or 4 x 4); sizes:
        each label's (w, h) in pixels; avoid: (x0, y0, x1, y1) rectangles to
        keep clear (pixels); grown: the plant's growth clock (seconds,
        geometry/growth.py): a label shows once its part has started growing
        and points only at anchors grown by then; floor: the labels stay above
        this (pixels from the top; the growth slider); gust: the weather's wind
        (render/motion.py gust_offset), which leans the plant; stress: how stressed
        it is (geometry/conditions.py), which wilts it (render/motion.py droop), and in Flower Sim how it fails (vital). Returns one dict per label: x, y, w, h (its box,
        top-left), tip and start (the arrow), alpha, side (+1 right, -1 left)."""
        R = np.asarray(matrix, dtype=float)[:3, :3]
        outline = np.vstack([self.outline, self.root_outline]) if roots_shown else self.outline
        ox, oy = to_screen(outline @ R.T, f, shift, distance, width, height)
        middle = float(np.median(ox)) if len(ox) else width / 2
        cx, cz = self.axis_xz
        moved_all, q_all = {}, {}
        for roots, (stacked, _) in self._groups.items():
            p, seeds = stacked[:, :3], stacked[:, 3]
            if roots is False and grown < self._opened_by:   # a bud still opening: its anchors with it
                p = open_up(p, stacked[:, 5:11], stacked[:, 4], grown)[0]
            if roots is False and wilt_of(stress, vital, stress2) > 0:   # wilting: its heads and leaves hang
                p = droop(p, stacked[:, 5:11], stress, vital, stress2)
            # roots sway like the rest; the soil stays put
            moved_all[roots] = p.copy() if roots == "still" else displace(p.copy(), seeds, t, gust, sway)
            q_all[roots] = moved_all[roots] @ R.T
        out = []
        for i, label in enumerate(self.labels):
            w, h = sizes[i]
            roots = self._group_of[i]
            a, b = self._groups[roots][1][i]
            moved, q = moved_all[roots][a:b], q_all[roots][a:b]
            ready = self._groups[roots][0][a:b, 4] <= grown
            if not ready.any():
                ready = np.ones(len(q), bool)  # not shown yet: placed as if grown
            depth = np.where(ready, q[:, 2], -np.inf)
            best, current = int(np.argmax(depth)), min(self.chosen[i], len(q) - 1)
            if not ready[current] or q[best, 2] > q[current, 2] + SWITCH:
                current = best
            self.chosen[i] = current
            tx, ty = to_screen(q[current:current + 1], f, shift, distance, width, height)
            tip = (float(tx[0]), float(ty[0]))
            axis_z = (R @ np.array([cx, moved[current, 1], cz]))[2]
            facing = smoothstep(-0.35, 0.05, q[current, 2] - axis_z)
            side = 1 if tip[0] >= middle else -1
            band = np.abs(oy - tip[1]) < max(h, 18 * scale)
            if side > 0:
                reach = max(float(ox[band].max()) if band.any() else tip[0], tip[0])
                x = reach + GAP * scale
            else:
                reach = min(float(ox[band].min()) if band.any() else tip[0], tip[0])
                x = reach - GAP * scale - w
            x = min(max(x, EDGE * scale), width - EDGE * scale - w)
            wanted = show and (roots_shown or not label["roots"]) and grown >= label.get("born", 0.0)
            out.append({"x": x, "y": tip[1] - h / 2, "w": w, "h": h, "tip": tip, "side": side,
                        "goal": (DIM + (1 - DIM) * facing) if wanted else 0.0})

        for side in (1, -1):
            column = sorted((o for o in out if o["side"] == side), key=lambda o: o["y"])
            low = (height if floor is None else min(height, floor)) - EDGE * scale
            for k, o in enumerate(column):
                top = TOP * scale
                for x0, y0, x1, y1 in avoid:  # under the menu, if it is in the way
                    if o["x"] < x1 and o["x"] + o["w"] > x0 and o["y"] < y1:
                        top = max(top, y1 + SPACE * scale)
                if k:
                    top = max(top, column[k - 1]["y"] + column[k - 1]["h"] + SPACE * scale)
                o["y"] = max(o["y"], top)
            for k in range(len(column) - 1, -1, -1):  # and back up from the bottom
                o = column[k]
                o["y"] = min(o["y"], low - o["h"])
                low = o["y"] - SPACE * scale

        glide = 1.0 - math.exp(-dt * EASE)
        fade = 1.0 - math.exp(-dt * FADE)
        for i, o in enumerate(out):
            if self.pos[i] is None or self.alpha[i] < 0.02:
                self.pos[i] = (o["x"], o["y"])  # (re)appearing: straight to its place
            else:
                px, py = self.pos[i]
                self.pos[i] = (px + (o["x"] - px) * glide, py + (o["y"] - py) * glide)
            self.alpha[i] += (o.pop("goal") - self.alpha[i]) * fade
            o["x"], o["y"] = self.pos[i]
            o["alpha"] = self.alpha[i]
            o["start"] = (o["x"] if o["side"] > 0 else o["x"] + o["w"], o["y"] + o["h"] / 2)
        return out


def card_place(label, card_w, card_h, width, height, scale=1.0, others=()):
    """Top-left corner of the card for a placed label: beside it, away from
    the bouquet and clear of the other labels on that side (`others`: all the
    placed labels) if there is room; otherwise under it (or above it), lined
    up with its outer edge. Always inside the window."""
    gap, edge = CARD_GAP * scale, EDGE * scale
    y = min(max(label["y"] + label["h"] / 2 - card_h / 2, edge), height - edge - card_h)
    column = [o for o in others if o["side"] == label["side"] and o["alpha"] > 0.01
              and o["y"] < y + card_h and o["y"] + o["h"] > y] + [label]
    if label["side"] > 0 and max(o["x"] + o["w"] for o in column) + gap + card_w <= width - edge:
        x = max(o["x"] + o["w"] for o in column) + gap
    elif label["side"] < 0 and min(o["x"] for o in column) - gap - card_w >= edge:
        x = min(o["x"] for o in column) - gap - card_w
    else:
        x = label["x"] if label["side"] > 0 else label["x"] + label["w"] - card_w
        y = label["y"] + label["h"] + gap
        if y + card_h > height - edge:
            y = label["y"] - gap - card_h
    x = min(max(x, edge), width - edge - card_w)
    y = min(max(y, edge), height - edge - card_h)
    return x, y


def outline_points(points, count=900, seed=7):
    """A fixed sample of these points (the bouquet's, or its roots'), for the outline."""
    points = np.asarray(points, dtype=float).reshape(-1, 3)
    if len(points) <= count:
        return points
    return points[np.random.default_rng(seed).choice(len(points), count, replace=False)]
