"""Small vectorized math helpers shared by every flower part.

All functions accept NumPy arrays and broadcast, so a whole petal's worth of
points (thousands of samples) is computed in one call.
"""
from contextlib import contextmanager

import numpy as np

TAU = 2.0 * np.pi

# Direction of the key light, used for baked Lambert shading.
LIGHT = np.array([-0.35, 0.55, 0.78])
LIGHT = LIGHT / np.linalg.norm(LIGHT)

# Fixed colors (RGB, 0..1) used by petals, wilted flowers and leaves.
COLORS = {
    "crimson": np.array([0.82, 0.07, 0.27]),
    "pink": np.array([0.95, 0.33, 0.52]),
    "pale": np.array([1.0, 0.86, 0.91]),
    "deep": np.array([0.46, 0.01, 0.14]),
    "nectar": np.array([0.90, 0.82, 0.22]),
    "back_pink": np.array([0.80, 0.42, 0.55]),
    "back_green": np.array([0.66, 0.70, 0.34]),
    "wilt_yellow": np.array([0.88, 0.76, 0.26]),
    "wilt_pink": np.array([0.74, 0.40, 0.50]),
    "leaf_dark": np.array([0.10, 0.26, 0.08]),
    "leaf_light": np.array([0.32, 0.52, 0.18]),
}


