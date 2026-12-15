"""Phase 1 check: build each shape on its own and show it in PyVista.

    python preview_shapes.py                 interactive window, all shapes
    python preview_shapes.py --out shot.png  render to an image instead
    python preview_shapes.py --flower rose   one flower from the catalog
"""
import argparse
import time

import numpy as np
import pyvista as pv

import catalog
from geometry.helpers import BuildContext, palette
from geometry.parts import add_bud, add_leaf, add_stem
from geometry.shapes import add_flower

# One representative flower per shape, plus extra panels for the other parts.
PANELS = [
    ("lily", "Lily"), ("rose", "Rose"), ("daisy", "Daisy"), ("gerbera-daisy", "Gerbera"),
    ("sunflower", "Sunflower"), ("tulip", "Tulip"), ("peony", "Peony (round)"), ("daffodil", "Daffodil (cup)"),
    ("hydrangea", "Hydrangea (cluster)"), ("lavender", "Lavender (spike)"), ("wilt:lily", "Wilted lily"),
    ("parts", "Stem, leaves, bud"),
]


def build_panel(key, seed):
    rng = np.random.default_rng(seed)
    if key == "parts":
        ctx = BuildContext(rng, palette(0, 0))
        add_stem(ctx, [0.0, 0.9, 0.0], [0.05, 0.2, 0.0], [0.0, -0.9, 0.0], 0.03)
        add_leaf(ctx, [0.0, -0.6, 0.0], [-0.5, 0.75, 0.1], 0.4, 0.8)
        add_leaf(ctx, [0.0, -0.3, 0.0], [0.5, 0.75, 0.1], 2.0, 0.7)
        add_bud(ctx, [0.0, 0.85, 0.0], [0.0, 1.0, 0.15], 0.6)
        return ctx.cloud.build()
    wilt = key.startswith("wilt:")
    flower = catalog.get(key.split(":")[-1])
    ctx = BuildContext(rng, palette(flower.hue, flower.saturation))
    # Flower at the origin, facing the camera (+z) and tilted slightly upward.
    add_flower(ctx, flower.shape, [0.0, -0.25, 0.0], [0.0, 0.35, 1.0], 1.1, wilt=wilt)
    return ctx.cloud.build()


def to_meshes(data):
    """Points and hair line segments as PyVista meshes with RGB colors."""
    points = pv.PolyData(data["points"])
    points["rgb"] = (data["colors"] * 255).astype(np.uint8)
    n = len(data["hair_points"])
    if n == 0:
        return points, None
    tips = data["hair_points"] + data["hair_vectors"]
    hair_pts = np.empty((2 * n, 3), dtype=np.float32)
    hair_pts[0::2], hair_pts[1::2] = data["hair_points"], tips
    lines = np.column_stack([np.full(n, 2), np.arange(0, 2 * n, 2), np.arange(1, 2 * n, 2)]).ravel()
    hairs = pv.PolyData(hair_pts, lines=lines)
    colors = np.empty((2 * n, 3), dtype=np.float32)
    colors[0::2], colors[1::2] = data["hair_base_colors"], data["hair_tip_colors"]
    hairs["rgb"] = (colors * 255).astype(np.uint8)
    return points, hairs


def show(plotter, data, title, point_size):
    points, hairs = to_meshes(data)
    plotter.set_background("black")
    plotter.add_mesh(points, scalars="rgb", rgb=True, style="points", point_size=point_size,
                     lighting=False, render_points_as_spheres=False)
    if hairs is not None:
        plotter.add_mesh(hairs, scalars="rgb", rgb=True, lighting=False, opacity=0.7, line_width=1)
    plotter.add_text(title, font_size=9, color="white")
    # Same view as the web page: camera on +z at distance 6, ~37 degree field of view.
    plotter.camera_position = [(0, 0, 6), (0, 0, 0), (0, 1, 0)]
    plotter.camera.view_angle = 36.9


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", help="save a screenshot instead of opening a window")
    parser.add_argument("--flower", help="show one catalog flower (type id) instead of all shapes")
    parser.add_argument("--seed", type=int, default=7)
    args = parser.parse_args()

    panels = [(args.flower, catalog.get(args.flower).title)] if args.flower else PANELS
    cols = 1 if args.flower else 4
    rows = -(-len(panels) // cols)
    size = (900, 900) if args.flower else (1600, 1200)
    plotter = pv.Plotter(shape=(rows, cols), off_screen=bool(args.out), window_size=size, border=False)

    total = 0
    for index, (key, title) in enumerate(panels):
        start = time.perf_counter()
        data = build_panel(key, args.seed + index)
        ms = (time.perf_counter() - start) * 1000
        total += len(data["points"])
        print(f"{title:22s} {len(data['points']):7d} points {len(data['hair_points']):6d} hairs  {ms:6.0f} ms")
        plotter.subplot(index // cols, index % cols)
        show(plotter, data, title, 2.5 if args.flower else 1.5)
    print(f"total points: {total}")

    if args.out:
        plotter.screenshot(args.out)
        print("saved", args.out)
    else:
        plotter.show()


if __name__ == "__main__":
    main()
