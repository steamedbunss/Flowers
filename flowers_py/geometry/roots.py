"""Root systems, grown in the box's soil after the bouquet has blown in.

Every flower has the root system its plant usually grows (catalog.ROOT_TYPES):
taproot, fibrous, woody, bulb (scaly for the lily), corm, tuber (claws,
fingers), rhizome (fleshy, creeping) or aerial. They all start at the stem
base B = (x0, GROUND, z0), the point where the stems meet at the ground.

1. Root paths. A root is a path grown in small steps h from a start point p0
   in a direction d0:
        d_(i+1) = normalize(d_i + w n_i + g (0, -1, 0)),   p_(i+1) = p_i + h d_(i+1)
   with n_i random (normal) and two numbers per root: w how much it wanders,
   g how strongly it turns downward (gravitropism). A path that would leave
   the soil (the box below the ground, less a margin) is clamped and turned
   back inward.

2. Tubes. Points are spread over a tube around the path: at arc length u
   (uniform over the path's length L, t = u / L) a point sits at
        p(u) + r(t) e,   e a random unit vector perpendicular to the path
   with the radius r(t) tapering to the tip (fat in the middle for tubers).
   The color blends from the root's color to its paler tip color over the
   last part, shaded by the key light: (0.5 + 0.6 max(0, e . L)).

3. Branches. Side roots leave a parent at arc length u, sideways (a random
   direction perpendicular to the parent) and a little downward; side roots
   of side roots are shorter and finer.

4. Bodies. Bulbs, corms and tuber crowns are surfaces of revolution around
   the vertical axis through B: at height fraction s (0 bottom, 1 top) and
   angle theta, radius R(s, theta). A bulb is a rounded teardrop with a flat
   base (layered scales for the lily), a corm a flattened ball.

5. Growing. Every point gets a time `born`: when the growing tip reaches it.
   Along a path that is
        born(u) = born_start + u / speed
   and a side root starts when its parent's tip has passed its place (plus a
   short pause). Bodies grow from the top down. At the end all times are
   scaled so the last point is born at GROW_SECONDS. The graphics card shows
   a point once the growth clock has reached its time and brightens the
   newest ones (render/motion.py), so the roots grow without rebuilding.

The roots use their own random numbers (seeded from the bouquet's seed), so
the bouquet itself is the same as without them.
"""
import numpy as np

import catalog

from . import frames
from .helpers import LIGHT, TAU, mix, normalize, smoothstep

GROW_SECONDS = 5.0
DOWN = np.array([0.0, -1.0, 0.0])
STEP = 0.035          # path step h (scene units)
WALL = 0.06           # how far roots stay from the box's walls and floor

