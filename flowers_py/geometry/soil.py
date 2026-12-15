"""The soil: a solid block of earth filling the box below the ground, in the
kind of soil the flower grows best in (catalog.py SOILS / soil_of).

The block is the box's soil part (geometry/frames.py: SIDE wide and deep,
SOIL deep, its top at GROUND) as six flat faces with an earth picture on
them, made here with NumPy, the same every time for each kind of soil (fixed
seeds). The kinds (STYLES) are data: each has its layers, top to bottom, and
what is on its top face. Every layer has a color, how deep it reaches (its
lower boundary waves a little around that), how soft that boundary is, and
what is in it ("items", drawn by ITEMS):

    pebbles, lumps   stones, chalk lumps: ellipses lit from the upper left
    flints           dark flint nodules in a pale rind (chalk)
    chunks           bark chunks with fibrous ridges, over dark gaps (orchid bark)
    dots             perlite or moss specks
    fibres, threads  peat fibres, dry grass, pine needles; fungal threads
    litter, twigs    dead leaves (flat ellipses) and twigs
    bands            faint bedding stripes (sand, chalk)
    mottles          blotches of another color (clay: grey and rust)
    pan              a dark band at the top of the layer (the iron pan of acid soils)
    cracks           dried-out cracks (clay's top)

1. The sides, as one strip around the box (so the earth runs on round the
   corners), show a dug-out cross-section through the layers, with soft
   mottling, a fine grain in every texel (so up close it is dotted like the
   flowers), pale sand specks and dark organic specks.
2. The top: the top layer's surface with what lies on it.
3. The bottom: the lowest layer.

Light comes from above: the top is brightest, each side a little darker
(SIDE_SHADES), the bottom darkest; the shading is part of the picture.

Every layer stays darker than the roots of every flower that grows in it
(their median at most ROOT_SHARE of the dimmest roots' median, Rec. 709
weights; checks/check_frames.py): the roots stand apart from it, and more so
with their dark edge (render/motion.py ROOT_EDGE). The soil is drawn behind
everything (render/motion.py SOIL_IMPL), so roots show over it even deep
inside the block, like roots against the glass of a root viewer. A soil's
look comes from its color, texture and what is in it, not from being bright:
chalk and sand read as grey-white and tan, not white.

The picture is RGBA: the alpha says which layer each texel belongs to
(255 - LAYER_ALPHA * layer, the top layer 0), so a layer can light up when
its label is hovered (render/motion.py SOIL_FRAG_IMPL).

Picture layout (SOIL_TEX, texels per unit from layout(); row 0 is the first
row, which is texture coordinate v = 0):
    rows 0..rows-1         the sides' strip, ground at row 0; across, the
                           front (+z), right (+x), back (-z) and left (-x)
                           sides, `square` texels each
    top_at, bottom_at      the top and bottom faces, square x square
    elsewhere              the earth's average color (no seams at the edges)
"""
from functools import lru_cache

import numpy as np

SOIL_TEX = (2048, 1024)                 # the picture's width and height in texels
SOIL_SEED = 0x50117                     # each soil is the same every time
LUMA = np.array([0.2126, 0.7152, 0.0722])
ROOT_SHARE = 0.8                        # every layer at most this share of its flowers' roots' brightness
LAYER_ALPHA = 64                        # alpha = 255 - LAYER_ALPHA * layer
SIDE_SHADES = (0.82, 0.70, 0.62, 0.76)  # front (+z), right (+x), back (-z), left (-x): lit from above
TOP_SHADE, BOTTOM_SHADE = 1.0, 0.5

PEBBLE = (0.27, 0.25, 0.22)
LITTER = ((0.20, 0.11, 0.05), (0.16, 0.12, 0.07), (0.23, 0.15, 0.07))   # dead leaves
TWIG = (0.19, 0.13, 0.08)
CHALK = (0.235, 0.232, 0.218)
BARK = ((0.27, 0.135, 0.07), (0.22, 0.11, 0.06), (0.30, 0.16, 0.09), (0.18, 0.10, 0.06))
PERLITE = (0.50, 0.50, 0.48)
MOSS = ((0.13, 0.15, 0.06), (0.17, 0.15, 0.08), (0.10, 0.12, 0.05))
LEAVES = ((0.30, 0.14, 0.05), (0.26, 0.18, 0.07), (0.18, 0.10, 0.05), (0.22, 0.16, 0.10), (0.15, 0.09, 0.05))
RUST = (0.25, 0.13, 0.06)
GLEY = (0.135, 0.148, 0.148)


