"""Check that stem and roots join as one plant, for every flower:

  * motion: where a stem meets the ground, its foot and the root points right
    under it move alike at every moment (render/motion.py displace), so the
    stem doesn't slide over its roots. Measured on the joint as a whole (the
    mean move of the foot against that of the roots it touches), since every
    point also has its own grain shimmer;
  * color: the root crown takes the stem's green at the ground and shades into
    its own color below (geometry/roots.py join_stem), with no jump.

    python checks/check_joint.py
"""
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))
import catalog  # noqa: E402
from geometry.frames import GROUND, cut_to_opening  # noqa: E402
from geometry.helpers import PART_IDS  # noqa: E402
from geometry.scene import build_scene  # noqa: E402
from render.motion import displace  # noqa: E402

TIMES = np.linspace(0.0, 40.0, 17)
TOUCH = 0.05          # a root point this close to a stem's foot touches it
SLIDE = 0.012         # the most the joint may slide (the foot itself sways about 0.1)
COLOR_STEP = 0.12     # the most the color may change from the foot to the touching root


def nearest(a, b):
    """For each point of a: the index of the nearest point of b and how far."""
    best = np.full(len(a), np.inf)
    index = np.zeros(len(a), int)
    for start in range(0, len(b), 4000):
        d = ((a[:, None] - b[None, start:start + 4000]) ** 2).sum(axis=2)
        k = d.argmin(axis=1)
        closer = d[np.arange(len(a)), k] < best
        best[closer] = d[np.arange(len(a)), k][closer]
        index[closer] = k[closer] + start
    return index, np.sqrt(best)


def check(flower_type, seed=3):
    d = cut_to_opening(build_scene(flower_type, seed))
    p, ids, c = d["points"].astype(float), d["part_ids"], d["colors"].astype(float)
    foot = (ids == PART_IDS["stem"]) & (p[:, 1] < GROUND + 0.03)
    if not foot.any():
        return None
    fp, fs, fc = p[foot], d["seeds"][foot], c[foot]
    r, rs, rc = d["root_points"].astype(float), d["root_seeds"], d["root_colors"].astype(float)
    k, dist = nearest(fp, r)
    touch = dist < TOUCH
    if touch.sum() < 5:
        return None
    fp, fs, fc, k = fp[touch], fs[touch], fc[touch], k[touch]
    slide = sway = 0.0
    for t in TIMES:
        foot_move = (displace(fp, fs, t) - fp).mean(axis=0)
        root_move = (displace(r[k], rs[k], t) - r[k]).mean(axis=0)
        slide = max(slide, np.linalg.norm(foot_move - root_move))
        sway = max(sway, np.linalg.norm(foot_move))   # for scale: how far the foot moves at all
    # Color: only roots in the soil (an orchid's aerial roots keep their own).
    soil = r[k, 1] < GROUND
    step = np.abs(fc[soil].mean(axis=0) - rc[k[soil]].mean(axis=0)).max() if soil.sum() >= 5 else None
    return dict(slide=slide, sway=sway, step=step, pairs=int(touch.sum()))


def main():
    failures = 0
    for flower in catalog.FLOWERS:
        result = check(flower.type)
        if result is None:
            print(f"     {flower.type:18s} no stem foot on the roots (skipped)")
            continue
        step = result["step"]
        ok = result["slide"] < SLIDE and (step is None or step < COLOR_STEP)
        failures += not ok
        color = "color: aerial roots, their own" if step is None else f"color step {step:.3f}"
        print(f"{'PASS' if ok else 'FAIL'} {flower.type:18s} the joint slides at most {result['slide']:.4f} "
              f"(the foot sways {result['sway']:.3f}); {color}; {result['pairs']} pairs")
    print("ALL PASS" if not failures else f"{failures} FAILED")
    return failures


if __name__ == "__main__":
    sys.exit(1 if main() else 0)
