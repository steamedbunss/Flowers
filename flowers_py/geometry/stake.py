"""The stake (Flower Sim's Stake): a bamboo cane pushed into the soil beside the stem,
with the plant tied to it in two places.

build_stake() -> (points (N, 3), colors (N, 3)), N a multiple of 3: triangles
    in the scene's space (render/motion.py GROUND is the soil's top, _STEMS
    the stem's foot). The shading is in the colors (light from the upper left
    front), so it needs no lighting: the app draws it like the box's lines
    (render/viewer.py BoxLayer), the page with them (web/garden/frame.js,
    uFrame 1.25), both in the weather's light.

Every flower is scaled to about the same height (its top near y 1.9), so one
cane suits them all: from the soil's top to TOP.
"""
import numpy as np

from render.motion import GROUND, _STEMS

TOP = 0.35                   # the cane's top (y)
RADIUS = 0.028
SIDES = 10
OFFSET = (0.045, -0.03)      # from the stem's foot (x, z): against it, just behind and to its right
BAMBOO = np.array((0.74, 0.62, 0.40))
NODE = np.array((0.52, 0.42, 0.25))        # the cane's joints, a darker band
TWINE = np.array((0.36, 0.50, 0.26))       # the green ties
NODES = (0.55, 1.25, 1.95)                 # joints, metres up from the soil (scene units)
TIES = (0.9, 2.1)                          # the ties, up from the soil
BAND = 0.035                               # half the height of a joint or a tie
LIGHT = np.array((-0.5, 0.45, 0.75))


def _shade(color, normal):
    light = LIGHT / np.linalg.norm(LIGHT)
    return np.clip(color * (0.55 + 0.55 * max(0.0, float(np.dot(normal, light)))), 0.0, 1.0)


def build_stake():
    x0, z0 = float(_STEMS[0]) + OFFSET[0], float(_STEMS[2]) + OFFSET[1]
    bottom, top = GROUND, TOP
    # rings up the cane, with joints and ties as their own bands
    cuts = {bottom, top}
    for h in NODES + TIES:
        y = bottom + h
        if bottom < y - BAND and y + BAND < top:
            cuts |= {y - BAND, y + BAND}
    ys = sorted(cuts)

    def color_at(y):
        for h in TIES:
            if abs(y - (bottom + h)) < BAND:
                return TWINE, 1.25
        for h in NODES:
            if abs(y - (bottom + h)) < BAND:
                return NODE, 1.08
        return BAMBOO, 1.0

    points, colors = [], []
    angles = np.linspace(0.0, 2 * np.pi, SIDES + 1)
    for y0, y1 in zip(ys[:-1], ys[1:]):
        base, swell = color_at((y0 + y1) / 2)
        r = RADIUS * swell
        for a0, a1 in zip(angles[:-1], angles[1:]):
            n = np.array((np.cos((a0 + a1) / 2), 0.0, np.sin((a0 + a1) / 2)))
            c = _shade(base, n)
            p = [(x0 + r * np.cos(a), y, z0 + r * np.sin(a)) for a, y in ((a0, y0), (a1, y0), (a1, y1), (a0, y1))]
            for k in (0, 1, 2, 0, 2, 3):
                points.append(p[k])
                colors.append(c)
    c = _shade(BAMBOO * 0.9, np.array((0.0, 1.0, 0.0)))   # its cut top
    for a0, a1 in zip(angles[:-1], angles[1:]):
        for p in ((x0, top, z0), (x0 + RADIUS * np.cos(a0), top, z0 + RADIUS * np.sin(a0)),
                  (x0 + RADIUS * np.cos(a1), top, z0 + RADIUS * np.sin(a1))):
            points.append(p)
            colors.append(c)
    return np.asarray(points, dtype=np.float32), np.asarray(colors, dtype=np.float32)


def mulch_look(remaining, total):
    """How much mulch shows (0..1) with this many seconds of it left: it spreads over 0.8 s and
    settles away over its last 3 s (the page does the same)."""
    if remaining <= 0.0:
        return 0.0
    return min(1.0, remaining / 3.0) * min(1.0, (total - remaining) / 0.8 + 0.05)
