"""The plant's conditions: how wet its soil is, how warm it is, and how the
plant takes them.

Two values, the Water and Temperature sliders (ui/conditions_panel.py; the
page's Conditions panel):
    water   the soil's moisture, 0..100 %
    temp    the temperature, TEMP_MIN..TEMP_MAX °C

The weather moves them (CLIMATE, per second of animation): rain wets the soil,
sun and wind dry it, and each kind pulls the temperature toward its own;
melting snow wets the soil too. The soil decides how fast water goes
(DRAIN: sand fast, clay slowly): what is above FIELD (what the soil holds)
drains away, and the rest dries off in the sun and wind. Frozen soil (below
0 °C) hardly loses any. Dragging a slider sets its value at once; the weather
goes on from there.

What suits each flower (catalog.py WATER, TEMPERATURE, COLD): its comfortable
water range (WATER_RANGE), temperature range and the heat that stresses it
(TEMP_RANGE), and the cold that harms it (COLD_LIMIT). Outside them the plant
is stressed, in four ways, each 0..1:
    too_wet    water above its range:  (water - high) / 20
    too_dry    water below it:         (low - water) / 25
    too_hot    temp above its range:   (temp - high) / (stressed - high + 4)
    too_cold   near its cold limit:    (limit + 4 - temp) / 6
               (hardy plants: only their open flowers frost, below
               FROST_BLOOMS, and only up to HARDY_FROST)
The stress itself builds toward that over BUILD seconds and recovers over
RECOVER: a plant doesn't wilt the moment the soil dries, and it recovers.
Nothing dies. Some flowers in particular (SPECIAL): the orchid's roots rot
twice as fast; the hydrangea droops in heat HYDRANGEA_HEAT °C sooner.

The soil's food (nutrients, 0..100; the Nutrients slider): each soil has its own
level (SOIL_FOOD: clay and leaf mould rich, sand and bark lean) that the food
slowly returns to (MINERALIZE), and rain washes it out (LEACH, times the soil's
DRAIN: sand loses it fastest). Each flower wants its own amount (catalog.py FEED
-> FEED_RANGE): below it it is hungry ((low - nutrients) / 25, building slowly,
FEED_BUILD), above it overfed ((nutrients - high) / 20: fertilizer burn).
Flower Sim's plant eats it as it grows (geometry/sim.py FEED_USE).

The wind (geometry/weather.py gust, 0..1) hurts what can't stand it (catalog.py
WIND -> WIND_TOLERANCE): wind = (gust - tolerance) / WIND_SPAN; a stake takes
STAKE_HOLDS of the wind off it. In the Garden the wind does no harm (the
plants there are sheltered); Flower Sim passes it in. Mulch (Flower Sim) keeps
the soil from drying (MULCH_SHADE) and slows the temperature's changes
(MULCH_BUFFER).

The page does the same (web/garden/conditions.js; build_web.py brings the numbers).
"""
import catalog

WATER_MIN, WATER_MAX = 0.0, 100.0
TEMP_MIN, TEMP_MAX = -10.0, 40.0
START_WATER, START_TEMP = 50.0, 18.0
NUTRIENTS_MIN, NUTRIENTS_MAX = 0.0, 100.0

WATER_RANGE = {"dry": (15.0, 45.0), "moderate": (30.0, 65.0), "moist": (45.0, 80.0), "wet": (60.0, 95.0)}
TEMP_RANGE = {"cool": (5.0, 18.0, 22.0), "mild": (10.0, 24.0, 29.0), "warm": (18.0, 30.0, 34.0),
              "hot": (20.0, 32.0, 38.0)}   # (comfortable from, to, stressed from)
COLD_LIMIT = {"tropical": 11.0, "tender": 1.0, "light-frost": -4.0, "hardy": -12.0}   # harmed below
FROST_BLOOMS, HARDY_FROST = -2.0, 0.35

