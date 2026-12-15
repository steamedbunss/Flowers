"""The two interaction modes, ported from the web page's pointer code.

Follow cursor (default)
    The pointer position, mapped to -1..1 across the window, is a target that
    the view eases toward, on top of a slow idle drift. Every frame:
        mouse     += (pointer - mouse) * 0.05
        yaw_goal   = rest_yaw   + 0.10 sin(0.23 t)     + 0.28 mouse_x
        pitch_goal = rest_pitch + 0.04 sin(0.17 t + 1) + 0.16 mouse_y
        yaw       += (yaw_goal - yaw) * 0.05
        pitch     += (pitch_goal - pitch) * 0.05
    (mouse_y is positive toward the bottom of the window.) The resting turn
    is the box style's (geometry/frames.py VIEWS; zero without the box).

Drag 360
    Dragging turns the scene directly, with no easing or drift:
        yaw   += 0.004 * dx_pixels
        pitch  = clamp(pitch + 0.004 * dy_pixels, -1.45, 1.45)

The controller only does the math. The window code feeds it pointer events
in window pixels (origin top-left) and calls update(t) once per frame.
"""
import math

FOLLOW, DRAG = "follow", "drag"
MODES = (FOLLOW, DRAG)
LABELS = {
    FOLLOW: ("Mode: Follow cursor", "Move the cursor to tilt the flower"),
    DRAG: ("Mode: Drag 360", "Drag over the flower to rotate it in 360 degrees"),
}

EASE = 0.05            # fraction of the remaining distance covered per frame
DRAG_SPEED = 0.004     # radians per pixel
PITCH_LIMIT = 1.45     # radians, about 83 degrees


class ViewController:
    def __init__(self):
        self.mode = FOLLOW
        self.yaw = 0.0
        self.pitch = 0.0
        self.rest_yaw = self.rest_pitch = 0.0   # Follow cursor turns around this
        self.mouse_x = self.mouse_y = 0.0     # eased pointer position
        self.target_x = self.target_y = 0.0   # latest pointer position
        self.dragging = False
        self._drag_from = (0.0, 0.0)

    # -- mode ----------------------------------------------------------------

    def toggle_mode(self):
        self.set_mode(DRAG if self.mode == FOLLOW else FOLLOW)
        return self.mode

    def set_mode(self, mode):
        self.mode = mode
        self.dragging = False
        if mode == FOLLOW:
            # Like the web page: forget the pointer, so the view eases back to center.
            self.target_x = self.target_y = 0.0

    def set_rest(self, yaw, pitch, snap=False):
        """The resting turn Follow cursor eases toward; snap: be there at once."""
        self.rest_yaw, self.rest_pitch = float(yaw), float(pitch)
        if snap:
            self.yaw, self.pitch = self.rest_yaw, self.rest_pitch

    @property
    def label(self):
        return LABELS[self.mode][0]

    @property
    def description(self):
        return LABELS[self.mode][1]

    # -- pointer events (window pixels, origin top-left) -------------------------

    def pointer_move(self, x, y, width, height):
        if self.mode == FOLLOW:
            self.target_x = x / width * 2 - 1
            self.target_y = y / height * 2 - 1
        elif self.dragging:
            fx, fy = self._drag_from
            self.yaw += (x - fx) * DRAG_SPEED
            self.pitch = min(PITCH_LIMIT, max(-PITCH_LIMIT, self.pitch + (y - fy) * DRAG_SPEED))
            self._drag_from = (x, y)

    def pointer_down(self, x, y):
        """Start a drag (only in Drag 360 mode). Returns True if a drag started."""
        if self.mode != DRAG:
            return False
        self.dragging = True
        self._drag_from = (x, y)
        return True

    def pointer_up(self):
        self.dragging = False

    # -- per frame ---------------------------------------------------------------

    def update(self, t):
        """Advance one frame at animation time t; returns (yaw, pitch)."""
        if self.mode == FOLLOW:
            self.mouse_x += (self.target_x - self.mouse_x) * EASE
            self.mouse_y += (self.target_y - self.mouse_y) * EASE
            yaw_goal = self.rest_yaw + math.sin(t * 0.23) * 0.10 + self.mouse_x * 0.28
            pitch_goal = self.rest_pitch + math.sin(t * 0.17 + 1) * 0.04 + self.mouse_y * 0.16
            self.yaw += (yaw_goal - self.yaw) * EASE
            self.pitch += (pitch_goal - self.pitch) * EASE
        return self.yaw, self.pitch
