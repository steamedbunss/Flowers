"""The lights (the Light button's list; I opens it): which ones are on, and how bright.

Each light can be ticked on or off on its own:

  lamp    the grow lamp: a soft warm light from above the box, and its pool on the
          soil (render/motion.py GLSL_LAMP uLamp)
  fill    the fill light: lifts the shadows, not the highlights (fillLit uFill)
  bounce  the ground bounce: a warm glow on what is near the soil's surface by the
          stems, the bulb and the roots just under it (bounceAmount uBounce)
  glow    the backdrop glow: slate behind the box, fading to its corners (unticked:
          pure black; render/viewer.py set_backdrop)

The time of day (the Time button's list; LOOKS) sets the scene's light (which
multiplies the weather's, geometry/weather.py lit), the glow's colors, how strong
the lamp and fill are, where the sun stands in the box and how bright it is, and
how much warmer or cooler the Garden is (geometry/conditions.py step shift):

  dawn    a low pink-gold light, the sun low on the left, 3 °C cooler
  day     the plain light, the sun high on the left
  dusk    a low amber light, the sun low on the right, 1 °C cooler
  night   the box dark and blue, no sun, the lamp stronger, 5 °C cooler.
          Lightning still flashes at full strength, so at night it stands out most.

A new time eases in (ease_look, about 2 s), so the sun crosses the box.

Nothing ticked is the original look: pure black, no lamp, no fill. The
brightness (Soft, Normal, Bright) scales every light that is on. Fog
(geometry/weather.py amount "mist") scatters the light: the lamp and the bounce
are weaker and the fill stronger, so everything is lit more evenly.

The page uses the same tables and the same function (build_web.py puts them in;
web/garden/lighting.js lightsNow).
"""

LIGHTS = ("lamp", "fill", "bounce", "glow")
TITLES = {"lamp": "Grow lamp", "fill": "Fill light", "bounce": "Ground bounce", "glow": "Backdrop glow"}
DEFAULT_ON = ("lamp", "fill", "bounce", "glow")

LEVELS = ("soft", "normal", "bright")
LEVEL_TITLES = {"soft": "Soft", "normal": "Normal", "bright": "Bright"}
DEFAULT_LEVEL = "normal"
# How much each level scales the lights that are on, the backdrop glow, and the scene's light.
LEVEL_GAIN = {"soft": 0.6, "normal": 1.0, "bright": 1.5}
LEVEL_SCENE = {"soft": 0.92, "normal": 1.0, "bright": 1.0}

LAMP, FILL, BOUNCE = 1.0, 0.5, 1.0
GLOW = ((0.105, 0.112, 0.140), (0.010, 0.011, 0.016))         # center, corners
NIGHT_GLOW = ((0.030, 0.040, 0.078), (0.000, 0.002, 0.008))
NIGHT_SCENE = (0.42, 0.47, 0.62)
NIGHT_LAMP, NIGHT_FILL = 2.0, 0.7                               # at night the lamp is stronger, the fill gentler
FOG_LAMP, FOG_FILL = 0.45, 0.8

TIMES = ("dawn", "day", "dusk", "night")
TIME_TITLES = {"dawn": "Dawn", "day": "Day", "dusk": "Dusk", "night": "Night"}
DEFAULT_TIME = "day"
TIME_EASE = 0.6   # seconds: a new time is 63 % there after this, 96 % after 3 times it
# Each time's look: scene light (RGB), backdrop glow (center, corners), lamp and fill (times their
# strengths; the bounce goes with the lamp), the sun's place in the box (fractions: from the left,
# up, from the back; geometry/weather.py SUN_IN_BOX is the day's; the box is turned so its back right edge is near\n# the middle of the screen, behind the plant: the evening sun stands at the right near the front) and how bright it is (times the
# weather's), and the Garden's temperature shift (°C).
LOOKS = {
    "dawn": {"scene": (0.86, 0.75, 0.72), "glow": ((0.128, 0.100, 0.112), (0.012, 0.009, 0.012)), "lamp": 1.3,
             "fill": 0.85, "sun": (0.07, 0.47, 0.12), "sun_amount": 0.75, "temp": -3.0},
    "day": {"scene": (1.0, 1.0, 1.0), "glow": GLOW, "lamp": 1.0, "fill": 1.0, "sun": (0.16, 0.875, 0.10),
            "sun_amount": 1.0, "temp": 0.0},
    "dusk": {"scene": (0.82, 0.66, 0.63), "glow": ((0.120, 0.080, 0.090), (0.011, 0.006, 0.010)), "lamp": 1.5,
             "fill": 0.8, "sun": (0.94, 0.44, 0.80), "sun_amount": 0.7, "temp": -1.0},
    "night": {"scene": NIGHT_SCENE, "glow": NIGHT_GLOW, "lamp": NIGHT_LAMP, "fill": NIGHT_FILL,
              "sun": (0.94, 0.28, 0.80), "sun_amount": 0.0, "temp": -5.0},
}


def ease_look(shown, target, dt):
    """The look shown, moved toward the target's (LOOKS) by dt seconds (TIME_EASE)."""
    import math
    k = 1.0 - math.exp(-max(dt, 0.0) / TIME_EASE)

    def move(a, b):
        if isinstance(b, (tuple, list)):
            return tuple(move(x, y) for x, y in zip(a, b))
        return a + (b - a) * k
    return {key: move(shown[key], target[key]) for key in target}


def saved_lights(on):
    """Saved lights from before the time of day: (the lights, "night" if Night was ticked, else None)."""
    on = list(on)
    return [k for k in on if k in LIGHTS], ("night" if "night" in on else None)

def lights_now(on, level, mist=0.0, look=None):
    """The lights with these ticked (`on`, any of LIGHTS), at this brightness, with this much fog, at
    this time of day (look: LOOKS' or one easing between them; the day's if None):
    {"lamp", "fill", "bounce": strengths; "scene": the scene's light (RGB); "backdrop": (center, corners)}."""
    on = set(on)
    look = look or LOOKS[DEFAULT_TIME]
    gain = LEVEL_GAIN[level]
    lamp = LAMP * look["lamp"] * gain * (1.0 - FOG_LAMP * mist) if "lamp" in on else 0.0
    bounce = BOUNCE * look["lamp"] * gain * (1.0 - FOG_LAMP * mist) if "bounce" in on else 0.0
    fill = FILL * look["fill"] * gain * (1.0 + FOG_FILL * mist) if "fill" in on else 0.0
    scene = tuple(v * LEVEL_SCENE[level] for v in look["scene"])
    if "glow" in on:
        glow = look["glow"]
        backdrop = tuple(tuple(min(1.0, v * gain) for v in c) for c in glow)
    else:
        backdrop = ((0.0, 0.0, 0.0), (0.0, 0.0, 0.0))
    return {"lamp": lamp, "fill": fill, "bounce": bounce, "scene": scene, "backdrop": backdrop}


def summary(on, level):
    """The Light button's text after "Light: ": Off with nothing ticked, else the brightness."""
    if not set(on):
        return "Off"
    return LEVEL_TITLES[level]