DRAIN = {"sandy": 1.8, "chalky": 1.5, "bark": 2.2, "loam": 1.0, "woodland": 0.85, "acid": 0.8, "clay": 0.45}
FIELD = 65.0          # % the soil holds; more drains away ...
DRAIN_RATE = 5.0      # ... at up to this many % a second (times the soil's DRAIN), the more the wetter
FROZEN = 0.2          # frozen soil loses water this much as fast
MELT_WATER = 40.0     # % of water a full cover of snow gives as it melts

# Each kind of weather (geometry/weather.py): rain (% a second it adds), dry (% a
# second it dries, times the soil's DRAIN), the temperature it pulls toward
# and how fast (°C a second).
CLIMATE = {
    "clear": {"rain": 0.0, "dry": 0.25, "temp": 18.0, "pull": 0.15},
    "sunny": {"rain": 0.0, "dry": 1.2, "temp": 31.0, "pull": 0.5},
    "rain": {"rain": 4.0, "dry": 0.0, "temp": 13.0, "pull": 0.3},
    "snow": {"rain": 0.0, "dry": 0.0, "temp": -6.0, "pull": 0.8},
    "windy": {"rain": 0.0, "dry": 0.7, "temp": 15.0, "pull": 0.25},
    "storm": {"rain": 7.0, "dry": 0.0, "temp": 12.0, "pull": 0.35},
    "fog": {"rain": 0.4, "dry": 0.0, "temp": 9.0, "pull": 0.2},   # damp air, a fine drizzle
}

# Flower Sim's Cover and Heat lamp (geometry/sim.py; Conditions.step).
COVER_KEEPS_OFF, COVER_SHADE, COVER_COOL, COVER_COOL_FROM = 0.9, 0.6, 7.0, 22.0
HEAT, HEAT_PULL = 16.0, 0.5

# Food, wind, mulch (see the docstring).
FEED_RANGE = {"light": (15.0, 45.0), "moderate": (30.0, 70.0), "heavy": (50.0, 85.0)}
SOIL_FOOD = {"loam": 55.0, "sandy": 25.0, "chalky": 30.0, "clay": 65.0, "woodland": 60.0, "acid": 35.0, "bark": 22.0}
MINERALIZE = 0.004    # the food moves toward the soil's own level by this share of the gap a second
LEACH = 0.03          # food washed out per % of water the rain (or melting snow) brings, times the soil's DRAIN
FEED_BUILD = 30.0     # hunger builds this slowly
WIND_TOLERANCE = {"fragile": 0.3, "average": 0.55, "sturdy": 0.85}
WIND_SPAN, WIND_BUILD = 0.6, 15.0
STAKE_HOLDS = 0.7
MULCH_SHADE, MULCH_BUFFER = 0.5, 0.5

BUILD, RECOVER = 12.0, 15.0
STRESSES = ("too_wet", "too_dry", "too_cold", "too_hot", "hungry", "overfed", "wind")
WORDS = {"too_wet": "too wet", "too_dry": "too dry", "too_cold": "too cold", "too_hot": "too hot",
         "hungry": "hungry", "overfed": "overfed", "wind": "wind-battered"}
BUILDS = {"hungry": FEED_BUILD, "wind": WIND_BUILD}   # (too_wet: the flower's own, Needs.wet_build; the rest BUILD)
SPECIAL = {"orchid": {"wet_build": 0.5}, "hydrangea": {"heat_sooner": 3.0}}
HYDRANGEA_HEAT = SPECIAL["hydrangea"]["heat_sooner"]
SHOWS = 0.15          # a stress this big shows (status line, symptoms)

# The soil's darkness (render/motion.py GLSL_SOIL_WEATHER uWet) from its water.
WET_FROM, WET_TO = 35.0, 85.0


def clamp(x, a=0.0, b=1.0):
    return a if x < a else b if x > b else x


