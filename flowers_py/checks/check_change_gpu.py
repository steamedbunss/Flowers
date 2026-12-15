"""Check the sand-wind change-over on the graphics card against the NumPy formulas.

Renders one bouquet, turned (yaw 0.4, pitch 0.2), as the leaving scene
(phase 1) and as the arriving scene (phase 2) at a few times: once with the
GPU shader and once with positions and visibility computed by render.motion
and render.wind on the CPU. Partly faded points would be blended differently
by the two paths (the app draws them like the web page, in the opaque pass),
so for this check both sides show exactly the points at least 25% visible,
unblended. That tests the wind paths and the visibility for every point.

    python checks/check_change_gpu.py [flower] [--save DIR]
"""
import argparse
import os
import sys

import numpy as np
import pyvista as pv

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from geometry.scene import build_scene  # noqa: E402
from render.motion import displace, hair_tips  # noqa: E402
from render.viewer import FlowerView, point_size_for, rotation_matrix  # noqa: E402
from render.wind import screen_edge, wind_offset  # noqa: E402

SIZE = (900, 1100)
YAW, PITCH, T = 0.4, 0.2, 4.2
EDGE = screen_edge(*SIZE)
CUT = 0.25  # grains in flight are drawn at about a third of full strength: include them


def gpu_image(data, phase, tau):
    plotter = pv.Plotter(off_screen=True, window_size=SIZE)
    view = FlowerView(plotter)
    view.show_scene(data)
    view.set_time(T)
    view.set_rotation(YAW, PITCH)
    view.current.set_uniform("uPhase", phase)
    view.current.set_uniform("uFade", tau)
    # The roots' dark edge (an extra pass over the soil, render/motion.py ROOT_EDGE) moves with the
    # roots; leave it out here, where only the wind paths are compared.
    view.current.edge_actor.SetVisibility(False)
    for actor in view.actors:  # cut at visibility 0.5 instead of blending
        shader = actor.GetShaderProperty()
        shader.ClearFragmentShaderReplacement("//VTK::Color::Impl", True)
        shader.AddFragmentShaderReplacement("//VTK::Color::Impl", True,
                                            f"//VTK::Color::Impl\n  if (fadeVis < {CUT}) discard;", False)
    return plotter.screenshot(return_img=True)


def lines(a, b):
    n = len(a)
    pts = np.empty((2 * n, 3))
    pts[0::2], pts[1::2] = a, b
    return pv.PolyData(pts, lines=np.column_stack([np.full(n, 2), np.arange(0, 2 * n, 2), np.arange(1, 2 * n, 2)]).ravel())


def cpu_image(data, phase, tau):
    plotter = pv.Plotter(off_screen=True, window_size=SIZE)
    FlowerView(plotter)
    R = rotation_matrix(YAW, PITCH)[:3, :3]
    d = {k: (v.astype(np.float64) if isinstance(v, np.ndarray) else v) for k, v in data.items()}

    # The points, and the roots (fully grown; they only shimmer), blown by the same wind.
    for moved, seeds, colors in ((displace(d["points"], d["seeds"], T), d["seeds"], d["colors"]),
                                 (displace(d["root_points"].astype(float), d["root_seeds"], T), d["root_seeds"],
                                  d["root_colors"])):
        q = moved @ R.T
        off, vis = wind_offset(q, seeds, phase, tau, T, EDGE)
        keep = vis >= CUT
        if not keep.any():
            continue
        cloud = pv.PolyData(q[keep] + off[keep])
        cloud["rgb"] = (np.clip(colors[keep], 0, 1) * 255).astype(np.uint8)
        plotter.add_mesh(cloud, scalars="rgb", rgb=True, style="points", point_size=point_size_for(*SIZE),
                         lighting=False, reset_camera=False)

    # Hairs: each end gets the wind for its own place, like the shader.
    roots = displace(d["hair_points"], d["hair_seeds"], T)
    tips = hair_tips(roots, d["hair_vectors"], d["hair_seeds"], T)
    qr, qt = roots @ R.T, tips @ R.T
    off_r, vis_r = wind_offset(qr, d["hair_seeds"], phase, tau, T, EDGE)
    off_t, vis_t = wind_offset(qt, d["hair_seeds"], phase, tau, T, EDGE)
    # The GPU cuts a hair where its (interpolated) visibility crosses CUT:
    # cut it at the same place here.
    start, end = qr + off_r, qt + off_t
    keep_r, keep_t = vis_r >= CUT, vis_t >= CUT
    cross = np.clip((vis_r - CUT) / np.where(vis_r != vis_t, vis_r - vis_t, 1.0), 0, 1)[:, None]
    at_cut = start + cross * (end - start)
    end = np.where((keep_r & ~keep_t)[:, None], at_cut, end)
    start = np.where((keep_t & ~keep_r)[:, None], at_cut, start)
    keep = keep_r | keep_t
    hairs = lines(start[keep], end[keep])
    n = int(keep.sum())
    rgba = np.empty((2 * n, 4))
    rgba[0::2, :3], rgba[1::2, :3] = d["hair_base_colors"][keep], d["hair_tip_colors"][keep]
    rgba[0::2, 3], rgba[1::2, 3] = 0.7, 0.7 * 0.55
    hairs["rgba"] = (np.clip(rgba, 0, 1) * 255).astype(np.uint8)
    plotter.add_mesh(hairs, scalars="rgba", rgba=True, lighting=False, line_width=1, reset_camera=False)
    return plotter.screenshot(return_img=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("flower", nargs="?", default="lily")
    parser.add_argument("--save", help="folder to save the image pairs in")
    args = parser.parse_args()
    data = build_scene(args.flower, 7)
    worst = 0.0
    for phase, tau in ((1, 0.5), (1, 1.0), (1, 1.6), (1, 2.3), (2, 0.6), (2, 1.2), (2, 1.8), (2, 2.8)):
        gpu, cpu = gpu_image(data, phase, tau), cpu_image(data, phase, tau)
        diff = np.abs(gpu.astype(int) - cpu.astype(int)).max(axis=2)
        lit = int((np.maximum(gpu.max(axis=2), cpu.max(axis=2)) > 10).sum())
        share = (diff > 40).sum() / max(lit, 10000)  # near the end only a few grains are left
        worst = max(worst, share)
        name = "leaving" if phase == 1 else "arriving"
        print(f"{name:8s} {tau:.1f} s  lit pixels {lit:7d}  differing {int((diff > 40).sum()):6d}  ({share:.3%})")
        if args.save:
            from PIL import Image
            Image.fromarray(np.hstack([gpu, cpu])).save(os.path.join(args.save, f"wind_{name}_{tau:g}.png"))
    print("PASS" if worst < 0.01 else "FAIL", f"(worst {worst:.3%} of lit pixels differ)")


if __name__ == "__main__":
    main()
