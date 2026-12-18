"""The Conditions panel at the bottom left: the soil's water, the temperature, its food and the wind.

    Day 2 · 14:20 · Rain, then Clear in 2 h      (only while the clock runs: geometry/clock.py)
    Soil: moist · 18 °C · Happy
    Water        ──────[████████]──●───────   50 %
    Temperature  ───[██████████]●──────────   18 °C
    Food         ─────[███████●███]────────   50
    Wind         ●──────────────────────────   0 %

The food (the soil's nutrients, 0..100) drifts toward the soil's own level and
rain washes it out; dragging it is like feeding (or flushing) the soil.

The wind follows the weather until you drag it; then it stays where you left
it until you choose another weather (ui/window.py).

Each slider shades the flower's comfortable range in green (geometry/
conditions.py Needs). The weather moves the values (geometry/conditions.py
Conditions.step); dragging a knob (or clicking on a track) sets its value at
once and holds it there while the button is down; the weather goes on from
there. With the keyboard (Tab to it): Up/Down pick the slider, Left/Right
move it (Shift: 10 times as far), Home/End to its ends.

The status line says how the soil is, the temperature, and how the plant
takes them: "Happy" in green, or what troubles it ("Too wet and too hot")
in pink.

Like the growth slider it is a small OpenGL widget composited on top
(WA_AlwaysStackOnTop), repainted only when what it shows changes.
"""
from qtpy.QtCore import QPointF, QRectF, Qt, Signal
from qtpy.QtGui import QColor, QFont, QPainter, QPen
from qtpy.QtOpenGLWidgets import QOpenGLWidget

from geometry.conditions import NUTRIENTS_MAX, NUTRIENTS_MIN, TEMP_MAX, TEMP_MIN, WATER_MAX, WATER_MIN

WIDTH, HEIGHT = 330, 130
LABEL_W = 84            # "Temperature"
VALUE_W = 50            # "100 %", "-10 °C"
ROWS = (48, 70, 92, 114)   # the sliders' track middles, from the top
CLOCK_LINE = 18            # the clock's line above the status (when it runs), and how much taller the panel is
KNOB = 6.0
INK = QColor(245, 245, 245)
GREEN = QColor(120, 205, 130)
HAPPY = QColor("#9fd89f")
PINK = QColor("#f3b4c3")
SLIDERS = (("water", "Water", WATER_MIN, WATER_MAX, "%", 1.0),
           ("temp", "Temperature", TEMP_MIN, TEMP_MAX, "°C", 1.0),
           ("food", "Food", NUTRIENTS_MIN, NUTRIENTS_MAX, "", 1.0),
           ("wind", "Wind", 0.0, 100.0, "%", 1.0))
NAMES = tuple(s[0] for s in SLIDERS)


