"""Bouquet change-over as sand blown by the wind.

The wind blows left to right across the screen. Every grain (point) has a
seed s and a position q on screen (x right, y up, z toward you, after the
bouquet's rotation). Times are seconds since the phase started (tau).

Leaving (phase 1): the old bouquet is blown off to the right
    The wind front erodes the bouquet from its left side to its right, along
    a wavy, ragged line (like the windward face of a dune); grains ahead of
    it keep the bouquet's shape, grains behind it stream away:
        across = clamp((q.x + 1.1) / 2.2, 0, 1)
        lift   = 1.3 across + 0.1 sin(3 q.y) + 0.35 h1   when this grain is picked up
        flight = 0.7 + 0.35 h2                           how long it takes to leave
        p      = clamp((tau - lift) / flight, 0, 1)      its progress
    It speeds up as the wind takes it, and ends just past the right edge:
        k  = p^2 (+ a small gust ripple that keeps 0 and 1 in place)
        dx = (edge + 0.35 - q.x) k
    On the way it hops (saltation), the stream spreads and swirls:
        dy = H |sin(pi n p)| (1 - p/2) + (0.5 (h4 - 0.5) + 0.12) k + swirl
        dz = 0.6 (h2 - 0.5) k
    It fades only as it reaches the right edge:
        visibility = 1 - smoothstep(0.8 edge, edge + 0.25, q.x + dx)

Arriving (phase 2): the new bouquet is blown in from the left
    Same timing (left side first), grains start just past the left edge and
    slow down as they settle:  r = 1 - p,  dx = -(q.x + edge + 0.35) r^2;
    hops and spread die away (factor r); visible once on screen:
        visibility = smoothstep(-edge - 0.25, -0.8 edge, q.x + dx)

h1..h4 are fixed per grain (fract of s times different constants), and t is
the animation time (the gusts and swirls keep moving with it). `edge` is the
right edge of the screen in scene units at the bouquet's depth: the view
half-width, aspect * D / f for camera distance D and zoom f (render/fit.py).

Every grain has left by 1.3 + 0.1 + 0.35 + 0.7 + 0.35 = 2.8 s; arriving takes as long.
"""
import numpy as np

SWEEP, WAVE, JITTER = 1.3, 0.1, 0.35
FLIGHT_MIN, FLIGHT_VAR = 0.7, 0.35
MARGIN = 0.35
DURATION = SWEEP + WAVE + JITTER + FLIGHT_MIN + FLIGHT_VAR  # 2.8 s, leaving or arriving
ARRIVE_AFTER = 1.2  # the new bouquet starts blowing in at least this long after the old one starts leaving


def screen_edge(width, height, f=None, distance=6.0):
    """Half-width of the view at the bouquet's depth, in scene units, for the
    view's zoom f and camera distance (default: the original page's view)."""
    aspect = width / height
    if f is None:
        f = min(3.0, 6.0 * aspect / 1.8)
    return aspect * distance / f


# GLSL, usable both in WebGL 1 (the browser page) and in VTK's shaders.
GLSL_WIND = """
vec3 windOffset(vec3 q, float s, float phase, float tau, float t, float edge, out float vis){
  vis = 1.0;
  if (phase < 0.5) return vec3(0.0);
  float h1 = fract(s*7.13), h2 = fract(s*13.71), h3 = fract(s*29.37), h4 = fract(s*51.93);
  float across = clamp((q.x + 0.9) / 1.8, 0.0, 1.0);
  float lift = 1.3*across + 0.1*sin(3.0*q.y) + 0.35*h1;
  float flight = 0.7 + 0.35*h2;
  float p = clamp((tau - lift) / flight, 0.0, 1.0);
  float gust = 0.35*sin(t*2.3 + q.y*3.0 + h3*6.2832) * p*(1.0 - p);
  float hopH = 0.04 + 0.06*h3;
  float hops = 2.0 + 3.0*h4;
  float swirl = 0.03*sin(t*3.1 + h1*40.0 + p*9.0);
  if (phase < 1.5) {
    float k = clamp(p*p + gust*p, 0.0, 1.0);
    float dx = (edge + 0.35 - q.x) * k;
    float dy = hopH*abs(sin(3.14159*hops*p))*(1.0 - 0.5*p) + (0.9*(h4 - 0.5) + 0.12)*k + swirl*p;
    float dz = 0.6*(h2 - 0.5)*k;
    vis = (1.0 - 0.65*smoothstep(0.05, 0.6, p)) * (1.0 - smoothstep(0.8*edge, edge + 0.25, q.x + dx));
    return vec3(dx, dy, dz);
  }
  float r = 1.0 - p;
  float k = clamp(r*r + gust*r, 0.0, 1.0);
  float dx = -(q.x + edge + 0.35) * k;
  float dy = (hopH*abs(sin(3.14159*hops*p)) + swirl)*r + (0.9*(h4 - 0.5) - 0.12)*k;
  float dz = 0.6*(h2 - 0.5)*k;
  vis = (0.35 + 0.65*smoothstep(0.4, 0.95, p)) * smoothstep(-edge - 0.25, -0.8*edge, q.x + dx);
  return vec3(dx, dy, dz);
}
"""