# Root colors: (body, tip). Per flower where the plant's roots are known for it.
TAN = ((0.80, 0.68, 0.50), (0.96, 0.92, 0.82))
PALE = ((0.88, 0.84, 0.72), (0.98, 0.96, 0.90))
WOODY = ((0.42, 0.29, 0.18), (0.68, 0.54, 0.40))
COLORS = {
    "california-poppy": ((0.88, 0.55, 0.26), (0.98, 0.80, 0.55)),   # orange taproot
    "amaranthus": ((0.74, 0.42, 0.40), (0.95, 0.80, 0.76)),          # reddish
    "kale": PALE,
    "eryngium": ((0.66, 0.54, 0.40), (0.90, 0.84, 0.72)),
    "tulip": ((0.55, 0.36, 0.22), (0.80, 0.66, 0.50)),               # chestnut tunic
    "daffodil": ((0.68, 0.50, 0.30), (0.88, 0.76, 0.56)),
    "hyacinth": ((0.50, 0.36, 0.46), (0.78, 0.66, 0.74)),            # purplish tunic
    "allium": ((0.76, 0.64, 0.48), (0.92, 0.86, 0.74)),
    "lily": ((0.93, 0.85, 0.62), (0.94, 0.72, 0.58)),                # cream scales, blushed tips
    "gladiolus": ((0.60, 0.45, 0.28), (0.82, 0.70, 0.52)),
    "crocus": ((0.50, 0.38, 0.26), (0.76, 0.64, 0.50)),
    "freesia": ((0.66, 0.55, 0.38), (0.86, 0.78, 0.62)),
    "liatris": ((0.38, 0.29, 0.20), (0.62, 0.52, 0.40)),
    "anemone": ((0.32, 0.23, 0.17), (0.56, 0.46, 0.36)),
    "dahlia": ((0.66, 0.50, 0.34), (0.82, 0.70, 0.54)),
    "peony": ((0.58, 0.38, 0.30), (0.80, 0.62, 0.52)),
    "ranunculus": ((0.42, 0.31, 0.21), (0.66, 0.56, 0.44)),
    "alstroemeria": ((0.92, 0.86, 0.72), (0.98, 0.95, 0.88)),
    "iris": ((0.74, 0.62, 0.42), (0.90, 0.82, 0.66)),
    "calla-lily": ((0.50, 0.38, 0.26), (0.74, 0.62, 0.48)),
    "agapanthus": ((0.93, 0.90, 0.80), (0.99, 0.97, 0.92)),
    "orchid": ((0.80, 0.82, 0.76), (0.45, 0.70, 0.32)),               # silvery, green tips
}
FINE = ((0.86, 0.78, 0.62), (0.97, 0.94, 0.86))   # the fine roots under bulbs, corms, rhizomes


class Roots:
    """Collects root points: position, color and the time each is born."""

    def __init__(self, rng):
        self.rng = rng
        self.points, self.colors, self.born = [], [], []

    def add(self, points, colors, born):
        self.points.append(np.asarray(points, dtype=float).reshape(-1, 3))
        self.colors.append(np.broadcast_to(np.asarray(colors, dtype=float), self.points[-1].shape))
        self.born.append(np.broadcast_to(np.asarray(born, dtype=float), (len(self.points[-1]),)))

    def build(self):
        points = np.concatenate(self.points) if self.points else np.zeros((0, 3))
        born = np.concatenate(self.born) if self.born else np.zeros(0)
        if len(born) and born.max() > 0:
            born = born / born.max() * GROW_SECONDS
        return {
            "root_points": points.astype(np.float32),
            "root_colors": np.clip(np.concatenate(self.colors), 0, 1).astype(np.float32) if self.colors
            else np.zeros((0, 3), np.float32),
            "root_seeds": self.rng.random(len(points)).astype(np.float32),
            "root_born": born.astype(np.float32),
        }


def soil(margin=WALL, top=-0.015, low_extra=0.0):
    """(low, high) corners the roots stay within: the box below the ground."""
    low, high = frames.inside(margin)
    high = high.copy()
    high[1] = frames.GROUND + top
    low = low.copy()
    low[1] -= low_extra
    return low, high


def grow_path(rng, start, direction, length, gravity, wander, bounds, flat=False):
    """A root's path (K x 3): see the module docstring, part 1. flat: stays level (rhizomes)."""
    n = max(2, int(np.ceil(length / STEP)) + 1)
    h = length / (n - 1)
    noise = rng.normal(size=(n, 3))
    if flat:
        noise[:, 1] = 0.0
    low, high = bounds
    pts = np.empty((n, 3))
    pts[0] = np.clip(start, low, high)
    d = normalize(direction)
    for i in range(1, n):
        d = d + wander * noise[i] + gravity * DOWN
        if flat:
            d[1] = 0.0
        d = d / max(np.linalg.norm(d), 1e-9)
        q = pts[i - 1] + h * d
        below, above = q < low, q > high
        if below.any() or above.any():
            d = np.where(below, np.abs(d), np.where(above, -np.abs(d), d))
            q = np.clip(q, low, high)
        pts[i] = q
    return pts


def _arc(pts):
    seg = np.linalg.norm(np.diff(pts, axis=0), axis=1)
    return seg, np.concatenate([[0.0], np.cumsum(seg)])


