"""When each point of the bouquet grows: its `born` time in seconds.

The whole plant grows from the soil up, after the roots (geometry/roots.py,
born 0..GROW_SECONDS) have started:

  * stems: each rises from the shared root (scene.ROOT, just below the
    ground) toward its head at one speed for the bouquet, starting at
    STEM_START; the longest one reaches its head at STEM_TOP. A stem point is
    born when the stem's tip passes it (its distance along the stem's curve);
  * leaves: each appears when the first stem has risen to the leaf's height,
    small and folded lengthwise, and unrolls, widening and growing out from
    its base, over LEAF_OPEN seconds;
  * heads (flowers, the wilted flower, buds): each appears as a small closed
    bud when its stem reaches it (so the lower heads first), swells, and opens
    over HEAD_OPEN seconds, its petals turning out from round its axis;
  * hairs: born with the surface they grow from (the same rule, at their root).

Opening (heads and leaves) is a change of shape, worked out on the graphics
card (render/motion.py GLSL_OPEN, the same as open_up there): each point
carries its piece's pivot (the head's center, the leaf's base) and axis (the
head's, or the leaf's main direction), times 1 for a head and 2 for a leaf
(0: it doesn't open) in data["open"] / data["hair_open"] (N x 6). Fully open,
every point is exactly where the builder put it.

The builders say which rule a piece of the cloud follows with
BuildContext.grow(); born_times() works the times out after Cloud.build().
No random numbers are drawn, so the bouquet is the same with or without it.
The graphics card shows a point once the growth clock has passed its time
(render/motion.py), with a short glow like the roots'.
"""
import numpy as np

STEM_START = 1.0   # the stems start rising (the roots started at 0)
STEM_TOP = 6.0     # the longest stem reaches its head
LEAF_OPEN = 1.2    # a leaf unrolls in this long (render/motion.py LEAF_OPEN)
HEAD_OPEN = 1.8    # a head swells and opens in this long (render/motion.py HEAD_OPEN)
HEAD, LEAF = 1.0, 2.0   # the length of a point's opening axis says which way it opens
# The page packs each point's piece (1..MAX_PIECES, 0: none) into its code as
# PIECE_CODE x piece (web/garden/web_entry.py; render/motion.py GLSL_OPEN).
MAX_PIECES, PIECE_CODE = 24, 32768.0
SAMPLES = 256      # points along each stem's curve, to measure distances on it


def _curve(start, control, end):
    """The stem's curve from the root (end) to the head (start): positions
    (SAMPLES, 3) and the distance along it from the root (SAMPLES,)."""
    t = np.linspace(1.0, 0.0, SAMPLES)[:, None]   # t = 1 at the root
    m = 1.0 - t
    curve = m * m * np.asarray(start) + 2 * m * t * np.asarray(control) + t * t * np.asarray(end)
    along = np.concatenate([[0.0], np.cumsum(np.linalg.norm(np.diff(curve, axis=0), axis=1))])
    return curve, along


def _nearest(points, curve):
    """For each point, the index of the nearest curve sample."""
    out = np.empty(len(points), int)
    for i in range(0, len(points), 2048):
        d = ((points[i:i + 2048, None, :] - curve[None]) ** 2).sum(axis=2)
        out[i:i + 2048] = d.argmin(axis=1)
    return out


def _unit(v):
    v = np.asarray(v, dtype=float)
    return v / max(float(np.linalg.norm(v)), 1e-9)


