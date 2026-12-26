"""The weather in the box: what each kind brings, and its particles.

render/weather.py draws it (the particles move on the graphics card) and keeps
its state; the page does the same (web/shared/weather.js), with the numbers and
particles from here.

Kinds (the Weather list shows them in this order; W goes to the next):
    clear   nothing
    sunny   warm light, and motes twinkling in it
    rain    falling streaks, splashes on the soil, grey-blue light
    storm   twice the rain, a strong wind, dark light, and now and then lightning
    snow    drifting flakes, cool light; snow settles on the soil top
    fog     mist lying low over the soil, a fine drizzle, soft grey light
    windy   leaf bits blown across, and the plant sways more and leans away from the wind

The sky over them all, in the top of the box: a sun at its back left (it turns with the box; the clouds
veil it: it shows faint in the grey kinds and dims as clouds go by in a wind; hidden at night) and clouds, each kind its own:
    clear   the sun out, a few small white clouds
    sunny   a bigger, warmer sun with rays, one or two small clouds
    rain    a dim sun behind a thick grey layer of cloud with clouds under it
    storm   a dimmer sun, the layer full and dark, clouds everywhere; the lightning lights them
    snow    a faint pale sun, a pale layer
    fog     a pale flat sun, a thin hazy layer
    windy   the sun out, dimmed now and then as clouds stream fast past it

What a kind brings (EFFECTS), once it has faded in over WEATHER_FADE seconds:
    particles   how much of each set of particles shows (0..1; the rest thins out)
    gust        the wind's strength (0..1): the plant sways more and leans
                (render/motion.py displaceRest), rain and snow slant with it
    light       a color every color is multiplied by
    flash       how much lightning there is (0..1): now and then the light
                flashes bright for a moment (flash_at, from the weather's own
                clock, so the same steps flash at the same moments)
    snow        where the snow on the soil top goes: it settles over SNOW_TIME
                seconds and melts over MELT_TIME
    sun         how much sun (0..1): how bright, big and warm it is (rays from SUN_RAYS)
    gloom       how dark the clouds are (0 white .. 1 storm grey), before the light
How wet the soil is (and so how dark) is the conditions' water
(geometry/conditions.py), which the weather moves: rain and melting snow
("melted", each step) wet it, sun and wind dry it.

The particles live in the box above the ground. Each has its place in the box
as fractions (0..1 each way, "unit"), its own random number ("seed", which
also decides when it thins out) and a "part": 0 a raindrop's head, 1 its
tail, 2.. the bits of its splash. They are made once, with their own random
numbers (WEATHER_SEED), so the bouquets don't change.
"""
import numpy as np

KINDS = ("clear", "sunny", "rain", "storm", "snow", "fog", "windy")
TITLES = {"clear": "Clear", "sunny": "Sunny", "rain": "Rain", "storm": "Storm", "snow": "Snow", "fog": "Fog",
          "windy": "Windy"}

# The particle sets, each drawn by its own actor: its number in the shader
# (render/weather.py GLSL_WEATHER), and how it is drawn.
# (The clouds, then the sun over them: they would hide it, and it is drawn faint where it is behind them;
# then the rain, which falls from them.)
PARTICLES = ("overcast", "cloud", "sun", "rain", "splash", "snow", "windy", "sunny", "mist")
SHADER_KIND = {"rain": 1.0, "splash": 1.0, "snow": 2.0, "windy": 3.0, "sunny": 4.0, "mist": 5.0, "cloud": 6.0,
               "overcast": 7.0, "sun": 8.0}
AMOUNT_OF = {"rain": "rain", "splash": "rain", "snow": "snow", "windy": "windy", "sunny": "sunny",
             "mist": "mist", "cloud": "cloud", "overcast": "overcast", "sun": "sun"}  # which amount shows it