def _at(pts, s, u):
    """Position and unit tangent at arc length u along a path."""
    seg, cum = s
    i = int(np.clip(np.searchsorted(cum, u, side="right") - 1, 0, len(seg) - 1))
    f = (u - cum[i]) / max(seg[i], 1e-9)
    tangent = (pts[i + 1] - pts[i]) / max(seg[i], 1e-9)
    return pts[i] + (pts[i + 1] - pts[i]) * f, tangent


def tube(roots, pts, radius, born_start, speed, colors, tip_from=0.7, density=1.0):
    """Points around a path (module docstring, part 2). radius: (r0, r1) or a function of t.
    Returns the path's (segment lengths, arc lengths) for side roots."""
    rng = roots.rng
    seg, cum = _arc(pts)
    length = cum[-1]
    if length <= 1e-6:
        return seg, cum
    rfun = radius if callable(radius) else (lambda t, a=radius[0], b=radius[1]: a + (b - a) * t)
    r_mean = float(np.mean(rfun(np.linspace(0, 1, 16))))
    count = max(6, int(length * (260 + 30000 * r_mean) * density))
    u = rng.random(count) * length
    i = np.clip(np.searchsorted(cum, u, side="right") - 1, 0, len(seg) - 1)
    f = ((u - cum[i]) / np.maximum(seg[i], 1e-9))[:, None]
    tangent = (pts[i + 1] - pts[i]) / np.maximum(seg[i], 1e-9)[:, None]
    center = pts[i] + (pts[i + 1] - pts[i]) * f
    t = u / length
    e = rng.normal(size=(count, 3))
    e = normalize(e - np.sum(e * tangent, axis=1, keepdims=True) * tangent)
    points = center + e * rfun(t)[:, None]
    shade = (0.5 + 0.6 * np.maximum(0.0, e @ LIGHT)) * rng.uniform(0.85, 1.12, count)
    body, tip = colors
    roots.add(points, mix(body, tip, smoothstep(tip_from, 1.0, t)) * shade[:, None], born_start + u / speed)
    return seg, cum


def side_roots(roots, pts, s, born_start, speed, count, span, length, radius, gravity, wander, bounds,
               colors, down=0.35, pause=0.15, finer=None):
    """Side roots along a parent path (module docstring, part 3). finer: the same
    arguments (as a dict) for side roots of each side root."""
    rng = roots.rng
    total = s[1][-1]
    for _ in range(count):
        u = rng.uniform(*span) * total
        at, tangent = _at(pts, s, u)
        e = rng.normal(size=3)
        e = normalize(e - np.dot(e, tangent) * tangent)
        d = normalize(e + down * DOWN + 0.2 * tangent)
        n = rng.uniform(*length) * (1.0 - 0.45 * u / total)
        path = grow_path(rng, at, d, n, gravity, wander, bounds)
        start = born_start + u / speed + pause
        child = tube(roots, path, radius, start, speed * 0.85, colors)
        if finer:
            side_roots(roots, path, child, start, speed * 0.85, int(rng.integers(*finer["count"])),
                       finer.get("span", (0.15, 0.85)), finer["length"], finer["radius"], finer["gravity"],
                       finer["wander"], bounds, colors, down=finer.get("down", 0.2))


def revolution(roots, base, bottom, height, radius, count, color, born, top_down=True):
    """A body of revolution around the vertical through `base` (module docstring, part 4).
    radius(s, theta), color(s, theta) -> (N, 3); born: (start, duration), grown top-down."""
    rng = roots.rng
    s = rng.random(count)
    theta = rng.uniform(0, TAU, count)
    r = radius(s, theta)
    e = 1e-3
    dr = (radius(np.minimum(s + e, 1), theta) - radius(np.maximum(s - e, 0), theta)) / (2 * e)
    normal = normalize(np.stack([np.cos(theta), -dr / height, np.sin(theta)], axis=1))
    points = np.stack([base[0] + r * np.cos(theta), bottom + s * height, base[2] + r * np.sin(theta)], axis=1)
    shade = (0.45 + 0.65 * np.maximum(0.0, normal @ LIGHT)) * rng.uniform(0.88, 1.1, count)
    start, duration = born
    roots.add(points, color(s, theta) * shade[:, None], start + duration * ((1 - s) if top_down else s))


