"""The petal surface: the one formula behind petals, rays, florets and leaves.

A petal is a surface  P(u, v)  with
    u in [0, 1]  running from the base to the tip, and
    v in [-1, 1] running across, from one edge to the other.

1. Centerline. The petal leaves the flower center at angle phi(u) from the
   flower axis, where
        phi(u) = phi0 + a1 u + a2 u^3,
   and the centerline in the petal's (radial r, axial z) plane is the integral
        dr/du = L sin(phi),   dz/du = L cos(phi),   r(0) = r0, z(0) = 0.

2. Width. Half-width across the petal:
        pointed:  w(u) = W sin(pi u^0.78)^0.72
        round:    w(u) = W smoothstep(0, 0.12, u)          for u <= 0.78
                  w(u) = W cos((u - 0.78) / 0.22 * pi/2)   for u >  0.78
   Round petals also stretch the last 22% of the centerline with a sine so the
   tip closes in a semicircle.

3. Cross-section. Out of the petal's own plane the surface is offset by
        off(u, v) = w(u) [ -k v^2                                  (cupping)
                           + ruf sin(fr u + ph + 1.3 v) v^2 s(u)    (ruffled edge)
                           + ruf/2 sin(2.3 fr u + 2 ph - 2 v) |v| v^2 u
                           - 0.10 exp(-v^2 / 0.02) ]                (midrib groove)
   with s(u) = smoothstep(0.15, 0.6, u).

4. Twist and bend. The (across, offset) pair is rotated by tw*u around the
   centerline, and the tip is swept sideways by bend * u^2 * L.

5. The petal is then rotated by its azimuth `az` around the flower axis.

Speed: a bouquet has up to ~700 petals, many with only a few hundred samples.
So add_petal only draws the petal's random numbers (in the same order as
always, so a seed gives the same bouquet) and keeps its place in the output;
the formulas then run for many petals at once when the bouquet is assembled
(PetalBatch). Every sample carries its own petal's parameters, so the math
per sample is exactly the same as for one petal on its own.
"""
from dataclasses import dataclass, replace
from types import SimpleNamespace

import numpy as np

from .helpers import COLORS, TAU, Frame, dot, lambert, mix, normalize, smoothstep

STEPS = 140    # resolution of the integrated centerline
CHUNK = 40000  # about this many samples are computed together


@dataclass
class PetalShape:
    L: float            # length along the centerline
    W: float            # maximum half-width
    az: float           # azimuth around the flower axis (radians)
    phi0: float         # opening angle at the base
    a1: float           # linear increase of the angle (curl)
    a2: float           # cubic increase of the angle (tip curl)
    tw: float           # twist along the length (radians at the tip)
    bend: float         # sideways sweep of the tip, fraction of L
    k: float            # cupping depth
    ruf: float          # ruffle amplitude
    fr: float           # ruffle frequency
    ph: float           # ruffle phase
    form: str = "pointed"   # "pointed" or "round"
    root_radius: float = None  # distance of the base from the axis (default 0.03 L)

    def with_(self, **changes):
        return replace(self, **changes)