def L(name, color, to=None, wave=0.05, blur=0.04, sand=0.0, organic=0.0, items=()):
    """One layer: its name (the label's), color, how deep it reaches (None: to the bottom), how much its
    lower boundary waves and how soft it is (units), pale sand and dark organic specks (shares of
    texels) and what is in it (ITEMS)."""
    return {"name": name, "color": color, "to": to, "wave": wave, "blur": blur, "sand": sand,
            "organic": organic, "items": list(items)}


# The kinds of soil (catalog.py SOILS says which flowers grow in which, and why).
STYLES = {
    "loam": {
        "layers": [
            L("Topsoil", (0.170, 0.118, 0.082), 0.30, 0.05, 0.03, organic=0.03,
              items=[("pebbles", 25, 1.2, 2.5, PEBBLE)]),
            L("Subsoil", (0.200, 0.144, 0.096), 1.05, 0.08, 0.05, sand=0.012,
              items=[("pebbles", 140, 1.5, 4.5, PEBBLE)]),
            L("Sandy subsoil", (0.212, 0.172, 0.124), sand=0.024, items=[("pebbles", 150, 2.0, 6.5, PEBBLE)]),
        ],
        "humus": 0.18, "mottle": 0.10, "grain": 0.16,
        "top": {"color": (0.1615, 0.1121, 0.0779), "mottle": 0.14, "grain": 0.18,
                "items": [("litter", 170, 1.5, 4.0, LITTER), ("twigs", 30, TWIG), ("pebbles", 45, 1.2, 3.0, PEBBLE)]},
    },
    "sandy": {
        "layers": [
            L("Sandy topsoil", (0.160, 0.124, 0.078), 0.16, 0.03, 0.03, sand=0.02, organic=0.02,
              items=[("pebbles", 15, 1.0, 2.0, PEBBLE)]),
            L("Sand", (0.240, 0.170, 0.076), 1.00, 0.06, 0.06, sand=0.05,
              items=[("bands", 0.07, 0.09), ("pebbles", 40, 1.0, 2.2, PEBBLE)]),
            L("Gravelly sand", (0.222, 0.163, 0.092), sand=0.04, items=[("pebbles", 420, 1.5, 4.5, PEBBLE)]),
        ],
        "humus": 0.12, "mottle": 0.06, "grain": 0.26,
        "top": {"color": (0.190, 0.142, 0.078), "mottle": 0.08, "grain": 0.28,
                "items": [("litter", 30, 1.5, 3.5, LITTER), ("twigs", 8, TWIG), ("pebbles", 90, 0.8, 2.2, PEBBLE)]},
    },
    "chalky": {
        "layers": [
            L("Topsoil", (0.120, 0.105, 0.090), 0.20, 0.04, 0.03, organic=0.03,
              items=[("lumps", 50, 1.0, 2.5, CHALK)]),
            L("Chalk rubble", (0.150, 0.148, 0.140), 0.85, 0.08, 0.06,
              items=[("lumps", 950, 2.5, 7.0, CHALK), ("flints", 25, 3.0, 7.0)]),
            L("Chalk", (0.165, 0.163, 0.155), items=[("bands", 0.04, 0.22), ("flints", 60, 3.0, 8.0)]),
        ],
        "humus": 0.15, "mottle": 0.08, "grain": 0.14,
        "top": {"color": (0.115, 0.100, 0.085), "mottle": 0.10, "grain": 0.16,
                "items": [("fibres", 90, 4, 14, ((0.20, 0.17, 0.10), (0.17, 0.15, 0.09)), 3.2),
                          ("lumps", 70, 1.0, 3.0, CHALK), ("flints", 10, 1.5, 3.5), ("litter", 50, 1.5, 3.0, LITTER),
                          ("twigs", 10, TWIG)]},
    },
    "clay": {
        "layers": [
            L("Topsoil", (0.150, 0.100, 0.068), 0.25, 0.04, 0.03, organic=0.03,
              items=[("pebbles", 15, 1.0, 2.2, PEBBLE)]),
            L("Clay", (0.255, 0.150, 0.082), 0.85, 0.07, 0.05,
              items=[("mottles", GLEY, 0.70, 0.78, 10), ("pebbles", 25, 1.5, 3.0, PEBBLE)]),
            L("Waterlogged clay", GLEY, items=[("mottles", RUST, 0.68, 0.76, 8)]),
        ],
        "humus": 0.15, "mottle": 0.07, "grain": 0.07,
        "top": {"color": (0.200, 0.130, 0.080), "mottle": 0.10, "grain": 0.08,
                "items": [("cracks", 0.03, (0.06, 0.04, 0.03)), ("litter", 25, 1.5, 3.5, LITTER),
                          ("pebbles", 10, 1.0, 2.5, PEBBLE)]},
    },
    "woodland": {
        "layers": [
            L("Leaf litter", (0.150, 0.090, 0.045), 0.12, 0.03, 0.02,
              items=[("litter", 500, 1.2, 2.6, LEAVES, 3.0, 5.0)]),
            L("Leaf mould", (0.085, 0.062, 0.045), 0.62, 0.07, 0.06, organic=0.04,
              items=[("fibres", 150, 4, 16, ((0.16, 0.11, 0.07),), 0.9), ("threads", 40, (0.30, 0.28, 0.24)),
                     ("pebbles", 10, 1.0, 2.5, PEBBLE)]),
            L("Subsoil", (0.190, 0.138, 0.092), sand=0.012, items=[("pebbles", 120, 1.5, 4.5, PEBBLE)]),
        ],
        "humus": 0.0, "mottle": 0.12, "grain": 0.18,
        "top": {"color": (0.130, 0.080, 0.040), "mottle": 0.14, "grain": 0.18,
                "items": [("litter", 1100, 2.5, 6.0, LEAVES), ("twigs", 45, TWIG), ("pebbles", 5, 1.0, 2.0, PEBBLE)]},
    },
    "acid": {
        "layers": [
            L("Peat", (0.075, 0.056, 0.044), 0.38, 0.05, 0.04, organic=0.02,
              items=[("fibres", 500, 4, 14, ((0.13, 0.085, 0.05),), 0.35),
                     ("fibres", 150, 3, 10, ((0.17, 0.12, 0.07),), 0.5)]),
            L("Bleached layer", (0.150, 0.146, 0.138), 0.66, 0.08, 0.03, sand=0.05),
            L("Rusty layer", (0.225, 0.120, 0.055),
              items=[("pan", (0.13, 0.065, 0.035), 0.05), ("mottles", (0.16, 0.085, 0.045), 0.66, 0.74, 10),
                     ("pebbles", 80, 1.5, 4.0, PEBBLE)]),
        ],
        "humus": 0.0, "mottle": 0.10, "grain": 0.18,
        "top": {"color": (0.070, 0.052, 0.040), "mottle": 0.12, "grain": 0.18,
                "items": [("fibres", 400, 5, 14, ((0.18, 0.11, 0.06), (0.12, 0.10, 0.05)), 3.2),
                          ("litter", 60, 1.2, 2.5, LITTER), ("twigs", 20, TWIG), ("dots", 40, 1.5, 3.5, MOSS)]},
    },
    "bark": {
        "layers": [
            L("Sphagnum moss", (0.090, 0.095, 0.050), 0.16, 0.03, 0.03,
              items=[("fibres", 350, 3, 9, MOSS, 3.2)]),
            L("Bark chunks", (0.030, 0.022, 0.018),
              items=[("chunks", 1500, 4.0, 10.0, BARK), ("chunks", 60, 3.0, 6.0, ((0.05, 0.05, 0.05),)),
                     ("dots", 220, 1.0, 2.2, (PERLITE,))]),
        ],
        "humus": 0.0, "mottle": 0.05, "grain": 0.12,
        "top": {"color": (0.030, 0.022, 0.018), "mottle": 0.05, "grain": 0.12,
                "items": [("chunks", 500, 4.0, 10.0, BARK), ("fibres", 200, 3, 9, MOSS, 3.2),
                          ("dots", 80, 1.0, 2.2, (PERLITE,))]},
    },
}
STYLE_ORDER = list(STYLES)   # each soil's seed is SOIL_SEED + its place here


