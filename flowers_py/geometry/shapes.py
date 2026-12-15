"""The 10 shape builders. Each places petal surfaces (and centers) around a
flower axis; the catalog maps every flower to one of these shapes.

Every builder takes (ctx, center, axis, L, wilt) where L is the flower size
and `wilt` builds a drooping, faded version.
"""
import numpy as np

from .helpers import COLORS, TAU, Frame, lambert, mix, normalize
from .parts import add_flower_disk, add_stamens
from .petal import PetalShape, add_petal, petal_shape


def add_lily(ctx, center, axis, L, wilt=False, n=None):
    """Two whorls of three long, curling petals, plus stamens."""
    u = ctx.uniform
    frame = Frame(center, axis)
    base = u(0, TAU)
    n = n or 15000
    for whorl in range(2):
        for i in range(3):
            az = base + i * TAU / 3 + (TAU / 6 if whorl else 0) + u(-0.12, 0.12)
            shape = petal_shape(ctx.rng, L, az, inner=whorl == 1, droop=wilt)
            add_petal(ctx, frame, shape, "wilt" if wilt else "lily",
                      n if whorl else int(n * 0.8), 400 if wilt else 700)
    if not wilt:
        add_stamens(ctx, frame, L)


def add_rose(ctx, center, axis, L, wilt=False, n=None):
    """Three rings of round petals cupping inward around the center."""
    u = ctx.uniform
    rings = [(6, 0.00, 0.30, 0.13), (8, 0.12, 0.40, 0.17), (10, 0.24, 0.48, 0.19)]

    def make(az, length, width):
        return PetalShape(
            L=length * L * u(0.9, 1.08), W=width * L * u(0.9, 1.08), az=az, form="round",
            phi0=u(0.15, 0.35) if wilt else u(0.12, 0.32),
            a1=u(0.75, 1.0) if wilt else u(0.4, 0.72),
            a2=u(1.0, 1.4) if wilt else u(0.25, 0.75),
            tw=u(-0.55, 0.55), bend=u(-0.08, 0.08), k=u(0.18, 0.32),
            ruf=u(0.08, 0.18), fr=u(12, 18), ph=u(0, TAU),
        )

    flower = Frame(center, axis)
    base = u(0, TAU)
    for layer, (count, radius, length, width) in enumerate(rings):
        for i in range(count):
            az = base + i * TAU / count + layer * 0.31 + u(-0.15, 0.15)
            origin = flower.point([np.cos(az) * radius * L, np.sin(az) * radius * L, layer * 0.025 * L])
            add_petal(ctx, Frame(origin, flower.z), make(az, length, width), "wilt" if wilt else "rose", 3000, 100)


def _ray_flower(ctx, center, axis, L, wilt, count, jitter, shape_for, mode, n_points, n_hairs):
    """Rays (petals) spaced evenly around a center."""
    u = ctx.uniform
    frame = Frame(center, axis)
    base = u(0, TAU)
    for i in range(count):
        az = base + i * TAU / count + u(-jitter, jitter)
        add_petal(ctx, frame, shape_for(az), "wilt" if wilt else mode, n_points, n_hairs)
    return frame


def add_daisy(ctx, center, axis, L, wilt=False, n=None):
    """Twenty narrow round-tipped rays around a golden disk."""
    u = ctx.uniform

    def shape_for(az):
        return petal_shape(ctx.rng, L * u(0.62, 0.72), az, False, wilt).with_(
            W=L * u(0.09, 0.12), form="round",
            phi0=0.1 if wilt else u(0.42, 0.58),
            a1=0.85 if wilt else u(0.25, 0.4),
            a2=1.1 if wilt else u(0.12, 0.3),
            k=0.08, ruf=0.04,
        )

    frame = _ray_flower(ctx, center, axis, L, wilt, 20, 0.035, shape_for, "daisy", 2400, 70)
    add_flower_disk(ctx, frame, L, "daisy")


def add_gerbera(ctx, center, axis, L, wilt=False, n=None):
    """Sixty-four thin rays starting at the rim of a dark disk."""
    u = ctx.uniform
    disk_radius = L * 0.19

    def shape_for(az):
        return petal_shape(ctx.rng, L * u(0.72, 0.84), az, False, wilt).with_(
            root_radius=disk_radius * 0.94, W=L * u(0.06, 0.085), form="round",
            phi0=0.1 if wilt else u(0.72, 0.9),
            a1=0.85 if wilt else u(0.2, 0.32),
            a2=1.1 if wilt else u(0.04, 0.16),
            k=0.06, ruf=0.035,
        )

    frame = _ray_flower(ctx, center, axis, L, wilt, 64, 0.02, shape_for, "daisy", 2600, 0)
    add_flower_disk(ctx, frame, L, "gerbera", disk_radius)


