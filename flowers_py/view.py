"""Open one bouquet in a window, animated and steered like the web page.

    python view.py                         a lily bouquet
    python view.py --flower rose --seed 5
    python view.py --fps                   print the frame rate every 2 seconds
    python view.py --flower rose --out shot.png --time 3.5   still image at t = 3.5 s

Keys:  Space  pause / resume the motion
       M      switch mode: Follow cursor (move the mouse to tilt the flowers)
                           Drag 360 (drag with the left button to turn them)
"""
import argparse
import random
import sys
import time

import catalog
from geometry.scene import build_scene


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--flower", default="lily", help="catalog type id, e.g. rose, gerbera-daisy")
    parser.add_argument("--seed", type=int, help="random seed (default: a new one each run)")
    parser.add_argument("--size", default="800x1000", help="window size WIDTHxHEIGHT in pixels")
    parser.add_argument("--out", help="save a still screenshot instead of opening a window")
    parser.add_argument("--time", type=float, default=0.0, help="animation time for --out (seconds)")
    parser.add_argument("--fps", action="store_true", help="print the frame rate every 2 seconds")
    parser.add_argument("--quit-after", type=float, help="close the window after this many seconds")
    args = parser.parse_args()

    width, height = (int(v) for v in args.size.lower().split("x"))
    seed = args.seed if args.seed is not None else random.randrange(2 ** 32)
    flower = catalog.get(args.flower)

    start = time.perf_counter()
    data = build_scene(flower.type, seed)
    print(f"{flower.title}, seed {seed}: {len(data['points'])} points, "
          f"{len(data['hair_points'])} hairs, built in {time.perf_counter() - start:.2f} s", flush=True)

    if args.out:
        save_still(data, width, height, args.time, args.out)
        return

    from qtpy.QtCore import QTimer
    from qtpy.QtWidgets import QApplication

    from ui.window import FlowerWindow

    app = QApplication.instance() or QApplication(sys.argv)
    on_fps = (lambda fps, paused: print(f"{fps:5.1f} fps{'  (paused)' if paused else ''}", flush=True)) if args.fps else None
    window = FlowerWindow(width, height, on_fps=on_fps)
    window.show_scene(data)
    window.show()
    print(f"{window.controller.label}. Keys: Space pause, M switch mode.", flush=True)
    if args.quit_after:
        QTimer.singleShot(int(args.quit_after * 1000), window.close)
    app.exec()


def save_still(data, width, height, t, path):
    import pyvista as pv

    from render.viewer import FlowerView

    plotter = pv.Plotter(off_screen=True, window_size=(width, height))
    view = FlowerView(plotter)
    view.show_scene(data)
    view.set_time(t)
    plotter.screenshot(path)
    print("saved", path)


if __name__ == "__main__":
    main()
