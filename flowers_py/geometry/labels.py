"""Labels for the parts of a bouquet: where each label's arrow can point.

While the bouquet is built, every part is tagged (BuildContext.part,
geometry/helpers.py): each piece (one petal, one floret, one leaf, one
stamen...) knows its points. Here each piece gives one anchor: one of its own
points, so the arrow tip moves exactly as that point does (the same motion
and wind; render/motion.py). Which point, by the part's rule:

    middle   the point nearest the piece's centroid (leaf, bud, disk, floret)
    petal    the point whose distance from the flower head's center is
             nearest 0.72 of the petal's reach: out on the petal's blade
    tip      the same at 0.97 of the reach: the anther, the stigma
    stem     the point STEM_HEIGHT above the ground, where the stems bundle
             together below the flowers and always show

Only points above the ground count (the stems are cut there). The roots get
anchors around the stem base, a little into the soil.

build_labels(data, pieces, flower, roots=False) returns one label per kind of
part, in ORDER:
    {"part", "id" (the part number its points carry: helpers.PART_IDS),
     "title", "text", "note" (geometry/part_info.py),
     "roots": shown once the roots have grown,
     "born": while the plant grows, shown from this time on (its first anchor's
             born time, geometry/growth.py),
     "anchors": [[x, y, z, seed, born, pivot x, y, z, axis x, y, z], ...]}
     (pivot and axis: how its point opens, geometry/growth.py; zeros for
     points that don't, and the roots have none)   at most MAX_ANCHORS
The viewer turns them every frame and points at the anchor nearest the
viewer, so the arrow moves to another petal when the bouquet turns round.
New kinds of part need a rule here and their text in part_info.
"""
import numpy as np

from . import frames
from .helpers import PART_IDS, PARTS
from .part_info import card

RULES = {"petal": "petal", "floret": "middle", "disk": "middle", "center": "middle", "stamen": "tip",
         "pistil": "tip", "bud": "middle", "leaf": "middle", "stem": "stem"}
ORDER = list(PARTS)   # the labels in this order; "id" is the part number its points carry
MAX_ANCHORS = 24
ABOVE = 0.03        # anchors at least this far above the ground
STEM_HEIGHT = 0.4   # the stems' anchors: this far above the ground
ROOT_REACH = 0.5    # root anchors: this far out from the stem base ...
ROOT_DEPTH = 0.35   # ... and this deep


def _anchor_row(points, piece, rule):
    """The row (point index) of this piece's anchor, or None if it's all below ground."""
    rows = piece["rows"]
    p = points[rows].astype(float)
    above = p[:, 1] > frames.GROUND + ABOVE
    if not above.any():
        return None
    rows, p = rows[above], p[above]
    head = None if piece["head"] is None else np.asarray(piece["head"], dtype=float)
    if rule == "stem" and head is not None:
        target = frames.GROUND + STEM_HEIGHT
        return int(rows[np.argmin(np.abs(p[:, 1] - target))])
    if rule in ("petal", "tip") and head is not None:
        d = np.linalg.norm(p - head, axis=1)
        return int(rows[np.argmin(np.abs(d - (0.72 if rule == "petal" else 0.97) * d.max()))])
    return int(rows[np.argmin(np.linalg.norm(p - p.mean(axis=0), axis=1))])


def _spread(rows, limit=MAX_ANCHORS):
    """At most `limit` of these, evenly through the list."""
    if len(rows) <= limit:
        return list(rows)
    return [rows[i] for i in np.linspace(0, len(rows) - 1, limit).round().astype(int)]


def _label(part, flower, points, seeds, rows, roots=False, born=None, opening=None):
    title, text, note = card(part, flower)
    # Each anchor also carries when it grows (geometry/growth.py): while the
    # plant grows, the label points only at anchors already grown, and shows
    # once the first one has.
    when = [round(float(born[r]), 3) if born is not None else 0.0 for r in rows]
    anchors = [[round(float(v), 5) for v in points[r]] + [round(float(seeds[r]), 6), w]
               + ([round(float(v), 5) for v in opening[r]] if opening is not None else []) for r, w in zip(rows, when)]
    return {"part": part, "id": PART_IDS[part], "title": title, "text": text, "note": note, "roots": roots,
            "born": min(when, default=0.0), "anchors": anchors}


def build_labels(data, pieces, flower, roots=False):
    """The labels (see the module docstring) for the bouquet's pieces, or with
    roots=True for its root system (data["root_points"])."""
    if roots:
        points = data.get("root_points")
        if points is None or not len(points):
            return []
        cx, cz = frames.center_xz()
        p = np.asarray(points, dtype=float)
        rows = []
        for a in np.arange(8) * np.pi / 4:
            target = np.array([cx + ROOT_REACH * np.cos(a), frames.GROUND - ROOT_DEPTH, cz + ROOT_REACH * np.sin(a)])
            row = int(np.argmin(np.linalg.norm(p - target, axis=1)))
            if row not in rows:
                rows.append(row)
        return [_label("roots", flower, points, data["root_seeds"], rows, roots=True, born=data.get("root_born"))]

    by_part = {}
    for piece in pieces:
        rule = RULES.get(piece["name"])
        if rule is None:
            continue
        row = _anchor_row(data["points"], piece, rule)
        if row is not None:
            by_part.setdefault(piece["name"], []).append(row)
    return [_label(part, flower, data["points"], data["seeds"], _spread(by_part[part]), born=data.get("born"),
                   opening=data.get("open"))
            for part in ORDER if part in by_part]