def smoothstep(a, b, x):
    """Hermite smoothstep: 0 below a, 1 above b, s-curve in between.

    s(x) = t^2 (3 - 2t),  t = clamp((x - a) / (b - a), 0, 1)
    """
    t = np.clip((np.asarray(x, dtype=float) - a) / (np.asarray(b, dtype=float) - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def mix(a, b, t):
    """Linear blend of colors/vectors: a + (b - a) t.

    a and b are (3,) or (N, 3); t is a scalar or (N,).
    """
    a = np.asarray(a, dtype=float)
    b = np.asarray(b, dtype=float)
    t = np.asarray(t, dtype=float)
    if t.ndim > 0:
        t = t[..., None]
    return a + (b - a) * t


def normalize(v):
    """Unit vectors along the last axis (zero-length vectors stay finite)."""
    v = np.asarray(v, dtype=float)
    length = np.linalg.norm(v, axis=-1, keepdims=True)
    return v / np.where(length == 0.0, 1.0, length)


def dot(a, b):
    """Row-wise dot product along the last axis."""
    return np.sum(np.asarray(a) * np.asarray(b), axis=-1)


def lambert(normals):
    """Diffuse light term max(0, n . L) for unit normals."""
    return np.maximum(0.0, dot(normals, LIGHT))


def hsl(h, s, l):
    """HSL (hue in degrees, s and l in 0..1) to RGB."""
    c = (1.0 - abs(2.0 * l - 1.0)) * s
    hp = (h % 360.0) / 60.0
    x = c * (1.0 - abs(hp % 2.0 - 1.0))
    if hp < 1:
        rgb = (c, x, 0.0)
    elif hp < 2:
        rgb = (x, c, 0.0)
    elif hp < 3:
        rgb = (0.0, c, x)
    elif hp < 4:
        rgb = (0.0, x, c)
    elif hp < 5:
        rgb = (x, 0.0, c)
    else:
        rgb = (c, 0.0, x)
    m = l - c / 2.0
    return np.array(rgb) + m


def palette(hue, saturation):
    """The four palette colors a flower is tinted with: dark, mid, light, center."""
    return np.array([
        hsl(hue, saturation, 0.27),
        hsl(hue, saturation, 0.51),
        hsl(hue, saturation, 0.82),
        hsl(hue, saturation, 0.32),
    ])


class Frame:
    """A local coordinate frame: origin plus orthonormal axes X, Y, Z.

    Z points along `axis`; X is perpendicular to world-up and Z.
    Local point p = (x, y, z) maps to  origin + x X + y Y + z Z.
    """

    def __init__(self, origin, axis):
        z = normalize(axis)
        x = np.cross([0.0, 1.0, 0.0], z)
        if np.linalg.norm(x) < 1e-3:
            x = np.array([1.0, 0.0, 0.0])
        x = normalize(x)
        y = np.cross(z, x)
        self.origin = np.asarray(origin, dtype=float)
        self.basis = np.stack([x, y, z])  # rows are X, Y, Z

    def point(self, p):
        """Local positions (..., 3) to world positions."""
        return self.origin + np.asarray(p, dtype=float) @ self.basis

    def direction(self, d):
        """Local directions (..., 3) to world directions (no translation)."""
        return np.asarray(d, dtype=float) @ self.basis

    @property
    def z(self):
        return self.basis[2]


# The labeled parts of a flower, numbered from 1 in this order (0: not
# labeled). Every point and hair gets its part's number (Cloud.build
# "part_ids", "hair_part_ids"), so the viewer can light up one part.
PARTS = ("petal", "floret", "disk", "center", "stamen", "pistil", "bud", "leaf", "stem", "roots")
PART_IDS = {name: i + 1 for i, name in enumerate(PARTS)}


class BuildContext:
    """What every builder needs: a random generator, the flower's palette
    (4 x RGB from `palette`) and the Cloud collecting the output."""

    def __init__(self, rng, flower_palette, cloud=None):
        self.rng = rng
        self.palette = np.asarray(flower_palette, dtype=float)
        self.cloud = cloud if cloud is not None else Cloud(rng)

    def uniform(self, a, b, size=None):
        return self.rng.uniform(a, b, size)

    @contextmanager
    def part(self, name, head=None, whole=False):
        """Tag what is added inside as this part of the flower, for its label
        (geometry/labels.py). head: the flower head's center (the default is
        the enclosing part's). whole: everything inside is one piece (a floret,
        a stamen); otherwise every add is a piece of its own (a petal). name
        None: not labeled, nor anything inside (a wilted flower). Tags draw no
        random numbers, so the flowers are the same with or without them."""
        cloud = self.cloud
        before = cloud.tag
        if before is not None and before.get("muted"):
            name = None
        if name is None:
            cloud.tag = {"muted": True}
        else:
            cloud.groups += 1
            cloud.tag = {"name": name, "head": head if head is not None else (before or {}).get("head"),
                         "group": cloud.groups if whole else None}
        try:
            yield
        finally:
            cloud.tag = before

    @contextmanager
    def grow(self, kind, **where):
        """How what is added inside grows (geometry/growth.py): kind "stem"
        (curve=(start, control, end)), "leaf" (origin=its base, axis=its main direction) or "head"
        (center=its center, axis=the way it faces). Draws no random numbers."""
        cloud = self.cloud
        before = cloud.grow
        cloud.rules.append(dict(where, kind=kind))
        cloud.grow = len(cloud.rules)  # its key (0: none)
        try:
            yield
        finally:
            cloud.grow = before


class Cloud:
    """Accumulates the points and hair segments that make up a scene.

    Points carry a position and a color. Hairs are short line segments with
    a root position, a direction vector (root -> tip) and root/tip colors.
    """

    def __init__(self, rng):
        self.rng = rng
        self._pos, self._col = [], []
        self._hair_pos, self._hair_vec, self._hair_base, self._hair_tip = [], [], [], []
        self._batches = {}
        # Which part of the flower each slot of points is (BuildContext.part).
        self.tag, self.groups, self._tags, self._hair_tags = None, 0, [], []
        # How each slot grows (BuildContext.grow): a key into rules (0: none).
        self.grow, self.rules, self._grows, self._hair_grows = 0, [], [], []
        self._along = {}  # slot -> each point's curve parameter t (a stem's: 0 at the head, 1 at the root)

    def _record_tag(self):
        self._grows.append(self.grow)
        tag = self.tag
        if tag is None or tag.get("muted"):
            self._tags.append(None)
        else:
            self.groups += tag["group"] is None  # a piece of its own
            self._tags.append({"name": tag["name"], "head": tag["head"],
                               "group": tag["group"] if tag["group"] is not None else self.groups})

    def add_points(self, positions, colors):
        self._pos.append(None)
        self._col.append(None)
        self._record_tag()
        self.fill_points(len(self._pos) - 1, positions, colors)

    def set_along(self, t):
        """The last points added lie on their grow rule's curve at parameter t (geometry/growth.py)."""
        self._along[len(self._pos) - 1] = np.asarray(t, dtype=float)

    def _part_id(self):
        tag = self.tag
        return 0 if tag is None or tag.get("muted") else PART_IDS.get(tag["name"], 0)

    def add_hairs(self, positions, vectors, base_color, tip_color):
        self._hair_pos.append(None)
        self._hair_vec.append(None)
        self._hair_base.append(None)
        self._hair_tip.append(None)
        self._hair_tags.append(self._part_id())
        self._hair_grows.append(self.grow)
        self.fill_hairs(len(self._hair_pos) - 1, positions, vectors, base_color, tip_color)

    # Work that is cheaper done all at once (see petal.PetalBatch) keeps its
    # place in the output with a slot, filled in when build() runs the batch.

    def batch(self, kind):
        """This cloud's batch of held-back work of the given class (made on first use)."""
        if kind not in self._batches:
            self._batches[kind] = kind()
        return self._batches[kind]

    def reserve_points(self):
        self._pos.append(None)
        self._col.append(None)
        self._record_tag()
        return len(self._pos) - 1

    def pieces(self):
        """After build(): the labeled pieces, {name, head, rows (point indices)}, in order."""
        pieces, start = {}, 0
        for tag, part in zip(self._tags, self._pos):
            n = 0 if part is None else len(part)
            if tag is not None and n:
                piece = pieces.setdefault(tag["group"], {"name": tag["name"], "head": tag["head"], "rows": []})
                piece["rows"].append(np.arange(start, start + n))
            start += n
        return [dict(p, rows=np.concatenate(p["rows"])) for p in pieces.values()]

    def reserve_hairs(self):
        for part in (self._hair_pos, self._hair_vec, self._hair_base, self._hair_tip):
            part.append(None)
        self._hair_tags.append(self._part_id())
        self._hair_grows.append(self.grow)
        return len(self._hair_pos) - 1

    def fill_points(self, slot, positions, colors):
        positions = np.asarray(positions, dtype=float).reshape(-1, 3)
        colors = np.broadcast_to(np.asarray(colors, dtype=float), positions.shape)
        self._pos[slot] = positions
        self._col[slot] = np.clip(colors, 0.0, 1.0)

    def fill_hairs(self, slot, positions, vectors, base_color, tip_color):
        positions = np.asarray(positions, dtype=float).reshape(-1, 3)
        n = len(positions)
        self._hair_pos[slot] = positions
        self._hair_vec[slot] = np.asarray(vectors, dtype=float).reshape(n, 3)
        self._hair_base[slot] = np.broadcast_to(np.asarray(base_color, dtype=float), (n, 3))
        self._hair_tip[slot] = np.broadcast_to(np.asarray(tip_color, dtype=float), (n, 3))

    def build(self):
        """Finish any held-back work, then concatenate everything into flat
        float32 arrays.

        Each point and hair also gets a random `seed` in [0, 1), used later
        for per-point shimmer and the drift during transitions, and the number
        of the part it belongs to (PART_IDS; 0: none), which draws no random
        numbers.
        """
        for batch in self._batches.values():
            batch.finish(self)
        def cat(parts, width=3):
            return (np.concatenate(parts) if parts else np.zeros((0, width))).astype(np.float32)

        points = cat(self._pos)
        hairs = cat(self._hair_pos)
        ids = [0 if tag is None else PART_IDS.get(tag["name"], 0) for tag in self._tags]
        part_ids = np.repeat(np.array(ids, dtype=np.uint8), [len(p) for p in self._pos]) if ids else np.zeros(0, np.uint8)
        hair_ids = (np.repeat(np.array(self._hair_tags, dtype=np.uint8), [len(p) for p in self._hair_pos])
                    if self._hair_tags else np.zeros(0, np.uint8))
        from .growth import born_times
        point_keys = np.repeat(np.array(self._grows, dtype=np.int64), [len(p) for p in self._pos])
        hair_keys = np.repeat(np.array(self._hair_grows, dtype=np.int64), [len(p) for p in self._hair_pos])
        along = np.full(len(points), np.nan)
        start = 0
        for slot, part in enumerate(self._pos):
            if slot in self._along:
                along[start:start + len(part)] = self._along[slot]
            start += len(part)
        born, hair_born, opening, hair_opening = born_times({i + 1: r for i, r in enumerate(self.rules)}, point_keys,
                                                             points, hair_keys, hairs, along)
        return {
            "points": points,
            "colors": cat(self._col),
            "seeds": self.rng.random(len(points)).astype(np.float32),
            "hair_points": hairs,
            "hair_vectors": cat(self._hair_vec),
            "hair_base_colors": cat(self._hair_base),
            "hair_tip_colors": cat(self._hair_tip),
            "hair_seeds": self.rng.random(len(hairs)).astype(np.float32),
            "part_ids": part_ids,
            "hair_part_ids": hair_ids,
            "born": born,            # when each point grows (geometry/growth.py)
            "hair_born": hair_born,
            "open": opening,         # how heads and leaves open: pivot, axis (geometry/growth.py)
            "hair_open": hair_opening,
            "grow_key": point_keys.astype(np.int32),   # which grow rule (piece) each is in (0: none)
            "hair_grow_key": hair_keys.astype(np.int32),
        }
