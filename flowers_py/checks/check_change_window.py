"""Check bouquet changes in the live app window: worker, loader, lock, wind change-over.

With Growth off: this is about the bouquet blowing in (checks/check_growth_window.py
checks the new plant growing in place instead).

    python checks/check_change_window.py [--save DIR]
"""
import argparse
import os
import sys
import time

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from qtpy.QtTest import QTest  # noqa: E402
from qtpy.QtWidgets import QApplication  # noqa: E402

import catalog  # noqa: E402
from render.viewer import ARRIVING, LEAVING  # noqa: E402
from render.wind import ARRIVE_AFTER, DURATION, WindChange  # noqa: E402
from ui.loader import DONE, ERROR, WORKING  # noqa: E402
from ui.window import CHANGE_MAX_STEP, FlowerWindow  # noqa: E402

results = []


def check(name, ok, detail=""):
    results.append(bool(ok))
    print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail else ""), flush=True)


class FrameStamps:
    """Times of the window's frame ticks, for frame-interval statistics."""

    def __init__(self, win):
        self.times = []
        win.timer.timeout.connect(lambda: self.times.append(time.perf_counter()))

    def median_interval_ms(self, since, until=None):
        until = time.perf_counter() if until is None else until
        t = np.array([x for x in self.times if since <= x <= until])
        return float(np.median(np.diff(t)) * 1000) if len(t) > 2 else float("inf")


class WindLog:
    """Every leave / arrive time the window sends to the view, with when it was sent."""

    def __init__(self, view):
        self.view, self.leave, self.arrive = view, [], []
        self._leave, self._arrive = view.set_leave, view.set_arrive
        view.set_leave = lambda tau: (self.leave.append((time.perf_counter(), tau)), self._leave(tau))
        view.set_arrive = lambda tau: (self.arrive.append((time.perf_counter(), tau)), self._arrive(tau))

    def reset(self):
        self.leave.clear()
        self.arrive.clear()


def smooth(taus):
    """(first value, largest step) of a run of times sent frame by frame."""
    v = [tau for _, tau in taus]
    return (v[0], float(np.diff(v).max())) if len(v) > 1 else (v[0] if v else 9.0, 9.0)


def wait_for(cond, timeout=20.0, step=5):
    start = time.perf_counter()
    while not cond() and time.perf_counter() - start < timeout:
        QTest.qWait(step)
    return cond()


