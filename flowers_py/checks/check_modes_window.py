"""Drive a live app window with simulated Qt mouse/key events and check both modes.

    python checks/check_modes_window.py [--save DIR]

Stages: Follow cursor (pointer to a corner, view tilts), M key, a drag in
Drag 360 (view turns; animation keeps running during the drag; cursors),
wheel (ignored), M again (eases back).
"""
import argparse
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from qtpy.QtCore import QEvent, QPoint, QPointF, Qt, QTimer  # noqa: E402
from qtpy.QtGui import QKeyEvent, QMouseEvent, QWheelEvent  # noqa: E402
from qtpy.QtWidgets import QApplication  # noqa: E402

from geometry.scene import build_scene  # noqa: E402
from render.camera import DRAG, FOLLOW  # noqa: E402
from ui.window import FlowerWindow  # noqa: E402

parser = argparse.ArgumentParser()
parser.add_argument("--save")
args = parser.parse_args()

app = QApplication.instance() or QApplication(sys.argv)
window = FlowerWindow(600, 750)
window.show_scene(build_scene("tulip", 3))
window.show()
widget = window.plotter
results, shots, state = [], [], {}


def check(name, ok, detail=""):
    results.append(ok)
    print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail else ""), flush=True)


def mouse(kind, x, y, button=Qt.NoButton, buttons=Qt.NoButton):
    local = QPointF(x, y)
    event = QMouseEvent(kind, local, QPointF(widget.mapToGlobal(QPoint(int(x), int(y)))), button, buttons, Qt.NoModifier)
    QApplication.sendEvent(widget, event)


def key(k):
    QApplication.sendEvent(window, QKeyEvent(QEvent.KeyPress, k, Qt.NoModifier))


def snap(name):
    shots.append((name, widget.screenshot(return_img=True)))


c = window.controller
steps = []  # (delay ms after previous step, action)


def at(ms, fn):
    steps.append((ms, fn))


# 1. Follow mode: pointer to the bottom-right corner; after 3 s the view has tilted toward it.
at(500, lambda: snap("follow, centered"))
at(10, lambda: mouse(QEvent.MouseMove, widget.width() - 1, widget.height() - 1))
at(3000, lambda: (snap("follow, pointer bottom-right"),
                  check("follow: view tilts toward the pointer", c.yaw > 0.15 and c.pitch > 0.08,
                        f"yaw {c.yaw:.3f}, pitch {c.pitch:.3f}"),
                  check("follow: arrow cursor", widget.cursor().shape() == Qt.ArrowCursor)))

# 2. M switches to Drag 360.
at(10, lambda: (key(Qt.Key_M), check("M switches to Drag 360", c.mode == DRAG),
                check("drag mode: open-hand cursor", widget.cursor().shape() == Qt.OpenHandCursor),
                state.update(yaw0=c.yaw, pitch0=c.pitch)))

# 3. Drag 250 px right and 100 px down in 10 steps, ~50 ms apart; the animation must keep running.
at(50, lambda: (mouse(QEvent.MouseButtonPress, 150, 300, Qt.LeftButton, Qt.LeftButton),
                state.update(frames0=window.frames, t0=window.clock.t),
                check("drag: closed-hand cursor while held", widget.cursor().shape() == Qt.ClosedHandCursor)))
for i in range(1, 11):
    at(50, lambda i=i: mouse(QEvent.MouseMove, 150 + 25 * i, 300 + 10 * i, Qt.NoButton, Qt.LeftButton))
at(50, lambda: (mouse(QEvent.MouseButtonRelease, 400, 400, Qt.LeftButton, Qt.NoButton),
                check("animation keeps running during the drag",
                      window.frames - state["frames0"] >= 20 and window.clock.t > state["t0"],
                      f"{window.frames - state['frames0']} frames in ~0.55 s"),
                check("drag turns 0.004 rad per pixel",
                      math.isclose(c.yaw - state["yaw0"], 1.0, abs_tol=1e-9) and
                      math.isclose(c.pitch - state["pitch0"], 0.4, abs_tol=1e-9),
                      f"yaw +{c.yaw - state['yaw0']:.3f}, pitch +{c.pitch - state['pitch0']:.3f}"),
                check("open-hand cursor after release", widget.cursor().shape() == Qt.OpenHandCursor)))
at(100, lambda: (mouse(QEvent.MouseMove, 20, 20), state.update(yaw1=c.yaw)))
at(200, lambda: (snap("drag 250 px right, 100 down"),
                 check("moving without the button does not turn", c.yaw == state["yaw1"])))

# 4. The wheel does nothing (no zoom), camera untouched.
at(10, lambda: state.update(cam=tuple(widget.camera.position)))
at(10, lambda: QApplication.sendEvent(widget, QWheelEvent(QPointF(300, 300), QPointF(300, 300), QPoint(0, 0),
                                                          QPoint(0, 120), Qt.NoButton, Qt.NoModifier,
                                                          Qt.NoScrollPhase, False)))
at(200, lambda: check("wheel does not zoom", tuple(widget.camera.position) == state["cam"]))

# 5. M back to Follow: the view eases back (not a jump).
at(10, lambda: (key(Qt.Key_M), state.update(yaw2=c.yaw)))
at(300, lambda: check("back to Follow eases the view back", c.mode == FOLLOW and 0 < c.yaw < state["yaw2"] and
                      c.yaw > 0.3, f"yaw {state['yaw2']:.2f} -> {c.yaw:.2f}"))


def run(index=0):
    if index >= len(steps):
        finish()
        return
    delay, fn = steps[index]
    QTimer.singleShot(delay, lambda: (fn(), run(index + 1)))


def finish():
    if args.save:
        from PIL import Image
        row = np.hstack([np.asarray(Image.fromarray(img).resize((300, 375))) for _, img in shots])
        Image.fromarray(row).save(os.path.join(args.save, "modes_window.png"))
    print("ALL PASS" if all(results) else f"{results.count(False)} FAILED", flush=True)
    window.close()
    app.exit(0 if all(results) else 1)


QTimer.singleShot(0, run)
sys.exit(app.exec())
