"""Phase 2 check: build full bouquets and show them with the web page's camera.

    python preview_scene.py                       interactive, six flowers side by side
    python preview_scene.py --flower rose         one bouquet, large
    python preview_scene.py --flower rose --seed 5 --out shot.png
"""
import argparse
import math
import time

import pyvista as pv

import catalog
from geometry.scene import build_scene
from preview_shapes import to_meshes

GRID = ["lily", "rose", "sunflower", "hydrangea", "lavender", "tulip"]


def web_camera(plotter, width, height):
    """Match the web projection: camera on +z at distance 6, scene shifted up 0.22,
    focal factor f = min(3, 6 * aspect / 1.8), so view angle = 2 atan(1 / f)."""
    f = min(3.0, 6.0 * (width / height) / 1.8)
    plotter.camera_position = [(0, -0.22, 6), (0, -0.22, 0), (0, 1, 0)]
    plotter.camera.view_angle = math.degrees(2 * math.atan(1 / f))


def show(plotter, data, title, width, height, point_size):
    points, hairs = to_meshes(data)
    plotter.set_background("black")
    plotter.add_mesh(points, scalars="rgb", rgb=True, style="points", point_size=point_size, lighting=False)
    if hairs is not None:
        plotter.add_mesh(hairs, scalars="rgb", rgb=True, lighting=False, opacity=0.7, line_width=1)
    plotter.add_text(title, font_size=9, color="white")
    web_camera(plotter, width, height)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--flower", help="one catalog flower (type id) instead of the grid")
    parser.add_argument("--seed", type=int, default=1)
    parser.add_argument("--out", help="save a screenshot instead of opening a window")
    parser.add_argument("--point-size", type=float, help="point size in pixels")
    args = parser.parse_args()

    types = [args.flower] if args.flower else GRID
    cols = 1 if args.flower else 3
    rows = -(-len(types) // cols)
    panel_w, panel_h = (800, 1000) if args.flower else (520, 650)
    plotter = pv.Plotter(shape=(rows, cols), off_screen=bool(args.out),
                         window_size=(panel_w * cols, panel_h * rows), border=False)

    for index, flower_type in enumerate(types):
        start = time.perf_counter()
        data = build_scene(flower_type, args.seed + index)
        ms = (time.perf_counter() - start) * 1000
        title = f"{catalog.get(flower_type).title}  (seed {data['seed']})"
        print(f"{title:28s} {len(data['points']):7d} points {len(data['hair_points']):6d} hairs  {ms:6.0f} ms")
        plotter.subplot(index // cols, index % cols)
        # Web point size: max(1.6, min(height, 1.2 width) / 900 * 2.5) pixels.
        point_size = args.point_size or max(1.6, min(panel_h, panel_w * 1.2) / 900 * 2.5)
        show(plotter, data, title, panel_w, panel_h, point_size)

    if args.out:
        plotter.screenshot(args.out)
        print("saved", args.out)
    else:
        plotter.show()


if __name__ == "__main__":
    main()