def _spread(rng, polar, azimuth=None):
    """A direction at an angle `polar` from straight down, around at `azimuth`."""
    a = rng.uniform(0, TAU) if azimuth is None else azimuth
    return np.array([np.sin(polar) * np.cos(a), -np.cos(polar), np.sin(polar) * np.sin(a)])


def _neck(roots, base, length, born):
    """The short pale stem from the ground down to a bulb or corm."""
    path = np.array([base, base + np.array([0, -length, 0])])
    tube(roots, path, (0.03, 0.03), born, length / 0.25, ((0.80, 0.82, 0.62), (0.86, 0.84, 0.66)))


# --- The root types ---------------------------------------------------------------

def taproot(roots, base, colors):
    rng, bounds = roots.rng, soil()
    main = grow_path(rng, base + [0, -0.01, 0], _spread(rng, rng.uniform(0, 0.12)),
                     frames.SOIL * rng.uniform(0.84, 0.93), 0.25, 0.05, bounds)
    s = tube(roots, main, lambda t: 0.064 * (1 - t) ** 0.8 + 0.006, 0.0, 0.42, colors, tip_from=0.8)
    # Long side roots spread out nearly level through the shallow soil.
    side_roots(roots, main, s, 0.0, 0.42, int(rng.integers(18, 26)), (0.04, 0.8), (1.4, 2.4),
               lambda t: 0.015 * (1 - t) + 0.003, 0.008, 0.07, bounds, colors, down=0.04,
               finer={"count": (3, 6), "length": (0.25, 0.6), "radius": (0.005, 0.002),
                      "gravity": 0.02, "wander": 0.3})


def fibrous(roots, base, colors, woody=False):
    rng, bounds = roots.rng, soil()
    count = int(rng.integers(13, 18)) if woody else int(rng.integers(32, 43))
    for _ in range(count):
        start = base + [rng.uniform(-0.05, 0.05), -rng.uniform(0.01, 0.05), rng.uniform(-0.05, 0.05)]
        # Most leave steeply sideways and keep spreading; a few go down.
        polar = rng.uniform(0.35, 1.45) if rng.random() < 0.25 else rng.uniform(0.95, 1.5)
        length = rng.uniform(2.0, 3.0) if woody else rng.uniform(1.6, 2.7)
        path = grow_path(rng, start, _spread(rng, polar), length, 0.009 if woody else 0.01,
                         0.11 if woody else 0.09, bounds)
        radius = (0.036, 0.006) if woody else (0.013, 0.0025)
        born = rng.uniform(0, 0.6)
        s = tube(roots, path, radius, born, 0.4, colors)
        side_roots(roots, path, s, born, 0.4, int(rng.integers(2, 6)), (0.1, 0.85), (0.3, 0.9),
                   (0.012, 0.003) if woody else (0.005, 0.002), 0.02, 0.3, bounds, colors)