def _smoothstep(e0, e1, x):
    k = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return k * k * (3 - 2 * k)


def wind_offset(q, seeds, phase, tau, t, edge):
    """NumPy copy of windOffset: screen-space offsets (N, 3) and visibility (N,)."""
    q = np.asarray(q, dtype=np.float64)
    s = np.asarray(seeds, dtype=np.float64)
    if phase < 0.5:
        return np.zeros_like(q), np.ones(len(q))
    fr = lambda x: x - np.floor(x)
    h1, h2, h3, h4 = fr(s * 7.13), fr(s * 13.71), fr(s * 29.37), fr(s * 51.93)
    across = np.clip((q[:, 0] + 0.9) / 1.8, 0, 1)
    lift = 1.3 * across + 0.1 * np.sin(3.0 * q[:, 1]) + 0.35 * h1
    flight = 0.7 + 0.35 * h2
    p = np.clip((tau - lift) / flight, 0, 1)
    gust = 0.35 * np.sin(t * 2.3 + q[:, 1] * 3.0 + h3 * 6.2832) * p * (1 - p)
    hop_h = 0.04 + 0.06 * h3
    hops = 2.0 + 3.0 * h4
    swirl = 0.03 * np.sin(t * 3.1 + h1 * 40.0 + p * 9.0)
    if phase < 1.5:
        k = np.clip(p * p + gust * p, 0, 1)
        dx = (edge + 0.35 - q[:, 0]) * k
        dy = hop_h * np.abs(np.sin(3.14159 * hops * p)) * (1 - 0.5 * p) + (0.9 * (h4 - 0.5) + 0.12) * k + swirl * p
        vis = (1 - 0.65 * _smoothstep(0.05, 0.6, p)) * (1 - _smoothstep(0.8 * edge, edge + 0.25, q[:, 0] + dx))
    else:
        r = 1 - p
        k = np.clip(r * r + gust * r, 0, 1)
        dx = -(q[:, 0] + edge + 0.35) * k
        dy = (hop_h * np.abs(np.sin(3.14159 * hops * p)) + swirl) * r + (0.9 * (h4 - 0.5) - 0.12) * k
        vis = (0.35 + 0.65 * _smoothstep(0.4, 0.95, p)) * _smoothstep(-edge - 0.25, -0.8 * edge, q[:, 0] + dx)
    dz = 0.6 * (h2 - 0.5) * k
    return np.stack([dx, dy, dz], axis=1), vis


class WindChange:
    """Clock of one change-over, the same in the desktop app and the page.

    start()     the old bouquet starts leaving (when a new one is requested)
    ready()     the new bouquet is built: it starts arriving as soon as the
                old one has been leaving for ARRIVE_AFTER seconds
    step(dt)    advance; returns (leave_tau or None, arrive_tau or None, finished)

    While the new bouquet isn't built yet, the leaving clock slows down near
    its end, so the last streams of sand keep drifting instead of the screen
    going empty; once it's built, the clock runs at normal speed again.

    grow: the new plant grows in place (geometry/growth.py) instead of
    blowing in: it "arrives" once the old one has gone, and the change is
    finished then (the plant goes on growing)."""

    HOLD = DURATION - 0.2

    def __init__(self, leaving=True, grow=False):
        self.leave = 0.0 if leaving else None
        self.arrive = None
        self.is_ready = False
        self.grow = grow

    def ready(self):
        self.is_ready = True

    def step(self, dt):
        if self.leave is not None:
            speed = 1.0
            if not self.is_ready and self.leave > 1.3:
                speed = min(1.0, max(0.02, (self.HOLD - self.leave) / 0.8))
            self.leave += dt * speed
            if self.leave >= DURATION:
                self.leave = None
        after = None if self.grow else ARRIVE_AFTER
        if (self.is_ready and self.arrive is None
                and (self.leave is None or (after is not None and self.leave >= after))):
            self.arrive = 0.0
        elif self.arrive is not None:
            self.arrive += dt
        done = 0.0 if self.grow else DURATION
        finished = self.arrive is not None and self.arrive >= done and self.leave is None
        return self.leave, self.arrive, finished