# (rain shows about half its drops, a storm all of them: each shows while its seed is below the amount;
# a cloud's puffs share its seed, so whole clouds come and go)
COUNTS = {"rain": 2800, "splash": 900, "snow": 2600, "windy": 260, "sunny": 220, "mist": 220, "overcast": 340}
CLOUDS, CLOUD_PUFFS = 28, 14   # clouds, and puffs a cloud
CLOUD_LOW = 0.86               # the clouds keep to the top of the box (fractions of its height) above this
SUN_IN_BOX = (0.16, 0.875, 0.10)   # where the sun is in the box (fractions: left, high, at the back)
SUN_RAYS = 0.30                # the sun has rays above this much sun (all but the dimmest)
SPLASH_BITS = 3
WEATHER_SEED = 0x5A1D

HELD_FADE = 0.4              # seconds for the wind to reach the Wind slider's
WEATHER_FADE = 2.0           # seconds for one kind of weather to give way to the next
SNOW_TIME, MELT_TIME = 8.0, 10.0
LIGHT_STEP = 0.2             # how far the light's color moves in WEATHER_FADE seconds
FLASH_EVERY, FLASH_GAIN = 6.0, 0.9   # lightning: about once in FLASH_EVERY seconds, the light up to 1 + FLASH_GAIN

EFFECTS = {
    "clear": {"particles": {"cloud": 0.16, "sun": 0.8}, "gust": 0.0, "light": (1.0, 1.0, 1.0), "snow": 0.0,
              "gloom": 0.0},
    "sunny": {"particles": {"sunny": 1.0, "cloud": 0.08, "sun": 1.0}, "gust": 0.0, "light": (1.08, 1.02, 0.90),
              "snow": 0.0, "gloom": 0.0},
    "rain": {"particles": {"rain": 0.5, "cloud": 0.6, "overcast": 0.85, "sun": 0.38}, "gust": 0.15, "light": (0.86, 0.90, 0.98),
             "snow": 0.0, "gloom": 0.5},
    "storm": {"particles": {"rain": 1.0, "cloud": 1.0, "overcast": 1.0, "sun": 0.30}, "gust": 0.75, "light": (0.62, 0.66, 0.78),
              "snow": 0.0, "flash": 1.0, "gloom": 0.85},
    "snow": {"particles": {"snow": 1.0, "cloud": 0.3, "overcast": 0.8, "sun": 0.38}, "gust": 0.10,
             "light": (0.94, 0.97, 1.04), "snow": 1.0, "gloom": 0.12},
    "fog": {"particles": {"mist": 1.0, "rain": 0.06, "overcast": 0.45, "sun": 0.35}, "gust": 0.04,
            "light": (0.84, 0.87, 0.92), "snow": 0.0, "gloom": 0.25},
    "windy": {"particles": {"windy": 1.0, "cloud": 0.6, "sun": 0.8}, "gust": 1.0, "light": (1.0, 1.0, 1.0),
              "snow": 0.0, "gloom": 0.06},
}
AMOUNTS = ("rain", "snow", "windy", "sunny", "mist", "cloud", "overcast", "sun")   # the particle amounts a kind sets


def flash_at(time):
    """The lightning at this moment of the weather's clock (0..1): in each FLASH_EVERY-second
    window one flash at a moment of its own, a bright strike and a fainter second one, gone in
    a fraction of a second."""
    window = np.floor(time / FLASH_EVERY)
    start = FLASH_EVERY * (window + 0.15 + 0.7 * ((np.sin(window * 12.9898) * 43758.5453) % 1.0))
    age = time - start
    if age < 0:
        return 0.0
    return float(np.exp(-age / 0.07) + 0.6 * np.exp(-max(age - 0.18, 0.0) / 0.06) * (age > 0.18))