def bulb(roots, base, colors, scaly=False):
    rng = roots.rng
    neck, height, R = 0.2, 0.56, (0.25 if scaly else 0.26)
    top = base[1] - neck
    bottom = top - height
    _neck(roots, base, neck, 0.0)

    def radius(s, theta):
        r = R * np.sin(np.pi * (0.12 + 0.88 * s) ** 0.75) ** 0.85 + 0.02 * (s > 0.9)
        if scaly:  # four rows of overlapping scales, each flaring at its tip
            band = s * 4
            r = r * (1 + 0.12 * (band - np.floor(band)) ** 1.5 * (0.6 + 0.4 * np.cos(theta * 6 + np.floor(band) * 0.5)))
        return r

    body, tip = colors

    def color(s, theta):
        if scaly:
            k = (s * 4) - np.floor(s * 4)
            return mix(body, tip, smoothstep(0.6, 1.0, k))
        streak = 0.82 + 0.22 * np.sin(theta * 14 + 3 * np.sin(s * 9))
        return mix(body, tip, 0.35 * smoothstep(0.7, 1.0, s)) * streak[:, None]

    revolution(roots, base, bottom, height, radius, 14000, color, (0.6, 1.0))
    # The flat base (basal plate), then a tuft of fine roots under it, fanning out wide.
    n = 1500
    a, rr = rng.uniform(0, TAU, n), np.sqrt(rng.random(n)) * R * 0.62
    roots.add(np.stack([base[0] + rr * np.cos(a), np.full(n, bottom), base[2] + rr * np.sin(a)], axis=1),
              np.array(body) * 0.7, 1.6)
    bounds = soil()
    for _ in range(int(rng.integers(30, 43))):
        a, rr = rng.uniform(0, TAU), rng.uniform(0, R * 0.55)
        start = np.array([base[0] + rr * np.cos(a), bottom - 0.01, base[2] + rr * np.sin(a)])
        path = grow_path(rng, start, _spread(rng, rng.uniform(0.35, 1.45), a), rng.uniform(1.3, 2.2), 0.008, 0.07,
                         bounds)
        born = 1.6 + rng.uniform(0, 0.4)
        s = tube(roots, path, (0.009, 0.003), born, 0.35, FINE)
        if rng.random() < 0.6:
            side_roots(roots, path, s, born, 0.35, int(rng.integers(1, 3)), (0.3, 0.8), (0.15, 0.35), (0.004, 0.002),
                       0.02, 0.3, bounds, FINE)


def corm(roots, base, colors, lumpy=False):
    rng = roots.rng
    neck, height, R = 0.25, 0.39, 0.31
    top = base[1] - neck
    bottom = top - height
    _neck(roots, base, neck, 0.0)
    bumps = rng.uniform(0, TAU, 3)

    def radius(s, theta):
        r = R * np.sqrt(np.clip(1 - (2 * s - 1) ** 2, 0, 1)) ** 0.9 * (1 - 0.18 * smoothstep(0.85, 1.0, s))
        if lumpy:  # an irregular, knobbly lump
            r = r * (1 + 0.16 * np.sin(theta * 3 + bumps[0]) * np.sin(s * 5 + bumps[1])
                     + 0.08 * np.sin(theta * 7 + bumps[2]))
        return r

    body, tip = colors

    def color(s, theta):  # a netted, fibrous coat
        net = np.abs(np.sin(theta * 9 + s * 6)) * np.abs(np.sin(theta * 9 - s * 6))
        return mix(body, tip, 0.5 * smoothstep(0.0, 0.25, net))

    revolution(roots, base, bottom, height, radius, 12000, color, (0.6, 0.8))
    bounds = soil()
    for i in range(int(rng.integers(20, 29))):
        thick = i < 5  # a few thick (contractile) roots, the rest fine
        a, rr = rng.uniform(0, TAU), rng.uniform(0, R * 0.5)
        start = np.array([base[0] + rr * np.cos(a), bottom + 0.02, base[2] + rr * np.sin(a)])
        polar = rng.uniform(0.3, 0.9) if thick else rng.uniform(0.6, 1.45)
        length = rng.uniform(1.0, 1.5) if thick else rng.uniform(1.3, 2.1)
        path = grow_path(rng, start, _spread(rng, polar, a), length, 0.01, 0.07, bounds)
        born = 1.4 + rng.uniform(0, 0.4)
        s = tube(roots, path, (0.026, 0.008) if thick else (0.008, 0.003), born, 0.35, FINE)
        side_roots(roots, path, s, born, 0.35, int(rng.integers(1, 4)), (0.2, 0.8), (0.15, 0.35),
                   (0.004, 0.002), 0.02, 0.3, bounds, FINE)


