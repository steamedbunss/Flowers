"""Flower Sim's "What's happening" card in the app's window (ui/story_card.py, ui/window.py).

    python checks/check_story_window.py [--save DIR]

It comes with the run, sits under the flower's name and clear of the dock, says what the story says, lights the
part it is about; in a narrow window it is one line that opens when clicked; Time has no clock in Flower Sim and
the Garden gets its own back; the roots' label says "at risk" until roots are lost.
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from qtpy.QtCore import QEvent, QPointF, Qt, QTimer  # noqa: E402
from qtpy.QtGui import QMouseEvent  # noqa: E402
from qtpy.QtWidgets import QApplication  # noqa: E402

from geometry.scene import build_scene  # noqa: E402
from geometry.sim import Sim, make_scenario  # noqa: E402
from ui.window import FlowerWindow  # noqa: E402

parser = argparse.ArgumentParser()
parser.add_argument("--save")
args = parser.parse_args()


def main():
    app = QApplication.instance() or QApplication(sys.argv)
    window = FlowerWindow(1300, 820)
    scenario = make_scenario("rescue", 1)
    window.show_scene(build_scene(scenario["flower"], scenario["flower_seed"]))
    window.flower_type, window.seed = scenario["flower"], scenario["flower_seed"]
    window.show()
    window.set_time("auto")
    results, seen = [], {"titles": [], "lit": False, "roots": set()}
    card, tree = window.menu.story, window.menu.tree

    def check(name, ok, detail=""):
        results.append(bool(ok))
        print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail else ""), flush=True)

    def save(name):
        if args.save:
            window.grab().save(os.path.join(args.save, name + ".png"))

    def times():
        return [it["key"] for g in tree.groups if g["key"] == "time" for it in g["items"]]

    def watch():
        if window.sim is None or window.story is None:
            return
        now = window.story.now
        if not seen["titles"] or seen["titles"][-1] != now["title"]:
            seen["titles"].append(now["title"])
        seen["lit"] = seen["lit"] or (window.highlight[1] > 0.9 and window.labels.open is None)
        for i, label in enumerate(window.labels.labels):
            if label["part"] == "roots" and window.sim.symptoms() and window.labels.card_of(i)[0] != label["title"]:
                seen["roots"].add((window.labels.card_of(i)[0], window.sim.harmed["too_wet"] >= 1.0))

    watcher = QTimer()
    watcher.timeout.connect(watch)
    watcher.start(50)

    def begin():
        check("no card in the Garden", not card.isVisible())
        check("the Garden's Time has its clock", "auto" in times() and "x2" in times())
        window.settings.setValue = lambda *a: None   # (the player's own settings stay as they are)
        window._setting = lambda key, default: key == "sim/help_seen"
        window.start_sim = lambda mode, seed=None: None
        window.set_play("sim")
        window.sim_waiting = scenario
        window.sim_mode = "rescue"

    def running():
        check("the run is on, its card too", window.sim is not None and card.isVisible(), str(card.message and card.message["title"]))
        check("it says what the story says", card.message is window.story.now and card.title.text() == window.story.now["title"])
        soil, dock = window.menu.soil.geometry(), window.menu.sim_panel.geometry()
        check("under the flower's name, clear of the dock", soil.bottom() < card.y() and card.geometry().bottom() < dock.y())
        whole = all(not w.text() or w.height() >= w.heightForWidth(w.width()) for w in (card.text, card.note))
        check("its words fit", whole and card.title.sizeHint().width() <= card.title.width())
        check("the labels keep clear of it", any(r[0] <= card.x() and r[3] >= card.geometry().bottom() for r in window.menu.avoid_rects()))
        check("Time in Flower Sim: only the times of day", times() == ["times", "dawn", "day", "dusk", "night"]
              and "Auto" not in tree.values["time"], tree.values["time"])
        check("what is saved is the Garden's Time", window.state()["time"] == "auto")
        if not window.labels_on:
            window.toggle_labels()

    def wet():
        save("story_wide")
        floor = window.menu.sim_panel.y() * window._scale()
        shown = [o for o in window.labels.placed if o["alpha"] > 0.01]
        check("the part labels stay above the dock", shown and all(o["y"] + o["h"] <= floor for o in shown), f"{len(shown)} labels")
        check("it lights the part it is about", seen["lit"])
        window.resize(600, 820)

    def narrow():
        check("narrow: one line", card.isVisible() and card.height() < 50 and not card.text.isVisible(), f"{card.height()} px")
        save("story_narrow")
        at = QPointF(40, 15)
        app.sendEvent(card, QMouseEvent(QEvent.MouseButtonPress, at, card.mapToGlobal(at), Qt.LeftButton, Qt.LeftButton, Qt.NoModifier))
        check("... that opens when clicked", card.height() > 60 and card.text.isVisible(), f"{card.height()} px")
        save("story_open")
        window.resize(1300, 820)

    def over():
        window.sim_speed = 4

    def ended():
        check("the run ends with its summary", window.sim.result and card.message["kind"] == "end", " > ".join(seen["titles"]))
        save("story_end")
        roots = seen["roots"]
        check("the roots are at risk until they rot", ("Roots at risk", False) in roots and ("Rotting roots", False) not in roots, str(roots))
        window.set_play("garden")

    def garden():
        check("back in the Garden: no card, its own Time again", not card.isVisible() and window.time_auto and "auto" in times())
        window.close()
        print("ALL PASS" if all(results) else "SOME FAILED", flush=True)
        app.exit(0 if all(results) else 1)

    wait = 0
    for ms, step in ((1500, begin), (2500, running), (14000, wet), (1200, narrow), (800, over), (16000, ended), (1200, garden)):
        wait += ms
        QTimer.singleShot(wait, step)
    return app.exec()


if __name__ == "__main__":
    sys.exit(main())