def layout(side, soil):
    """Texels per unit, the strip's rows, a face's texels, and where the top and bottom squares are."""
    texels = SOIL_TEX[0] / (4 * side)
    rows = int(round(soil * texels))
    square = int(round(side * texels))
    return texels, rows, square, (0, rows + 8), (square + 16, rows + 8)


def bands(key, soil):
    """Each layer's nominal depth range (top, bottom) in units (its boundaries wave around these)."""
    layers = STYLES[key]["layers"]
    tops = [0.0] + [layer["to"] for layer in layers[:-1]]
    return [(a, b if b is not None else soil) for a, b in zip(tops, [layer["to"] for layer in layers[:-1]] + [soil])]


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def value_noise(rng, h, w, cell, wrap=False):
    """Smooth random values in [0, 1] on an h x w grid, one random value every
    `cell` texels (wrap: the right edge runs on into the left)."""
    gh, gw = h // cell + 2, w // cell + (1 if wrap else 2)
    grid = rng.random((gh, gw))
    if wrap:
        grid = np.concatenate([grid, grid[:, :1]], axis=1)
    y, x = np.arange(h) / cell, np.arange(w) / cell
    y0, x0 = y.astype(int), x.astype(int)
    fy, fx = y - y0, x - x0
    fy, fx = (fy * fy * (3 - 2 * fy))[:, None], fx * fx * (3 - 2 * fx)
    rows0, rows1 = grid[y0], grid[y0 + 1]
    top = rows0[:, x0] + (rows0[:, x0 + 1] - rows0[:, x0]) * fx
    bottom = rows1[:, x0] + (rows1[:, x0 + 1] - rows1[:, x0]) * fx
    return top + (bottom - top) * fy


