"""The life cycle in the app's window (geometry/lifecycle.py, ui/window.py _step_life, ui/growth_bar.py). Any system.

    python checks/check_life_window.py [--save DIR]     about a minute and a half; opens the window

A plant grows up, stands still while the clock is stopped, ages while it runs, and pauses; the life bar shows
and moves it; round again its roots live on; Growth off and Flower Sim have no life; a restart brings it back. Growth off is the
Garden's alone: Flower Sim's plants still come in as seeds.
"""
import argparse
import os
import sys
import time

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
ok = True


def expect(cond, what, more=""):
    global ok
    ok = ok and bool(cond)
    print(("  ok   " if cond else "  FAIL ") + what + (f" ({more})" if more else ""), flush=True)


def main(save):
    from qtpy.QtCore import QEvent, QPointF, Qt
    from qtpy.QtGui import QKeyEvent, QMouseEvent
    from qtpy.QtTest import QTest
    from qtpy.QtWidgets import QApplication
    from geometry import lifecycle as L
    from ui.window import FlowerWindow

    app = QApplication.instance() or QApplication(sys.argv)  # noqa: F841

    def wait_for(done, seconds=15):
        end = time.perf_counter() + seconds
        while not done() and time.perf_counter() < end:
            QTest.qWait(20)
        return done()

    def key(k):
        QApplication.sendEvent(win, QKeyEvent(QEvent.KeyPress, k, Qt.NoModifier))

    def mouse(kind, x, button=Qt.LeftButton):
        p = QPointF(x, 15)
        QApplication.sendEvent(bar, QMouseEvent(kind, p, QPointF(bar.mapToGlobal(p.toPoint())), button,
                                                Qt.NoButton if kind == QEvent.MouseButtonRelease else button, Qt.NoModifier))

    def picture(name):
        if save:
            os.makedirs(save, exist_ok=True)
            QTest.qWait(300)
            view.plotter.screenshot(os.path.join(save, name + ".png"))
            bar.grabFramebuffer().save(os.path.join(save, name + "_bar.png"))

    win = FlowerWindow(1100, 900)
    win.show_box()
    win.request_scene("lily", 7)
    win.show()
    view, bar = win.view, win.menu.growth_bar
    wait_for(lambda: not win.busy and win.change is None and view.current is not None, 40)
    layer = view.current
    wait_for(lambda: layer.life is not None and not layer.life.quick, 20)
    life = layer.life
    expect(life is not None and life.stage == L.BLOOM and bar.stage == L.BLOOM and bar.active, "it grows up into bloom", bar.text)
    picture("bloom")

    day = life.days
    QTest.qWait(500)
    expect(life.days == day and "clock is stopped" in bar.toolTip(), "the clock stopped, it stays as it is, and the bar says so")
    win.menu.tree.click("time", "x4")
    expect(not win.time_auto and life.days == day, "a speed chosen with Auto off waits for it")
    win.menu.tree.click("time", "auto")
    expect(win.time_auto and win.menu.tree.values["time"].startswith("Auto 4×"), "then Auto runs at it", win.menu.tree.values["time"])
    QTest.qWait(1000)
    moved = life.days - day
    expect(0.008 < moved < 0.05, "Auto at 4x ages it (a day a minute)", f"{moved:.3f} days in a second")
    for speed, times in (("x1", 1), ("x2", 2)):
        win.menu.tree.click("time", speed)
        h0, t0 = win.game_clock.hours, view.time
        QTest.qWait(600)
        rate = (win.game_clock.hours - h0) * 10.0 / (view.time - t0)
        expect(abs(rate - times) < 0.1 and win.time_auto, f"{times}x while Auto is on, at once", f"{rate:.2f}")
    win.menu.tree.click("time", "auto")
    expect(not win.time_auto and win.menu.current("time") == view.time_of_day, "Auto off: it stays the time it is", view.time_of_day)
    win.set_clock_speed("x2")
    s = win.state()
    win.restore(dict(s, time="auto4", clock_speed=None))
    old = (win.time_auto, win.clock_speed)
    win.restore(s)
    expect(old == (True, "x4") and not win.time_auto and win.clock_speed == "x2", "the speed is saved; an old Auto 4x comes back as both")
    win.set_time("auto")
    key(Qt.Key_Space)
    QTest.qWait(100)
    day = life.days
    QTest.qWait(500)
    expect(life.days == day, "Space pauses it")
    key(Qt.Key_Space)
    win.set_time("day")

    for name, d in (("fading", 5.3), ("seedset", 5.75), ("wither", 6.85), ("dieback", 7.5), ("rest", 8.8)):
        mouse(QEvent.MouseButtonPress, bar._x(d))
        QTest.qWait(150)
        grow, _, vital = life.look()
        expect(abs(life.days - d) < 0.02 and abs(layer.grow_clock - grow) < 1e-6 and win.scrubbing
               and all(abs(a - b) < 1e-3 for a, b in zip(layer.values["uVital"], vital)),
               f"the bar shows day {d}: {L.STAGES[life.stage][1]}", bar.text)
        picture(name)
        mouse(QEvent.MouseButtonRelease, bar._x(d))
        expect(not win.scrubbing and not life.quick, "... and let go, it lives on from there")
    petals = [i for i, label in enumerate(win.labels.labels) if label["part"] == "petal"]
    win._scrub_start(); win._scrub(6.0)
    QTest.qWait(900)
    expect(all(win.labels.placed[i]["alpha"] < 0.05 for i in petals), "its petals fallen, nothing is labelled Petal up there")
    win._scrub(8.9)
    win._scrub_end()
    win._step_life(3.0)
    expect(life.cycle == 1 and life.stage == L.SPROUT and layer.roots_grown and layer.grow_clock < 1.2,
           "round again: it sprouts from the roots that lived on", f"day {life.days:.2f}, roots {layer.roots_clock}")
    win._scrub_start(); win._scrub(1.2)
    picture("again")
    win._scrub_end()
    expect(life.quick, "let go before its bloom, it grows up quickly")
    wait_for(lambda: not life.quick, 15)
    expect(life.stage == L.BLOOM and life.cycle == 1, "... into bloom")

    win._scrub_start(); win._scrub(6.9); win._scrub_end()
    state = win.state()
    key(Qt.Key_G)
    QTest.qWait(200)
    expect(layer.life is None and not any(view.vital) and not any(layer.values["uVital"]) and not bar.active and layer.roots_grown,
           "Growth off: it is whole and in bloom, and stays so")
    key(Qt.Key_G)
    wait_for(lambda: layer.life is not None and not layer.life.quick, 5)
    expect(layer.life is not None and layer.life.stage == L.BLOOM, "on again, it lives on from its bloom")

    win._scrub_start(); win._scrub(7.0); win._scrub_end()
    win.toggle_play()
    QTest.qWait(200)
    expect(all(x.life is None for x in view.layers), "Flower Sim: no life cycle there")
    win.toggle_play()
    wait_for(lambda: win.change is None and not win.busy, 20)
    wait_for(lambda: view.current.life is not None, 5)
    expect(view.current.life is not None and view.vital[0] == 0.0, "back in the Garden it has a life again, unwithered")

    win.restore(state)
    win.request_scene("lily", 7)
    wait_for(lambda: win.change is None and not win.busy, 20)
    QTest.qWait(200)
    now = view.current.life
    expect(now is not None and state["life"] == [now.days, now.cycle, now.strain], "a restart brings the same plant back where it was",
           f"day {now.days:.2f}")

    # Growth off is the Garden's: Flower Sim's plants come in as seeds all the same, never whole first.
    if win.growth_on:
        win.toggle_growth()
    if win.play != "sim":
        win.toggle_play()
    settled = lambda: win.change is None and not win.busy   # noqa: E731

    def shown_whole(run):   # the new plant in full bloom before (or as) its run starts, in any frame?
        win.start_sim("growth", run)
        old, seen = view.current, []
        def done():
            new = view.incoming or (view.current if view.current is not old else None)
            if new is not None:
                seen.append(new.grown)
            return win.sim is not None and settled()
        wait_for(done, 30)
        return max(seen, default=99.0), len(seen)

    for run in (11, 12):
        most, frames = shown_whole(run)
        expect(most < 0.5 and frames > 0 and win.sim is not None and win.sim.stage() == "Seed",
               "Growth off in the Garden: Flower Sim's plant still starts as a seed", f"seed {run}, at most {most:.2f} s grown in {frames} looks")
    picture("sim_seed")
    win.start_sim("growth", 13)
    wait_for(lambda: view.incoming is not None, 20)
    caught = view.incoming is not None and win.change is not None
    win.toggle_play()
    wait_for(settled, 20)
    expect(caught and not win.growth_on and not view.current.whole and view.current.grown > 1000.0,
           "... and back in the Garden while it's on its way in, it is shown whole there")
    if win.play != "sim":
        win.toggle_play()
    wait_for(lambda: win.sim is not None and settled(), 30)
    win.toggle_play()
    QTest.qWait(200)
    expect(not view.current.whole and view.current.grown > 1000.0, "... and so is a plant its run had only begun to grow")
    win.close()
    print("ALL PASS" if ok else "SOME FAILED")
    return 0 if ok else 1


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--save", help="folder to save pictures in")
    sys.exit(main(parser.parse_args().save))
