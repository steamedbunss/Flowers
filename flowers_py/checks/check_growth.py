"""Check the whole-plant growth times (geometry/growth.py) for every flower:

  * every point and hair has a born time, from when the stems start until
    the last head has opened (roots: 0..GROW_SECONDS);
  * stems grow upward from the root without gaps: born rises along the stem
    and no step between neighbors along it is long;
  * each leaf appears whole, only once its stem has risen to its base, and
    unrolls about its base (its "open" data: its base, its axis x LEAF):
    at first within LEAF_SIZE of its full reach and folded to LEAF_FOLD of
    its width, fully open exactly as built (render/motion.py open_up);
  * each head (flower, wilted flower, bud) appears whole, only once its stem
    has reached it, as a small closed bud about its center (BUD_SIZE x
    BUD_CLOSED of its spread), and opens to exactly as built; heads are the
    last to finish; the growth's end (stages) is when the last one has opened;
  * hairs come with the surface they grow from, and open with it;
  * the labels show from their first anchor's time, and every anchor has one
    (and the bouquet's anchors their point's opening data);
  * the bouquet is the same as without growth (checks/check_build_match.py
    compares the arrays byte for byte).

    python checks/check_growth.py [flower ...]
"""
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))
import catalog  # noqa: E402
from geometry import growth, scene  # noqa: E402
from geometry.frames import GROUND  # noqa: E402
from geometry.roots import GROW_SECONDS  # noqa: E402
from render.motion import BUD_CLOSED, BUD_SIZE, LEAF_FOLD, LEAF_SIZE, open_up  # noqa: E402

EPS = 0.02          # seconds of slack
GAP = 0.25          # the longest wait between neighbors along a stem (s)
HAIR_LAG = 0.3      # a hair is born within this of the surface points around it


def build(flower_type, seed):
    """build_scene, also returning the cloud (its growth rules per point)."""
    made = []
    original = scene.BuildContext

    class Recording(original):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, **kwargs)
            made.append(self)

    scene.BuildContext = Recording
    try:
        data = scene.build_scene(flower_type, seed)
    finally:
        scene.BuildContext = original
    cloud = made[0].cloud
    keys = np.repeat(np.array(cloud._grows, dtype=np.int64), [len(p) for p in cloud._pos])
    hair_keys = np.repeat(np.array(cloud._hair_grows, dtype=np.int64), [len(p) for p in cloud._hair_pos])
    return data, {i + 1: r for i, r in enumerate(cloud.rules)}, keys, hair_keys