class PetalSurface:
    """Evaluates P(u, v) for a list of PetalShapes, in each flower's local frame.

    Samples say which petal they belong to: `params(counts)` gives every
    sample its petal's parameters, and the methods take those as `p`.
    Everything that depends only on u is worked out once by `along(u, p)`,
    so positions at the same u and another v (for the normals) reuse it.
    """

    def __init__(self, shapes):
        n = STEPS
        self.rows = n + 1
        column = lambda name: np.array([getattr(s, name) for s in shapes], dtype=float)
        u = np.arange(n + 1) / n
        phi = column("phi0")[:, None] + column("a1")[:, None] * u + column("a2")[:, None] * u ** 3
        r0 = np.array([s.root_radius if s.root_radius is not None else 0.03 * s.L for s in shapes])
        step = np.array([s.L / n for s in shapes])[:, None]
        start = np.zeros((len(shapes), 1))
        # Euler integration of dr = L sin(phi) du, dz = L cos(phi) du.
        self.R = (r0[:, None] + np.concatenate([start, np.cumsum(np.sin(phi)[:, :-1] * step, axis=1)], axis=1)).ravel()
        self.Z = np.concatenate([start, np.cumsum(np.cos(phi)[:, :-1] * step, axis=1)], axis=1).ravel()
        self.PH = phi.ravel()
        # Step to the next row of each table, for interpolation (the step past
        # a petal's last row is never used).
        self.dR, self.dZ, self.dPH = (np.append(np.diff(a), 0.0) for a in (self.R, self.Z, self.PH))
        self.columns = {name: column(name) for name in ("L", "W", "tw", "bend", "k", "ruf", "fr", "ph")}
        self.columns["round"] = np.array([s.form == "round" for s in shapes])
        self.columns["cos_az"] = np.array([np.cos(s.az) for s in shapes])
        self.columns["sin_az"] = np.array([np.sin(s.az) for s in shapes])
        self.columns["base"] = np.arange(len(shapes)) * self.rows

    def params(self, counts, petals=None):
        """Per-sample parameters: counts[j] samples in a row for petal petals[j]
        (all petals in order when petals is None)."""
        pick = (lambda a: a) if petals is None else (lambda a: a[petals])
        return SimpleNamespace(**{name: np.repeat(pick(values), counts) for name, values in self.columns.items()})

    def path_u(self, u, p):
        """Where along the centerline a given u sits (round tips close in a sine)."""
        u = np.clip(u, 0.0, 1.0)
        tip = p.round & (u > 0.78)
        out = u.copy()
        out[tip] = 0.78 + 0.22 * np.sin((u[tip] - 0.78) / 0.22 * np.pi / 2)
        return out

    def width(self, u, p):
        u = np.clip(u, 0.0, 1.0)
        out = np.empty_like(u)
        pointed = ~p.round
        up, W = u[pointed], p.W[pointed]
        out[pointed] = W * np.sin(np.pi * up ** 0.78) ** 0.72
        ur, W = u[p.round], p.W[p.round]
        out[p.round] = np.where(
            ur <= 0.78,
            W * smoothstep(0.0, 0.12, ur),
            W * np.cos(np.clip((ur - 0.78) / 0.22, 0.0, 1.0) * np.pi / 2),
        )
        return out

    def along(self, u, p):
        """The parts of P(u, v) that depend only on u: centerline (r, z) and its
        normal, width, twist, the ruffle waves' u terms, and the tip sweep."""
        u = np.clip(u, 0.0, 1.0)
        pu = self.path_u(u, p)
        # Interpolated (r, z, phi) of the centerline at parameter u.
        f = pu * STEPS
        i = np.minimum(STEPS - 1, np.floor(f).astype(int))
        t = f - i
        i = i + p.base
        lerp = lambda arr, step: arr.take(i) + step.take(i) * t
        ph = lerp(self.PH, self.dPH)
        twist = p.tw * u
        return SimpleNamespace(
            u=u, pu=pu, rr=lerp(self.R, self.dR), zz=lerp(self.Z, self.dZ), w=self.width(u, p),
            nr=-np.cos(ph), nz=np.sin(ph),  # normal of the centerline inside the (r, z) plane
            ct=np.cos(twist), st=np.sin(twist),
            ruffle=smoothstep(0.15, 0.6, u),
            wave1=u * p.fr + p.ph, wave2=u * p.fr * 2.3 + p.ph * 2,
            sweep=p.bend * u * u * p.L,
        )

    def position(self, u, v, p, a=None):
        """Surface points P(u, v), shape (n, 3), in each flower's frame.
        `a` is along(u, p) if already known (u is then not used)."""
        a = a if a is not None else self.along(u, p)
        u, w = a.u, a.w
        v = np.asarray(v, dtype=float)
        off = w * (
            -p.k * v * v
            + p.ruf * np.sin(a.wave1 + v * 1.3) * v * v * a.ruffle
            + p.ruf * 0.5 * np.sin(a.wave2 - v * 2.0) * np.abs(v) * v * v * u
            - 0.10 * np.exp(-(v * v) / 0.02)
        )
        across = v * w
        side = across * a.ct - off * a.st
        normal_amt = across * a.st + off * a.ct
        radial = a.rr + a.nr * normal_amt
        axial = a.zz + a.nz * normal_amt
        tangential = side + a.sweep
        return np.stack([
            p.cos_az * radial - p.sin_az * tangential,
            p.sin_az * radial + p.cos_az * tangential,
            axial,
        ], axis=-1)

    def inner_normal(self, a, p):
        """Normal pointing to the petal's inner (upper) side, used to orient faces.
        `a` is along(u, p)."""
        ph = self.PH.take(np.rint(a.pu * STEPS).astype(int) + p.base)
        return np.stack([-np.cos(ph) * p.cos_az, -np.cos(ph) * p.sin_az, np.sin(ph)], axis=-1)


