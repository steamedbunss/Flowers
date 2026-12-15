"""A full bouquet: 2-4 flowers, maybe a wilted one, 0-2 buds, 3-8 leaves,
a stem from every head down to one shared root, and the plant's root
system below the ground (geometry/roots.py). Plus the labels for its parts
(geometry/labels.py), in data["labels"].

World axes: x right, y up, z toward the viewer.
"""
from dataclasses import dataclass

import numpy as np

import catalog
from .helpers import BuildContext, normalize, palette
from .parts import add_bud, add_leaf, add_stem
from .shapes import add_flower

ROOT = np.array([0.12, -2.5, -0.35])

# Places a flower head can go: center c and facing direction a.
SLOTS = [
    (np.array([-0.62, 0.82, 0.00]), np.array([-0.72, 0.28, 0.63])),
    (np.array([0.55, 0.55, 0.25]), np.array([0.30, 0.02, 0.95])),
    (np.array([-0.68, -0.05, 0.18]), np.array([-0.42, -0.5, 0.75])),
    (np.array([0.66, -0.42, -0.10]), np.array([0.42, -0.35, 0.72])),
    (np.array([-0.52, -1.02, 0.12]), np.array([-0.42, -0.5, 0.75])),
    (np.array([0.08, 1.12, -0.28]), np.array([-0.16, 0.7, 0.55])),
]


@dataclass
class Head:
    center: np.ndarray
    axis: np.ndarray
    size: float


def plan_scene(rng):
    """Choose where the flowers, wilted flower, buds and leaves go."""
    u = rng.uniform
    order = rng.permutation(len(SLOTS))
    count = int(rng.integers(2, 5))  # 2, 3 or 4 open flowers
    flowers = [
        Head(SLOTS[i][0] + u(-0.1, 0.1, 3), normalize(SLOTS[i][1] + u(-0.12, 0.12, 3)), u(1.02, 1.22))
        for i in order[:count]
    ]
    wilted = None
    if rng.random() < 0.58:
        wilted = Head(
            np.array([u(0.38, 0.78), u(-1.05, -0.62), u(-0.18, 0.12)]),
            np.array([u(0.12, 0.34), u(-0.98, -0.78), u(0.08, 0.3)]),
            u(0.78, 0.98),
        )
    buds = [
        Head(
            np.array([u(-0.48, 0.48), u(0.98, 1.42), u(-0.42, -0.18)]),
            np.array([u(-0.28, 0.28), u(0.78, 1.0), u(-0.08, 0.28)]),
            u(0.58, 0.78),
        )
        for _ in range(int(rng.integers(0, 3)))  # 0, 1 or 2 buds
    ]
    return flowers, wilted, buds


def build_scene(flower_type, seed):
    """Build the whole bouquet for one catalog flower.

    Returns the Cloud arrays (points, colors, seeds, hairs...) plus
    `flower_type` and `seed`. The same type and seed always give the same scene.
    """
    flower = catalog.get(flower_type)
    rng = np.random.default_rng(seed)
    ctx = BuildContext(rng, palette(flower.hue, flower.saturation))
    u = rng.uniform

    flowers, wilted, buds = plan_scene(rng)
    heads = flowers + ([wilted] if wilted else []) + buds

    # Stems: a Bezier curve from each head to the root. The control point sits
    # behind the head (along -axis) and a little lower, so stems leave the head
    # straight and then bend down.
    for head in heads:
        back = head.center - normalize(head.axis) * 0.7 - np.array([0.0, 0.3, 0.0])
        with ctx.part("stem", head=head.center), ctx.grow("stem", curve=(head.center, back, ROOT)):
            add_stem(ctx, head.center, back, ROOT, u(0.024, 0.038))

    # Leaves climb the lower stem, alternating sides at random.
    leaf_count = int(rng.integers(3, 9))  # 3..8
    for i in range(leaf_count):
        t = (i + 0.5) / leaf_count
        side = -1.0 if rng.random() < 0.5 else 1.0
        origin = [ROOT[0] + side * u(0.08, 0.25), -1.78 + t * 2.42, ROOT[2] + u(-0.08, 0.12)]
        axis = [side * u(0.25, 0.65), u(0.58, 0.9), u(-0.15, 0.25)]
        with ctx.part("leaf"), ctx.grow("leaf", origin=origin, axis=axis):
            add_leaf(ctx, origin, axis, u(0, 2 * np.pi), u(0.62, 0.98))

    # Every part is tagged for its label (geometry/labels.py); the wilted
    # flower is left out.
    for bud in buds:
        with ctx.part("bud", head=bud.center, whole=True), ctx.grow("head", center=bud.center, axis=bud.axis):
            add_bud(ctx, bud.center, bud.axis, bud.size)
    if wilted:
        with ctx.part(None), ctx.grow("head", center=wilted.center, axis=wilted.axis):
            add_flower(ctx, flower.shape, wilted.center, wilted.axis, wilted.size, wilt=True, n=9000)
    for head in flowers:
        with ctx.part("petal", head=head.center), ctx.grow("head", center=head.center, axis=head.axis):
            add_flower(ctx, flower.shape, head.center, head.axis, head.size)

    data = ctx.cloud.build()
    from .labels import build_labels
    data["labels"] = build_labels(data, ctx.cloud.pieces(), flower)
    # The roots, grown after the bouquet has blown in (their own random
    # numbers, so the bouquet is the same with or without them).
    from .roots import build_roots, join_stem
    data.update(build_roots(flower.type, seed))
    join_stem(data)   # the stem's green shades into the root crown
    data["labels"] += build_labels(data, [], flower, roots=True)
    from .soil_labels import build_soil_labels
    data["labels"] += build_soil_labels(flower)   # the soil's layers, and why it suits the flower
    # ... and in each other soil (the Soil list can put any flower in any soil): they take the place of those
    data["soil_labels"] = {kind: build_soil_labels(flower, kind) for kind in catalog.SOILS}
    from .growth import stages
    data["growth"] = stages(data)   # the growth slider's stage marks and end
    data["soil"] = catalog.soil_of(flower.type)   # the soil it grows best in (geometry/soil.py draws it)
    data["flower_type"] = flower.type
    data["seed"] = seed
    return data
