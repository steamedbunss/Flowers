"""Check that the graphics-card motion matches the NumPy reference formulas.

Renders one bouquet at a few times t twice: once through FlowerView (motion
on the GPU) and once with the positions moved by render.motion.displace /
hair_tips on the CPU and drawn as plain meshes (the roots sway like the rest:
displace too). Reports how many pixels differ. Fully grown, and part-way
through growing (growth clock g): the buds swelling and opening and the
leaves unrolling (render.motion.open_up, the points not yet born hidden).
And in the weather's wind (gust: render.motion.gust_offset leans the plant),
and stressed (render.motion.droop wilts it, symptom_colors colors it, shed drops
petals, torn hides wind-torn leaf cells).

    python checks/check_gpu_motion.py [flower] [--save DIR]
"""
import argparse
import os
import sys

import numpy as np
import pyvista as pv

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from geometry.scene import build_scene  # noqa: E402
from geometry.lifecycle import CRUMBLE  # noqa: E402
from render.motion import ROOTS_ID, displace, droop, hair_tips, open_up, shed, symptom_colors, torn  # noqa: E402
from render.viewer import SceneLayer  # noqa: E402
from render.viewer import FlowerView, point_mesh, point_size_for  # noqa: E402

SIZE = (900, 1100)


NONE = (0.0, 0.0, 0.0, 0.0)
NO_VITAL = (0.0, 0.0, 0.0, 0.0)   # decline, rest, poor bloom, petal drop


def gpu_image(data, t, grow=None, gust=0.0, stress=NONE, vital=NO_VITAL, stress2=NONE):
    plotter = pv.Plotter(off_screen=True, window_size=SIZE)
    view = FlowerView(plotter)
    view.show_scene(data)
    view.current.set_uniform("uGust", gust)
    view.current.set_stress(stress, stress2)
    view.current.set_vital(vital)
    if grow is not None:   # the bouquet part-way grown (the roots fully)
        layer = view.current
        layer.whole = True
        layer.set_grow(grow)
        for actor in (layer.roots_actor, layer.edge_actor):
            if actor is not None:
                actor.GetShaderProperty().GetVertexCustomUniforms().SetUniformf("uGrow", SceneLayer.GROWN)
        for name in ("uGrowGlow",):   # no glow: the NumPy side has none
            layer.set_uniform(name, 1e-6)
    view.set_time(t)
    return plotter.screenshot(return_img=True)