def fbm(rng, h, w, cells, wrap=False):
    """Noise at several sizes together, about -1..1."""
    weights = 0.5 ** np.arange(len(cells))
    total = sum(wt * (value_noise(rng, h, w, c, wrap) * 2 - 1) for wt, c in zip(weights, cells))
    return total / weights.sum()


def grain(rng, image, amount=0.16):
    """A fine grain: every texel a little lighter or darker."""
    return image * (1 + amount * (rng.random(image.shape[:2]) * 2 - 1))[..., None]


def _window(image, x, y, r, wrap):
    """Rows, columns and offsets of a (2r+1)-square window around texel (x, y), or None if it's all outside."""
    h, w = image.shape[:2]
    ys = np.arange(int(y) - r, int(y) + r + 1)
    ys = ys[(ys >= 0) & (ys < h)]
    xs = np.arange(int(x) - r, int(x) + r + 1)
    dx = (xs - x)[None, :]
    if wrap:
        xs = xs % w
    else:
        keep = (xs >= 0) & (xs < w)
        xs, dx = xs[keep], dx[:, keep]
    if not len(ys) or not len(xs):
        return None
    return ys, xs, dx, (ys - y)[:, None]


def pebble(rng, image, x, y, radius, color, wrap=False, stretch=1.0, rim=0.7):
    """Paint a pebble (an ellipse lit from the upper left, darker at its rim) at texel (x, y)."""
    r = int(np.ceil(radius * max(stretch, 1))) + 1
    angle = rng.uniform(0, np.pi)
    win = _window(image, x, y, r, wrap)
    if win is None:
        return
    ys, xs, dx, dy = win
    u = (dx * np.cos(angle) + dy * np.sin(angle)) / (radius * stretch)
    v = (-dx * np.sin(angle) + dy * np.cos(angle)) / radius
    d = np.sqrt(u * u + v * v)
    inside = d <= 1.0
    if not inside.any():
        return
    light = 1.0 + 0.28 * (-(dx + dy) / (1.4142 * radius * max(stretch, 1)))   # upper left brighter
    shade = np.where(d > 0.75, rim, 1.0) * light
    patch = image[np.ix_(ys, xs)]
    paint = np.asarray(color)[None, None, :] * shade[..., None]
    image[np.ix_(ys, xs)] = np.where(inside[..., None], paint, patch)