def check_clock():
    """The change-over clock alone, with made-up frame times."""
    c = WindChange()
    for _ in range(600):  # 10 s without the new bouquet
        leave, arrive, finished = c.step(1 / 60)
    check("slow build: the old bouquet keeps drifting near the end instead of vanishing",
          leave is not None and WindChange.HOLD - 0.1 < leave < DURATION and arrive is None and not finished,
          f"after 10 s: {leave:.2f} s of {DURATION} s")
    c.ready()
    steps = 0
    while not finished and steps < 1000:
        leave, arrive, finished = c.step(1 / 60)
        steps += 1
    check("then it blows in as soon as it is built", finished and abs(steps / 60 - DURATION) < 0.05,
          f"{steps / 60:.2f} s")
    c = WindChange()
    c.ready()
    first_arrive = None
    for i in range(400):
        leave, arrive, finished = c.step(1 / 60)
        if arrive is not None and first_arrive is None:
            first_arrive = (i + 1) / 60
        if finished:
            break
    check(f"fast build: the new bouquet starts blowing in {ARRIVE_AFTER} s after the old one starts leaving",
          first_arrive is not None and abs(first_arrive - ARRIVE_AFTER) < 0.04 and
          abs((i + 1) / 60 - (ARRIVE_AFTER + DURATION)) < 0.05, f"{first_arrive} s, done at {(i + 1) / 60:.2f} s")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--save")
    args = parser.parse_args()
    check_clock()

    app = QApplication.instance() or QApplication(sys.argv)
    win = FlowerWindow(910, 1132)
    win.toggle_growth()  # Growth off: bouquets blow in
    menu, loader = win.menu, win.menu.status
    stamps = FrameStamps(win)
    log = WindLog(win.view)

    def locked():
        return not (menu.tree.item_enabled("plant", "random") or menu.tree.item_enabled("plant", "refresh") or menu.search.edit.isEnabled())

    def unlocked():
        return menu.tree.item_enabled("plant", "random") and menu.tree.item_enabled("plant", "refresh") and menu.search.edit.isEnabled()

    def capture(name):
        if args.save:
            from checks.window_capture import capture_window
            capture_window(win).save(os.path.join(args.save, name))

    def phase(layer):
        return layer.values["uPhase"]

    # -- the first bouquet -------------------------------------------------------
    win.show()
    QTest.qWait(300)
    win.request_scene("lily", 3)
    check("request locks Random, Refresh and search; Mode stays usable", locked() and menu.tree.item_enabled("view", "drag"))
    check("loader shows 'Fading 0.0s'", not loader.isHidden() and loader.state == WORKING and
          loader.label() == "Fading" and loader.seconds() == "0.0s")
    QTest.qWait(400)
    shown = loader.seconds()
    check("timer counts in tenths", shown in ("0.3s", "0.4s", "0.5s"), shown)
    capture("change_loader_working.png")
    wait_for(lambda: win.view.incoming is not None)
    built = time.perf_counter()
    wait_for(lambda: not win.busy)
    took = time.perf_counter() - built
    check("first bouquet blows in from the left", win.view.current is not None and win.change is None
          and win.flower_type == "lily" and abs(took - DURATION) < 0.15, f"{took:.2f} s after it was built")
    check("then 'Done in' with the time, and the menu unlocks", loader.state == DONE and
          loader.label() == "Done in" and unlocked(), f"{loader.label()} {loader.seconds()}")
    QTest.qWait(300)
    capture("change_loader_done.png")
    check("loader still shown 0.3 s after done", not loader.isHidden())
    check("loader hidden 1.8 s after done", wait_for(lambda: loader.isHidden(), 2.5) and
          time.perf_counter() - loader.finished > 1.7)

    # -- changing bouquets -------------------------------------------------------
    # Frame pace is compared with this run's steady pace: other programs on
    # the computer can slow the whole window, which is not what is tested.
    t0 = time.perf_counter()
    QTest.qWait(600)
    steady = stamps.median_interval_ms(t0)
    limit = max(20.0, steady * 1.15)
    print(f"     steady pace: median frame {steady:.1f} ms; window active: {win.isActiveWindow()}", flush=True)

    log.reset()
    old = win.view.current
    win.choose_flower(catalog.get("tulip"))
    picked = time.perf_counter()
    check("choosing a flower shows its name at once", menu.name.text() == "Tulip" and win.flower_type == "lily")
    check("the old bouquet starts blowing away at once", win.change is not None and phase(old) == LEAVING)
    wait_for(lambda: win.view.incoming is not None, step=1)
    built = time.perf_counter()
    gap = stamps.median_interval_ms(picked, built)
    check("animation keeps its pace while the worker builds", gap < limit,
          f"median frame {gap:.1f} ms; window active: {win.isActiveWindow()}")
    check("new bouquet waits in the top layer, menu locked",
          win.view.top.GetActors().GetNumberOfItems() >= 1 and locked())
    QTest.qWait(int(1000 * (ARRIVE_AFTER + 0.4)) - int(1000 * (time.perf_counter() - picked)))
    capture("change_midway.png")
    t0 = time.perf_counter()
    QTest.qWait(1000)
    gap = stamps.median_interval_ms(t0)
    check("animation keeps its pace during the change-over", gap < limit,
          f"median frame {gap:.1f} ms; window active: {win.isActiveWindow()}")
    if gap >= limit:
        t = np.array([x for x in stamps.times if x >= t0])
        print("     frame intervals (ms):", " ".join(f"{d * 1000:.0f}" for d in np.diff(t)), flush=True)
    wait_for(lambda: win.change is None, 8, 2)
    finished = time.perf_counter()
    first, step = smooth(log.leave)
    check("blowing away: starts at the beginning, no part skipped",
          first < 0.05 and step <= CHANGE_MAX_STEP + 1e-6 and log.leave[-1][1] > DURATION - 0.1,
          f"{len(log.leave)} frames, first {first:.3f} s, largest step {step:.3f} s, last {log.leave[-1][1]:.2f} s")
    first, step = smooth(log.arrive)
    arrive_start = log.arrive[0][0] - picked if log.arrive else 0
    check("blowing in: starts 1.2 s after the pick (or when built), no part skipped",
          first < 0.05 and step <= CHANGE_MAX_STEP + 1e-6 and abs(arrive_start - max(ARRIVE_AFTER, built - picked)) < 0.1,
          f"started {arrive_start:.2f} s after the pick, built after {built - picked:.2f} s, "
          f"first {first:.3f} s, largest step {step:.3f} s")
    total = finished - picked
    check("whole change-over takes about 4 s", abs(total - (max(ARRIVE_AFTER, built - picked) + DURATION)) < 0.15,
          f"{total:.2f} s")
    check("afterwards: one bouquet, the new type, top layer empty, unlocked",
          win.view.incoming is None and win.flower_type == "tulip" and
          win.view.top.GetActors().GetNumberOfItems() == 0 and unlocked() and loader.state == DONE)

    # -- change-over runs on the wall clock, even while paused --------------------
    win.toggle_pause()
    win.request_scene("tulip")
    done = wait_for(lambda: not win.busy, 20)
    check("the change-over completes while paused", done and win.clock.paused and win.change is None)
    win.toggle_pause()

    # -- errors --------------------------------------------------------------------
    # The name changes first (as when a flower is chosen); then the build fails
    # for real inside the worker: a bad seed.
    menu.set_flower(catalog.get("rose"))
    win.request_scene("rose", seed="not a seed")
    wait_for(lambda: loader.state == ERROR, 20)
    check("error: loader shows 'Failed after' at once; the old bouquet blows back in",
          loader.label() == "Failed after" and phase(win.view.current) == ARRIVING and locked())
    QTest.qWait(250)
    capture("change_loader_error.png")
    back = wait_for(lambda: not win.busy, 5)
    check("error: then the menu unlocks", back and unlocked() and win.change is None)
    check("error: name goes back to the flower on screen", menu.name.text() == "Tulip" and win.flower_type == "tulip"
          and win.view.data["flower_type"] == "tulip")

    # -- only the newest request counts ----------------------------------------------
    win.request_scene("daisy")
    win.request_scene("lavender")
    wait_for(lambda: not win.busy, 30)
    QTest.qWait(1500)  # time for a late result for the older request to arrive
    check("an older request's late result is dropped", win.flower_type == "lavender" and win.change is None,
          win.flower_type)

    print("ALL PASS" if all(results) else f"{results.count(False)} FAILED", flush=True)
    win.close()
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main())