def petal_shape(rng, L, az, inner, droop):
    """Random lily-style petal: long, pointed, curling back (or drooping if wilted)."""
    u = rng.uniform
    return PetalShape(
        L=L * u(0.9, 1.06),
        W=L * (u(0.2, 0.235) if inner else u(0.15, 0.18)),
        az=az,
        phi0=u(0.05, 0.25) if droop else u(0.7, 0.9),
        a1=u(0.3, 0.7) if droop else u(0.9, 1.25),
        a2=u(0.2, 1.2) if droop else u(1.2, 2.3),
        tw=u(-1.0, 1.0), bend=u(-0.18, 0.18), k=u(0.22, 0.4),
        ruf=u(0.16, 0.3), fr=u(16, 26), ph=u(0, TAU),
    )


# Spots per petal for each coloring mode.
SPOT_COUNT = {"lily": 110, "rose": 24, "tulip": 12, "wilt": 40}


def _front_colors(mode, u, av):
    """Base color of the petal's inner face for each mode, before tinting."""
    C = COLORS
    if mode == "rose":
        c = mix([0.38, 0.008, 0.055], [0.9, 0.045, 0.19], smoothstep(0.08, 0.92, av))
        c = mix(c, [1.0, 0.57, 0.64], smoothstep(0.82, 1, av) * 0.45)
        return mix(c, [0.24, 0.004, 0.025], (1 - smoothstep(0.02, 0.35, u)) * 0.25)
    if mode == "daisy":
        c = mix([0.88, 0.86, 0.76], [1.0, 0.99, 0.9], smoothstep(0.0, 0.75, av))
        return mix(c, [1.0, 0.79, 0.25], (1 - smoothstep(0.0, 0.38, u)) * 0.72)
    if mode == "sunflower":
        c = mix([0.83, 0.22, 0.035], [1.0, 0.72, 0.08], smoothstep(0.0, 0.85, av))
        return mix(c, [1.0, 0.9, 0.28], smoothstep(0.78, 1.0, av) * 0.55)
    if mode == "tulip":
        c = mix([0.48, 0.025, 0.15], [0.98, 0.2, 0.34], smoothstep(0.12, 0.92, av))
        return mix(c, [1.0, 0.72, 0.67], smoothstep(0.86, 1.0, av) * 0.5)
    # Lily (and every other mode): crimson to pink, dark midrib, pale rim, nectar guide.
    c = mix(C["crimson"], C["pink"], smoothstep(0.3, 0.85, av))
    rib = (av < 0.12) & (u > 0.25)
    c = np.where(rib[:, None], mix(c, C["deep"], 0.35 * (1 - av / 0.12)), c)
    c = mix(c, C["pale"], np.maximum(smoothstep(0.8, 1.0, av), smoothstep(0.86, 1, u) * 0.6))
    nectar = (1 - smoothstep(0.12, 0.5, u)) * (1 - smoothstep(0.08, 0.3 + 0.2 * (1 - u), av))
    return mix(c, C["nectar"], nectar)


def petal_colors(mode, palette, u, v, front, leaf_random=None):
    """Color of each sample before spots: base gradient and palette tint."""
    C = COLORS
    av = np.abs(v)
    if mode == "leaf":
        c = mix(C["leaf_dark"], C["leaf_light"], 0.25 + 0.5 * leaf_random * u)
        return np.where((av < 0.06)[:, None], mix(c, C["leaf_light"], 0.6), c)
    if mode == "wilt":
        c = mix(C["wilt_yellow"], C["wilt_pink"], smoothstep(0.25, 0.9, av) * 0.8 + 0.15 * np.sin(u * 9 + v * 3))
        return mix(c, C["pale"], smoothstep(0.86, 1, av) * 0.8)
    back = mix(C["back_pink"], C["back_green"], (1 - smoothstep(0.0, 0.35, av)) * 0.75)
    back = mix(back, C["pale"], smoothstep(0.8, 1, av) * 0.7)
    c = np.where(front[:, None], _front_colors(mode, u, av), back)
    # Tint: map the brightness of the base gradient onto the flower's palette.
    lum = dot(c, [0.3, 0.59, 0.11])
    c = mix(palette[0], palette[1], smoothstep(0.08, 0.72, lum))
    return mix(c, palette[2], smoothstep(0.72, 1, lum) * 0.5)


