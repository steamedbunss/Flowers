"""Flower parts other than petals: stem, leaf, bud, seed disk, stamens."""
import numpy as np

from .helpers import LIGHT, TAU, Frame, lambert, mix, normalize, smoothstep
from .petal import PetalShape, add_petal


def add_stem(ctx, start, control, end, radius, n_points=4200):
    """A tube of points around a quadratic Bezier curve.

        B(t) = (1-t)^2 start + 2 (1-t) t control + t^2 end

    Points sit at distance `radius` around the curve, offset in the
    horizontal (x, z) plane at angle theta.
    """
    rng = ctx.rng
    t = rng.random(n_points)[:, None]
    m = 1.0 - t
    center = m * m * np.asarray(start) + 2 * m * t * np.asarray(control) + t * t * np.asarray(end)
    theta = rng.uniform(0, TAU, n_points)
    n = np.stack([np.cos(theta), np.zeros(n_points), np.sin(theta)], axis=-1)
    points = center + n * radius
    shade = (0.25 + 0.75 * np.maximum(0.0, n[:, 0] * LIGHT[0] + np.abs(n[:, 2]) * LIGHT[2])) * rng.uniform(0.8, 1.15, n_points)
    ctx.cloud.add_points(points, np.array([0.22, 0.42, 0.13]) * shade[:, None])
    ctx.cloud.set_along(t[:, 0])  # where each point is on the curve (geometry/growth.py)


def add_leaf(ctx, origin, axis, az, L):
    """A leaf is a petal surface: narrow, deeply cupped, colored green."""
    u = ctx.rng.uniform
    shape = PetalShape(
        L=L, W=L * 0.13, az=az, phi0=u(0.9, 1.3), a1=u(0.2, 0.6), a2=u(0, 0.5),
        tw=u(-0.5, 0.5), bend=u(-0.1, 0.1), k=0.5, ruf=0.05, fr=9, ph=u(0, TAU),
    )
    add_petal(ctx, Frame(origin, axis), shape, "leaf", 6500, 160)


def add_bud(ctx, center, axis, L, n_points=9000):
    """A closed bud: a ribbed surface of revolution.

        r(s, theta) = 0.17 L sin(pi s^0.72)^0.8 (1 + 0.1 cos 3 theta),  height = s L
    """
    rng = ctx.rng
    frame = Frame(center, axis)
    s = rng.random(n_points)
    theta = rng.uniform(0, TAU, n_points)
    rib = np.cos(3 * theta)
    r = 0.17 * L * np.sin(np.pi * s ** 0.72) ** 0.8 * (1 + 0.1 * rib)
    points = frame.point(np.stack([r * np.cos(theta), r * np.sin(theta), s * L], axis=-1))
    normal = frame.direction(normalize(np.stack([np.cos(theta), np.sin(theta), 0.25 - s * 0.5], axis=-1)))
    normal[normal[:, 2] < 0] *= -1
    c = mix([0.28, 0.46, 0.14], [0.88, 0.84, 0.3], smoothstep(0.05, 0.55, s))
    c = np.where((rib < -0.75)[:, None], mix(c, [0.3, 0.4, 0.1], 0.6), c)
    shade = (0.3 + 0.8 * lambert(normal)) * rng.uniform(0.85, 1.15, n_points)
    ctx.cloud.add_points(points, c * shade[:, None])

    # Fine hairs on every 22nd sample, pointing outward.
    idx = np.arange(0, n_points, 22)
    k = len(idx)
    d = np.stack([
        np.cos(theta[idx]) + rng.uniform(-0.4, 0.4, k),
        np.sin(theta[idx]) + rng.uniform(-0.4, 0.4, k),
        rng.uniform(-0.3, 0.5, k),
    ], axis=-1)
    vec = frame.direction(normalize(d)) * (L * rng.uniform(0.02, 0.05, k))[:, None]
    ctx.cloud.add_hairs(points[idx], vec, [0.9, 0.88, 0.5], [1, 1, 0.85])