def add_sunflower(ctx, center, axis, L, wilt=False, n=None):
    """Twenty-six broad rays laid almost flat around a large seed head."""
    u = ctx.uniform
    disk_radius = L * 0.27

    def shape_for(az):
        return petal_shape(ctx.rng, L * u(0.72, 0.82), az, False, wilt).with_(
            root_radius=disk_radius * 0.98, W=L * u(0.09, 0.12), form="round",
            phi0=0.08 if wilt else u(0.98, 1.12),
            a1=0.95 if wilt else u(0.16, 0.27),
            a2=1.2 if wilt else u(0.04, 0.12),
            k=0.08, ruf=0.055,
        )

    frame = _ray_flower(ctx, center, axis, L, wilt, 26, 0.035, shape_for, "sunflower", 2200, 65)
    add_flower_disk(ctx, frame, L, "sunflower", disk_radius)


def add_tulip(ctx, center, axis, L, wilt=False, n=None):
    """Two whorls of three broad petals closing into a cup."""
    u = ctx.uniform
    frame = Frame(center, axis)
    base = u(0, TAU)
    for layer in range(2):
        for i in range(3):
            az = base + i * TAU / 3 + layer * TAU / 6 + u(-0.08, 0.08)
            shape = petal_shape(ctx.rng, L * (0.76 if layer else 0.9), az, not layer, wilt).with_(
                W=L * (0.26 if layer else 0.23), form="round",
                phi0=0.08 if wilt else u(0.1, 0.28),
                a1=0.9 if wilt else u(0.36, 0.58),
                a2=1.2 if wilt else u(0.25, 0.52),
                k=0.16, ruf=0.09,
            )
            add_petal(ctx, frame, shape, "wilt" if wilt else "tulip", 5600, 130)
    if not wilt:
        add_stamens(ctx, frame, L * 0.38)


def add_round_bloom(ctx, center, axis, L, wilt=False, n=None):
    """Peony-style: three rings of wide round petals and a small tinted center."""
    u = ctx.uniform
    rng = ctx.rng
    rings = [(10, 0.00, 0.48, 0.23), (13, 0.10, 0.56, 0.26), (16, 0.20, 0.61, 0.27)]
    flower = Frame(center, axis)
    base = u(0, TAU)
    for layer, (count, radius, length, width) in enumerate(rings):
        for i in range(count):
            az = base + i * TAU / count + layer * 0.23 + u(-0.09, 0.09)
            origin = flower.point([np.cos(az) * radius * L, np.sin(az) * radius * L, layer * 0.018 * L])
            shape = PetalShape(
                L=length * L * u(0.92, 1.08), W=width * L * u(0.92, 1.08), az=az, form="round",
                phi0=0.12 if wilt else u(0.18, 0.34),
                a1=0.76 if wilt else u(0.24, 0.42),
                a2=0.92 if wilt else u(0.02, 0.16),
                tw=u(-0.2, 0.2), bend=u(-0.04, 0.04), k=0.1,
                ruf=u(0.08, 0.14), fr=u(10, 15), ph=u(0, TAU),
            )
            add_petal(ctx, Frame(origin, flower.z), shape, "wilt" if wilt else "round", 1700, 24)
    if not wilt:
        k = 2200
        r = L * 0.09 * np.sqrt(rng.random(k))
        th = rng.uniform(0, TAU, k)
        points = flower.point(np.stack([r * np.cos(th), r * np.sin(th), np.full(k, 0.025 * L)], axis=-1))
        pal = ctx.palette
        with ctx.part("center", whole=True):
            ctx.cloud.add_points(points, mix(pal[0], pal[1], rng.random(k) * 0.45))