def spot_hits(u, v, w, L, su, sv, sr):
    """Which samples lie inside a spot. A sample is in spot j when

        ((u - su_j) L)^2 / 2 + ((v - sv_j) w)^2 < sr_j^2,

    which needs |u - su_j| < sqrt(2) sr_j / L. So each spot only tests the
    samples in that band of u (found by sorting u), not every sample.
    """
    order = np.argsort(u, kind="stable")
    sorted_u = u[order]
    reach = 1.5 * sr / L  # a little wider than sqrt(2) sr / L
    lo = np.searchsorted(sorted_u, su - reach, "left")
    hi = np.searchsorted(sorted_u, su + reach, "right")
    counts = hi - lo
    spot = np.repeat(np.arange(len(su)), counts)
    start = np.repeat(lo - (np.cumsum(counts) - counts), counts)
    sample = order[np.arange(len(spot)) + start]
    du = (u[sample] - su[spot]) * L
    dv = (v[sample] - sv[spot]) * w[sample]
    inside = du * du * 0.5 + dv * dv < sr[spot] * sr[spot]
    hit = np.zeros(len(u), dtype=bool)
    hit[sample[inside]] = True
    return hit


HAIR_COLORS = {
    "leaf": ([0.45, 0.6, 0.3], [0.7, 0.8, 0.55]),
    "wilt": ([0.95, 0.88, 0.6], [1, 0.95, 0.96]),
}
DEFAULT_HAIR_COLORS = ([0.97, 0.8, 0.86], [1, 0.95, 0.96])


@dataclass
class _HeldPetal:
    frame: Frame
    shape: PetalShape
    mode: str
    palette: np.ndarray
    draws: dict
    point_slot: int
    hair_slot: int = None


def add_petal(ctx, frame: Frame, S: PetalShape, mode, n_points, n_hairs):
    """Sample a petal surface into colored, shaded points plus edge hairs.

    `mode` picks the coloring: lily, rose, daisy, sunflower, tulip, wilt, leaf,
    or any other name for the default (lily) gradient.

    Draws the petal's random numbers now and computes it with the others in
    PetalBatch.finish (when the bouquet is assembled).
    """
    rng = ctx.rng
    # Samples: denser toward the tip (u = r^0.85), uniform across.
    d = {"u": rng.random(n_points), "v": rng.uniform(-1, 1, n_points)}
    if mode == "leaf":
        d["leaf"] = rng.random(n_points)
    elif SPOT_COUNT.get(mode, 0):
        spots = SPOT_COUNT[mode]
        d["su"] = 0.07 + 0.62 * rng.random(spots) ** 1.25
        d["sv"] = rng.uniform(-0.8, 0.8, spots)
        d["sr"] = rng.uniform(0.004, 0.011, spots) * S.L
    d["grain"] = rng.random(n_points)
    d["sparkle"] = rng.random(n_points)
    held = _HeldPetal(frame, S, mode, ctx.palette, d, ctx.cloud.reserve_points())
    if n_hairs > 0:
        d["hu"] = rng.random(n_hairs)
        d["hv"] = rng.random(n_hairs)
        d["reach"] = rng.uniform(-1, 2, n_hairs)
        d["jitter"] = rng.uniform(-0.45, 0.45, (n_hairs, 3))
        d["length"] = rng.uniform(0.025, 0.075, n_hairs)
        d["long"] = rng.random(n_hairs)
        held.hair_slot = ctx.cloud.reserve_hairs()
    ctx.cloud.batch(PetalBatch).petals.append(held)


class PetalBatch:
    """Petals waiting to be computed; Cloud.build calls finish()."""

    def __init__(self):
        self.petals = []

    def finish(self, cloud):
        chunk, size = [], 0
        for petal in self.petals:
            chunk.append(petal)
            size += len(petal.draws["u"])
            if size >= CHUNK:
                _compute(cloud, chunk)
                chunk, size = [], 0
        if chunk:
            _compute(cloud, chunk)
        self.petals = []


