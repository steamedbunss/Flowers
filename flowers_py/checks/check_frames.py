"""Check the box, the roots and the view's fit, without a window.

    python checks/check_frames.py [--count N]

- the box: one whole box, 12 edges along the axes (SIDE wide and deep,
  SIDE + SOIL tall), no line at the ground
- every flower has a root type, and every root type builds (all 60 flowers):
  roots inside the soil (thick roots near the top may break the surface by
  their thickness; the orchid's may rise 0.6 above the ground),
  start near the stem base, born times from 0 to GROW_SECONDS, finite values
- the soil (geometry/soil.py): a block of 6 faces that is exactly the box
  below the ground, its picture coordinates inside the picture, the same
  every time; every flower has a kind of soil (catalog.py SOILS) and every
  kind draws: an RGBA picture whose alpha is exactly its layers' numbers
  (the top face layer 0, the bottom the last), with each layer's text, and
  each layer on each side (and the top) darker than the roots of every flower
  that grows in it: its median at most ROOT_SHARE (80%) of the dimmest of
  those roots' medians (Rec. 709 weights); the kinds look different (their
  colors down the side, row by row, apart); the shader's layer numbers match the picture's
- the soil labels (geometry/soil_labels.py): one per layer, still, lighting
  up as part SOIL_FIRST_ID + layer, anchored on the block's sides at the
  layer's depth, the card's note naming the flower
- the stems end at the ground (points and hair roots)
- for N fresh bouquets, in wide, square and tall windows, at every tilt the
  fit allows around the resting turn: everything (bouquet, roots, box
  corners) is on screen
- at Follow cursor's furthest tilt (pointer in a corner, idle drift at its
  peak) it says how far anything goes past the edge (allowed: a little; that
  is a corner of the box, what's inside stays on screen)
- how much of the bouquets pokes out of the box (allowed: a few tips)
"""
import argparse
import os
import sys
import time

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import catalog  # noqa: E402
from geometry import frames  # noqa: E402
from geometry import soil as soil_pic  # noqa: E402
from geometry.soil_labels import LAYER_TEXTS, SOIL_FIRST_ID, build_soil_labels  # noqa: E402
from render import motion  # noqa: E402
from geometry.roots import GROW_SECONDS, build_roots  # noqa: E402
from geometry.scene import build_scene  # noqa: E402
from render.fit import FIT_PITCH, FIT_YAW, fit_zoom, project, stage_fit  # noqa: E402

ASPECTS = {"2:1": 2.0, "16:9": 16 / 9, "1:1": 1.0, "9:16": 9 / 16}
FIT_TILTS = [(y, p) for y in (-FIT_YAW, 0.0, FIT_YAW) for p in (-FIT_PITCH, 0.0, FIT_PITCH)]
FULL_TILTS = [(y, p) for y in (-0.38, 0.38) for p in (-0.2, 0.2)]

results = []


def check(name, ok, detail=""):
    results.append(ok)
    print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail else ""), flush=True)


