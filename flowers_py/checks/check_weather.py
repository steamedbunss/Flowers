"""Check the weather: the particles on the graphics card against the NumPy
reference (render/weather.py weather_at; a pixel differs when nothing within
one pixel of it in the other picture matches it), and how the weather's state moves
(geometry/weather.py WeatherState).

1. Particles. Each set is drawn twice at a few times, winds and amounts:
   through the viewer (positions on the GPU) and as plain meshes at the
   positions and alphas weather_at gives. Reports the share of lit pixels
   that differ.
2. State. From each kind to each other kind: the particles fade over about
   WEATHER_FADE seconds; snow settles and melts (saying how much melted each
   step: it wets the soil, geometry/conditions.py); only wind blows hard.

    python checks/check_weather.py [--save DIR]
"""
import argparse
import os
import sys

import numpy as np
import pyvista as pv

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from geometry.frames import build_frame  # noqa: E402
from geometry.weather import (AMOUNT_OF, EFFECTS, KINDS, PARTICLES, SHADER_KIND, WEATHER_FADE,  # noqa: E402
                              WeatherState, particles)
from render.viewer import FlowerView  # noqa: E402
from render.weather import POINT_SCALE, shown, weather_at  # noqa: E402

SIZE = (900, 1100)


def _view():
    plotter = pv.Plotter(off_screen=True, window_size=SIZE)
    view = FlowerView(plotter)
    view.set_frame(build_frame())
    for actor in view.frame.actors:   # just the particles
        actor.VisibilityOff()
    return plotter, view


def gpu_image(name, t, gust, drift, amount):
    plotter, view = _view()
    layer = view.weather_layer
    layer.set_amounts({AMOUNT_OF[name]: amount})
    for other, actor in layer.actor.items():
        if other != name:
            actor.VisibilityOff()
    view.set_time(t)
    layer.set_uniform("uGust", gust)
    layer.set_uniform("uDrift", drift)
    return plotter.screenshot(return_img=True)


def cpu_image(name, t, gust, drift, amount):
    plotter, view = _view()
    for actor in view.weather_layer.actors:
        actor.VisibilityOff()
    data = particles()[name]
    low, high = (np.asarray(v, float) for v in build_frame()["air"])
    pos, alpha = weather_at(data["unit"], data["seed"], data["part"], SHADER_KIND[name], t, gust, drift, low, high - low)
    rgba = np.asarray(data["rgba"], float).copy()
    rgba[:, 3] *= alpha * shown(data["seed"], amount)
    keep = rgba[:, 3] * 255 >= 2.55   # the shader drops what is fainter than 1%
    if name == "rain":
        n = len(pos) // 2
        both = keep[0::2] | keep[1::2]   # a drop's line shows while either end does
        lines = np.column_stack([np.full(n, 2), np.arange(0, 2 * n, 2), np.arange(1, 2 * n, 2)])[both].ravel()
        mesh = pv.PolyData(pos, lines=lines)
        mesh["rgba"] = (np.clip(rgba, 0, 1) * 255).astype(np.uint8)
        plotter.add_mesh(mesh, scalars="rgba", rgba=True, lighting=False, line_width=1, reset_camera=False)
    elif keep.any():
        mesh = pv.PolyData(pos[keep])
        mesh["rgba"] = (np.clip(rgba[keep], 0, 1) * 255).astype(np.uint8)
        plotter.add_mesh(mesh, scalars="rgba", rgba=True, lighting=False, style="points",
                         point_size=max(1.0, view._point_size() * POINT_SCALE[name]), reset_camera=False)
    return plotter.screenshot(return_img=True)


CASES = [  # (set, t, gust, drift, amount)
    ("rain", 0.0, 0.15, 0.0, 1.0), ("rain", 3.37, 1.0, 2.0, 1.0), ("rain", 11.9, 0.4, 7.0, 0.5),
    ("splash", 1.23, 0.15, 0.0, 1.0), ("splash", 6.61, 0.9, 3.0, 1.0),
    ("snow", 0.5, 0.1, 0.4, 1.0), ("snow", 17.3, 0.8, 9.1, 0.6),
    ("windy", 2.2, 1.0, 2.2, 1.0), ("windy", 40.0, 1.0, 31.0, 0.3),
    ("sunny", 1.0, 0.0, 0.0, 1.0), ("sunny", 25.5, 0.0, 0.0, 0.7),
]