def toward(value, target, up, down, dt):
    """Move value toward target, taking `up` seconds for a rise of 1, `down` for a fall of 1."""
    if target > value:
        return min(target, value + dt / up)
    return max(target, value - dt / down)


def wet_look(water):
    """How wet the soil looks (0..1) at this much water."""
    return clamp((water - WET_FROM) / (WET_TO - WET_FROM))


def puddles(water):
    """How much water stands on the soil (0..1): soggy soil."""
    return clamp((water - 85.0) / 12.0)


def cracks(water):
    """How far the soil has dried and cracked (0..1): parched soil."""
    return clamp((22.0 - water) / 18.0)


def water_word(water):
    return ("parched" if water < 15 else "dry" if water < 35 else "moist" if water < 60 else "wet" if water < 80
            else "soggy")


class Needs:
    """What suits one flower: from its bands (catalog.py needs_of) and anything special about it."""

    def __init__(self, flower_type, water_band="moderate", temp_band="mild", cold="hardy"):
        self.flower_type = flower_type
        self.bands = (water_band, temp_band, cold)
        self.water = WATER_RANGE[water_band]
        low, high, stressed = TEMP_RANGE[temp_band]
        sooner = SPECIAL.get(flower_type, {}).get("heat_sooner", 0.0)
        self.temp = (low, high - sooner, stressed - sooner)
        self.cold = cold
        self.limit = COLD_LIMIT[cold]
        self.wet_build = BUILD * SPECIAL.get(flower_type, {}).get("wet_build", 1.0)
        self.feed = FEED_RANGE[catalog.feed_of(flower_type)]
        self.wind = WIND_TOLERANCE[catalog.wind_of(flower_type)]

    def severity(self, water, temp, nutrients=None, wind=0.0):
        """How far out of its comfort each way it is now (0..1 each, STRESSES); no food stress without
        nutrients, the wind as it feels it (a stake's share taken off)."""
        low, high = self.water
        t_low, t_high, stressed = self.temp
        cold = clamp((self.limit + 4.0 - temp) / 6.0)
        if self.cold == "hardy":
            cold = max(cold, HARDY_FROST * clamp((FROST_BLOOMS + 1.0 - temp) / 3.0))
        f_low, f_high = self.feed
        hungry = 0.0 if nutrients is None else clamp((f_low - nutrients) / 25.0)
        overfed = 0.0 if nutrients is None else clamp((nutrients - f_high) / 20.0)
        return {"too_wet": clamp((water - high) / 20.0), "too_dry": clamp((low - water) / 25.0),
                "too_cold": cold, "too_hot": clamp((temp - t_high) / (stressed - t_high + 4.0)),
                "hungry": hungry, "overfed": overfed, "wind": clamp((wind - self.wind) / WIND_SPAN)}


