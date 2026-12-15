"""The growth slider at the bottom of the window: where the plant is in its growth.

    Growth  ──●─────┬──────┬───────────┬──────────────  3.2 / 7.8 s
                  Roots  Stem   Leaves      Flower

It shows the plant's growth clock (render/viewer.py SceneLayer.grow_clock)
from just planted to fully grown, with a mark where each stage starts
(geometry/growth.py stages). Dragging it (or clicking on it) moves the
growth to that moment, backward too; while the button is held the plant
stands still there, and on letting go it carries on growing from there (or
stays, if Space has paused it). With the keyboard (Tab to it): Left/Right
move it by STEP seconds (Shift: 1 s), Home/End to the start/end.

Greyed out, and not draggable, while Growth is off (the bouquet is shown
whole) and while bouquets change.

Like the loader it is a small OpenGL widget composited on top
(WA_AlwaysStackOnTop): it changes every frame while the plant grows, and an
ordinary widget over the 3D view would make Qt re-upload the whole window's
widget layer each time.
"""
from qtpy.QtCore import QPointF, QRectF, Qt, Signal
from qtpy.QtGui import QColor, QFont, QFontMetricsF, QPainter, QPen
from qtpy.QtOpenGLWidgets import QOpenGLWidget

HEIGHT = 46
TRACK_Y = 15            # the track's middle, from the top
KNOB = 6.5              # the knob's radius
SIDE_W = 56             # room for "Growth" on the left
TIME_W = 78             # and the time on the right
STEP = 0.25             # seconds per arrow key
INK = QColor(245, 245, 245)
GLOW = QColor(255, 245, 219)   # the growing tips' glow (render/motion.py GROW_COLOR)
PINK = QColor("#f3b4c3")       # keyboard focus, like the buttons


