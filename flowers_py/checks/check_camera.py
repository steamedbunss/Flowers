"""Check the view controller against the web page's pointer formulas.

    python checks/check_camera.py
"""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from render.camera import DRAG, FOLLOW, ViewController  # noqa: E402

W, H = 800, 1000
failures = []


def check(name, ok, detail=""):
    print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail else ""))
    if not ok:
        failures.append(name)


def web_follow_step(state, t):
    """Literal transcription of the web page's frameLoop follow branch."""
    state["mx"] += (state["tx"] - state["mx"]) * 0.05
    state["my"] += (state["ty"] - state["my"]) * 0.05
    target_yaw = math.sin(t * 0.23) * 0.10 + state["mx"] * 0.28
    target_pitch = math.sin(t * 0.17 + 1) * 0.04 + state["my"] * 0.16
    state["yaw"] += (target_yaw - state["yaw"]) * 0.05
    state["pitch"] += (target_pitch - state["pitch"]) * 0.05


# 1. Follow mode tracks the web formulas frame by frame for a moving pointer.
c = ViewController()
web = {"mx": 0.0, "my": 0.0, "tx": 0.0, "ty": 0.0, "yaw": 0.0, "pitch": 0.0}
worst = 0.0
for frame in range(600):
    t = frame / 60
    if frame % 40 == 0:  # pointer jumps around the window
        x, y = (frame * 37) % W, (frame * 53) % H
        c.pointer_move(x, y, W, H)
        # web: pointerX = x/W*2-1, pointerY = 1-y/H*2; tx = pointerX, ty = -pointerY
        web["tx"], web["ty"] = x / W * 2 - 1, -(1 - y / H * 2)
    yaw, pitch = c.update(t)
    web_follow_step(web, t)
    worst = max(worst, abs(yaw - web["yaw"]), abs(pitch - web["pitch"]))
check("follow mode matches web formulas over 600 frames", worst < 1e-12, f"max diff {worst:.1e}")

# 2. Pointer at the right edge, bottom edge: view settles at yaw ~ +0.28, pitch ~ +0.16 (plus drift).
c = ViewController()
c.pointer_move(W, H, W, H)
for frame in range(2000):
    yaw, pitch = c.update(0.0)  # freeze drift at t = 0
check("follow settles at the corner target", abs(yaw - 0.28) < 1e-6 and abs(pitch - (0.16 + 0.04 * math.sin(1))) < 1e-6,
      f"yaw {yaw:.4f}, pitch {pitch:.4f}")

# 3. Clicking does nothing in follow mode.
c = ViewController()
check("no drag in follow mode", c.pointer_down(10, 10) is False and not c.dragging)

# 4. Drag mode: 100 px right and 50 px down turns 0.4 rad yaw and 0.2 rad pitch, no easing.
c = ViewController()
c.set_mode(DRAG)
c.pointer_down(300, 300)
c.pointer_move(350, 320, W, H)
c.pointer_move(400, 350, W, H)
c.pointer_up()
yaw, pitch = c.update(5.0)
check("drag turns 0.004 rad per pixel", abs(yaw - 0.4) < 1e-12 and abs(pitch - 0.2) < 1e-12, f"yaw {yaw}, pitch {pitch}")
c.pointer_move(900, 900, W, H)  # moving without the button held does nothing
check("no turning after release", c.update(6.0) == (yaw, pitch))

# 5. Pitch clamps at +-1.45; yaw goes all the way around.
c.pointer_down(0, 0)
c.pointer_move(5000, 5000, W, H)
yaw, pitch = c.update(0.0)
check("pitch clamps at 1.45", pitch == 1.45, f"pitch {pitch}")
check("yaw is unlimited (full 360)", yaw > 2 * math.pi, f"yaw {yaw:.2f}")

# 6. Back to follow: pointer forgotten, view eases back toward center from where it was.
c.set_mode(FOLLOW)
before = c.yaw
c.update(0.0)
check("switching to follow resets the pointer target", c.target_x == 0 and c.target_y == 0)
check("view eases (not snaps) back", 0 < c.yaw < before, f"{before:.2f} -> {c.yaw:.2f}")

print("ALL PASS" if not failures else f"{len(failures)} FAILED")
sys.exit(1 if failures else 0)