def near_diff(a, b):
    """Per pixel, how far a is from b within one pixel of it (both ways): the
    big points' corners are drawn a little differently, their places are not."""
    a, b = a.astype(int), b.astype(int)

    def one_way(x, y):
        best = None
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                d = np.abs(x - np.roll(np.roll(y, dy, axis=0), dx, axis=1)).max(axis=2)
                best = d if best is None else np.minimum(best, d)
        return best
    return np.maximum(one_way(a, b), one_way(b, a))


def check_particles(save):
    worst = 0.0
    for name, t, gust, drift, amount in CASES:
        gpu, cpu = gpu_image(name, t, gust, drift, amount), cpu_image(name, t, gust, drift, amount)
        diff = near_diff(gpu, cpu)
        lit = int((np.maximum(gpu.max(axis=2), cpu.max(axis=2)) > 10).sum())
        bad = int((diff > 40).sum())
        share = bad / max(lit, 1)
        worst = max(worst, share)
        print(f"{name:7s} t={t:5.2f} gust {gust:.2f} drift {drift:5.1f} amount {amount:.1f}  "
              f"lit {lit:7d}  differing {bad:6d} ({share:.3%})")
        if lit < 50:
            print("  FAIL: hardly anything drawn")
            worst = 1.0
        if save:
            from PIL import Image
            Image.fromarray(np.hstack([gpu, cpu])).save(os.path.join(save, f"weather_{name}_t{t:g}.png"))
    ok = worst < 0.02
    print("particles:", "PASS" if ok else "FAIL", f"(worst {worst:.3%} of lit pixels differ)")
    return ok


def run(state, seconds, dt=1 / 60):
    for _ in range(int(round(seconds / dt))):
        state.step(dt)


def check_state():
    ok = True

    def expect(cond, what):
        nonlocal ok
        if not cond:
            ok = False
        print(("  ok   " if cond else "  FAIL ") + what)

    for a in KINDS:
        for b in KINDS:
            if a == b:
                continue
            s = WeatherState(a)
            s.set_kind(b)
            run(s, WEATHER_FADE * 0.5)
            mid = dict(s.amounts)
            run(s, WEATHER_FADE * 0.6)
            goal = EFFECTS[b]["particles"]
            settled = all(abs(s.amounts[k] - goal.get(k, 0.0)) < 1e-9 for k in s.amounts)
            # (halfway: a change of 1 is half done; a smaller one, like rain's 0.5, is already there)
            start = EFFECTS[a]["particles"]
            halfway = all(abs(mid[k] - (start.get(k, 0.0) + 0.5 * (goal.get(k, 0.0) - start.get(k, 0.0)))) < 1e-6
                          for k in mid if abs(goal.get(k, 0.0) - start.get(k, 0.0)) == 1.0)
            if not (settled and halfway):
                expect(False, f"{a} -> {b}: particles fade over {WEATHER_FADE} s (mid {mid}, end {s.amounts})")
    expect(ok, "every change of weather fades its particles in and out over WEATHER_FADE seconds")

    s = WeatherState("clear")
    s.set_kind("snow")
    run(s, 4.0)
    snow4 = s.snow
    run(s, 6.0)
    expect(0.3 < snow4 < 0.7 and s.snow == 1.0, f"snow settles (4 s: {snow4:.2f}, 10 s: {s.snow:.2f})")
    s.set_kind("clear")
    melted = 0.0
    for _ in range(180):
        s.step(1 / 60)
        melted += s.melted
    expect(0.0 < s.snow < 1.0 and abs(melted - (1.0 - s.snow)) < 1e-9,
           f"and melts, saying how much (3 s: snow {s.snow:.2f}, melted {melted:.2f} in all)")
    run(s, 30.0)
    expect(s.snow == 0.0 and s.melted == 0.0, "all gone after a while")

    for kind in KINDS:
        s = WeatherState(kind)
        expect((s.gust > 0.5) == (kind in ("windy", "storm")), f"{kind}: gust {s.gust:.2f}")
    s = WeatherState("windy")
    run(s, 2.0)
    expect(abs(s.drift - 2.0) < 1e-6, f"the wind's drift adds up the gust ({s.drift:.3f} after 2 s at 1)")
    print("state:", "PASS" if ok else "FAIL")
    return ok


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--save", help="folder to save the image pairs in")
    args = parser.parse_args()
    if args.save:
        os.makedirs(args.save, exist_ok=True)
    assert set(PARTICLES) == set(POINT_SCALE) | {"rain"}
    a = check_particles(args.save)
    b = check_state()
    print("ALL PASS" if a and b else "SOME FAILED")


if __name__ == "__main__":
    main()