def reach(points, tilts, aspect, data, fit):
    """The furthest any point lands from the screen's middle (1 = the edge), over these tilts."""
    distance, (yaw0, pitch0) = data["distance"], data["rest"]
    f = fit_zoom(aspect, fit, distance)
    return max(float(np.abs(project(points, yaw0 + yaw, pitch0 + pitch, aspect, f, fit[0], distance)).max())
               for yaw, pitch in tilts)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--count", type=int, default=60)  # about 1 minute
    args = parser.parse_args()

    box = frames.build_frame()
    lines = box["lines"].reshape(-1, 2, 3)
    steps = np.abs(lines[:, 1] - lines[:, 0])
    lengths = sorted(round(float(s.max()), 4) for s in steps)
    one_axis = all(np.count_nonzero(s > 1e-6) == 1 for s in steps)
    check("box: 12 edges along the axes, none at the ground", len(lines) == 12 and one_axis
          and not np.isclose(box["lines"][:, 1], frames.GROUND).any(), f"lengths {sorted(set(lengths))}")
    low, high = frames.inside()
    check("the box spans the soil and the cube above it",
          np.isclose(low[1], frames.GROUND - frames.SOIL) and np.isclose(high[1], frames.GROUND + frames.SIDE))

    soil = box["soil"]
    pts, uv, quads, picture = soil["points"], soil["uv"], soil["quads"], soil["texture"]
    block_low, block_high = frames.inside()
    block_high[1] = frames.GROUND
    corners_ok = np.allclose(pts.min(axis=0), block_low, atol=1e-5) and np.allclose(pts.max(axis=0), block_high, atol=1e-5)
    flat = all(np.count_nonzero(np.ptp(pts[q], axis=0) < 1e-6) == 1 for q in quads)
    again = frames.soil_block()
    same = all(np.array_equal(soil[k], again[k]) for k in soil)
    check("soil: a block of 6 flat faces, exactly the box below the ground, the same every time",
          len(quads) == 6 and flat and corners_ok and same and uv.min() >= 0 and uv.max() <= 1
          and picture.shape == (soil_pic.SOIL_TEX[1], soil_pic.SOIL_TEX[0], 4) and picture.dtype == np.uint8,
          f"picture {picture.shape[1]}x{picture.shape[0]}")
    texels, rows, square, top_at, bottom_at = soil_pic.layout(frames.SIDE, frames.SOIL)
    depth = (np.arange(rows) + 0.5) / texels
    check("every flower has a kind of soil, every kind has flowers",
          set(catalog.SOIL_OF) == {f.type for f in catalog.FLOWERS} and set(catalog.SOILS) == set(soil_pic.STYLES)
          and all(catalog.SOILS[k]["flowers"] for k in catalog.SOILS),
          ", ".join(f"{k} {len(v['flowers'])}" for k, v in catalog.SOILS.items()))
    check("the shader reads the layers as the picture writes them",
          motion.LAYER_ALPHA == soil_pic.LAYER_ALPHA and motion.SOIL_FIRST_ID == SOIL_FIRST_ID)
    pictures, soil_medians, averages = {}, {}, {}
    t0 = time.perf_counter()
    for kind, style in soil_pic.STYLES.items():
        picture = frames.soil_block(kind)["texture"]
        pictures[kind] = picture
        lum = picture[..., :3].astype(float) / 255 @ soil_pic.LUMA
        n = len(style["layers"])
        medians = {}
        for k, (a, b) in enumerate(soil_pic.bands(kind, frames.SOIL)):
            band = (depth > a + 0.04) & (depth < b - 0.04)
            for side in range(4):
                medians[f"{style['layers'][k]['name']} (side {side + 1})"] = float(
                    np.median(lum[:rows][band, side * square:(side + 1) * square]))
        medians["top"] = float(np.median(lum[top_at[1]:top_at[1] + square, top_at[0]:top_at[0] + square]))
        soil_medians[kind] = medians
        averages[kind] = picture[:rows, :, :3].astype(float).mean(axis=1)   # its color down the side, row by row
        alpha = picture[..., 3].astype(int)
        layer = (255 - alpha) / soil_pic.LAYER_ALPHA
        top_alpha = alpha[top_at[1]:top_at[1] + square, top_at[0]:top_at[0] + square]
        bottom_alpha = alpha[bottom_at[1]:bottom_at[1] + square, bottom_at[0]:bottom_at[0] + square]
        whole = np.allclose(layer, np.round(layer)) and layer.min() >= 0 and layer.max() <= n - 1
        first_last = (layer[0].max() == 0 and layer[rows - 1].min() == n - 1 and (top_alpha == 255).all()
                      and (bottom_alpha == 255 - soil_pic.LAYER_ALPHA * (n - 1)).all())
        texts = all((kind, layer_["name"]) in LAYER_TEXTS for layer_ in style["layers"])
        if not (picture.shape == (soil_pic.SOIL_TEX[1], soil_pic.SOIL_TEX[0], 4) and picture.dtype == np.uint8
                and whole and first_last and texts):
            check(f"soil {kind}: an RGBA picture, its alpha the layers, each layer with its text", False,
                  f"shape {picture.shape}, whole {whole}, first/last {first_last}, texts {texts}")
    seconds = (time.perf_counter() - t0) / len(pictures)
    gaps = {f"{a}/{b}": float(np.abs(averages[a] - averages[b]).sum(axis=1).mean())
            for i, a in enumerate(averages) for b in list(averages)[i + 1:]}
    closest = min(gaps, key=gaps.get)
    check(f"all {len(pictures)} soils draw (RGBA, alpha = layers, a text for each layer), and look different",
          all(results) and gaps[closest] > 12,
          f"{seconds:.2f} s each; closest: {closest}, their colors down the side {gaps[closest]:.0f} apart (of 765)")
    t1 = time.perf_counter()
    frames.soil_block("chalky")
    check("each soil's picture is kept once built", time.perf_counter() - t1 < 0.05)
    labels = build_soil_labels(catalog.get("lavender"))
    low_, high_ = frames.inside()
    on_sides = all(np.isclose(a[0], low_[0]) or np.isclose(a[0], high_[0]) or np.isclose(a[2], low_[2])
                   or np.isclose(a[2], high_[2]) for label in labels for a in label["anchors"])
    in_layers = all(frames.GROUND - b < label["anchors"][0][1] < frames.GROUND - a for label, (a, b)
                    in zip(labels, soil_pic.bands("chalky", frames.SOIL)))
    check("soil labels: one per layer, still, lit as SOIL_FIRST_ID + layer, on the sides at the layer's depth",
          [lb["title"] for lb in labels] == [ly["name"] for ly in soil_pic.STYLES["chalky"]["layers"]]
          and [lb["id"] for lb in labels] == [SOIL_FIRST_ID + k for k in range(len(labels))]
          and all(lb["still"] and not lb["roots"] and "Lavender grows best in chalky soil" in lb["note"] for lb in labels)
          and on_sides and in_layers, f"{', '.join(lb['title'] for lb in labels)}; note: {labels[0]['note'][:60]}...")
    check("every flower has a root type", all(f.type in catalog.ROOT_TYPES for f in catalog.FLOWERS),
          f"{len(set(catalog.ROOT_TYPES.values()))} types")
    soil_low, soil_high = frames.inside(0.0)
    cx, cz = frames.center_xz()
    worst_out, worst_far, slow, bad = 0.0, 0.0, (0.0, ""), []
    dimmest = {kind: (np.inf, "") for kind in soil_pic.STYLES}   # each soil's flowers' dimmest roots
    for flower in catalog.FLOWERS:
        t0 = time.perf_counter()
        r = build_roots(flower.type, 4321)
        ms = (time.perf_counter() - t0) * 1000
        slow = max(slow, (ms, flower.type))
        p, born = r["root_points"], r["root_born"]
        top = frames.GROUND + (0.62 if catalog.ROOT_TYPES[flower.type] == "aerial" else 0.03)  # thick roots' tops
        out = max(float(np.max(soil_low - p)), float(np.max(p - np.array([soil_high[0], top, soil_high[2]]))), 0.0)
        worst_out = max(worst_out, out)
        under = p[:, 1] < frames.GROUND
        kind = catalog.soil_of(flower.type)
        dimmest[kind] = min(dimmest[kind], (float(np.median(r["root_colors"][under] @ soil_pic.LUMA)), flower.type))
        first = p[np.argmin(born)]
        worst_far = max(worst_far, float(np.hypot(first[0] - cx, first[2] - cz)))
        if not (len(p) > 1000 and np.isfinite(p).all() and np.isclose(born.min(), 0, atol=0.2)
                and np.isclose(born.max(), GROW_SECONDS) and len(born) == len(p) == len(r["root_colors"])):
            bad.append(flower.type)
    check("all 60 root systems build, with growth times 0..5 s", not bad,
          ", ".join(bad) or f"slowest {slow[0]:.0f} ms ({slow[1]})")
    check("roots stay in the soil (thick ones just break the surface; orchid: up to 0.6 above)", worst_out < 1e-4,
          f"furthest out {worst_out:.4f}")
    check("roots start growing at the stem base", worst_far < 0.3, f"first point at most {worst_far:.2f} from it")
    shares = {}
    for kind, medians in soil_medians.items():
        brightest = max(medians, key=medians.get)
        shares[kind] = (medians[brightest] / dimmest[kind][0], brightest, dimmest[kind][1])
    check(f"every layer of every soil is darker than its flowers' roots (at most {soil_pic.ROOT_SHARE:.0%})",
          all(share <= soil_pic.ROOT_SHARE for share, _, _ in shares.values()),
          "; ".join(f"{kind} {share:.0%} ({layer} vs {flower})" for kind, (share, layer, flower) in shares.items()))

    fit = stage_fit(box["stage"], box["distance"], box["rest"])
    sizes = ", ".join(f"{name} {fit_zoom(a, fit, box['distance']) / box['distance'] / (min(3.0, 6 * a / 1.8) / 6):.0%}"
                      for name, a in ASPECTS.items())
    yaw, pitch = np.degrees(box["rest"])
    print(f"     camera {box['distance']:.0f}, rests at {yaw:.0f} / {pitch:.0f} deg, shift {fit[0]:+.3f}; "
          f"flowers at {sizes} of the original size")

    flowers = [f.type for f in catalog.FLOWERS]
    corners = frames.corners()
    half = frames.SIDE / 2
    started = time.perf_counter()
    lowest, worst_fit, worst_full = np.inf, {}, {}
    poke, poke_most, total = 0, (0.0, None, None), 0
    for i in range(args.count):
        flower, seed = flowers[i % len(flowers)], 5000 + i
        data = frames.cut_to_opening(build_scene(flower, seed))
        lowest = min(lowest, data["points"][:, 1].min(),
                     data["hair_points"][:, 1].min() if len(data["hair_points"]) else np.inf)
        bouquet = np.vstack([data["points"], data["hair_points"], data["hair_points"] + data["hair_vectors"]])
        out = np.maximum.reduce([np.abs(bouquet[:, 0] - cx) - half, np.abs(bouquet[:, 2] - cz) - half,
                                 bouquet[:, 1] - (frames.GROUND + frames.SIDE)])
        poke += int(np.count_nonzero(out > 0))
        total += len(bouquet)
        if out.max() > poke_most[0]:
            poke_most = (float(out.max()), flower, seed)
        points = np.vstack([bouquet, data["root_points"], corners])
        for name, aspect in ASPECTS.items():
            r = reach(points, FIT_TILTS, aspect, box, fit)
            if r > worst_fit.get(name, (0,))[0]:
                worst_fit[name] = (r, flower, seed)
            r = reach(points, FULL_TILTS, aspect, box, fit)
            if r > worst_full.get(name, (0,))[0]:
                worst_full[name] = (r, flower, seed)
    print(f"     {args.count} bouquets checked in {time.perf_counter() - started:.0f} s")

    check("stems end at the ground", lowest >= frames.GROUND - 1e-6, f"lowest point {lowest:.3f}")
    check("bouquets stay in the box (a few tips may poke out)", poke / total < 0.001 and poke_most[0] < 0.15,
          f"{poke} of {total} points out, furthest {poke_most[0]:.3f} ({poke_most[1]} seed {poke_most[2]})")
    r, flower, seed = max(worst_fit.values())
    check("everything on screen at the fitted tilts", r <= 1.0,
          f"furthest {r:.3f} of the half-screen ({flower} seed {seed})")
    r, flower, seed = max(worst_full.values())
    check("at Follow's furthest tilt, at most 10% past the edge", r <= 1.10, f"furthest {r:.3f} ({flower} seed {seed})")

    print("ALL PASS" if all(results) else f"{results.count(False)} FAILED")
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main())