def chunk(rng, image, x, y, half, stretch, color, wrap=False):
    """Paint a bark chunk: a rounded box with fibrous ridges along it, darker edges, lit from the upper left."""
    r = int(np.ceil(half * stretch * 1.1)) + 1
    angle = rng.uniform(0, np.pi)
    win = _window(image, x, y, r, wrap)
    if win is None:
        return
    ys, xs, dx, dy = win
    u = (dx * np.cos(angle) + dy * np.sin(angle)) / (half * stretch)
    v = (-dx * np.sin(angle) + dy * np.cos(angle)) / half
    d = (np.abs(u) ** 3 + np.abs(v) ** 3) ** (1 / 3)
    inside = d <= 1.0
    if not inside.any():
        return
    ridges = 1.0 + 0.13 * np.sin(v * np.pi * rng.uniform(2.5, 4.5) + rng.uniform(0, 6.3))
    light = 1.0 + 0.25 * (-(dx + dy) / (1.4142 * half * stretch))
    shade = np.where(d > 0.8, 0.62, 1.0) * ridges * light
    patch = image[np.ix_(ys, xs)]
    paint = np.asarray(color)[None, None, :] * shade[..., None]
    image[np.ix_(ys, xs)] = np.where(inside[..., None], paint, patch)


def line(image, points, color, wrap=False):
    """Paint a thin line through these texel points (n, 2: x, y), one texel wide."""
    h, w = image.shape[:2]
    px, py = points[:, 0].astype(int), points[:, 1].astype(int)
    if wrap:
        px = px % w
    keep = (py >= 0) & (py < h) & (px >= 0) & (px < w)
    image[py[keep], px[keep]] = color


# -- what is in a layer (or on a face) -------------------------------------------------
# Each item is painted onto `image` (h x w x 3) at y in [y0, y1) (texels), x anywhere (wrap: round the
# strip). w: how much each texel belongs to this layer (h x w, 0..1); depth: each row's depth (units).

def _pebbles(rng, image, area, count, rmin, rmax, color, stretch=(1.0, 1.6)):
    x0, x1, y0, y1, wrap = area["x0"], area["x1"], area["y0"], area["y1"], area["wrap"]
    for _ in range(count):
        tint = rng.uniform(0.8, 1.15) * np.asarray(color) * rng.uniform(0.97, 1.03, 3)
        pebble(rng, image, rng.uniform(x0, x1), rng.uniform(y0, y1), rng.uniform(rmin, rmax), tint, wrap=wrap,
               stretch=rng.uniform(*stretch))


def _lumps(rng, image, area, count, rmin, rmax, color):
    for _ in range(count):
        tint = np.asarray(color) * rng.uniform(0.85, 1.05)
        pebble(rng, image, rng.uniform(area["x0"], area["x1"]), rng.uniform(area["y0"], area["y1"]),
               rng.uniform(rmin, rmax), tint, wrap=area["wrap"], stretch=rng.uniform(1.0, 1.5), rim=0.85)


def _flints(rng, image, area, count, rmin, rmax):
    for _ in range(count):
        x, y, r = rng.uniform(area["x0"], area["x1"]), rng.uniform(area["y0"], area["y1"]), rng.uniform(rmin, rmax)
        state = rng.bit_generator.state
        pebble(rng, image, x, y, r, (0.26, 0.255, 0.24), wrap=area["wrap"], stretch=1.4, rim=0.9)   # the pale rind
        rng.bit_generator.state = state   # the same angle for the core
        pebble(rng, image, x, y, r * 0.72, (0.055, 0.058, 0.07), wrap=area["wrap"], stretch=1.4, rim=1.6)


def _chunks(rng, image, area, count, hmin, hmax, colors):
    for _ in range(count):
        color = np.asarray(colors[rng.integers(len(colors))]) * rng.uniform(0.85, 1.12)
        chunk(rng, image, rng.uniform(area["x0"], area["x1"]), rng.uniform(area["y0"], area["y1"]),
              rng.uniform(hmin, hmax), rng.uniform(1.3, 2.4), color, wrap=area["wrap"])


