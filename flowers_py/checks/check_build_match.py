"""Check that bouquets still come out the same after a speed-up.

    python checks/check_build_match.py --save [--arrays DIR]   record the reference
    python checks/check_build_match.py [--arrays DIR] [--tolerance X]

--save builds three seeds of every flower shape and writes a fingerprint
(SHA-256) of every output array to checks/reference/builds.json, plus one
rendered image per shape to checks/reference/<shape>.png.

Without --save it builds the same bouquets again and compares:
  * arrays: exact, byte for byte, by fingerprint. If the arrays were also
    saved with --arrays DIR, a mismatch shows how far off the values are, and
    --tolerance X accepts values within X (for the float32 step).
  * images: the share of pixels that differ from the saved image.
"""
import argparse
import hashlib
import json
import os
import sys
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))
import catalog  # noqa: E402
from geometry.scene import build_scene  # noqa: E402

REFERENCE = os.path.join(HERE, "reference")
SEEDS = (1, 2, 3)
IMAGE_SIZE = (700, 860)


def shape_flowers():
    """One catalog flower per shape, in catalog order."""
    chosen = {}
    for flower in catalog.FLOWERS:
        chosen.setdefault(flower.shape, flower.type)
    return chosen


def arrays(data):
    return {k: v for k, v in data.items() if isinstance(v, np.ndarray)}


def fingerprint(a):
    a = np.ascontiguousarray(a)
    return f"{a.dtype}{list(a.shape)}:" + hashlib.sha256(a.tobytes()).hexdigest()


def render(data):
    import pyvista as pv
    from render.viewer import FlowerView
    plotter = pv.Plotter(off_screen=True, window_size=IMAGE_SIZE)
    view = FlowerView(plotter)
    view.show_scene(data)
    view.set_time(4.2)
    view.set_rotation(0.4, 0.2)
    image = plotter.screenshot(return_img=True)
    plotter.close()
    return image


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--save", action="store_true", help="record the reference")
    parser.add_argument("--arrays", help="folder for full copies of the arrays (large)")
    parser.add_argument("--tolerance", type=float, default=0.0, help="accept values this close")
    parser.add_argument("--no-images", action="store_true")
    args = parser.parse_args()
    os.makedirs(REFERENCE, exist_ok=True)
    if args.arrays:
        os.makedirs(args.arrays, exist_ok=True)
    book_path = os.path.join(REFERENCE, "builds.json")
    book = {} if args.save else json.load(open(book_path))

    failures, total = 0, 0.0
    for shape, flower in shape_flowers().items():
        for seed in SEEDS:
            key = f"{flower}/{seed}"
            t0 = time.perf_counter()
            data = build_scene(flower, seed)
            total += time.perf_counter() - t0
            got = {k: fingerprint(v) for k, v in arrays(data).items()}
            npz = os.path.join(args.arrays, f"{flower}_{seed}.npz") if args.arrays else None
            if args.save:
                book[key] = got
                if npz:
                    np.savez(npz, **arrays(data))
                continue
            bad = [k for k in book[key] if got.get(k) != book[key][k]]
            notes = []
            for k in bad:
                if npz and os.path.exists(npz):
                    ref = np.load(npz)[k]
                    new = arrays(data)[k]
                    if ref.shape != new.shape:
                        notes.append(f"{k}: shape {new.shape} vs {ref.shape}")
                        continue
                    off = float(np.max(np.abs(new.astype(np.float64) - ref)))
                    count = int(np.sum(new != ref))
                    if off <= args.tolerance:
                        notes.append(f"{k}: within tolerance (max {off:.2e})")
                        continue
                    notes.append(f"{k}: {count} values differ, max {off:.2e}")
                else:
                    notes.append(f"{k}: differs")
            real = [n for n in notes if "within tolerance" not in n]
            failures += bool(real)
            status = "FAIL" if real else ("ok~" if notes else "ok")
            print(f"{key:24s} {status}" + ("  " + "; ".join(notes) if notes else ""))

        if args.no_images:
            continue
        data = build_scene(flower, SEEDS[0])
        image = render(data)
        png = os.path.join(REFERENCE, f"{shape}.png")
        from PIL import Image
        if args.save:
            Image.fromarray(image).save(png)
        else:
            ref = np.asarray(Image.open(png).convert("RGB"))
            diff = np.abs(image[..., :3].astype(int) - ref.astype(int)).max(axis=2)
            lit = int((np.maximum(image[..., :3].max(axis=2), ref.max(axis=2)) > 10).sum())
            share = (diff > 40).sum() / max(lit, 1)
            print(f"{'image ' + shape:24s} {share:.3%} of lit pixels differ")
            if share > 0.01:
                failures += 1

    if args.save:
        json.dump(book, open(book_path, "w"), indent=1)
        print(f"saved {len(book)} bouquets to {book_path}")
    else:
        print("ALL MATCH" if failures == 0 else f"{failures} MISMATCHES")
    print(f"build time for all bouquets: {total:.2f} s")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