class ConditionsPanel(QOpenGLWidget):
    water_changed = Signal(float)
    temp_changed = Signal(float)
    food_changed = Signal(float)
    wind_changed = Signal(float)   # 0..100 %

    def __init__(self, parent):
        super().__init__(parent)
        self.setAttribute(Qt.WA_AlwaysStackOnTop)
        self.setFocusPolicy(Qt.TabFocus)
        self.setCursor(Qt.PointingHandCursor)
        self.setMouseTracking(True)
        self.setFixedSize(WIDTH, HEIGHT)
        self.font_text = QFont(self.font())
        self.font_text.setPixelSize(12)
        self.values = {"water": 50.0, "temp": 18.0, "food": 50.0, "wind": 0.0}
        self.ranges = {"water": (30.0, 65.0), "temp": (10.0, 24.0), "food": (30.0, 70.0), "wind": None}   # (None: no green band)
        self.status, self.happy = "", True
        self.clock = ""          # the clock's readout ("" none)
        self.dragging = None     # which slider is held
        self.chosen = "water"    # which one the arrow keys move
        self._shown = None
        self._announce()

    # -- state -----------------------------------------------------------------------

    def set_state(self, water, temp, water_range, temp_range, status, happy, wind=0.0, wind_range=None,
                  food=50.0, food_range=(30.0, 70.0)):
        """What it shows (every frame; wind 0..100 %, food 0..100). It repaints only when that changes:
        the values as written, the knobs by a pixel, the ranges, the status."""
        for name, value in (("water", water), ("temp", temp), ("food", food), ("wind", wind)):
            if self.dragging != name:
                self.values[name] = float(value)
        self.ranges = {"water": tuple(water_range), "temp": tuple(temp_range), "food": tuple(food_range),
                       "wind": tuple(wind_range) if wind_range is not None else None}
        self.status, self.happy = status, happy
        shown = (tuple(round(self.values[n]) for n in NAMES), tuple(round(self._x(n, self.values[n])) for n in NAMES),
                 tuple(self.ranges[n] for n in NAMES), status, happy)
        if shown != self._shown:
            self._shown = shown
            self._announce()
            self.update()

    @property
    def rows(self):
        top = CLOCK_LINE if self.clock else 0
        return tuple(r + top for r in ROWS)

    def set_clock(self, text):
        """The clock's readout (geometry/clock.py GameClock.text), or "" for none. True if the panel's height changed."""
        if text == self.clock:
            return False
        grew = bool(text) != bool(self.clock)
        self.clock = text
        if grew:
            self.setFixedSize(WIDTH if self.width() == WIDTH else self.width(), HEIGHT + (CLOCK_LINE if text else 0))
        self._announce()
        self.update()
        return grew

    def _announce(self):
        clock = f"{self.clock}. " if self.clock else ""
        self.setAccessibleName(f"Conditions. {clock}{self.status}. Water {self.values['water']:.0f} percent, "
                               f"temperature {self.values['temp']:.0f} degrees, food {self.values['food']:.0f}, wind {self.values['wind']:.0f} percent. "
                               "Up and down pick, left and right move.")

    # -- geometry ----------------------------------------------------------------------

    def _track(self):
        return 12 + LABEL_W, self.width() - VALUE_W - 8

    def _spec(self, name):
        return next(s for s in SLIDERS if s[0] == name)

    def _x(self, name, value):
        _, _, low, high, _, _ = self._spec(name)
        x0, x1 = self._track()
        return x0 + (x1 - x0) * (min(max(value, low), high) - low) / (high - low)

    def _value(self, name, x):
        _, _, low, high, _, _ = self._spec(name)
        x0, x1 = self._track()
        return low + (high - low) * min(max((x - x0) / max(x1 - x0, 1), 0.0), 1.0)

    def _row_at(self, y):
        return min(zip(NAMES, self.rows), key=lambda nr: abs(nr[1] - y))[0]

    # -- mouse and keys ------------------------------------------------------------------

    def mousePressEvent(self, event):
        if event.button() == Qt.LeftButton and event.position().y() > self.rows[0] - 14:
            self.dragging = self.chosen = self._row_at(event.position().y())
            self.setCursor(Qt.SizeHorCursor)
            self._drag_to(event.position().x())
        event.accept()

    def mouseMoveEvent(self, event):
        if self.dragging:
            self._drag_to(event.position().x())
        event.ignore()   # the window still sees it (Follow cursor keeps tracking)

    def mouseReleaseEvent(self, event):
        if event.button() == Qt.LeftButton and self.dragging:
            self.dragging = None
            self.setCursor(Qt.PointingHandCursor)
            self.update()
        event.accept()

    def _set(self, name, value):
        _, _, low, high, _, _ = self._spec(name)
        self.values[name] = min(max(value, low), high)
        {"water": self.water_changed, "temp": self.temp_changed, "food": self.food_changed,
         "wind": self.wind_changed}[name].emit(self.values[name])
        self._shown = None
        self._announce()
        self.update()

    def _drag_to(self, x):
        self._set(self.dragging, self._value(self.dragging, x))

    def keyPressEvent(self, event):
        key = event.key()
        if key in (Qt.Key_Up, Qt.Key_Down):
            k = NAMES.index(self.chosen) + (-1 if key == Qt.Key_Up else 1)
            self.chosen = NAMES[min(max(k, 0), len(NAMES) - 1)]
            self.update()
            return
        if key not in (Qt.Key_Left, Qt.Key_Right, Qt.Key_Home, Qt.Key_End):
            super().keyPressEvent(event)
            return
        name = self.chosen
        _, _, low, high, _, step = self._spec(name)
        step *= 10.0 if event.modifiers() & Qt.ShiftModifier else 1.0
        value = self.values[name]
        self._set(name, {Qt.Key_Left: value - step, Qt.Key_Right: value + step, Qt.Key_Home: low, Qt.Key_End: high}[key])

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
        p.setPen(Qt.NoPen)
        p.setBrush(QColor(0, 0, 0, 115))
        p.drawRoundedRect(QRectF(0, 0, self.width(), self.height()), 12, 12)
        if self.hasFocus():
            p.setPen(QPen(PINK, 1))
            p.setBrush(Qt.NoBrush)
            p.drawRoundedRect(QRectF(0.5, 0.5, self.width() - 1, self.height() - 1), 12, 12)

        p.setFont(self.font_text)
        top = 0
        if self.clock:
            p.setPen(QColor(245, 245, 245, 190))
            p.drawText(QRectF(12, 6, self.width() - 24, 20), Qt.AlignLeft | Qt.AlignVCenter, self.clock)
            top = CLOCK_LINE
        p.setPen(HAPPY if self.happy else PINK)
        p.drawText(QRectF(12, 6 + top, self.width() - 24, 20), Qt.AlignLeft | Qt.AlignVCenter, self.status)

        x0, x1 = self._track()
        for (name, title, low, high, unit, _), y in zip(SLIDERS, self.rows):
            ink = QColor(INK)
            ink.setAlphaF(0.95 if (self.hasFocus() and self.chosen == name) else 0.8)
            p.setPen(ink)
            p.drawText(QRectF(12, y - 9, LABEL_W - 4, 18), Qt.AlignLeft | Qt.AlignVCenter, title)
            value = self.values[name]
            p.setPen(QColor(245, 245, 245, 180))
            p.drawText(QRectF(x1 + 10, y - 9, VALUE_W, 18), Qt.AlignLeft | Qt.AlignVCenter, f"{value:.0f} {unit}".strip())
            p.setPen(QPen(QColor(245, 245, 245, 56), 2, Qt.SolidLine, Qt.RoundCap))
            p.drawLine(QPointF(x0, y), QPointF(x1, y))
            if self.ranges[name] is not None:   # the flower's comfortable range
                a, b = self.ranges[name]
                green = QColor(GREEN)
                green.setAlphaF(0.75)
                p.setPen(QPen(green, 5, Qt.SolidLine, Qt.RoundCap))
                p.drawLine(QPointF(self._x(name, a), y), QPointF(self._x(name, b), y))
            p.setPen(QPen(QColor(0, 0, 0, 140), 1.5))
            p.setBrush(INK)
            r = KNOB + (1.0 if self.dragging == name else 0.0)
            p.drawEllipse(QPointF(self._x(name, value), y), r, r)
        p.end()