def _dots(rng, image, area, count, rmin, rmax, colors):
    for _ in range(count):
        color = np.asarray(colors[rng.integers(len(colors))]) * rng.uniform(0.9, 1.08)
        pebble(rng, image, rng.uniform(area["x0"], area["x1"]), rng.uniform(area["y0"], area["y1"]),
               rng.uniform(rmin, rmax), color, wrap=area["wrap"], stretch=rng.uniform(1.0, 1.3), rim=0.85)


def _fibres(rng, image, area, count, lmin, lmax, colors, spread):
    """Short straight fibres; spread: how far from level their angles wander (radians, 3.2: any angle)."""
    for _ in range(count):
        x, y = rng.uniform(area["x0"], area["x1"]), rng.uniform(area["y0"], area["y1"])
        angle = rng.normal(0, spread) if spread < 3 else rng.uniform(0, np.pi)
        length = rng.uniform(lmin, lmax)
        s = np.linspace(0, length, int(length * 2) + 1)[:, None]
        color = np.asarray(colors[rng.integers(len(colors))]) * rng.uniform(0.85, 1.1)
        line(image, np.hstack([x + s * np.cos(angle), y + s * np.sin(angle)]), color, area["wrap"])


def _threads(rng, image, area, count, color):
    """Fine wandering threads (fungus)."""
    for _ in range(count):
        x, y, angle = rng.uniform(area["x0"], area["x1"]), rng.uniform(area["y0"], area["y1"]), rng.uniform(0, 6.3)
        points = []
        for _ in range(int(rng.uniform(20, 60))):
            angle += rng.normal(0, 0.35)
            x, y = x + 0.6 * np.cos(angle), y + 0.6 * np.sin(angle)
            points.append((x, y))
        line(image, np.array(points), np.asarray(color) * rng.uniform(0.85, 1.1), area["wrap"])


def _litter(rng, image, area, count, rmin, rmax, colors, smin=1.5, smax=2.6):
    for _ in range(count):
        leaf = np.asarray(colors[rng.integers(len(colors))]) * rng.uniform(0.8, 1.1)
        pebble(rng, image, rng.uniform(area["x0"], area["x1"]), rng.uniform(area["y0"], area["y1"]),
               rng.uniform(rmin, rmax), leaf, wrap=area["wrap"], stretch=rng.uniform(smin, smax), rim=0.8)


def _twigs(rng, image, area, count, color):
    for _ in range(count):
        x, y = rng.uniform(area["x0"], area["x1"]), rng.uniform(area["y0"], area["y1"])
        angle, length = rng.uniform(0, np.pi), rng.uniform(12, 45)
        s = np.linspace(0, length, int(length * 2))[:, None]
        line(image, np.hstack([x + s * np.cos(angle), y + s * np.sin(angle)]),
             np.asarray(color) * rng.uniform(0.85, 1.1), area["wrap"])


def _bands(rng, image, area, amount, period):
    h, w = image.shape[:2]
    wobble = 3.0 * fbm(rng, h, w, (128, 32), wrap=area["wrap"])
    stripes = 1 + amount * np.sin(2 * np.pi * area["depth"] / period + wobble)
    image *= (1 + (stripes - 1) * area["w"])[..., None]