class GrowthBar(QOpenGLWidget):
    scrub_started = Signal()
    scrubbed = Signal(float)    # the growth clock dragged to (seconds)
    scrub_ended = Signal()

    def __init__(self, parent):
        super().__init__(parent)
        self.setAttribute(Qt.WA_AlwaysStackOnTop)
        self.setFocusPolicy(Qt.TabFocus)      # keyboard focus ring only, like the buttons
        self.setCursor(Qt.PointingHandCursor)
        self.setMouseTracking(True)
        self.font_small = QFont(self.font())
        self.font_small.setPixelSize(11)
        self.font_text = QFont(self.font())
        self.font_text.setPixelSize(12)
        self.stages, self.end = [], 1.0
        self.value = 0.0
        self.active = False       # can be dragged (Growth on, the plant growing or grown)
        self.dragging = False
        self.setFixedHeight(HEIGHT)
        self._announce()

    # -- state -----------------------------------------------------------------------

    def set_stages(self, growth):
        """The bouquet's stages and end (geometry/growth.py stages)."""
        self.stages = [(str(name), float(t)) for name, t in growth.get("stages", [])]
        self.end = max(float(growth.get("end", 1.0)), 0.1)
        self.update()

    def set_value(self, seconds):
        """The growth clock now (seconds; None: not started). It repaints only
        when what it shows changes: its text (tenths of a second) or its knob
        (by a pixel); repainting this widget redraws the window's picture too."""
        value = min(max(0.0 if seconds is None else float(seconds), 0.0), self.end)
        before = (f"{self.value:.1f}", round(self._x(self.value)))
        self.value = value
        if (f"{value:.1f}", round(self._x(value))) != before:
            self._announce()
            self.update()

    def set_active(self, active):
        if active != self.active:
            self.active = active
            if not active and self.dragging:
                self._stop()
            self.setCursor(Qt.PointingHandCursor if active else Qt.ArrowCursor)
            self.setToolTip("Drag to see the plant at any moment of its growth" if active
                            else "Growth (turn Growth on to use it)")
            self._announce()
            self.update()

    def _announce(self):
        self.setAccessibleName(f"Growth: {self.value:.1f} of {self.end:.1f} seconds"
                               + ("" if self.active else ", unavailable"))

    # -- geometry ----------------------------------------------------------------------

    def _track(self):
        """The track's left and right ends (x)."""
        return SIDE_W, max(SIDE_W + 10, self.width() - TIME_W)

    def _x(self, seconds):
        x0, x1 = self._track()
        return x0 + (x1 - x0) * seconds / self.end

    def _seconds(self, x):
        x0, x1 = self._track()
        return min(max((x - x0) / max(x1 - x0, 1) * self.end, 0.0), self.end)

    # -- mouse and keys ------------------------------------------------------------------

    def mousePressEvent(self, event):
        if event.button() == Qt.LeftButton and self.active:
            self.dragging = True
            self.setCursor(Qt.SizeHorCursor)
            self.scrub_started.emit()
            self._drag_to(event.position().x())
        event.accept()

    def mouseMoveEvent(self, event):
        if self.dragging:
            self._drag_to(event.position().x())
        event.ignore()  # the window still sees it (Follow cursor keeps tracking)

    def mouseReleaseEvent(self, event):
        if event.button() == Qt.LeftButton and self.dragging:
            self._stop()
        event.accept()

    def _stop(self):
        self.dragging = False
        self.setCursor(Qt.PointingHandCursor if self.active else Qt.ArrowCursor)
        self.scrub_ended.emit()

    def _drag_to(self, x):
        self.value = self._seconds(x)
        self.scrubbed.emit(self.value)
        self._announce()
        self.update()

    def keyPressEvent(self, event):
        key = event.key()
        if not self.active or key not in (Qt.Key_Left, Qt.Key_Right, Qt.Key_Home, Qt.Key_End):
            super().keyPressEvent(event)
            return
        step = 1.0 if event.modifiers() & Qt.ShiftModifier else STEP
        target = {Qt.Key_Left: self.value - step, Qt.Key_Right: self.value + step,
                  Qt.Key_Home: 0.0, Qt.Key_End: self.end}[key]
        self.scrub_started.emit()
        self.value = min(max(target, 0.0), self.end)
        self.scrubbed.emit(self.value)
        self.scrub_ended.emit()
        self._announce()
        self.update()

    def focusInEvent(self, event):
        super().focusInEvent(event)
        self.update()

    def focusOutEvent(self, event):
        super().focusOutEvent(event)
        self.update()

    # -- painting ------------------------------------------------------------------------

    def paintGL(self):
        gl = self.context().functions()
        gl.glClearColor(0.0, 0.0, 0.0, 0.0)
        gl.glClear(0x4000)  # GL_COLOR_BUFFER_BIT
        p = QPainter(self)
        p.setRenderHint(QPainter.Antialiasing)
        fade = 1.0 if self.active else 0.4

        def color(c, alpha):
            c = QColor(c)
            c.setAlphaF(max(0.0, min(1.0, alpha * fade)))
            return c

        x0, x1 = self._track()
        y = TRACK_Y
        # A soft dark band behind it, so it reads over the soil and flowers.
        p.setPen(Qt.NoPen)
        p.setBrush(QColor(0, 0, 0, 115))
        p.drawRoundedRect(QRectF(0, 0, self.width(), self.height()), 12, 12)
        if self.hasFocus():
            p.setPen(QPen(PINK, 1))
            p.setBrush(Qt.NoBrush)
            p.drawRoundedRect(QRectF(0.5, 0.5, self.width() - 1, self.height() - 1), 12, 12)

        # "Growth" and the time.
        p.setFont(self.font_text)
        p.setPen(color(INK, 0.8))
        p.drawText(QRectF(12, y - 9, SIDE_W - 12, 18), Qt.AlignLeft | Qt.AlignVCenter, "Growth")
        p.setPen(color(INK, 0.7))
        p.drawText(QRectF(x1 + 10, y - 9, TIME_W - 14, 18), Qt.AlignLeft | Qt.AlignVCenter,
                   f"{self.value:.1f} / {self.end:.1f} s")

        # The track: grown part bright, the rest faint.
        xv = self._x(self.value)
        p.setPen(QPen(color(INK, 0.22), 2, Qt.SolidLine, Qt.RoundCap))
        p.drawLine(QPointF(xv, y), QPointF(x1, y))
        p.setPen(QPen(color(GLOW, 0.85), 3, Qt.SolidLine, Qt.RoundCap))
        p.drawLine(QPointF(x0, y), QPointF(xv, y))

        # Stage marks and names (a name that would run into the one before is left out).
        p.setFont(self.font_small)
        metrics = QFontMetricsF(self.font_small)
        last_right = -1e9
        for name, start in self.stages:
            x = self._x(start)
            reached = self.value >= start
            p.setPen(QPen(color(INK, 0.75 if reached else 0.35), 1))
            p.drawLine(QPointF(x, y - 5), QPointF(x, y + 5))
            w = metrics.horizontalAdvance(name)
            left = min(max(x - w / 2, 2), self.width() - w - 2)
            if left > last_right + 6:
                p.setPen(color(INK, 0.85 if reached else 0.45))
                p.drawText(QRectF(left, y + 7, w + 4, 20), Qt.AlignLeft | Qt.AlignVCenter | Qt.TextDontClip, name)
                last_right = left + w

        # The knob.
        p.setPen(QPen(QColor(0, 0, 0, int(140 * fade)), 1.5))
        p.setBrush(color(INK, 1.0))
        r = KNOB + (1.0 if self.dragging else 0.0)
        p.drawEllipse(QPointF(xv, y), r, r)
        p.end()