def check_flower(flower_type, seed):
    data, rules, keys, hair_keys = build(flower_type, seed)
    p, born = data["points"].astype(float), data["born"].astype(float)
    hp, hborn = data["hair_points"].astype(float), data["hair_born"].astype(float)
    problems = []
    last = growth.STEM_TOP + growth.HEAD_OPEN
    if not (np.isfinite(born).all() and born.min() >= growth.STEM_START - EPS and born.max() <= last + EPS):
        problems.append(f"points born {born.min():.2f}..{born.max():.2f}")
    if len(hborn) and not (hborn.min() >= growth.STEM_START - EPS and hborn.max() <= last + EPS):
        problems.append(f"hairs born {hborn.min():.2f}..{hborn.max():.2f}")
    rb = data["root_born"]
    if len(rb) and not (rb.min() >= 0 and rb.max() <= GROW_SECONDS + EPS):
        problems.append(f"roots born {rb.min():.2f}..{rb.max():.2f}")

    stems = {k: r for k, r in rules.items() if r["kind"] == "stem"}
    stem_rows = np.flatnonzero(np.isin(keys, list(stems)))
    stem_top = {}   # head center -> when its stem reaches it
    for key, rule in stems.items():
        rows = np.flatnonzero(keys == key)
        rows = rows[p[rows, 1] >= GROUND]                      # what shows (the rest is cut off)
        head = np.asarray(rule["curve"][0], dtype=float)
        d_head = np.linalg.norm(p[rows] - head, axis=1)
        d_root = np.linalg.norm(p[rows] - np.asarray(rule["curve"][2]), axis=1)
        order = np.argsort(born[rows])
        steps = np.diff(born[rows][order])
        if np.corrcoef(born[rows], -d_head)[0, 1] < 0.9 or np.corrcoef(born[rows], d_root)[0, 1] < 0.9:
            problems.append("a stem doesn't grow upward")
        if steps.max(initial=0) > GAP:
            problems.append(f"a stem has a gap of {steps.max():.2f} s")
        stem_top[tuple(head)] = born[rows][d_head < 0.08].min() if (d_head < 0.08).any() else born[rows].max()

    opening, hair_opening = data["open"].astype(float), data["hair_open"].astype(float)
    if np.abs(opening[np.isin(keys, list(stems)) | (keys == 0)]).max(initial=0) > 0:
        problems.append("a stem (or a piece without a rule) has opening data")

    def across(q, pivot, axis):
        """How far each point is from the axis through the pivot."""
        d = q - pivot
        return np.linalg.norm(d - (d @ axis)[:, None] * axis, axis=1)

    for key, rule in rules.items():
        rows = np.flatnonzero(keys == key)
        hrows = np.flatnonzero(hair_keys == key)
        if rule["kind"] in ("leaf", "head") and len(rows):
            pivot = np.asarray(rule["origin" if rule["kind"] == "leaf" else "center"], dtype=float)
            kind = growth.LEAF if rule["kind"] == "leaf" else growth.HEAD
            want = np.concatenate([pivot, kind * growth._unit(rule.get("axis", (0.0, 1.0, 0.0)))])
            if not (np.allclose(opening[rows], want, atol=1e-5) and np.allclose(hair_opening[hrows], want, atol=1e-5)):
                problems.append(f"a {rule['kind']}'s points don't all carry its pivot and axis")
            if np.ptp(born[rows]) > 1e-6 or (len(hrows) and np.abs(hborn[hrows] - born[rows][0]).max() > 1e-6):
                problems.append(f"a {rule['kind']} doesn't appear whole")
            start = born[rows][0]
            closed, _ = open_up(p[rows], opening[rows], born[rows], start)
            whole, _ = open_up(p[rows], opening[rows], born[rows], 1e6)
            axis = want[3:] / kind
            reach = np.linalg.norm(p[rows] - pivot, axis=1).max()
            if np.abs(whole - p[rows]).max() > 1e-6:
                problems.append(f"a {rule['kind']} fully open isn't as built")
        if rule["kind"] == "leaf" and len(rows):
            # The stem has risen to the base: some stem point at least that high is born by then.
            high = stem_rows[p[stem_rows, 1] >= pivot[1] - 0.02]
            reached = born[high].min() if len(high) else growth.STEM_START
            if born[rows].min() < reached - EPS:
                problems.append(f"a leaf starts at {born[rows].min():.2f} s, before its stem reaches it ({reached:.2f} s)")
            if (np.linalg.norm(closed - pivot, axis=1).max() > LEAF_SIZE * reach + 1e-6
                    or across(closed, pivot, axis).max() > LEAF_SIZE * LEAF_FOLD * across(p[rows], pivot, axis).max() + 1e-6):
                problems.append("a leaf doesn't start small and folded")
        if rule["kind"] == "head" and len(rows):
            reached = stem_top.get(tuple(pivot))
            if reached is None:
                problems.append("a head without a stem")
            elif born[rows].min() < reached - EPS:
                problems.append(f"a head opens at {born[rows].min():.2f} s, before its stem reaches it ({reached:.2f} s)")
            if across(closed, pivot, axis).max() > BUD_SIZE * BUD_CLOSED * across(p[rows], pivot, axis).max() + 1e-6:
                problems.append("a head doesn't start as a small closed bud")
        if len(hrows) and len(rows):
            # each hair: born near the surface points around its root
            sample = hrows[:: max(1, len(hrows) // 300)]
            near = np.argmin(((hp[sample, None] - p[rows][None]) ** 2).sum(axis=2), axis=1)
            lag = np.abs(hborn[sample] - born[rows][near]).max()
            if lag > HAIR_LAG:
                problems.append(f"hairs born {lag:.2f} s apart from their surface")

    heads = np.isin(keys, [k for k, r in rules.items() if r["kind"] == "head"])
    leaves = np.isin(keys, [k for k, r in rules.items() if r["kind"] == "leaf"])
    finish = born + np.where(heads, growth.HEAD_OPEN, np.where(leaves, growth.LEAF_OPEN, 0.0))
    if heads.any() and finish[heads].max() < finish[~heads].max() - EPS:
        problems.append("something finishes after the heads")
    end = max(finish.max(), float(data["root_born"].max(initial=0)), hborn.max(initial=0))
    if abs(data["growth"]["end"] - end) > 1e-3:
        problems.append(f"the growth ends at {data['growth']['end']:.2f} s, the last head opens at {end:.2f} s")

    for label in data["labels"]:
        a = np.asarray(label["anchors"], dtype=float)
        width = 5 if label["roots"] or label.get("still") else 11
        if a.shape[1] != width or abs(label["born"] - a[:, 4].min()) > 1e-6:
            problems.append(f"label {label['title']}: {a.shape[1]} values an anchor, born {label['born']} vs anchors "
                            f"{a[:, 4].min():.3f}")
    return problems, born


def main():
    names = sys.argv[1:] or [f.type for f in catalog.FLOWERS]
    failed = 0
    for name in names:
        problems, born = check_flower(name, 3)
        failed += bool(problems)
        print(f"{'FAIL' if problems else 'PASS'} {name:18s} born {born.min():.2f}..{born.max():.2f} s"
              + (": " + "; ".join(sorted(set(problems))) if problems else ""))
    print("ALL PASS" if not failed else f"{failed} FAILED")
    return failed


if __name__ == "__main__":
    sys.exit(1 if main() else 0)