def tuber(roots, base, colors, kind="tuber"):
    """Dahlia and peony (fat spindles), ranunculus (claws), alstroemeria (fingers)."""
    rng, bounds = roots.rng, soil()
    crown = base + np.array([0, -0.06, 0])
    revolution(roots, crown, crown[1] - 0.1, 0.15, lambda s, th: 0.09 * np.sqrt(np.clip(1 - (2 * s - 1) ** 2, 0, 1)) + 0.012,
               1800, lambda s, th: np.broadcast_to(np.array(colors[0]) * 0.8, (len(s), 3)), (0.0, 0.3))
    if kind == "claws":
        count, polar, length, fat = int(rng.integers(10, 16)), (0.2, 0.8), (0.25, 0.42), 0.036
    elif kind == "fingers":
        count, polar, length, fat = int(rng.integers(7, 11)), (1.0, 1.4), (1.1, 1.6), 0.04
    else:
        count, polar, length, fat = int(rng.integers(5, 8)), (1.05, 1.45), (1.1, 1.55), rng.uniform(0.1, 0.13)
    turn = rng.uniform(0, TAU)
    for i in range(count):
        a = turn + i * TAU / count + rng.uniform(-0.3, 0.3)
        start = crown + np.array([0.05 * np.cos(a), -0.06, 0.05 * np.sin(a)])
        n = rng.uniform(*length)
        path = grow_path(rng, start, _spread(rng, rng.uniform(*polar), a), n, 0.008, 0.06, bounds)
        if kind == "fingers":
            def radius(t, f=fat):  # thin at the crown, swelling toward the end
                return 0.016 + f * smoothstep(0.25, 0.75, t) * (1 - smoothstep(0.9, 1.0, t))
        else:
            def radius(t, f=fat * rng.uniform(0.8, 1.15)):  # a spindle: thin neck, fat middle, thin tail
                return f * np.sin(np.pi * np.clip(t, 0, 1) ** 0.7) ** 0.9 + 0.012
        born = 0.3 + rng.uniform(0, 0.4)
        speed = 0.28
        tube(roots, path, radius, born, speed, colors, tip_from=0.85)
        # A thin root goes on from the tip, with fine roots off it.
        tail = grow_path(rng, path[-1], path[-1] - path[-2], rng.uniform(0.5, 1.0), 0.02, 0.1, bounds)
        s = tube(roots, tail, (0.008, 0.002), born + n / speed, 0.35, FINE)
        side_roots(roots, tail, s, born + n / speed, 0.35, int(rng.integers(2, 5)), (0.1, 0.9), (0.15, 0.35),
                   (0.004, 0.0015), 0.02, 0.3, bounds, FINE)
    if kind == "claws":  # fine roots between the claws, spreading far past them
        for _ in range(int(rng.integers(20, 31))):
            path = grow_path(rng, crown + [0, -0.06, 0], _spread(rng, rng.uniform(0.45, 1.45)), rng.uniform(1.3, 2.1),
                             0.01, 0.08, bounds)
            s = tube(roots, path, (0.006, 0.002), 0.6 + rng.uniform(0, 0.5), 0.35, FINE)
            if rng.random() < 0.5:
                side_roots(roots, path, s, 0.6, 0.35, 1, (0.3, 0.8), (0.15, 0.3), (0.004, 0.0015), 0.02, 0.3,
                           bounds, FINE)