def cpu_image(data, t, grow=None, gust=0.0, stress=NONE, vital=NO_VITAL, stress2=NONE):
    plotter = pv.Plotter(off_screen=True, window_size=SIZE)
    FlowerView(plotter)  # same camera and background
    d = {k: (v.astype(np.float64) if isinstance(v, np.ndarray) else v) for k, v in data.items()}
    if grow is not None:   # open the buds and leaves so far; hide what isn't born yet
        gone = len(vital) > 3 and vital[3] >= 1.0   # dying back: it crumbles, still open (geometry/lifecycle.py)
        late, opened = (CRUMBLE, SceneLayer.GROWN) if gone else (0.0, grow)
        shown, hair_shown = d["born"] + late * d["seeds"] <= grow, d["hair_born"] + late * d["hair_seeds"] <= grow
        points, _ = open_up(d["points"], d["open"], d["born"], opened)
        hair_points, hair_scale = open_up(d["hair_points"], d["hair_open"], d["hair_born"], opened)
        d.update(points=points[shown], seeds=d["seeds"][shown], colors=d["colors"][shown],
                 hair_points=hair_points[hair_shown], hair_seeds=d["hair_seeds"][hair_shown],
                 hair_vectors=(d["hair_vectors"] * hair_scale[:, None])[hair_shown],
                 hair_base_colors=d["hair_base_colors"][hair_shown], hair_tip_colors=d["hair_tip_colors"][hair_shown])
    if grow is None:
        d["opened"], d["hair_opened"] = d["open"], d["hair_open"]
    else:
        d["opened"], d["hair_opened"] = d["open"][shown], d["hair_open"][hair_shown]
        d["part_ids"], d["hair_part_ids"] = d["part_ids"][shown], d["hair_part_ids"][hair_shown]
    if any(stress) or any(vital) or any(stress2):   # its colors, then its rest positions wilted
        d["colors"] = symptom_colors(d["points"], d["colors"], d["part_ids"], d["seeds"], d["opened"], stress, t, vital, stress2)
        hp = d["hair_points"]
        d["hair_base_colors"] = symptom_colors(hp, d["hair_base_colors"], d["hair_part_ids"], d["hair_seeds"], d["hair_opened"], stress, t, vital, stress2)
        d["hair_tip_colors"] = symptom_colors(hp, d["hair_tip_colors"], d["hair_part_ids"], d["hair_seeds"], d["hair_opened"], stress, t, vital, stress2)
        d["root_colors"] = symptom_colors(d["root_points"], d["root_colors"], np.full(len(d["root_points"]), ROOTS_ID),
                                          d["root_seeds"], None, stress, t, vital, stress2)
        rest = d["points"]
        d["points"] = shed(droop(rest, d["opened"], stress, vital, stress2), rest, d["part_ids"], d["opened"], stress, vital)
        d["hair_points"] = shed(droop(hp, d["hair_opened"], stress, vital, stress2), hp, d["hair_part_ids"], d["hair_opened"], stress, vital)
        keep = ~torn(rest, d["part_ids"], d["opened"], stress2)   # wind-torn leaf cells are hidden
        hair_keep = ~torn(hp, d["hair_part_ids"], d["hair_opened"], stress2)
        for key in ("points", "seeds", "colors"):
            d[key] = d[key][keep]
        for key in ("hair_points", "hair_seeds", "hair_vectors", "hair_base_colors", "hair_tip_colors"):
            d[key] = d[key][hair_keep]
    plotter.add_mesh(point_mesh(displace(d["points"], d["seeds"], t, gust), np.clip(d["colors"], 0, 1)), scalars="rgb", rgb=True,
                     style="points", point_size=point_size_for(*SIZE), lighting=False, reset_camera=False)
    if len(d.get("root_points", ())):  # the roots, fully grown (show_scene shows them at once)
        plotter.add_mesh(point_mesh(displace(d["root_points"].astype(float), d["root_seeds"], t, gust), np.clip(d["root_colors"], 0, 1)),
                         scalars="rgb", rgb=True, style="points", point_size=point_size_for(*SIZE), lighting=False,
                         reset_camera=False)
    roots = displace(d["hair_points"], d["hair_seeds"], t, gust)
    tips = hair_tips(roots, d["hair_vectors"], d["hair_seeds"], t)
    n = len(roots)
    pts = np.empty((2 * n, 3))
    pts[0::2], pts[1::2] = roots, tips
    hairs = pv.PolyData(pts, lines=np.column_stack([np.full(n, 2), np.arange(0, 2 * n, 2), np.arange(1, 2 * n, 2)]).ravel())
    rgba = np.empty((2 * n, 4))
    rgba[0::2, :3], rgba[1::2, :3] = np.clip(d["hair_base_colors"], 0, 1), np.clip(d["hair_tip_colors"], 0, 1)
    rgba[0::2, 3], rgba[1::2, 3] = 0.7, 0.7 * 0.55
    hairs["rgba"] = (rgba * 255).astype(np.uint8)
    plotter.add_mesh(hairs, scalars="rgba", rgba=True, lighting=False, line_width=1, reset_camera=False)
    return plotter.screenshot(return_img=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("flower", nargs="?", default="lily")
    parser.add_argument("--save", help="folder to save the image pairs in")
    args = parser.parse_args()
    data = build_scene(args.flower, 7)
    worst = 0.0
    for t, grow, gust, stress, *vital_of in ((0.0, None, 0.0, NONE), (4.2, None, 0.0, NONE), (37.5, None, 0.0, NONE),
                                  (6.0, 3.9, 0.0, NONE), (9.3, 4.6, 0.0, NONE), (2.0, 5.5, 0.0, NONE),
                                  (3.1, None, 1.0, NONE), (7.7, 4.4, 0.6, NONE),
                                  (5.0, None, 0.0, (1.0, 0.0, 0.0, 0.0)), (8.1, None, 0.0, (0.0, 0.8, 0.0, 0.0)),
                                  (2.6, None, 0.0, (0.0, 0.0, 1.0, 0.0)), (11.0, None, 0.4, (0.2, 0.0, 0.0, 0.9)),
                                  (3.3, 4.6, 0.0, (0.5, 0.5, 0.5, 0.5)),
                                  # Flower Sim: dead, dormant and a poor bloom, failing while stressed
                                  (4.0, None, 0.0, NONE, (1.0, 0.0, 0.0)), (6.5, None, 0.0, NONE, (0.0, 1.0, 0.0)),
                                  (1.5, None, 0.0, (0.0, 0.6, 0.0, 0.0), (0.5, 0.0, 0.8)),
                                  # the Garden's life cycle: petals falling, all fallen, dying back
                                  (2.2, None, 0.0, NONE, (0.05, 0.0, 0.8, 0.5)), (6.1, None, 0.3, NONE, (0.6, 0.0, 0.9, 1.0)),
                                  (3.7, 4.2, 0.0, NONE, (1.0, 0.0, 0.9, 1.0)),
                                  # hungry, overfed, wind-battered (uStress2), and with the others
                                  (5.5, None, 0.0, NONE, NO_VITAL, (1.0, 0.0, 0.0, 0.0)),
                                  (7.2, None, 0.0, NONE, NO_VITAL, (0.0, 1.0, 0.0, 0.0)),
                                  (2.9, None, 0.5, NONE, NO_VITAL, (0.0, 0.0, 1.0, 0.0)),
                                  (4.4, 4.6, 0.0, (0.3, 0.0, 0.0, 0.4), NO_VITAL, (0.5, 0.4, 0.6, 0.0))):
        vital = vital_of[0] if vital_of else NO_VITAL
        stress2 = vital_of[1] if len(vital_of) > 1 else NONE
        gpu = gpu_image(data, t, grow, gust, stress, vital, stress2)
        cpu = cpu_image(data, t, grow, gust, stress, vital, stress2)
        diff = np.abs(gpu.astype(int) - cpu.astype(int)).max(axis=2)
        lit = int((np.maximum(gpu.max(axis=2), cpu.max(axis=2)) > 10).sum())
        share = (diff > 40).sum() / max(lit, 1)
        worst = max(worst, share)
        when = ("grown     " if grow is None else f"growing {grow:.1f}") + (f" gust {gust:.1f}" if gust else "        ") + (f" stress {stress}" if any(stress) else "") + (f" vital {vital}" if any(vital) else "") + (f" stress2 {stress2}" if any(stress2) else "")
        print(f"t={t:5.1f}s  {when}  lit pixels {lit:7d}  differing {int((diff > 40).sum()):6d}  ({share:.3%})")
        if args.save:
            from PIL import Image
            Image.fromarray(np.hstack([gpu, cpu])).save(os.path.join(args.save, f"gpu_vs_cpu_t{t:g}_g{grow}.png"))
    print("PASS" if worst < 0.01 else "FAIL", f"(worst {worst:.3%} of lit pixels differ)")


if __name__ == "__main__":
    main()