def born_times(rules, point_keys, points, hair_keys, hairs, along=None):
    """The born times of the points and hairs, and how they open: (point_born,
    hair_born, point_open, hair_open), the open arrays N x 6: pivot, axis x
    HEAD or LEAF (zeros: no opening).

    rules: {key: rule} (BuildContext.grow): {"kind": "stem", "curve": (start,
    control, end)}, {"kind": "leaf", "origin": p} or {"kind": "head",
    "center": c, "axis": a}; key 0 is no rule (born when the stems start).
    A leaf opens along its axis (or, without one, from its base to its points' middle).
    point_keys / hair_keys: each point's / hair's rule key. along: each
    point's parameter t on its stem's curve where the builder knows it (NaN
    elsewhere; those are placed on the curve by the nearest sample)."""
    stems = [_curve(*rule["curve"]) for rule in rules.values() if rule["kind"] == "stem"]
    longest = max((along[-1] for _, along in stems), default=1.0)
    speed = longest / (STEM_TOP - STEM_START)

    def head_time(center):
        """When the stem whose top is this head reaches it."""
        for curve, along in stems:
            if np.linalg.norm(curve[-1] - center) < 1e-6:
                return STEM_START + along[-1] / speed
        return STEM_TOP

    def height_time(y):
        """When the first stem rises to height y."""
        times = [STEM_START + along[np.argmax(curve[:, 1] >= y)] / speed
                 for curve, along in stems if curve[:, 1].max() >= y]
        return min(times) if times else STEM_START

    def rule_times(rule, p, t):
        if rule is None or len(p) == 0:
            return np.full(len(p), STEM_START)
        if rule["kind"] == "stem":
            curve, along = _curve(*rule["curve"])
            # sample i is at parameter t = 1 - i / (SAMPLES - 1)
            dist = np.interp((1.0 - t) * (SAMPLES - 1), np.arange(SAMPLES), along)
            unknown = np.isnan(t)
            if unknown.any():
                dist[unknown] = along[_nearest(p[unknown], curve)]
            return STEM_START + dist / speed
        if rule["kind"] == "leaf":
            origin = np.asarray(rule["origin"], dtype=float)
            return np.full(len(p), height_time(origin[1]))
        center = np.asarray(rule["center"], dtype=float)
        return np.full(len(p), head_time(center))

    def rule_open(rule, p):
        """Pivot and axis (x HEAD or LEAF) for these points of one piece."""
        out = np.zeros((len(p), 6))
        if rule is None or rule["kind"] == "stem" or not len(p):
            return out
        if rule["kind"] == "leaf":
            pivot = np.asarray(rule["origin"], dtype=float)
            axis = _unit(rule["axis"] if "axis" in rule else p.mean(axis=0) - pivot) * LEAF
        else:
            pivot = np.asarray(rule["center"], dtype=float)
            axis = _unit(rule.get("axis", (0.0, 1.0, 0.0))) * HEAD
        out[:, :3], out[:, 3:] = pivot, axis
        return out

    # Each piece's points and hairs together (a leaf's main direction is
    # measured over all of it).
    point_born = np.zeros(len(points))
    hair_born = np.zeros(len(hairs))
    point_open = np.zeros((len(points), 6))
    hair_open = np.zeros((len(hairs), 6))
    def groups(keys):  # key -> the rows with that key
        order = np.argsort(keys, kind="stable")
        values, starts = np.unique(keys[order], return_index=True)
        ends = np.append(starts[1:], len(keys))
        return {int(v): order[a:b] for v, a, b in zip(values, starts, ends)}
    point_rows, hair_rows = groups(point_keys), groups(hair_keys)
    none = np.zeros(0, int)
    for key in set(point_rows) | set(hair_rows):
        in_points, in_hairs = point_rows.get(key, none), hair_rows.get(key, none)
        n = len(in_points)
        p = np.vstack([np.asarray(points[in_points], float).reshape(-1, 3),
                       np.asarray(hairs[in_hairs], float).reshape(-1, 3)])
        t = np.concatenate([along[in_points] if along is not None else np.full(n, np.nan),
                            np.full(len(p) - n, np.nan)])
        born = rule_times(rules.get(int(key)), p, t)
        point_born[in_points] = born[:n]
        hair_born[in_hairs] = born[n:]
        opening = rule_open(rules.get(int(key)), p)
        point_open[in_points] = opening[:n]
        hair_open[in_hairs] = opening[n:]
    f32 = lambda a: a.astype(np.float32)
    return f32(point_born), f32(hair_born), f32(point_open), f32(hair_open)


# --- Stages, for the growth slider (ui/growth_bar.py, the page's growthBar) ------
# Each stage starts when the first point of its parts is born; the plant is
# fully grown when its last point is.
STAGES = (("Roots", ("roots",)), ("Stem", ("stem",)), ("Leaves", ("leaf",)),
          ("Flower", ("petal", "floret", "disk", "center", "stamen", "pistil", "bud")))


def stages(data):
    """{"stages": [[name, start seconds], ...], "end": seconds} for a built
    bouquet (build_scene's data: born times, part numbers and the roots')."""
    from .helpers import PART_IDS
    ids = np.asarray(data["part_ids"])
    born = np.asarray(data["born"], dtype=float)
    out = []
    for name, parts in STAGES:
        if parts == ("roots",):
            times = np.asarray(data.get("root_born", ()), dtype=float)
        else:
            times = born[np.isin(ids, [PART_IDS[p] for p in parts])]
        if len(times):
            out.append([name, round(float(times.min()), 3)])
    # Heads and leaves finish opening after they appear.
    kinds = np.linalg.norm(np.asarray(data["open"], dtype=float)[:, 3:], axis=1) if "open" in data else np.zeros(len(born))
    opened = born + np.where(kinds > LEAF - 0.5, LEAF_OPEN, np.where(kinds > HEAD - 0.5, HEAD_OPEN, 0.0))
    ends = [opened.max() if len(born) else 0.0]
    for key in ("hair_born", "root_born"):
        if len(data.get(key, ())):
            ends.append(float(np.max(data[key])))
    return {"stages": sorted(out, key=lambda s: s[1]), "end": round(float(max(ends)), 3)}