def rhizome(roots, base, colors, kind="rhizome"):
    """Iris and calla (a thick rhizome), agapanthus (fleshy), yarrow and others (creeping)."""
    rng = roots.rng
    level = frames.GROUND - (0.09 if kind != "creeping" else 0.06)
    flat_bounds = soil(top=level - frames.GROUND + 0.02)
    flat_bounds[0][1] = level - 0.02
    bounds = soil()
    if kind == "creeping":
        turn, k = rng.uniform(0, TAU), int(rng.integers(4, 7))
        stems = [(turn + i * TAU / k + rng.uniform(-0.4, 0.4), rng.uniform(1.3, 1.9)) for i in range(k)]
        radius, ring = 0.022, 0.0
    elif kind == "fleshy":
        stems = [(rng.uniform(0, TAU), rng.uniform(0.4, 0.6))]
        radius, ring = 0.1, 0.0
    else:
        a = rng.uniform(0, TAU)
        stems = [(a, rng.uniform(1.7, 2.2)), (a + np.pi + rng.uniform(-0.3, 0.3), rng.uniform(0.7, 1.1))]
        radius, ring = (0.08, 0.12) if rng.random() < 0.5 else (0.095, 0.08)
    start = np.array([base[0], level, base[2]])
    if kind != "creeping":
        _neck(roots, base, base[1] - level, 0.0)
    all_paths = []
    for a, n in stems:
        path = grow_path(rng, start, [np.cos(a), 0, np.sin(a)], n, 0.0, 0.12, flat_bounds, flat=True)
        all_paths.append((path, 0.15))
        if kind == "rhizome" and n > 0.8:  # a side branch
            u = rng.uniform(0.35, 0.6)
            at, tangent = _at(path, _arc(path), u * n)
            side = np.cross(tangent, [0, 1, 0]) * (1 if rng.random() < 0.5 else -1)
            branch = grow_path(rng, at, tangent + side * rng.uniform(0.8, 1.4), rng.uniform(0.8, 1.3), 0.0, 0.12,
                               flat_bounds, flat=True)
            all_paths.append((branch, 0.15 + u * n / 0.35))
    for path, born in all_paths:
        rfun = (lambda t, r=radius, k=ring: r * (1 + k * np.cos(TAU * t * 7)) * (1 - 0.3 * smoothstep(0.85, 1, t)))
        s = tube(roots, path, rfun, born, 0.35, colors, tip_from=0.9, density=0.8)
        # Roots hang from its underside.
        seg, cum = s
        fleshy = kind == "fleshy"
        count = int(rng.integers(16, 24)) if fleshy else max(3, int(cum[-1] / (0.11 if kind == "creeping" else 0.08)))
        for _ in range(count):
            u = rng.uniform(0.05, 1.0) * cum[-1]
            at, _ = _at(path, s, u)
            start_r = at + np.array([rng.uniform(-0.02, 0.02), -radius * 0.7, rng.uniform(-0.02, 0.02)])
            polar = rng.uniform(0.6, 1.4) if fleshy else rng.uniform(0.1, 1.0)
            length = rng.uniform(1.3, 2.1) if fleshy else (rng.uniform(0.4, 0.9) if kind == "creeping"
                                                           else rng.uniform(0.7, 1.3))
            child = grow_path(rng, start_r, _spread(rng, polar), length, 0.02 if fleshy else 0.05, 0.08 if fleshy else 0.15, bounds)
            r = (0.036, 0.012) if fleshy else ((0.006, 0.002) if kind == "creeping" else (0.009, 0.003))
            c_born = born + u / 0.35 + 0.25
            cs = tube(roots, child, r, c_born, 0.35, colors if fleshy else FINE)
            side_roots(roots, child, cs, c_born, 0.35, int(rng.integers(1, 3)), (0.2, 0.8), (0.12, 0.3),
                       (0.004, 0.0015), 0.02, 0.3, bounds, FINE)


def aerial(roots, base, colors):
    """Orchid: thick silvery roots sprawling over the ground and into the air."""
    rng = roots.rng
    bounds = soil(top=0.6, low_extra=0.0)
    bounds[0][1] = frames.GROUND - 0.7
    turn, count = rng.uniform(0, TAU), int(rng.integers(8, 13))
    for i in range(count):
        a = turn + i * TAU / count + rng.uniform(-0.35, 0.35)
        start = base + np.array([0.04 * np.cos(a), rng.uniform(0.05, 0.25), 0.04 * np.sin(a)])
        d = np.array([np.cos(a), rng.uniform(-0.3, 0.4), np.sin(a)])
        path = grow_path(rng, start, d, rng.uniform(1.9, 2.7), rng.uniform(0.02, 0.04), 0.08, bounds)
        rfun = lambda t: 0.03 - 0.004 * t - 0.016 * smoothstep(0.96, 1.0, t)
        tube(roots, path, rfun, rng.uniform(0, 0.5), 0.35, colors, tip_from=0.86)


