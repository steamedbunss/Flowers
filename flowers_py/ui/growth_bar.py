"""The life bar at the bottom of the window: where the plant is in its life.

    Life  ──────┬──────┬────┬────●─────┬──────┬──────┬────  Age 4 of 9
           Seed  Growing Bud   Bloom   Fading   Withering  Rest

It shows the plant's life (geometry/lifecycle.py Life) from seed to rest, each
stage as long as its days, its name in the middle; the stage it is in always
says its name, the others where there is room. Dragging it (or clicking on it)
shows the plant at that moment, backward too; while the button is held it
stands still there, and on letting go it lives on (a plant not yet in full
bloom grows up quickly; after that the Garden's clock ages it). With the
keyboard (Tab to it): Left/Right move it by STEP days (Shift: a day), Home/End
to the start/end.

Greyed out, and not draggable, while Growth is off (the bouquet is shown
whole, in bloom) and while bouquets change.

Like the loader it is a small OpenGL widget composited on top
(WA_AlwaysStackOnTop): it changes every frame while the plant grows, and an
ordinary widget over the 3D view would make Qt re-upload the whole window's
widget layer each time.
"""
from qtpy.QtCore import QPointF, QRectF, Qt, Signal
from qtpy.QtGui import QColor, QFont, QFontMetricsF, QPainter, QPen
from qtpy.QtOpenGLWidgets import QOpenGLWidget

from geometry.lifecycle import KIND_TITLES, STAGES, STILL, stage_text, starts_of

HEIGHT = 46
TRACK_Y = 15            # the track's middle, from the top
KNOB = 6.5              # the knob's radius
SIDE_W = 46             # room for "Life" on the left
TIME_W = 78             # and the time on the right
STEP = 0.1              # days per arrow key
INK = QColor(245, 245, 245)
GLOW = QColor(255, 245, 219)   # the growing tips' glow (render/motion.py GROW_COLOR)
PINK = QColor("#f3b4c3")       # keyboard focus, like the buttons


class GrowthBar(QOpenGLWidget):
    scrub_started = Signal()
    scrubbed = Signal(float)    # the day dragged to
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
        self.kind, self.starts, self.end = "perennial", starts_of("perennial"), starts_of("perennial")[-1]
        self.value, self.stage, self.text, self.says = 0.0, 0, "", ""
        self.active = False       # can be dragged (Growth on, the plant growing or grown)
        self.dragging = False
        self.setFixedHeight(HEIGHT)
        self._announce()

    # -- state -----------------------------------------------------------------------

    def set_kind(self, kind):
        """The plant's kind of life (geometry/lifecycle.py KINDS): its stages' lengths."""
        if kind != self.kind:
            self.kind, self.starts = kind, starts_of(kind)
            self.end = self.starts[-1]
            self.update()

    def show_life(self, life, flower_type, still=False):
        """Where this plant is in its life; still: the clock is stopped.
        It repaints only when what it shows changes: its text, its stage or its knob (by a pixel); repainting
        this widget redraws the window's picture too."""
        value, stage, text = min(max(life.days, 0.0), self.end), life.stage, life.text()
        before = (self.text, self.stage, round(self._x(self.value)))
        self.value, self.stage, self.text = value, stage, text
        if self.active:
            says = (f"{STAGES[stage][1]}. {stage_text(flower_type, stage)} {STILL + ' ' if still else ''}"
                    f"({KIND_TITLES[self.kind]}. Drag to see it at any moment of its life.)")
            if says != self.says:
                self.says = says
                self.setToolTip(says)
        if (text, stage, round(self._x(value))) != before:
            self._announce()
            self.update()

    def set_active(self, active):
        if active != self.active:
            self.active = active
            if not active and self.dragging:
                self._stop()
            self.setCursor(Qt.PointingHandCursor if active else Qt.ArrowCursor)
            self.says = ""
            if not active:
                self.setToolTip("Its life, from seed to rest (turn Growth on to use it)")
            self._announce()
            self.update()

    def _announce(self):
        self.setAccessibleName(f"Life: {STAGES[self.stage][1]}, {self.text.lower()}"
                               + ("" if self.active else ", unavailable"))

    # -- geometry ----------------------------------------------------------------------

    def _track(self):
        """The track's left and right ends (x)."""
        return SIDE_W, max(SIDE_W + 10, self.width() - TIME_W)

    def _x(self, days):
        x0, x1 = self._track()
        return x0 + (x1 - x0) * days / self.end

    def _days(self, x):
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
        self.value = self._days(x)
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

        # "Life" and its age.
        p.setFont(self.font_text)
        p.setPen(color(INK, 0.8))
        p.drawText(QRectF(12, y - 9, SIDE_W - 12, 18), Qt.AlignLeft | Qt.AlignVCenter, "Life")
        p.setPen(color(INK, 0.7))
        p.drawText(QRectF(x1 + 10, y - 9, TIME_W - 14, 18), Qt.AlignLeft | Qt.AlignVCenter,
                   self.text)

        # The track: lived part bright, the rest faint.
        xv = self._x(self.value)
        p.setPen(QPen(color(INK, 0.22), 2, Qt.SolidLine, Qt.RoundCap))
        p.drawLine(QPointF(xv, y), QPointF(x1, y))
        p.setPen(QPen(color(GLOW, 0.85), 3, Qt.SolidLine, Qt.RoundCap))
        p.drawLine(QPointF(x0, y), QPointF(xv, y))

        # Stage marks, and their names: the stage it is in first, then the others where there is room.
        for start in self.starts[:-1]:
            x = self._x(start)
            p.setPen(QPen(color(INK, 0.75 if self.value >= start else 0.35), 1))
            p.drawLine(QPointF(x, y - 5), QPointF(x, y + 5))
        taken = []
        bold = QFont(self.font_small)
        bold.setWeight(QFont.DemiBold)
        for i in [self.stage] + [i for i in range(len(STAGES)) if i != self.stage]:
            now, name = i == self.stage, STAGES[i][1]
            font = bold if now else self.font_small
            w = QFontMetricsF(font).horizontalAdvance(name)
            left = self._x((self.starts[i] + self.starts[i + 1]) / 2) - w / 2
            if any(left - 3 < b and left + w + 3 > a for a, b in taken):
                continue
            taken.append((left - 3, left + w + 3))
            p.setFont(font)
            p.setPen(color(INK, 1.0 if now else 0.7 if self.value >= self.starts[i] else 0.45))
            p.drawText(QRectF(left, y + 7, w + 4, 20), Qt.AlignLeft | Qt.AlignVCenter | Qt.TextDontClip, name)

        # The knob.
        p.setPen(QPen(QColor(0, 0, 0, int(140 * fade)), 1.5))
        p.setBrush(color(INK, 1.0))
        r = KNOB + (1.0 if self.dragging else 0.0)
        p.drawEllipse(QPointF(xv, y), r, r)
        p.end()