def particles():
    """Every particle set: {name: {"unit": (N, 3), "seed": (N,), "part": (N,),
    "rgba": (N, 4)}} (rain: 2 vertices a drop, head then tail; splash:
    SPLASH_BITS points a splash, each splash on one of the first drops)."""
    rng = np.random.default_rng(WEATHER_SEED)
    out = {}

    n = COUNTS["rain"]
    drops, seeds = rng.random((n, 3)), rng.random(n)
    shade = 0.85 + 0.15 * rng.random(n)
    head = np.column_stack([0.74 * shade, 0.84 * shade, 1.0 * shade, np.full(n, 0.85)])
    tail = head.copy()
    tail[:, 3] = 0.05
    out["rain"] = {"unit": np.repeat(drops, 2, axis=0), "seed": np.repeat(seeds, 2),
                   "part": np.tile([0.0, 1.0], n), "rgba": np.stack([head, tail], axis=1).reshape(-1, 4)}

    k = COUNTS["splash"]   # on the first k drops (the same place and timing)
    out["splash"] = {"unit": np.repeat(drops[:k], SPLASH_BITS, axis=0), "seed": np.repeat(seeds[:k], SPLASH_BITS),
                     "part": np.tile(2.0 + np.arange(SPLASH_BITS), k),
                     "rgba": np.tile([0.80, 0.88, 1.0, 0.6], (k * SPLASH_BITS, 1))}

    n = COUNTS["snow"]
    white = 0.88 + 0.12 * rng.random(n)
    out["snow"] = {"unit": rng.random((n, 3)), "seed": rng.random(n), "part": np.zeros(n),
                   "rgba": np.column_stack([white, white, np.minimum(1.0, white * 1.04), 0.8 + 0.2 * rng.random(n)])}

    n = COUNTS["windy"]   # leaf bits: greens, browns and yellows
    tones = np.array([[0.36, 0.52, 0.20], [0.50, 0.34, 0.16], [0.70, 0.58, 0.22], [0.30, 0.40, 0.16]])
    colors = tones[rng.integers(0, len(tones), n)] * (0.8 + 0.4 * rng.random((n, 1)))
    out["windy"] = {"unit": rng.random((n, 3)), "seed": rng.random(n), "part": np.zeros(n),
                    "rgba": np.column_stack([np.minimum(colors, 1.0), np.ones(n)])}

    n = COUNTS["sunny"]
    out["sunny"] = {"unit": rng.random((n, 3)), "seed": rng.random(n), "part": np.zeros(n),
                    "rgba": np.tile([1.0, 0.90, 0.62, 0.85], (n, 1))}

    n = COUNTS["mist"]   # soft puffs, most of them low over the soil (render/weather.py draws them round and soft)
    unit = rng.random((n, 3))
    unit[:, 1] = 0.25 * unit[:, 1] ** 2.5
    grey = 0.74 + 0.08 * rng.random(n)
    out["mist"] = {"unit": unit, "seed": rng.random(n), "part": np.zeros(n),
                   "rgba": np.column_stack([grey, grey * 1.02, grey * 1.07, 0.07 + 0.06 * rng.random(n)])}

    # (the sky's own random numbers, so adding it changed none of the particles above)
    sky = np.random.default_rng(WEATHER_SEED + 1)
    # Clouds: CLOUDS of them, each CLOUD_PUFFS soft puffs around its middle, wide and flat-bottomed, the
    # lower puffs a little greyer. Every puff of a cloud has the cloud's seed.
    middles = np.column_stack([sky.random(CLOUDS), CLOUD_LOW + 0.03 + 0.06 * sky.random(CLOUDS),
                               0.12 + 0.76 * sky.random(CLOUDS)])
    seeds = sky.random(CLOUDS)
    width = 0.05 + 0.06 * sky.random(CLOUDS)   # some clouds wider than others
    k = CLOUD_PUFFS
    off = sky.normal(size=(CLOUDS * k, 3)) * np.column_stack([np.repeat(width, k), np.full(CLOUDS * k, 0.012),
                                                              np.repeat(width * 0.7, k)])
    off[:, 1] = np.abs(off[:, 1]) * (1.0 - np.abs(off[:, 0]) / (3 * np.repeat(width, k)))   # domed on top
    unit = np.repeat(middles, k, axis=0) + off
    unit[:, 1] = np.clip(unit[:, 1], CLOUD_LOW, 0.995)
    high = np.clip((unit[:, 1] - CLOUD_LOW) / (1.0 - CLOUD_LOW), 0.0, 1.0)
    white = 0.86 + 0.13 * high + 0.01 * sky.random(CLOUDS * k)   # (brighter and more solid than the mist: they stand out)
    out["cloud"] = {"unit": unit, "seed": np.repeat(seeds, k), "part": np.zeros(CLOUDS * k),
                    "rgba": np.column_stack([white, white, np.minimum(1.0, white * 1.03),
                                             0.17 + 0.10 * sky.random(CLOUDS * k)])}

    n = COUNTS["overcast"]   # a layer of cloud over the whole top, its underside darker
    unit = np.column_stack([sky.random(n), CLOUD_LOW + 0.005 + (0.99 - CLOUD_LOW) * sky.random(n) ** 0.7,
                            sky.random(n)])
    high = (unit[:, 1] - CLOUD_LOW) / (1.0 - CLOUD_LOW)
    grey = 0.70 + 0.22 * high + 0.04 * sky.random(n)
    out["overcast"] = {"unit": unit, "seed": sky.random(n), "part": np.zeros(n),
                       "rgba": np.column_stack([grey, grey * 1.01, grey * 1.05, 0.09 + 0.06 * sky.random(n)])}

    # The sun: one point at SUN_IN_BOX; the shader draws its disc, glow and rays. Its color is the disc's middle.
    out["sun"] = {"unit": np.array([SUN_IN_BOX]), "seed": np.zeros(1), "part": np.zeros(1),
                  "rgba": np.array([[1.0, 0.98, 0.90, 1.0]])}
    return out