def _compute(cloud, petals):
    """Points (and hairs) for a list of held petals, all at once."""
    surface = PetalSurface([h.shape for h in petals])
    counts = np.array([len(h.draws["u"]) for h in petals])
    ends = np.cumsum(counts)
    starts = ends - counts
    p = surface.params(counts)
    cat = lambda key, group=petals: np.concatenate([h.draws[key] for h in group])

    u = cat("u") ** 0.85
    v = cat("v")
    at = surface.along(u, p)
    P = surface.position(u, v, p, at)

    # Normal from the cross product of the two surface tangents.
    e = 0.004
    normal = normalize(np.cross(surface.position(u + e, v, p) - P, surface.position(u, v + e, p, at) - P))
    flip = dot(normal, surface.inner_normal(at, p)) < 0
    normal[flip] *= -1
    for h, a, b in zip(petals, starts, ends):
        normal[a:b] = h.frame.direction(normal[a:b].copy())
    # Faces pointing toward the viewer (+z) show the inner color.
    front = normal[:, 2] > 0
    normal[~front] *= -1

    # Colors, one group of samples per coloring mode (and palette).
    c = np.empty((len(u), 3))
    groups = {}
    for i, h in enumerate(petals):
        groups.setdefault((h.mode, id(h.palette)), []).append(i)
    for members in groups.values():
        first = petals[members[0]]
        rows = np.concatenate([np.arange(starts[i], ends[i]) for i in members])
        leaf = cat("leaf", [petals[i] for i in members]) if first.mode == "leaf" else None
        c[rows] = petal_colors(first.mode, first.palette, u[rows], v[rows], front[rows], leaf)

    spotted = [i for i, h in enumerate(petals) if "su" in h.draws]
    if spotted:
        w = at.w
        for i in spotted:
            h, a, b = petals[i], starts[i], ends[i]
            d = h.draws
            hit = spot_hits(u[a:b], v[a:b], w[a:b], h.shape.L, d["su"], d["sv"], d["sr"])
            if h.mode != "wilt":
                hit &= front[a:b]
            c[a:b] = np.where(hit[:, None], mix(c[a:b], COLORS["deep"], 0.9 if h.mode == "lily" else 0.5), c[a:b])

    # Baked shading: Lambert term, darker near the base, grain, sparkle.
    shade = (0.36 + 0.8 * lambert(normal)) * (0.55 + 0.45 * smoothstep(0, 0.3, u)) * (0.84 + 0.3 * cat("grain"))
    shade = np.where(cat("sparkle") < 0.04, shade * 1.5, shade)
    color = np.minimum(1.0, c * shade[:, None])
    for h, a, b in zip(petals, starts, ends):
        cloud.fill_points(h.point_slot, h.frame.point(P[a:b].copy()), color[a:b])

    # Hairs grow from the petal edges (v = +-1), pointing outward and a bit random.
    hairy = [i for i, h in enumerate(petals) if h.hair_slot is not None]
    if not hairy:
        return
    group = [petals[i] for i in hairy]
    counts = np.array([len(h.draws["hu"]) for h in group])
    ends = np.cumsum(counts)
    starts = ends - counts
    p = surface.params(counts, np.array(hairy))
    hu = 0.06 + 0.94 * cat("hu", group) ** 0.8
    hv = np.where(cat("hv", group) < 0.5, -1.0, 1.0)
    root = surface.position(hu, hv, p)
    ahead = surface.position(np.minimum(1.02, hu + 0.03 * cat("reach", group)), hv * 1.3, p)
    d = normalize(ahead - root)
    d = normalize(d + cat("jitter", group))
    length = p.L * cat("length", group) * np.where(cat("long", group) < 0.08, 2.2, 1.0)
    for h, a, b in zip(group, starts, ends):
        base, tip = HAIR_COLORS.get(h.mode, DEFAULT_HAIR_COLORS)
        n = length[a:b] * 0.6 if h.mode == "leaf" else length[a:b]
        cloud.fill_hairs(h.hair_slot, h.frame.point(root[a:b].copy()),
                         h.frame.direction(d[a:b].copy()) * n[:, None], base, tip)
