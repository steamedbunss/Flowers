"""The page's "lattice" loader shown left of the flower name.

    [3x3 dots] Fading 0.7s        while a bouquet is made and faded in
    [check]    Done in 1.9s       green check, hidden after 1.8 s
    [cross]    Failed after 0.4s  red cross, hidden after 1.8 s

The dots are 6 px with 2 px gaps. While working, the eight outer dots pulse
in turn around the ring (keyframes 0%, 18%-42% on, 62% off, every 864 ms,
each 108 ms after the previous one, eased with cubic-bezier(.77,0,.175,1));
the center dot stays dim. On done/error the pulsing dots cross-fade
(200 ms) to the mark.
"""
import time

from qtpy.QtCore import QRectF, Qt, QTimer
from qtpy.QtGui import QColor, QFont, QFontMetricsF, QPainter
from qtpy.QtOpenGLWidgets import QOpenGLWidget

WORKING, DONE, ERROR = "working", "done", "error"
INK = QColor("#f5f5f5")
GREEN, RED = QColor("#22c55e"), QColor("#ef4444")
IDLE, HOLE = 0.15, 0.07
CELL, GAP = 6, 2
GRID = 3 * CELL + 2 * GAP
SPACING = 8.75
PERIOD = 0.864
DELAYS = [0.0, 0.108, 0.216, 0.756, None, 0.324, 0.648, 0.540, 0.432]  # None: the center hole
DONE_CELLS = {2, 3, 5, 7}
ERROR_CELLS = {0, 2, 4, 6, 8}
CROSSFADE = 0.2
HIDE_AFTER = 1.8


def cubic_bezier(x1, y1, x2, y2):
    """CSS cubic-bezier timing function: progress in [0, 1] -> eased value."""
    def sample(a, b, t):
        return 3 * a * (1 - t) ** 2 * t + 3 * b * (1 - t) * t * t + t ** 3

    def ease(x):
        lo, hi = 0.0, 1.0
        for _ in range(30):  # solve sample(x1, x2, t) = x by bisection
            mid = (lo + hi) / 2
            if sample(x1, x2, mid) < x:
                lo = mid
            else:
                hi = mid
        return sample(y1, y2, (lo + hi) / 2)
    return ease


EASE = cubic_bezier(0.77, 0.0, 0.175, 1.0)
EASE_200 = cubic_bezier(0.25, 0.1, 0.25, 1.0)  # CSS "ease"
KEYFRAMES = [(0.0, IDLE), (0.18, 1.0), (0.42, 1.0), (0.62, IDLE), (1.0, IDLE)]


def pulse(t):
    """Opacity of a pulsing dot t seconds into its animation."""
    if t < 0:  # before its delay: the first keyframe
        return IDLE
    x = (t % PERIOD) / PERIOD
    for (x0, v0), (x1, v1) in zip(KEYFRAMES, KEYFRAMES[1:]):
        if x <= x1:
            return v0 + (v1 - v0) * EASE((x - x0) / (x1 - x0))
    return IDLE


