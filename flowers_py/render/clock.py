"""Animation time, kept the way the web page keeps it.

Each frame:  dt = min(0.05, now - last);  if not paused: t += dt
so a slow or stalled frame never makes the flowers jump, and pausing
freezes the motion without losing its place.
"""
import time

MAX_STEP = 0.05  # seconds of animation per frame, at most


class AnimationClock:
    def __init__(self):
        self.t = 0.0
        self.paused = False
        self._last = time.perf_counter()

    def tick(self, now=None):
        """Advance to `now` (seconds, default the current time); returns t."""
        now = time.perf_counter() if now is None else now
        dt = min(MAX_STEP, max(0.0, now - self._last))
        self._last = now
        if not self.paused:
            self.t += dt
        return self.t

    def toggle_pause(self):
        self.paused = not self.paused
        return self.paused


class FrameRate:
    """Average frames per second over a sliding window of `span` seconds."""

    def __init__(self, span=2.0):
        self.span = span
        self._start = time.perf_counter()
        self._frames = 0
        self.fps = 0.0

    def frame(self):
        """Count a frame; returns the new average when a window completes, else None."""
        self._frames += 1
        now = time.perf_counter()
        if now - self._start >= self.span:
            self.fps = self._frames / (now - self._start)
            self._start, self._frames = now, 0
            return self.fps
        return None