def _toward(value, target, up, down, dt):
    """Move value toward target at 1/up per second going up, 1/down going down."""
    if target > value:
        return min(target, value + dt / up)
    return max(target, value - dt / down)


def lit(state, scene=(1.0, 1.0, 1.0)):
    """The light now: the weather's color times the scene's (geometry/lighting.py: Night is dark and
    blue), brightened for a moment by any lightning, which keeps its full strength whatever the scene."""
    flash = FLASH_GAIN * state.flash * flash_at(state.time) if state.flash > 0 else 0.0
    return [v * (s + flash) for v, s in zip(state.light, scene)]


class WeatherState:
    """The weather now: its kind and what it has brought so far (see the
    module docstring). step(dt) moves it on by dt seconds of animation (it
    stands still while paused). The page does the same (web/shared/weather.js)."""

    def __init__(self, kind="clear"):
        self.kind = kind
        effect = EFFECTS[kind]
        self.amounts = {name: float(effect["particles"].get(name, 0.0)) for name in AMOUNTS}
        self.gust = effect["gust"]
        self.light = list(effect["light"])
        self.snow = effect["snow"]
        self.flash = effect.get("flash", 0.0)   # how much lightning (EFFECTS)
        self.gloom = effect["gloom"]   # how dark the clouds are (EFFECTS)
        self.time = 0.0    # the weather's own clock (lightning, flash_at)
        self.melted = 0.0  # how much of the snow cover melted in the last step (geometry/conditions.py)
        self.drift = 0.0   # the wind so far (render/weather.py uDrift)

    def set_kind(self, kind):
        if kind not in EFFECTS:
            raise ValueError(f"no weather {kind!r}")
        self.kind = kind

    def next_kind(self):
        return KINDS[(KINDS.index(self.kind) + 1) % len(KINDS)]

    def step(self, dt, gust=None):
        """dt seconds on; gust: the wind held at this (the Garden's Wind slider), not the kind's."""
        self.melted = 0.0
        if dt <= 0:
            return
        effect = EFFECTS[self.kind]
        fade = WEATHER_FADE
        for name in AMOUNTS:
            self.amounts[name] = _toward(self.amounts[name], effect["particles"].get(name, 0.0), fade, fade, dt)
        if gust is None:
            self.gust = _toward(self.gust, effect["gust"], fade, fade, dt)
        else:   # the slider's wind: it eases there quickly
            self.gust = _toward(self.gust, float(gust), HELD_FADE, HELD_FADE, dt)
        self.light = [_toward(v, goal, fade / LIGHT_STEP, fade / LIGHT_STEP, dt)
                      for v, goal in zip(self.light, effect["light"])]
        self.drift += self.gust * dt
        self.flash = _toward(self.flash, effect.get("flash", 0.0), fade, fade, dt)
        self.gloom = _toward(self.gloom, effect["gloom"], fade, fade, dt)
        self.time += dt
        snow = _toward(self.snow, effect["snow"], SNOW_TIME, MELT_TIME, dt)
        self.melted = max(0.0, self.snow - snow)
        self.snow = snow
