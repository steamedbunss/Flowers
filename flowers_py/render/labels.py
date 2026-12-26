"""Where the part labels and their arrows go on screen, every frame.

The page (web/garden/labels.js, layoutLabels) does the same in JavaScript; keep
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

from .motion import HEAD_OPEN, LEAF_OPEN, NO_VITAL, displace, droop, open_up, wilt_of

GAP = 26.0        # logical px between the bouquet's outline and a label
SPACE = 6.0       # logical px between stacked labels
EDGE = 10.0       # logical px kept free at the window's edges
TOP = 64.0        # logical px kept free at the top (the header)
FALLEN = 0.6      # petals dropped this far (geometry/lifecycle.py): nothing left up there for their label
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
        self.card_at = None  # the open card's top-left (update)
        self.pos = [None] * n
        self.alpha = [0.0] * n

    def update(self, t, matrix, f, shift, distance, width, height, sizes, scale=1.0, avoid=(), dt=1 / 60,
               show=True, roots_shown=True, grown=math.inf, floor=None, gust=0.0, stress=(0.0, 0.0, 0.0, 0.0), vital=NO_VITAL,
               stress2=(0.0, 0.0, 0.0, 0.0), sway=1.0, open_label=None, card_size=None):
        """Place the labels for this frame. matrix: R (3 x 3 or 4 x 4); sizes:
        each label's (w, h) in pixels; avoid: (x0, y0, x1, y1) rectangles to
        keep clear (pixels); grown: the plant's growth clock (seconds,
        geometry/growth.py): a label shows once its part has started growing
        and points only at anchors grown by then; floor: the labels stay above
        this (pixels from the top; the growth slider); gust: the weather's wind
        (render/motion.py gust_offset), which leans the plant; stress: how stressed
        it is (geometry/conditions.py), which wilts it (render/motion.py droop), and how it fails or ages (vital: its
        petals' labels go once most have dropped);
        open_label, card_size: the label whose card is open and the card's (w, h): the card is placed
        (self.card_at, its top-left) and the other labels move out of its way (clear_card). Returns one dict
        per label: x, y, w, h (its box, top-left), tip and start (the arrow), alpha, side (+1 right, -1 left)."""
        R = np.asarray(matrix, dtype=float)[:3, :3]
        outline = np.vstack([self.outline, self.root_outline]) if roots_shown else self.outline
        ox, oy = to_screen(outline @ R.T, f, shift, distance, width, height)
        middle = float(np.median(ox)) if len(ox) else width / 2
        cx, cz = self.axis_xz
        moved_all, q_all = {}, {}
        drop = vital[3] if len(vital) > 3 else 0.0
        for roots, (stacked, _) in self._groups.items():
            p, seeds = stacked[:, :3], stacked[:, 3]
            if roots is False and grown < self._opened_by and drop < 1.0:   # a bud still opening: its anchors with it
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
            right = max(float(ox[band].max()) if band.any() else tip[0], tip[0])
            left = min(float(ox[band].min()) if band.any() else tip[0], tip[0])

            def fit_x(x):
                return min(max(x, EDGE * scale), width - EDGE * scale - w)
            x, x_alt = fit_x(right + GAP * scale), fit_x(left - GAP * scale - w)  # (the other side: if the card leaves no room)
            if side < 0:
                x, x_alt = x_alt, x
            wanted = (show and (roots_shown or not label["roots"]) and (label["roots"] or grown >= label.get("born", 0.0))
                      and not (drop > FALLEN and label["part"] in ("petal", "floret")))
            out.append({"x": x, "x_alt": x_alt, "y": tip[1] - h / 2, "w": w, "h": h, "tip": tip, "side": side,
                        "goal": (DIM + (1 - DIM) * facing) if wanted else 0.0})

        bottom = height if floor is None else min(height, floor)
        for o in out:
            o["natural"] = o["y"]
        for side in (1, -1):
            stack_column([o for o in out if o["side"] == side], avoid, bottom, scale)
        # The open card: placed from this layout (so it never chases labels moving out of its way), then the
        # other labels move out of its way. Same as web/garden/labels.js layoutLabels.
        self.card_at = None
        if open_label is not None and card_size is not None and open_label < len(out) and out[open_label]["goal"] > 0.01:
            o, (cw, ch) = out[open_label], card_size
            self.card_at = card_place(o, cw, ch, width, height, scale, out, avoid, floor)
            x, y, sp = *self.card_at, SPACE * scale
            clear_card(out, o, (x - sp, y - sp, x + cw + sp, y + ch + sp), avoid, bottom, scale)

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
            for key in ("natural", "x_alt"):
                o.pop(key)
        return out


def stack_column(labels, avoid, bottom, scale=1.0, blocks=()):
    """One side's labels, top to bottom: below the top and the menu (avoid),
    above `bottom` (the growth slider), apart, each as near its part
    ("natural": where it would be alone) as that allows. blocks: rectangles
    they must not overlap either (the open card, its label): a label in a
    block's way goes above it if there is room, else below. Returns the labels
    that still don't fit (they overlap a block, or are pushed off the top).
    Same as web/shared/cards.js stackColumn."""
    space, top0 = SPACE * scale, TOP * scale
    column = sorted(labels, key=lambda o: o["natural"])

    def across(o, r):
        return o["x"] < r[2] and o["x"] + o["w"] > r[0]

    def hit(o, r):
        return across(o, r) and o["y"] < r[3] and o["y"] + o["h"] > r[1]

    top = top0
    for o in column:
        first = top0
        for r in avoid:  # under the menu, if it is in the way
            if across(o, r) and o["natural"] < r[3]:
                first = max(first, r[3] + space)
        o["y"] = max(o["natural"], first, top)
        for _ in range(len(blocks) + 1):
            r = next((r for r in blocks if hit(o, r)), None)
            if r is None:
                break
            above = r[1] - space - o["h"]
            o["y"] = above if above >= max(first, top) and o["natural"] + o["h"] / 2 < (r[1] + r[3]) / 2 else r[3] + space
        top = o["y"] + o["h"] + space
    low = bottom - EDGE * scale  # and back up from the bottom
    for o in reversed(column):
        o["y"] = min(o["y"], low - o["h"])
        r = next((r for r in blocks if hit(o, r)), None)
        if r is not None:
            o["y"] = min(o["y"], r[1] - space - o["h"])
        low = o["y"] - space
    return [o for o in column if o["y"] < top0 - 0.5 or any(hit(o, r) for r in blocks)]


def clear_card(out, open_label, card, avoid, bottom, scale=1.0):
    """The open card's way cleared: each side's labels stacked again around it
    and its label (which stay put); those with no room left on their side go
    to the other side (once). Same as web/shared/cards.js clearCard."""
    o = open_label
    blocks = (card, (o["x"], o["y"], o["x"] + o["w"], o["y"] + o["h"]))
    side = o["side"]
    for p in stack_column([p for p in out if p is not o and p["side"] == side], avoid, bottom, scale, blocks):
        p["side"], p["x"] = -side, p["x_alt"]
    stack_column([p for p in out if p is not o and p["side"] == -side], avoid, bottom, scale, blocks)


def card_place(label, card_w, card_h, width, height, scale=1.0, others=(), avoid=(), floor=None):
    """Top-left corner of the card for a placed label: beside it, away from
    the bouquet and clear of the other labels on that side (`others`: all the
    placed labels), else under it, else above it, lined up with its outer edge,
    else beside it over the bouquet (a narrow window has no room between the
    menu and the label):
    the first of these that, pushed sideways out of the menu if it is in the
    way (`avoid`: (x0, y0, x1, y1) rectangles), fits in the window above `floor`
    (the growth slider, pixels) without covering the menu or its own label.
    None fits (a small window): the first, inside the window. Same as
    web/shared/cards.js cardPlace."""
    gap, edge = CARD_GAP * scale, EDGE * scale
    bottom = height if floor is None else min(height, floor)

    def fit_x(x):
        return min(max(x, edge), width - edge - card_w)

    def fit_y(y):
        return min(max(y, edge), bottom - edge - card_h)

    def hits(x, y, rect):
        x0, y0, x1, y1 = rect
        return x < x1 and x + card_w > x0 and y < y1 and y + card_h > y0

    own = (label["x"], label["y"], label["x"] + label["w"], label["y"] + label["h"])
    y_beside = fit_y(label["y"] + label["h"] / 2 - card_h / 2)
    column = [o for o in others if o is not label and o["side"] == label["side"] and o.get("alpha", o.get("goal", 0.0)) > 0.01
              and o["y"] < y_beside + card_h and o["y"] + o["h"] > y_beside] + [label]
    right, left = max(o["x"] + o["w"] for o in column), min(o["x"] for o in column)
    tries = []
    if label["side"] > 0 and right + gap + card_w <= width - edge:
        tries.append((right + gap, y_beside))
    elif label["side"] < 0 and left - gap - card_w >= edge:
        tries.append((left - gap - card_w, y_beside))
    x_under = label["x"] if label["side"] > 0 else label["x"] + label["w"] - card_w
    x_inner = label["x"] - gap - card_w if label["side"] > 0 else label["x"] + label["w"] + gap
    tries += [(x_under, label["y"] + label["h"] + gap), (x_under, label["y"] - gap - card_h), (x_inner, y_beside)]
    for x, y in tries:
        x = fit_x(x)
        if y < edge or y + card_h > bottom - edge:
            continue
        for rect in avoid:  # out of the menu's way, to the side with more room
            if hits(x, y, rect):
                x = fit_x(rect[2] + gap if (rect[0] + rect[2]) / 2 < x + card_w / 2 else rect[0] - gap - card_w)
        if not any(hits(x, y, rect) for rect in avoid) and not hits(x, y, own):
            return x, y
    x, y = tries[0]
    return fit_x(x), fit_y(y)


def outline_points(points, count=900, seed=7):
    """A fixed sample of these points (the bouquet's, or its roots'), for the outline."""
    points = np.asarray(points, dtype=float).reshape(-1, 3)
    if len(points) <= count:
        return points
    return points[np.random.default_rng(seed).choice(len(points), count, replace=False)]