def add_cup_bloom(ctx, center, axis, L, wilt=False, n=None):
    """A five-lobed trumpet: a widening cone with a wavy rim.

        radius(u, theta) = L (0.08 + 0.42 u) (1 + 0.045 cos 5 theta)
        height(u, theta) = L (0.06 + 0.48 u + 0.065 u^2 cos 5 theta)
    """
    rng = ctx.rng
    frame = Frame(center, axis)
    k = 36000
    t = rng.random(k)
    th = rng.uniform(0, TAU, k)
    lobe = np.cos(5 * th)
    radius = L * (0.08 + 0.42 * t) * (1 + 0.045 * lobe)
    z = L * (0.06 + 0.48 * t + 0.065 * t * t * lobe)
    points = frame.point(np.stack([radius * np.cos(th), radius * np.sin(th), z], axis=-1))
    normal = frame.direction(normalize(np.stack([np.cos(th) * 0.48, np.sin(th) * 0.48, np.full(k, -0.42)], axis=-1)))
    if wilt:
        c = mix(COLORS["wilt_yellow"], COLORS["wilt_pink"], t)
    else:
        c = mix(ctx.palette[0], ctx.palette[2], 0.24 + 0.6 * t)
    shade = 0.56 + 0.5 * lambert(normal) + 0.08 * np.sin(th * 5)
    ctx.cloud.add_points(points, np.minimum(1.0, c * shade[:, None]))
    if not wilt:
        add_stamens(ctx, frame, L * 0.26)


GOLDEN_ANGLE = 2.399963  # pi (3 - sqrt 5)


def add_flower_cluster(ctx, center, axis, L, wilt=False, n=None):
    """Hydrangea-style: 26 five-petal florets on a Fibonacci sphere.

        z_i = 1 - 2 (i + 0.5) / 26,   theta_i = i * golden angle,
        radius_i = 0.31 L sqrt(1 - z_i^2)
    """
    frame = Frame(center, axis)
    count = 26
    for i in range(count):
        z = 1 - 2 * (i + 0.5) / count
        th = i * GOLDEN_ANGLE
        r = 0.31 * L * np.sqrt(1 - z * z)
        x, y = r * np.cos(th), r * np.sin(th)
        floret = Frame(frame.point([x, y, z * 0.31 * L]), frame.direction(normalize([x * 0.5, y * 0.5, 1])))
        with ctx.part("floret", whole=True):
            for j in range(5):
                az = j * TAU / 5 + th
                shape = PetalShape(L=L * 0.095, W=L * 0.052, az=az, phi0=0.42, a1=0.32, a2=0.18,
                                   form="round", tw=0, bend=0, k=0.08, ruf=0.02, fr=10, ph=az)
                add_petal(ctx, floret, shape, "wilt" if wilt else "cluster", 300, 0)
            a = np.arange(12) * TAU / 12
            d = L * 0.018
            dots = np.stack([np.cos(a) * d, np.sin(a) * d, np.full(12, 0.015 * L)], axis=-1)
            ctx.cloud.add_points(floret.point(dots), ctx.palette[3])


def add_flower_spike(ctx, center, axis, L, wilt=False, n=None):
    """Lavender-style: 11 levels of 3 florets on a tapering spiral."""
    frame = Frame(center, axis)
    levels, florets = 11, 3
    for level in range(levels):
        t = (level + 0.5) / levels
        radius = L * 0.16 * (1 - t)
        for i in range(florets):
            az = i * TAU / florets + level * 0.47
            x, y = np.cos(az) * radius, np.sin(az) * radius
            floret = Frame(frame.point([x, y, L * (0.18 + t * 0.72)]),
                           frame.direction(normalize([np.cos(az) * 0.28, np.sin(az) * 0.28, 1])))
            with ctx.part("floret", whole=True):
                for j in range(5):
                    petal_az = j * TAU / 5 + az
                    shape = PetalShape(L=L * 0.095, W=L * 0.045, az=petal_az, form="round",
                                       phi0=0.35, a1=0.34, a2=0.2, tw=0.04, bend=0.01,
                                       k=0.08, ruf=0.025, fr=11, ph=petal_az)
                    add_petal(ctx, floret, shape, "wilt" if wilt else "spike", 230, 0)


BUILDERS = {
    "lily": add_lily,
    "rose": add_rose,
    "daisy": add_daisy,
    "gerbera": add_gerbera,
    "sunflower": add_sunflower,
    "tulip": add_tulip,
    "round": add_round_bloom,
    "cup": add_cup_bloom,
    "cluster": add_flower_cluster,
    "spike": add_flower_spike,
}


def add_flower(ctx, shape, center, axis, L, wilt=False, n=None):
    """Build one flower of the given shape name (unknown names fall back to lily)."""
    BUILDERS.get(shape, add_lily)(ctx, center, axis, L, wilt=wilt, n=n)