DISK_COLORS = {
    # (center color, rim color)
    "sunflower": ([0.20, 0.075, 0.025], [0.58, 0.30, 0.055]),
    "gerbera": ([0.16, 0.07, 0.025], [0.62, 0.28, 0.055]),
    "daisy": ([0.88, 0.48, 0.08], [1.0, 0.84, 0.24]),
}
DISK_COUNT = {"sunflower": 12000, "gerbera": 11000, "daisy": 6500}


def add_flower_disk(ctx, frame, L, kind, radius=None):
    """The central seed disk: a low dome, densest evenly over its area.

        r = R sqrt(rand),  height = 0.035 L sqrt(1 - r / R)
    """
    rng = ctx.rng
    if radius is None:
        radius = L * (0.27 if kind == "sunflower" else 0.16)
    n = DISK_COUNT[kind]
    r = np.sqrt(rng.random(n)) * radius
    theta = rng.uniform(0, TAU, n)
    points = frame.point(np.stack([r * np.cos(theta), r * np.sin(theta), 0.035 * L * np.sqrt(1 - r / radius)], axis=-1))
    inner, rim = DISK_COLORS[kind]
    c = mix(inner, rim, smoothstep(radius * 0.35, radius, r))
    with ctx.part("disk", whole=True):
        ctx.cloud.add_points(points, c * rng.uniform(0.75, 1.15, (n, 3)))


def add_stamens(ctx, frame, L):
    """Six stamens and one pistil.

    Each stalk is a parabola rising from the center:
        r(t) = spread * len * t^2,   z(t) = len * t (1 - 0.15 t)
    topped by an ellipsoid (anther, lying sideways; stigma, along the stalk).
    """
    rng = ctx.rng
    base = rng.uniform(0, TAU)
    for i in range(7):
        pistil = i == 6
        a = rng.uniform(0, TAU) if pistil else base + i * TAU / 6 + rng.uniform(-0.25, 0.25)
        length = L * (0.78 if pistil else rng.uniform(0.55, 0.68))
        spread = 0.12 if pistil else rng.uniform(0.28, 0.42)
        ca, sa = np.cos(a), np.sin(a)

        def at(t):
            r = spread * length * t * t
            return np.stack([ca * r, sa * r, length * t * (1 - 0.15 * t)], axis=-1)

        # Stalk (filament / style), then the anther / stigma: an ellipsoid at the tip.
        with ctx.part("pistil" if pistil else "stamen", whole=True):
            t = rng.random(520)
            j = 0.007 * L
            p = at(t) + rng.uniform(-j, j, (520, 3))
            if pistil:
                c = np.broadcast_to([0.72, 0.8, 0.42], (520, 3))
            else:
                c = mix([0.80, 0.86, 0.36], [0.97, 0.80, 0.2], t)
            ctx.cloud.add_points(frame.point(p), np.minimum(1.0, c * rng.uniform(0.7, 1.15, 520)[:, None]))

            tip, before = at(np.array(1.0)), at(np.array(0.96))
            ax = normalize(tip - before)
            side = normalize(np.cross(ax, [ca, sa, 0.3]))
            along, third = (ax, side) if pistil else (side, ax)
            o2 = np.cross(along, third)
            half_len = (0.02 if pistil else 0.075) * L
            k = 160 if pistil else 420
            s = rng.uniform(-1, 1, k)[:, None]
            th = rng.uniform(0, TAU, k)[:, None]
            rr = (0.022 if pistil else 0.02) * L * np.sqrt(1 - s * s)
            p = tip + along * s * half_len + (o2 * np.cos(th) + third * np.sin(th)) * rr
            if pistil:
                c = np.array([0.45, 0.5, 0.22])
            else:
                c = mix([0.55, 0.2, 0.05], [0.9, 0.5, 0.15], rng.random(k))
            ctx.cloud.add_points(frame.point(p), c)