class Conditions:
    """The sliders' values, moved on by the weather, and the plant's stress."""

    def __init__(self, needs=None, water=START_WATER, temp=START_TEMP, nutrients=None):
        self.water = water
        self.temp = temp
        self.needs = needs or Needs("lily")
        self.nutrients = sum(self.needs.feed) / 2.0 if nutrients is None else nutrients
        self.stress = dict.fromkeys(STRESSES, 0.0)

    def set_needs(self, needs):
        """A new plant: it starts unstressed."""
        self.needs = needs
        self.stress = dict.fromkeys(STRESSES, 0.0)

    def plant(self, needs):
        """A new plant in its own soil (each flower has its own block): watered to the middle of what
        it likes, so no plant arrives already suffering; unstressed. The air (temperature) stays."""
        self.set_needs(needs)
        self.water = sum(needs.water) / 2.0
        self.nutrients = sum(needs.feed) / 2.0

    def set_water(self, water):
        self.water = clamp(float(water), WATER_MIN, WATER_MAX)

    def set_temp(self, temp):
        self.temp = clamp(float(temp), TEMP_MIN, TEMP_MAX)

    def set_nutrients(self, nutrients):
        self.nutrients = clamp(float(nutrients), NUTRIENTS_MIN, NUTRIENTS_MAX)

    def step(self, dt, weather_kind="clear", melted=0.0, soil="loam", cover=0.0, heat=0.0, shift=0.0, wind=0.0,
             stake=0.0, mulch=0.0):
        """dt seconds of animation in this weather (melted: how much of the
        snow cover melted meanwhile, geometry/weather.py), in this soil.
        Flower Sim's actions (geometry/sim.py), 0 in the Garden: cover (0..1)
        keeps the rain and melting snow off (COVER_KEEPS_OFF), dries the soil
        more slowly (COVER_SHADE) and shades it from strong sun (COVER_COOL
        °C off a target above COVER_COOL_FROM); heat (0..1) warms it toward HEAT
        °C above the weather's temperature, at least HEAT_PULL °C a second. shift: °C the time of
        day (geometry/lighting.py LOOKS "temp") moves the weather's temperature, the Garden's only.
        wind (0..1, the weather's gust; 0 in the Garden), stake (0/1) and mulch (0/1): Flower Sim's."""
        if dt <= 0:
            return
        c = CLIMATE[weather_kind]
        drain = DRAIN.get(soil, 1.0) * (FROZEN if self.temp < 0.0 else 1.0)
        kept = 1.0 - COVER_KEEPS_OFF * cover
        rain_in = (c["rain"] * dt + MELT_WATER * melted) * kept
        water = self.water + rain_in
        water -= c["dry"] * drain * dt * (1.0 - COVER_SHADE * cover) * (1.0 - MULCH_SHADE * mulch)
        if water > FIELD:
            water -= DRAIN_RATE * drain * (water - FIELD) / (WATER_MAX - FIELD) * dt
        self.water = clamp(water, WATER_MIN, WATER_MAX)
        target = c["temp"] + shift - (COVER_COOL * cover if c["temp"] > COVER_COOL_FROM else 0.0) + HEAT * heat
        pull = (max(c["pull"], HEAT_PULL) if heat > 0.0 else c["pull"] * (1.0 - MULCH_BUFFER * mulch)) * dt
        self.temp = clamp(self.temp + clamp(target - self.temp, -pull, pull), TEMP_MIN, TEMP_MAX)
        food = SOIL_FOOD.get(soil, 50.0)
        nutrients = self.nutrients + (food - self.nutrients) * MINERALIZE * dt - LEACH * rain_in * DRAIN.get(soil, 1.0)
        self.nutrients = clamp(nutrients, NUTRIENTS_MIN, NUTRIENTS_MAX)
        target = self.needs.severity(self.water, self.temp, self.nutrients, wind * (1.0 - STAKE_HOLDS * stake))
        for name in STRESSES:
            build = self.needs.wet_build if name == "too_wet" else BUILDS.get(name, BUILD)
            self.stress[name] = toward(self.stress[name], target[name], build, RECOVER, dt)

    def stress_vector(self):
        """(too wet, too dry, too cold, too hot): the symptoms' uniform (render/motion.py GLSL_SYMPTOM)."""
        return tuple(self.stress[name] for name in STRESSES[:4])

    def stress_vector2(self):
        """(hungry, overfed, wind, 0): the symptoms' second uniform (render/motion.py GLSL_SYMPTOM uStress2)."""
        return (self.stress["hungry"], self.stress["overfed"], self.stress["wind"], 0.0)

    def status(self):
        """The status line: "Soil: soggy · 31 °C · Too wet and too hot" (or "Happy")."""
        shown = sorted((name for name in STRESSES if self.stress[name] >= SHOWS), key=lambda n: -self.stress[n])
        if shown:
            words = [WORDS[n] for n in shown]
            mood = (", ".join(words[:-1]) + " and " + words[-1] if len(words) > 1 else words[0]).capitalize()
        else:
            mood = "Happy"
        return f"Soil: {water_word(self.water)} · {self.temp:.0f} °C · {mood}"
