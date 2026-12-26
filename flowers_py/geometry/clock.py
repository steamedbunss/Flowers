"""The Garden's clock: day and night, and weather that changes on its own.

Time: Auto (a switch in the Time list) runs the clock, at the speed chosen there
(SPEEDS): one in-game day lasts DAY_SECONDS of animation (4 minutes at 1x, 2 at 2x,
1 at 4x), and Space pauses it with everything
else. The time of day's look (geometry/lighting.py LOOKS: the light, the glow,
the lamp, the sun and the temperature shift) blends smoothly between the four
times (look_at): night until 03:00, dawn at 06:00, day at 12:00, dusk at 18:00,
night again from 21:00. The sun rises on the left, stands high at noon and sets
on the right; it fades in and out where it stands at dawn and dusk.

Weather: Auto (the Weather list) follows the forecast: slots of weather, each
SLOT_HOURS long (storms and snow shorter: SHORT), picked by WEIGHTS and never
the same kind twice running; Sunny only starts by day (SUN_HOURS). The forecast comes from the clock's seed (mulberry32,
geometry/sim.py Rng), counted from 00:00 on day 1, so a seed always plays the
same days. The conditions follow the weather and the time of day as they always
have (geometry/conditions.py): rain refills the soil and washes food out, sunny
afternoons dry it, cold nights chill the plant.

Choosing a time or a weather by hand turns that Auto off. The page does the
same (web/shared/clock.js, with the numbers from clock_data; checks/check_clock.py
compares them).
"""

from bisect import bisect_right

from geometry.lighting import LOOKS
from geometry.sim import CALM, Rng
from geometry.weather import TITLES

DAY_SECONDS = 240.0                 # one in-game day, in seconds of animation at 1x
HOUR_SECONDS = DAY_SECONDS / 24.0
SPEEDS = {"x1": 1.0, "x2": 2.0, "x4": 4.0}   # the Time list's speeds
SPEED_TITLES = {"x1": "1\u00d7", "x2": "2\u00d7", "x4": "4\u00d7"}
DEFAULT_SPEED = "x1"
START_HOUR = 8.0                    # a new clock starts at 08:00 on day 1
# The time of day's look at these hours, blended between (smoothly) and round the clock.
KEYS = ((3.0, "night"), (6.0, "dawn"), (12.0, "day"), (18.0, "dusk"), (21.0, "night"))
# Which time the Time button names: dawn from 04:30, day from 09:00, dusk from 15:00, night from 19:30.
NAMES = ((4.5, "dawn"), (9.0, "day"), (15.0, "dusk"), (19.5, "night"))
WEIGHTS = dict(CALM)                # how likely each kind is (Flower Sim's calm modes')
SLOT_HOURS = (2.0, 4.5)             # a forecast slot lasts this many in-game hours
SHORT = {"storm": 0.5, "snow": 0.5}  # ...times this for these
SUN_HOURS = (7.0, 15.0)             # a Sunny slot only starts in these hours (no sun at night)


def _blend(a, b, f):
    if isinstance(a, (tuple, list)):
        return tuple(_blend(x, y, f) for x, y in zip(a, b))
    return a + (b - a) * f


def look_at(hour):
    """The time of day's look at this hour (0..24, any number wraps): LOOKS blended between KEYS."""
    h = hour % 24.0
    if h < KEYS[0][0]:
        h += 24.0
    keys = KEYS + ((KEYS[0][0] + 24.0, KEYS[0][1]),)
    for (h0, a), (h1, b) in zip(keys, keys[1:]):
        if h <= h1:
            break
    f = (h - h0) / (h1 - h0)
    f = f * f * (3.0 - 2.0 * f)
    la, lb = LOOKS[a], LOOKS[b]
    look = {key: _blend(la[key], lb[key], f) for key in la}
    if la["sun_amount"] == 0.0:     # the sun fades in where it rises, out where it sets
        look["sun"] = tuple(lb["sun"])
    elif lb["sun_amount"] == 0.0:
        look["sun"] = tuple(la["sun"])
    return look


def name_at(hour):
    """The time of day the Time button names at this hour."""
    h = hour % 24.0
    name = NAMES[-1][1]
    for start, key in NAMES:
        if h >= start:
            name = key
    return name


def auto_title(speed):
    """What Auto says at this speed: "Auto", "Auto 2\u00d7"."""
    return "Auto" if speed == DEFAULT_SPEED else f"Auto {SPEED_TITLES[speed]}"


def saved_time(time, speed):
    """A saved time and speed as (time, speed) now: Auto 4x was one entry before ("auto4")."""
    if time == "auto4":
        return "auto", "x4"
    return time, speed if speed in SPEEDS else DEFAULT_SPEED


def _span(hours):
    """How long, said briefly: "40 min", "1 h", "3 h"."""
    minutes = max(10, int(hours * 6.0 + 0.5) * 10)   # (rounded half up, as the page does)
    return f"{minutes} min" if minutes < 60 else f"{max(1, int(hours + 0.5))} h"


class GameClock:
    """The clock (hours since 00:00 on day 1) and its forecast (from the seed)."""

    def __init__(self, seed, hours=START_HOUR):
        self.seed = int(seed) & 0xFFFFFFFF
        self.hours = float(hours)
        self._rng = Rng(self.seed)
        self.starts, self.kinds, self.end = [], [], 0.0

    def _extend(self, until):
        while self.end <= until:
            last = self.kinds[-1] if self.kinds else None
            h = self.end % 24.0
            day = SUN_HOURS[0] <= h < SUN_HOURS[1]
            kind = self._rng.weighted({k: w for k, w in WEIGHTS.items() if k != last and (day or k != "sunny")})
            length = self._rng.uniform(*SLOT_HOURS) * SHORT.get(kind, 1.0)
            self.starts.append(self.end)
            self.kinds.append(kind)
            self.end += length

    def step(self, dt, speed=1.0):
        """On by dt seconds of animation at this speed."""
        self.hours += max(dt, 0.0) * speed / HOUR_SECONDS

    def _slot(self):
        self._extend(self.hours + 0.001)
        return bisect_right(self.starts, self.hours) - 1

    @property
    def weather(self):
        return self.kinds[self._slot()]

    def next_change(self):
        """(the next kind, in-game hours until it comes)."""
        i = self._slot()
        if i + 1 >= len(self.starts):
            self._extend(self.end)
        return self.kinds[i + 1], self.starts[i + 1] - self.hours

    @property
    def hour(self):
        return self.hours % 24.0

    def text(self, weather=True):
        """The readout: "14:20", and with the forecast: " · Rain, then Clear in 2 h"."""
        minutes = int(self.hour * 60.0)
        s = f"{minutes // 60:02d}:{minutes % 60:02d}"
        if weather:
            kind, wait = self.next_change()
            s += f" \u00b7 {TITLES[self.weather]}, then {TITLES[kind]} in {_span(wait)}"
        return s


def clock_data():
    """The numbers the page needs (build_web.py; web/shared/clock.js)."""
    return {"daySeconds": DAY_SECONDS, "speeds": SPEEDS, "speedTitles": SPEED_TITLES, "defaultSpeed": DEFAULT_SPEED, "startHour": START_HOUR,
            "keys": KEYS, "names": NAMES, "weights": WEIGHTS, "slotHours": SLOT_HOURS, "short": SHORT, "sunHours": SUN_HOURS,
            "titles": TITLES}