class Loader(QOpenGLWidget):
    """Paints the loader; set_state() drives it. `on_resize` is called when its width changes.

    It animates on its own timer, unless the owner calls step() every frame
    (the app window does, so there is only one timer driving repaints).

    It is a small OpenGL widget composited on top (WA_AlwaysStackOnTop), not
    an ordinary widget: over the 3D view, any ordinary widget that changes
    makes Qt re-upload the whole window's widget layer, which in a large
    window costs every other frame. This one changes every frame."""

    def __init__(self, parent, on_resize=None):
        super().__init__(parent)
        self.setAttribute(Qt.WA_TransparentForMouseEvents)
        self.setAttribute(Qt.WA_AlwaysStackOnTop)
        self.on_resize = on_resize
        self.label_font = QFont(self.font())
        self.label_font.setPixelSize(14)
        self.timer_font = QFont("Consolas")
        self.timer_font.setStyleHint(QFont.Monospace)
        self.timer_font.setPixelSize(12)
        self.state = WORKING
        self.external_clock = False  # True: the owner calls step() each frame
        self.started = self.finished = self.shown_at = self.state_changed = 0.0
        self.mark_level = 0.0  # 0 = pulsing dots, 1 = mark (cross-faded over 200 ms)
        self._dirty = False    # a paint still owed (see _step)
        self.tick = QTimer(self)
        self.tick.setTimerType(Qt.PreciseTimer)
        self.tick.timeout.connect(self._step)
        self.hide_timer = QTimer(self)
        self.hide_timer.setSingleShot(True)
        self.hide_timer.timeout.connect(self._hide)
        self.hide()

    # -- state ---------------------------------------------------------------------

    def set_state(self, state):
        now = time.perf_counter()
        self.hide_timer.stop()
        if self.isHidden():
            self.shown_at = now  # CSS animations restart when an element is shown
            self.mark_level = 0.0 if state == WORKING else 1.0
        self.state, self.state_changed = state, now
        if state == WORKING:
            self.started = now
        else:
            self.finished = now
            self.hide_timer.start(int(HIDE_AFTER * 1000))
        self.setAccessibleName(self.announcement())
        self._dirty = True
        self.show()
        if not self.external_clock:
            self.tick.start(16)
        self._fit()
        self.update()

    def step(self):
        """Advance the animation one frame (when the owner drives it)."""
        if not self.isHidden():
            self._step()

    def label(self):
        return {WORKING: "Fading", DONE: "Done in", ERROR: "Failed after"}[self.state]

    def seconds(self, now=None):
        now = time.perf_counter() if now is None else now
        if self.state == WORKING:  # the page updates the timer every 100 ms
            return f"{int((now - self.started) * 10) / 10:.1f}s"
        return f"{max(0.0, self.finished - self.started):.1f}s"

    def announcement(self):
        if self.state == WORKING:
            return "Fading, in progress"
        return f"{self.label()} {self.seconds()[:-1]} seconds"

    def _hide(self):
        self.tick.stop()
        self.hide()
        self.setAccessibleName("")
        if self.on_resize:
            self.on_resize()

    def _step(self):
        target = 0.0 if self.state == WORKING else 1.0
        elapsed = time.perf_counter() - self.state_changed
        if self.mark_level == target and self.state != WORKING and not self._dirty:
            return   # "Done in ..." standing still: nothing to repaint (each repaint redraws the window's picture)
        self._dirty = False
        if self.mark_level != target:
            k = EASE_200(min(1.0, elapsed / CROSSFADE))
            self.mark_level = k if target else 1.0 - k
            if elapsed >= CROSSFADE:
                self.mark_level = target
                self._dirty = True   # one more paint at the end of the cross-fade
        self._fit()
        self.update()

    # -- size and painting ----------------------------------------------------------

    def _widths(self):
        label_w = QFontMetricsF(self.label_font).horizontalAdvance(self.label())
        timer_w = QFontMetricsF(self.timer_font).horizontalAdvance(self.seconds())
        return label_w, timer_w

    def _fit(self):
        label_w, timer_w = self._widths()
        width = int(GRID + SPACING + label_w + SPACING + timer_w + 2)
        height = max(GRID, 18)
        if (width, height) != (self.width(), self.height()):
            self.resize(width, height)
            if self.on_resize:
                self.on_resize()

    def paintGL(self):
        now = time.perf_counter()
        gl = self.context().functions()
        gl.glClearColor(0.0, 0.0, 0.0, 0.0)  # see-through around the dots and text
        gl.glClear(0x4000)  # GL_COLOR_BUFFER_BIT
        p = QPainter(self)
        p.setRenderHint(QPainter.Antialiasing)
        p.setPen(Qt.NoPen)
        y0 = (self.height() - GRID) / 2
        run_level = 1.0 - self.mark_level
        for i in range(9):
            x, y = (i % 3) * (CELL + GAP), y0 + (i // 3) * (CELL + GAP)
            rect = QRectF(x, y, CELL, CELL)
            # pulsing layer
            delay = DELAYS[i]
            a_run = HOLE if delay is None else pulse(now - self.shown_at - delay)
            # mark layer
            if self.state == DONE and i in DONE_CELLS:
                color, a_mark = GREEN, 1.0
            elif self.state == ERROR and i in ERROR_CELLS:
                color, a_mark = RED, 1.0
            else:
                color, a_mark = INK, IDLE
            for c, a in ((INK, a_run * run_level), (color, a_mark * self.mark_level)):
                if a > 0.001:
                    fill = QColor(c)
                    fill.setAlphaF(min(1.0, a))
                    p.setBrush(fill)
                    p.drawEllipse(rect)

        label_w, timer_w = self._widths()
        x = GRID + SPACING
        texts = [(self.label_font, x, label_w, self.label(), 1.0),
                 (self.timer_font, x + label_w + SPACING, timer_w, self.seconds(now), 0.6)]
        h = self.height()
        for font, tx, tw, text, alpha in texts:
            p.setFont(font)
            # The page's text-shadow (0 2px 12px black), approximated by a few soft offsets.
            for dx, dy, a in ((0, 2, 0.35), (0, 3, 0.25), (1, 2, 0.2), (-1, 2, 0.2)):
                p.setPen(QColor(0, 0, 0, int(255 * a * alpha)))
                p.drawText(QRectF(tx + dx, dy, tw + 2, h), Qt.AlignLeft | Qt.AlignVCenter, text)
            color = QColor(INK)
            color.setAlphaF(alpha)
            p.setPen(color)
            p.drawText(QRectF(tx, 0, tw + 2, h), Qt.AlignLeft | Qt.AlignVCenter, text)
        p.end()