def _mottles(rng, image, area, color, low, high, cell):
    h, w = image.shape[:2]
    n = value_noise(rng, h, w, cell, wrap=area["wrap"]) * 0.7 + value_noise(rng, h, w, cell // 3 or 1, area["wrap"]) * 0.3
    k = smoothstep(low, high, n) * area["w"]
    image[:] = image * (1 - k[..., None]) + np.asarray(color) * k[..., None]


def _pan(rng, image, area, color, thickness):
    k = np.exp(-((area["depth"] - area["top"]) / thickness) ** 2) * area["w"]
    image[:] = image * (1 - k[..., None]) + np.asarray(color) * k[..., None]


def _cracks(rng, image, area, width, color):
    h, w = image.shape[:2]
    n = fbm(rng, h, w, (40, 20, 10), wrap=area["wrap"])
    k = (1 - smoothstep(width * 0.4, width, np.abs(n))) * area["w"]
    image[:] = image * (1 - k[..., None]) + np.asarray(color) * k[..., None]


ITEMS = {"pebbles": _pebbles, "lumps": _lumps, "flints": _flints, "chunks": _chunks, "dots": _dots,
         "fibres": _fibres, "threads": _threads, "litter": _litter, "twigs": _twigs, "bands": _bands,
         "mottles": _mottles, "pan": _pan, "cracks": _cracks}


def side_strip(rng, style, texels, rows, width):
    """The four sides' cross-section: (rows x width x 3) colors, unshaded, and each texel's layer (rows x width)."""
    layers = style["layers"]
    depth = ((np.arange(rows) + 0.5) / texels)[:, None]
    # Each boundary waves round its depth; t[k]: how far past boundary k (0..1).
    boundaries, t = [], []
    for layer in layers[:-1]:
        wave = layer["to"] + layer["wave"] * fbm(rng, 1, width, (256, 64), wrap=True)
        boundaries.append(wave)
        t.append(smoothstep(wave - layer["blur"], wave + layer["blur"], depth))
    weights = []
    passed = np.ones((rows, width))
    for k in range(len(layers)):
        here = passed * (1 - t[k]) if k < len(t) else passed
        weights.append(here)
        if k < len(t):
            passed = passed * t[k]
    color = sum(np.asarray(layer["color"]) * w[..., None] for layer, w in zip(layers, weights))
    which = np.zeros((rows, width), int)
    for tk in t:
        which += (tk > 0.5)
    if style["humus"]:
        color = color * (1 - style["humus"] * np.exp(-depth / 0.08))[..., None]   # darkest under the surface
    color = color * (1 + style["mottle"] * fbm(rng, rows, width, (32, 16, 8), wrap=True))[..., None]
    color = grain(rng, color, style["grain"])
    speck = rng.random((rows, width))
    sand = speck < sum(layer["sand"] * w for layer, w in zip(layers, weights))
    organic = speck > 1 - sum(layer["organic"] * w for layer, w in zip(layers, weights))
    color[sand] *= 1.45
    color[organic] *= 0.6
    tops = [np.zeros((1, width))] + boundaries
    for k, (layer, w) in enumerate(zip(layers, weights)):
        bottom = layer["to"] if layer["to"] is not None else rows / texels
        top = layers[k - 1]["to"] if k else min(0.08, 0.3 * bottom)   # (stones not right at the surface)
        area = {"x0": 0, "x1": width, "y0": top * texels, "y1": bottom * texels, "wrap": True,
                "w": w, "depth": depth, "top": tops[k]}
        for kind, *args in layer["items"]:
            ITEMS[kind](rng, color, area, *args)
    return color, which


def face(rng, spec, square):
    """A top or bottom face (square x square x 3), unshaded."""
    color = np.broadcast_to(np.asarray(spec["color"]), (square, square, 3)).copy()
    color = color * (1 + spec["mottle"] * fbm(rng, square, square, (64, 32, 16, 8)))[..., None]
    color = grain(rng, color, spec["grain"])
    area = {"x0": 0, "x1": square, "y0": 0, "y1": square, "wrap": False, "w": np.ones((square, square)),
            "depth": np.zeros((square, 1)), "top": np.zeros((1, square))}
    for kind, *args in spec["items"]:
        ITEMS[kind](rng, color, area, *args)
    return color


def bottom_spec(style):
    """The bottom face: the lowest layer, with what is in it (no stripes or bands)."""
    last = style["layers"][-1]
    items = [item for item in last["items"] if item[0] not in ("bands", "pan", "mottles")]
    if not any(item[0] in ("pebbles", "chunks") for item in items):
        items.append(("pebbles", 160, 2.0, 6.5, PEBBLE))
    return {"color": last["color"], "mottle": style["mottle"], "grain": style["grain"], "items": items}


@lru_cache(maxsize=8)
def picture(side, soil, key="loam"):
    """The earth picture of this kind of soil (SOIL_TEX height x width x 4, uint8; the alpha is each
    texel's layer, see the module docstring), shading included. Cached: don't change it."""
    style = STYLES[key]
    rng = np.random.default_rng(SOIL_SEED + STYLE_ORDER.index(key))
    texels, rows, square, top_at, bottom_at = layout(side, soil)
    width, height = SOIL_TEX
    strip, which = side_strip(rng, style, texels, rows, width)
    for k, shade in enumerate(SIDE_SHADES):
        strip[:, k * square:(k + 1) * square] *= shade
    top = face(rng, style["top"], square) * TOP_SHADE
    bottom = face(rng, bottom_spec(style), square) * BOTTOM_SHADE
    last = len(style["layers"]) - 1
    image = np.empty((height, width, 4))
    image[..., :3] = strip.reshape(-1, 3).mean(axis=0)
    image[..., 3] = 0
    image[:rows, :, :3] = strip
    image[:rows, :, 3] = which
    image[rows:top_at[1], :, :3] = strip[-1]            # the strip's last row runs on (no seam when filtered)
    image[rows:top_at[1], :, 3] = which[-1]
    image[top_at[1]:top_at[1] + square, top_at[0]:top_at[0] + square, :3] = top
    image[top_at[1]:top_at[1] + square, top_at[0]:top_at[0] + square, 3] = 0
    image[bottom_at[1]:bottom_at[1] + square, bottom_at[0]:bottom_at[0] + square, :3] = bottom
    image[bottom_at[1]:bottom_at[1] + square, bottom_at[0]:bottom_at[0] + square, 3] = last
    out = np.empty((height, width, 4), np.uint8)
    out[..., :3] = (np.clip(image[..., :3], 0, 1) * 255 + 0.5).astype(np.uint8)
    out[..., 3] = (255 - LAYER_ALPHA * image[..., 3]).astype(np.uint8)
    out.setflags(write=False)
    return out


def block(low, high):
    """The block's 6 faces: points (24, 3), uv (24, 2) and quads (6, 4) (indices into points).
    low, high: the block's corners (x, y, z), high[1] at the ground."""
    side, soil = high[0] - low[0], high[1] - low[1]
    texels, rows, square, top_at, bottom_at = layout(side, soil)
    width, height = SOIL_TEX
    x0, y0, z0 = low
    x1, y1, z1 = high
    points, uv = [], []

    def add(corners, coords):
        points.extend(corners)
        uv.extend((u / width, v / height) for u, v in coords)

    # The sides, around the box: front (z1) x0 -> x1, right (x1) z1 -> z0, back (z0) x1 -> x0, left (x0) z0 -> z1;
    # u along the strip, v from the ground (row 0) down.
    walk = [((x0, z1), (x1, z1)), ((x1, z1), (x1, z0)), ((x1, z0), (x0, z0)), ((x0, z0), (x0, z1))]
    for k, ((ax, az), (bx, bz)) in enumerate(walk):
        u0, u1 = k * square, (k + 1) * square
        add([(ax, y1, az), (bx, y1, bz), (bx, y0, bz), (ax, y0, az)], [(u0, 0), (u1, 0), (u1, rows), (u0, rows)])
    for (tx, ty), y in ((top_at, y1), (bottom_at, y0)):
        add([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)],
            [(tx, ty), (tx + square, ty), (tx + square, ty + square), (tx, ty + square)])
    quads = np.arange(24).reshape(6, 4)
    return np.array(points, np.float32), np.array(uv, np.float32), quads


SOIL_TOP_FACE = -1.0   # soil_depths: the top face (render/motion.py GLSL_SOIL_WEATHER)


def soil_depths(points, quads):
    """Each point of the block: its depth below the top as a fraction of the
    block's (0..1), or SOIL_TOP_FACE on the top face. The weather uses it
    (render/motion.py GLSL_SOIL_WEATHER: wet soil darkens from the top down,
    snow settles on the top)."""
    points, quads = np.asarray(points, dtype=float), np.asarray(quads)
    y = points[:, 1]
    top, bottom = y.max(), y.min()
    depth = ((top - y) / max(top - bottom, 1e-9)).astype(np.float32)
    for quad in quads:
        if np.all(np.abs(y[quad] - top) < 1e-6):
            depth[quad] = SOIL_TOP_FACE
    return depth


def build_soil(low, high, key="loam"):
    """The soil block: {"points", "uv", "quads", "texture", "kind"} (see block and picture)."""
    points, uv, quads = block(low, high)
    return {"points": points, "uv": uv, "quads": quads, "kind": key,
            "texture": picture(float(high[0] - low[0]), float(high[1] - low[1]), key)}
