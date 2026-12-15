"""Frames at the screen's own pace.

A plain 16 ms QTimer ticks 62.5 times a second, while a 60 Hz screen shows
60 pictures: 2.5 frames a second were never seen, so the motion hitched about
every 0.4 s (and Windows' timer let the gaps wobble from 7 to 26 ms). The
pacer aims a one-shot precise timer a little before each frame's moment (one
screen refresh, or a whole number of them, after the last), then waits the
last bit in short steps, so frames come every 16.7 ms on a 60 Hz screen
(spread ~0.2 ms, measured 2026-12-14). Fast screens get a whole number of
refreshes per frame, at most MAX_FPS frames a second: 144 Hz -> 72, 240 -> 120.

It looks like the QTimer it replaces: timeout, start(), stop(), isActive().
"""
import time

from qtpy.QtCore import QObject, Qt, QTimer, Signal

MAX_FPS = 120.0
EARLY = 0.002    # s: the timer is aimed this much before the frame, then short steps (Windows' timer is ~1 ms coarse)
SLACK = 0.0005   # s: a frame this close to its moment goes now


def frame_period(refresh_hz):
    """Seconds between frames on a screen refreshing this many times a second (60 Hz if unknown)."""
    hz = refresh_hz if refresh_hz and refresh_hz > 1.0 else 60.0
    k = 1
    while hz / k > MAX_FPS + 0.5:
        k += 1
    return k / hz


class FramePacer(QObject):
    timeout = Signal()

    def __init__(self, parent=None, refresh_hz=60.0):
        super().__init__(parent)
        self.period = frame_period(refresh_hz)
        self._timer = QTimer(self)
        self._timer.setTimerType(Qt.PreciseTimer)
        self._timer.setSingleShot(True)
        self._timer.timeout.connect(self._tick)
        self._next = None
        self._on = False

    def set_refresh(self, refresh_hz):
        """The screen changed (or its rate did): the frames follow it."""
        self.period = frame_period(refresh_hz)

    def start(self, *_):
        self._on = True
        self._next = time.perf_counter()
        self._timer.start(0)

    def stop(self):
        self._on = False
        self._timer.stop()

    def isActive(self):
        return self._on

    def _tick(self):
        if not self._on:
            return
        now = time.perf_counter()
        if now >= self._next - SLACK:
            self._next += self.period
            if now - self._next > self.period:   # far behind (a stall, a busy moment): start again from now
                self._next = now + self.period
            self.timeout.emit()
            if not self._on:
                return
            now = time.perf_counter()
        left = self._next - now
        self._timer.start(max(0, int((left - EARLY) * 1000)) if left > EARLY else 0)