BUILDERS = {
    "taproot": lambda r, b, c: taproot(r, b, c),
    "fibrous": lambda r, b, c: fibrous(r, b, c),
    "woody": lambda r, b, c: fibrous(r, b, c, woody=True),
    "bulb": lambda r, b, c: bulb(r, b, c),
    "scaly-bulb": lambda r, b, c: bulb(r, b, c, scaly=True),
    "corm": lambda r, b, c: corm(r, b, c),
    "tuber": lambda r, b, c: tuber(r, b, c),
    "claws": lambda r, b, c: tuber(r, b, c, "claws"),
    "fingers": lambda r, b, c: tuber(r, b, c, "fingers"),
    "rhizome": lambda r, b, c: rhizome(r, b, c),
    "fleshy-rhizome": lambda r, b, c: rhizome(r, b, c, "fleshy"),
    "creeping-rhizome": lambda r, b, c: rhizome(r, b, c, "creeping"),
    "aerial": lambda r, b, c: aerial(r, b, c),
}


JOIN_DEPTH = 0.2     # how far below the ground the stem's green shades into the root
JOIN_REACH = 0.06    # how far beside a stem's foot a root point still takes its green
STEM_FOOT = 0.06     # the stem points this close above the ground are its foot


def join_stem(data):
    """Shade the root crown from the stem's color, so stem and root read as one
    plant: a root point just under a stem's foot takes that foot's green, fading
    to its own color JOIN_DEPTH below the ground and JOIN_REACH to the side.
    Changes data["root_colors"] only; draws no random numbers."""
    from .helpers import PART_IDS
    stem = data["part_ids"] == PART_IDS["stem"]
    y = data["points"][:, 1]
    # (the stems go on below the ground, cut off later: their foot is what shows)
    feet = stem & (y >= frames.GROUND) & (y < frames.GROUND + STEM_FOOT)
    roots = data["root_points"]
    if not feet.any() or not len(roots):
        return
    foot_xz = data["points"][feet][:, [0, 2]].astype(float)
    foot_color = data["colors"][feet].astype(float)
    if len(foot_xz) > 600:   # plenty to find the nearest foot
        pick = np.linspace(0, len(foot_xz) - 1, 600).astype(int)
        foot_xz, foot_color = foot_xz[pick], foot_color[pick]
    depth = frames.GROUND - roots[:, 1].astype(float)
    # (roots above the ground, like an orchid's aerial roots, keep their color)
    near = np.flatnonzero((depth > -0.01) & (depth < JOIN_DEPTH))
    if not len(near):
        return
    gap = roots[near][:, None, [0, 2]] - foot_xz[None]
    dist2 = (gap ** 2).sum(axis=2)
    nearest = dist2.argmin(axis=1)
    side = np.sqrt(dist2[np.arange(len(near)), nearest])
    # How far the stem's color reaches: the stem's own width beside its foot
    # counts as on it (side 0), then fade over JOIN_REACH.
    def smooth(x):
        x = np.clip(x, 0.0, 1.0)
        return x * x * (3 - 2 * x)
    amount = (1 - smooth(np.maximum(depth[near], 0.0) / JOIN_DEPTH)) * (1 - smooth(side / JOIN_REACH))
    colors = data["root_colors"].astype(float)
    colors[near] += amount[:, None] * (foot_color[nearest] - colors[near])
    data["root_colors"] = colors.astype(np.float32)


def build_roots(flower_type, seed):
    """The root system of this flower, for the bouquet with this seed:
    root_points, root_colors, root_seeds and root_born (seconds)."""
    rng = np.random.default_rng([int(seed), 0x5EED])
    roots = Roots(rng)
    cx, cz = frames.center_xz()
    base = np.array([cx, frames.GROUND, cz])
    kind = catalog.ROOT_TYPES.get(flower_type, "fibrous")
    default = WOODY if kind == "woody" else TAN
    colors = COLORS.get(flower_type, default)
    if flower_type == "anemone":
        corm(roots, base, colors, lumpy=True)
    else:
        BUILDERS[kind](roots, base, colors)
    return roots.build()
