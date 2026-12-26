"""Flower Sim: keep one plant alive and growing, with a few limited actions.

The Garden (normal mode) lets you set the water, temperature and weather. In
Flower Sim a scenario (make_scenario, from one seed) sets them: a flower and
its geometry seed, a start, a weather forecast and the actions you have. The
same seed always plays the same, on the desktop and on the page.

What runs (Sim.tick, every SIM_DT seconds of sim time; Sim.step feeds it real
time times the speed, so the frame rate never changes the outcome):

  weather    the forecast's kind now (FORECAST slots), with its particles' state
             (geometry/weather.py WeatherState: snow cover, melting)
  soil, air  the Garden's own conditions (geometry/conditions.py Conditions):
             water, temperature and food moved by the weather and the soil, the
             stresses building and easing; Cover, the Heat lamp and Mulch change
             them, and the wind (the weather's gust) batters what isn't staked
  food       the soil's nutrients: the plant eats them as it grows (FEED_USE for
             the whole way to bloom), rain washes them out; hungry, it grows
             slower and weakens (HUNGER_HURT of the harm); overfed, the
             fertilizer burns its roots (BURN)
  health     0..100. Stress beyond TOLERATE hurts it (DAMAGE a second at full
             stress, more with poor roots); a plant at ease heals (HEAL, less
             with poor roots). In Sandbox it never drops below 1: nothing dies.
  roots      0..100. Soggy soil rots them (ROT; the orchid twice as fast), very
             dry soil withers them (WITHER); they heal at ease (ROOT_HEAL). Poor
             roots slow healing and speed damage; dead roots hurt the plant.
  growth     0..1, seed to full bloom (the growth slider's stages: roots, stem,
             leaves, flower). It grows in GROW_TIME seconds at full health,
             slower when weak or stressed, not at all when dormant or dead.
  dormant    a hardy or light-frost plant in the cold (below DORMANT_BELOW °C)
             rests: no growth, and the cold hurts it only a quarter as much.
             It wakes when it's warm again (above WAKE_ABOVE °C).
  bloom      when it reaches BLOOM, its health then is its bloom's quality.

Actions (RESOURCES; each has a tooltip): Water, Cover, Heat lamp, Fertilizer,
Mulch, Stake. Each has charges that come back one at a time; Sandbox has no
limit. A stake stays for the rest of the run.

Modes (MODES): Sandbox (play freely; no death), Rescue (bring a stressed plant
back to stable), Growth (grow it from seed to bloom), Survival (keep it alive
through a run of weather). Each has its objective, time limit and charges.
make_scenario keeps only scenarios that a simple careful player (bot_action)
wins, so every one is fair; doing nothing usually loses.

The page does the same (web/garden/sim.js; build_web.py sim_data brings the numbers;
checks/check_sim.py compares whole runs). Random numbers come from mulberry32 (the same in JavaScript), not Python's
random, so both make the same scenarios.
"""

import math

import catalog
from geometry.conditions import CLIMATE, SHOWS, STRESSES, Conditions, Needs, clamp
from geometry.weather import TITLES, WeatherState

SIM_DT = 0.1                  # seconds of sim time a tick
TOLERATE = 0.2                # stress up to this does no harm
DAMAGE = 2.0                  # health lost a second at full stress (good roots)
HEAL = 0.9                    # health gained a second at ease (good roots)
ROT, WITHER, ROOT_HEAL = 1.2, 0.6, 0.35
ROOTLESS = 0.8                # health lost a second while the roots are under ROOTLESS_BELOW
ROOTLESS_BELOW = 15.0
GROW_TIME = 200.0             # seconds from seed to full bloom at full health
BLOOM = 0.9                   # growth where it flowers (the growth slider's Flower stage)
DORMANT_BELOW, WAKE_ABOVE = 2.0, 6.0   # a hardy or light-frost plant rests below this °C, wakes above that ...
DORMANT_HURT = 0.25           # ... and while it rests the cold hurts it this much as much
SPEEDS = (1, 2, 4)

# Actions: what each does (the tooltip says it in words), how long it lasts.
WATER_ADD = 25.0              # % moisture a Water adds
FEED_ADD = 25.0               # food a Fertilizer adds
COVER_TIME, HEAT_TIME, MULCH_TIME = 30.0, 40.0, 60.0
HUNGER_HURT = 0.5             # hunger harms the plant this much as much as other stress
FEED_USE = 35.0               # food the plant eats on its whole way from seed to full growth
BURN = 0.8                    # roots lost a second at full overfeeding
RESOURCES = ("water", "cover", "heat", "feed", "mulch", "stake")
RESOURCE_TITLES = {"water": "Water", "cover": "Cover", "heat": "Heat lamp", "feed": "Fertilizer", "mulch": "Mulch",
                   "stake": "Stake"}
RESOURCE_ICONS = {"water": "💧", "cover": "☂️", "heat": "🔥", "feed": "🌱", "mulch": "🍂", "stake": "🎋"}  # the dock's round buttons
TOOLTIPS = {
    "water": f"Water: adds water to the soil at once (+{WATER_ADD:.0f} % moisture). Use it when the soil is dry. "
             "Too much makes the soil soggy, and soggy soil rots the roots.",
    "cover": f"Cover: shelters the plant for {COVER_TIME:.0f} s. Keeps rain and melting snow off the soil, "
             "and shades it from strong sun, so the soil dries more slowly and the plant stays cooler.",
    "heat": f"Heat lamp: warms the plant for {HEAT_TIME:.0f} s, toward 16 °C above the weather's temperature. "
            "Use it against cold and frost. In warm weather it can overheat the plant.",
    "feed": f"Fertilizer: feeds the soil at once (+{FEED_ADD:.0f} food). Use it when the plant is hungry. "
            "Too much burns the roots, and rain washes food out of the soil.",
    "mulch": f"Mulch: covers the soil for {MULCH_TIME:.0f} s. The soil dries half as fast and the temperature "
             "changes more slowly. Good before strong sun or wind.",
    "stake": "Stake: ties the plant to a cane for the rest of the run, so wind and storms batter it much less. "
             "Tall flowers need it most.",
}

# The modes: objective, time limit (s; None: none), charges at the start (and the most you can hold),
# seconds for one charge to come back, and how likely each kind of weather is in the forecast.
CALM = {"clear": 3.0, "sunny": 2.0, "rain": 2.0, "windy": 1.0, "fog": 1.0, "storm": 0.5, "snow": 0.3}
HARSH = {"clear": 1.0, "sunny": 2.0, "rain": 2.0, "storm": 1.5, "snow": 1.2, "windy": 1.0, "fog": 1.0}
MODES = {
    "sandbox": {"title": "Sandbox", "goal": "Play freely: try the actions and the weather. Nothing dies.",
                "limit": None, "charges": None, "refill": 0.0, "weather": CALM},
    "rescue": {"title": "Rescue", "goal": "Bring the plant back to stable: no stress, and health 60 or more, "
                                          "for {hold:.0f} s.",
               "limit": 180.0, "charges": {"water": 3, "cover": 2, "heat": 2, "feed": 2, "mulch": 1, "stake": 1},
               "refill": 60.0, "weather": CALM},
    "growth": {"title": "Growth", "goal": "Grow the plant from seed to full bloom.",
               "limit": 300.0, "charges": {"water": 4, "cover": 3, "heat": 2, "feed": 2, "mulch": 2, "stake": 1},
               "refill": 45.0, "weather": CALM},
    "survival": {"title": "Survival", "goal": "Keep the plant alive through {limit:.0f} s of changing weather.",
                 "limit": 240.0, "charges": {"water": 3, "cover": 3, "heat": 3, "feed": 2, "mulch": 2, "stake": 1},
                 "refill": 50.0, "weather": HARSH},
}
MODE_ORDER = ("sandbox", "rescue", "growth", "survival")
MODE_BLURBS = {"sandbox": "No limits, nothing dies", "rescue": "Bring a struggling plant back",
               "growth": "Seed to full bloom", "survival": "Last 4 minutes of rough weather"}   # the mode list
GAME_MODES = ("rescue", "growth", "survival")   # New seed and Autoplay's next run pick one at random (Sandbox stays Sandbox)


def next_mode(mode, choice=None):
    """The mode a new seed plays: Sandbox stays Sandbox, else any of GAME_MODES at random."""
    import random
    return mode if mode == "sandbox" else (choice or random.choice)(GAME_MODES)
HOLD = 20.0                   # Rescue: stable this long wins
STABLE_HEALTH = 60.0
SLOT_MIN, SLOT_MAX = 20.0, 45.0   # a forecast slot lasts this long
TRIES = 40                    # make_scenario: scenarios tried before giving up on fairness

STATES = ("dead", "wilting", "dormant", "stressed", "recovering", "thriving", "stable")
STATE_TITLES = {"dead": "Dead", "wilting": "Wilting", "dormant": "Dormant", "stressed": "Stressed",
                "recovering": "Recovering", "thriving": "Thriving", "stable": "Stable"}


# --- random numbers: mulberry32, as in JavaScript ---------------------------------

class Rng:
    """mulberry32: a small 32-bit generator, the same numbers in Python and JavaScript."""

    def __init__(self, seed):
        self.a = int(seed) & 0xFFFFFFFF

    def uint(self):
        self.a = (self.a + 0x6D2B79F5) & 0xFFFFFFFF
        t = self.a
        t = ((t ^ (t >> 15)) * (t | 1)) & 0xFFFFFFFF
        t = (t ^ ((t + (((t ^ (t >> 7)) * (t | 61)) & 0xFFFFFFFF)) & 0xFFFFFFFF)) & 0xFFFFFFFF
        return (t ^ (t >> 14)) & 0xFFFFFFFF

    def random(self):
        return self.uint() / 4294967296.0

    def uniform(self, a, b):
        return a + (b - a) * self.random()

    def pick(self, items):
        return items[int(self.random() * len(items))]

    def weighted(self, weights):
        total = 0.0
        for w in weights.values():   # plain adds, as in JavaScript (Python 3.12's sum() compensates)
            total += w
        x = self.random() * total
        for key, w in weights.items():
            x -= w
            if x < 0:
                return key
        return key


# --- scenarios ---------------------------------------------------------------------

def _needs(flower_type):
    return Needs(flower_type, *catalog.needs_of(flower_type))


def _forecast(rng, weights, length):
    """Slots of weather, (kind, seconds), at least `length` seconds in all; never the same kind twice running."""
    slots, total, last = [], 0.0, None
    while total < length:
        kind = rng.weighted({k: w for k, w in weights.items() if k != last})
        seconds = round(rng.uniform(SLOT_MIN, SLOT_MAX), 1)
        slots.append((kind, seconds))
        total += seconds
        last = kind
    return slots


def _scenario(mode, seed, attempt):
    m = MODES[mode]
    rng = Rng(seed * 1000003 + attempt * 7919 + MODE_ORDER.index(mode))
    flower = rng.pick([f.type for f in catalog.FLOWERS])
    flower_seed = rng.uint()
    needs = _needs(flower)
    low, high = needs.water
    t_low, t_high, stressed = needs.temp
    f_low, f_high = needs.feed
    nutrients = (f_low + f_high) / 2
    length = (m["limit"] or 300.0) + 60.0
    forecast = _forecast(rng, m["weather"], length)
    if mode == "rescue":   # it starts in trouble: one problem, already hurting it
        problems = ["too_dry", "too_wet", "too_hot"] + (["too_cold"] if needs.cold != "hardy" else []) + ["hungry"]
        problem = rng.pick(problems)
        water, temp = (low + high) / 2, (t_low + t_high) / 2
        if problem == "too_dry":
            water = max(2.0, low - rng.uniform(18.0, 28.0))
        elif problem == "too_wet":
            water = min(100.0, high + rng.uniform(14.0, 22.0))
        elif problem == "too_hot":
            temp = stressed + rng.uniform(1.0, 3.0)
        elif problem == "too_cold":
            temp = needs.limit + rng.uniform(0.0, 2.0)
        else:
            nutrients = max(2.0, f_low - rng.uniform(18.0, 26.0))
        health, roots, growth = rng.uniform(32.0, 48.0), rng.uniform(55.0, 80.0), rng.uniform(0.6, 1.0)
    else:
        problem = None
        water = rng.uniform(low + 5.0, high - 5.0)
        temp = clamp(CLIMATE[forecast[0][0]]["temp"] + rng.uniform(-3.0, 3.0), t_low, t_high)
        health = 100.0 if mode != "survival" else rng.uniform(75.0, 90.0)
        roots = 100.0 if mode != "survival" else rng.uniform(75.0, 95.0)
        growth = 0.0 if mode == "growth" else rng.uniform(0.5, 1.0) if mode == "survival" else 0.0
    stress = needs.severity(water, temp, nutrients)
    return {"mode": mode, "seed": int(seed), "attempt": attempt, "flower": flower, "flower_seed": flower_seed,
            "soil": catalog.soil_of(flower), "problem": problem, "nutrients": round(nutrients, 2),
            "water": round(water, 2), "temp": round(temp, 2), "stress": {k: round(v, 4) for k, v in stress.items()},
            "health": round(health, 2), "roots": round(roots, 2), "growth": round(growth, 4),
            "forecast": forecast, "charges": dict(m["charges"]) if m["charges"] else None}


def make_scenario(mode, seed):
    """The scenario for this mode and seed: the first of its tries that a careful player wins (Sandbox: the first)."""
    for attempt in range(TRIES):
        scenario = _scenario(mode, seed, attempt)
        if mode == "sandbox" or play(scenario, bot_action).result == "won":
            return scenario
    raise ValueError(f"no fair {mode} scenario for seed {seed}")


def sim_data():
    """What web/garden/sim.js needs (build_web.py puts it in the page; checks/check_sim.py gives it to node)."""
    from geometry import conditions as cd
    from geometry import weather as w
    needs = {}
    for f in catalog.FLOWERS:
        n = _needs(f.type)
        needs[f.type] = {"type": f.type, "water": list(n.water), "temp": list(n.temp), "cold": n.cold,
                         "limit": n.limit, "wetBuild": n.wet_build, "feed": list(n.feed), "wind": n.wind}
    names = ("SIM_DT TOLERATE DAMAGE HEAL ROT WITHER ROOT_HEAL ROOTLESS ROOTLESS_BELOW GROW_TIME BLOOM DORMANT_BELOW "
             "WAKE_ABOVE DORMANT_HURT SPEEDS AUTO_NEXT WATER_ADD FEED_ADD COVER_TIME HEAT_TIME MULCH_TIME HUNGER_HURT FEED_USE BURN "
             "RESOURCES RESOURCE_TITLES RESOURCE_ICONS MODE_BLURBS TOOLTIPS MODES "
             "MODE_ORDER HOLD STABLE_HEALTH SLOT_MIN SLOT_MAX TRIES STATES STATE_TITLES DECLINE_FROM POOR_FROM POOR_SPAN "
             "SOON AHEAD HELP_TITLE HELP_LINES")
    data = {k: globals()[k] for k in names.split()}
    data["GOALS"] = {m: goal_text(m) for m in MODE_ORDER}
    data["flowers"] = [f.type for f in catalog.FLOWERS]
    data["soil"] = {f.type: catalog.soil_of(f.type) for f in catalog.FLOWERS}
    data["titles"] = {f.type: f.title for f in catalog.FLOWERS}
    data["weatherTitles"] = dict(TITLES)
    data["needs"] = needs
    data["cond"] = {k: getattr(cd, k) for k in (
        "CLIMATE DRAIN FIELD DRAIN_RATE FROZEN MELT_WATER COVER_KEEPS_OFF COVER_SHADE COVER_COOL COVER_COOL_FROM "
        "HEAT HEAT_PULL BUILD RECOVER STRESSES SHOWS WATER_MIN WATER_MAX TEMP_MIN TEMP_MAX HARDY_FROST "
        "FROST_BLOOMS WORDS NUTRIENTS_MIN NUTRIENTS_MAX SOIL_FOOD MINERALIZE LEACH BUILDS WIND_SPAN STAKE_HOLDS "
        "MULCH_SHADE MULCH_BUFFER").split()}
    data["snow"] = {"of": {k: e["snow"] for k, e in w.EFFECTS.items()}, "SNOW_TIME": w.SNOW_TIME,
                    "MELT_TIME": w.MELT_TIME, "gust": {k: e["gust"] for k, e in w.EFFECTS.items()},
                    "FADE": w.WEATHER_FADE}
    return data


def goal_text(mode):
    m = MODES[mode]
    return m["goal"].format(hold=HOLD, limit=m["limit"] or 0)


# --- the simulation ------------------------------------------------------------------

class Sim:
    """One run of a scenario. step(seconds) moves it on (sim seconds: real time times the speed);
    act(name) uses an action; the log of actions replays the run exactly (replay)."""

    def __init__(self, scenario):
        self.scenario = scenario
        self.mode = scenario["mode"]
        m = MODES[self.mode]
        self.limit, self.refill = m["limit"], m["refill"]
        self.unlimited = m["charges"] is None
        self.needs = _needs(scenario["flower"])
        self.cond = Conditions(self.needs, scenario["water"], scenario["temp"], scenario["nutrients"])
        self.cond.stress = {k: scenario["stress"].get(k, 0.0) for k in STRESSES}
        self.forecast = [tuple(slot) for slot in scenario["forecast"]]
        self.weather = WeatherState(self.forecast[0][0])
        self.health, self.roots, self.growth = scenario["health"], scenario["roots"], scenario["growth"]
        self.charges = dict(scenario["charges"]) if scenario["charges"] else {k: 0 for k in RESOURCES}
        self.max_charges = dict(self.charges)
        self.refill_in = {k: self.refill for k in RESOURCES}
        self.active = {"cover": 0.0, "heat": 0.0, "mulch": 0.0}   # seconds left
        self.staked = False
        self.ticks = 0
        self.time = 0.0
        self.dormant = False
        self.bloom = None            # health when it flowered
        self.harmed = {"too_wet": 0.0, "overfed": 0.0}   # roots lost to it since it began (rot, burn)
        self.stable_for = 0.0
        self.trend = 0.0             # health change a second, smoothed
        self.result = None           # None while running; "won" / "lost"
        self.reason = ""
        self.log = []                # (tick, action)
        self.script = []             # a replay's actions still to come, (tick, action), in order (replay)
        self.replaying = False       # a replay: the player's actions are off (replay)
        self.hinted = False          # hints showed during the run (the sim screen sets it; "won with hints")
        self.auto = False            # Autoplay: the careful player (bot_action) makes the moves, once a second
        self.autoplayed = False      # autoplay played some of the run ("won by autoplay")
        self.said = None             # autoplay's last move: (action, why, sim time)
        self._carry = 0.0

    # -- what's where now --
    @property
    def weather_kind(self):
        return self.kind_at(self.time)

    def kind_at(self, time):
        for kind, seconds in self.forecast:
            if time < seconds:
                return kind
            time -= seconds
        return self.forecast[-1][0]

    def next_change(self):
        """(kind, seconds from now) of the next change of weather, or None."""
        t = 0.0
        for i, (kind, seconds) in enumerate(self.forecast):
            t += seconds
            if t > self.time and i + 1 < len(self.forecast):
                return self.forecast[i + 1][0], t - self.time
        return None

    def worst(self):
        s = dict(self.cond.stress)
        if self.dormant:
            s["too_cold"] *= DORMANT_HURT
        s["hungry"] *= HUNGER_HURT
        return max(s.values())

    def state(self):
        """One word for how the plant is (STATES)."""
        if self.health <= 0.0:
            return "dead"
        if self.health < 25.0:
            return "wilting"
        if self.dormant:
            return "dormant"
        worst = self.worst()
        if worst >= SHOWS and self.trend < 0.0:
            return "stressed"
        if self.trend > 0.05 and self.health < 70.0:
            return "recovering"
        if self.health >= 80.0 and worst < SHOWS:
            return "thriving"
        return "stable"

    def symptoms(self):
        """The stresses that show now (geometry/conditions.py SHOWS), strongest first."""
        return sorted((k for k in STRESSES if self.cond.stress[k] >= SHOWS), key=lambda k: -self.cond.stress[k])

    # -- the player's actions --
    def can(self, name):
        if name == "stake" and self.staked:
            return False
        return self.result is None and (self.unlimited or self.charges[name] > 0)

    def stage(self):
        """The growth stage's name (the growth slider's: geometry/growth.py STAGES), from the growth."""
        return "Seed" if self.growth <= 0.0 else "Roots" if self.growth < 0.12 else "Stem" if self.growth < 0.4 \
            else "Leaves" if self.growth < 0.7 else "Bud" if self.growth < BLOOM else "Flower"

    def act(self, name):
        """Use an action now (it takes effect at the next tick). False if it can't be used."""
        if name not in RESOURCES or not self.can(name):
            return False
        if not self.unlimited:
            self.charges[name] -= 1
        if name == "water":
            self.cond.set_water(self.cond.water + WATER_ADD)
        elif name == "feed":
            self.cond.set_nutrients(self.cond.nutrients + FEED_ADD)
        elif name == "cover":
            self.active["cover"] = COVER_TIME
        elif name == "heat":
            self.active["heat"] = HEAT_TIME
        elif name == "mulch":
            self.active["mulch"] = MULCH_TIME
        else:
            self.staked = True
        self.log.append((self.ticks, name))
        return True

    # -- time --
    def step(self, seconds):
        """Move on by this many sim seconds, in whole ticks (the rest carries to the next step)."""
        self._carry += seconds
        while self._carry >= SIM_DT - 1e-9 and self.result is None:
            self._carry -= SIM_DT
            while self.script and self.script[0][0] <= self.ticks:   # a replay's actions, at their ticks
                self.act(self.script.pop(0)[1])
            if self.auto and not self.replaying:
                self.autoplayed = True
                if self.ticks % PER_SECOND == 0:   # as play() asks its policy: once a sim second
                    action, why = hint(self)
                    if action and self.act(action):
                        self.said = (action, why, self.time)
            self.tick()
        if self.result is not None:
            self._carry = 0.0

    def tick(self):
        dt = SIM_DT
        kind = self.weather_kind
        if kind != self.weather.kind:
            self.weather.set_kind(kind)
        self.weather.step(dt)
        cover = 1.0 if self.active["cover"] > 0.0 else 0.0
        heat = 1.0 if self.active["heat"] > 0.0 else 0.0
        mulch = 1.0 if self.active["mulch"] > 0.0 else 0.0
        self.cond.step(dt, kind, self.weather.melted, self.scenario["soil"], cover, heat, 0.0, self.weather.gust,
                       1.0 if self.staked else 0.0, mulch)
        for k in self.active:
            self.active[k] = max(0.0, self.active[k] - dt)
        s = self.cond.stress

        # dormancy: hardy plants rest in hard cold, and wake when it's warm again
        if self.needs.cold in ("hardy", "light-frost"):
            if self.cond.temp < DORMANT_BELOW:
                self.dormant = True
            elif self.dormant and self.cond.temp > WAKE_ABOVE:
                self.dormant = False

        # roots
        good = self.roots / 100.0
        rot = ROT * (2.0 if self.needs.flower_type == "orchid" else 1.0)
        rotted = rot * max(0.0, s["too_wet"] - TOLERATE) / (1.0 - TOLERATE) * dt
        self.roots -= rotted
        self.roots -= WITHER * max(0.0, s["too_dry"] - 0.3) / 0.7 * dt
        burnt = BURN * max(0.0, s["overfed"] - TOLERATE) / (1.0 - TOLERATE) * dt
        self.roots -= burnt
        self.harmed["too_wet"] = self.harmed["too_wet"] + rotted if s["too_wet"] >= SHOWS else 0.0
        self.harmed["overfed"] = self.harmed["overfed"] + burnt if s["overfed"] >= SHOWS else 0.0
        if s["too_wet"] < SHOWS and s["too_dry"] < SHOWS and self.health > 10.0:
            self.roots += ROOT_HEAL * dt
        self.roots = clamp(self.roots, 0.0, 100.0)

        # health
        before = self.health
        worst = self.worst()
        if worst > TOLERATE:
            self.health -= DAMAGE * (worst - TOLERATE) / (1.0 - TOLERATE) * (1.5 - 0.5 * good) * dt
        elif worst < SHOWS:
            self.health += HEAL * (0.3 + 0.7 * good) * dt
        if self.roots < ROOTLESS_BELOW:
            self.health -= ROOTLESS * dt
        self.health = clamp(self.health, 1.0 if self.mode == "sandbox" else 0.0, 100.0)
        self.trend += ((self.health - before) / dt - self.trend) * 0.05

        # growth
        if self.health > 0.0 and not self.dormant and self.growth < 1.0:
            rate = clamp((self.health - 20.0) / 60.0) * (0.3 if worst >= 0.5 else 1.0) * (1.0 - 0.6 * s["hungry"])
            was = self.growth
            self.growth = min(1.0, self.growth + rate * dt / GROW_TIME)
            self.cond.set_nutrients(self.cond.nutrients - FEED_USE * (self.growth - was))   # it eats as it grows
            if was < BLOOM <= self.growth:
                self.bloom = round(self.health, 1)

        # charges come back
        if not self.unlimited:
            for k in RESOURCES:
                if self.charges[k] < self.max_charges[k]:
                    self.refill_in[k] -= dt
                    if self.refill_in[k] <= 0.0:
                        self.charges[k] += 1
                        self.refill_in[k] = self.refill
                else:
                    self.refill_in[k] = self.refill

        self.ticks += 1
        self.time = self.ticks * SIM_DT
        self._judge(worst)

    def _judge(self, worst):
        if self.mode == "sandbox":
            return
        if self.health <= 0.0:
            self.result, self.reason = "lost", "The plant died."
            return
        if self.mode == "rescue":
            self.stable_for = self.stable_for + SIM_DT if (worst < SHOWS and self.health >= STABLE_HEALTH) else 0.0
            if self.stable_for >= HOLD - 1e-9:
                self.result, self.reason = "won", "Rescued: the plant is stable again."
        elif self.mode == "growth" and self.growth >= 1.0:
            self.result, self.reason = "won", f"In full bloom (bloom quality {self.bloom:.0f})."
        if self.result is None and self.limit is not None and self.time >= self.limit - 1e-9:
            if self.mode == "survival":
                self.result, self.reason = "won", "It made it through the weather."
            else:
                self.result, self.reason = "lost", "Out of time."


DECLINE_FROM = 40.0     # under this health the plant visibly fails (vitality decline 0..1 at 0)
POOR_FROM, POOR_SPAN = 70.0, 50.0   # a bloom under 70 looks poorer, fully at 20


def vitality(sim):
    """How the plant looks in Flower Sim (render/motion.py uVital): (decline, rest, poor bloom), each 0..1.
    decline: failing, health under DECLINE_FROM, 1 dead; rest: dormant; poor: a bloom of low quality."""
    decline = clamp((DECLINE_FROM - sim.health) / DECLINE_FROM)
    rest = 1.0 if sim.dormant else 0.0
    poor = clamp((POOR_FROM - sim.bloom) / POOR_SPAN) if sim.bloom is not None else 0.0
    return (decline, rest, poor)


def grow_clock(growth, stages):
    """The growth clock (seconds, render/viewer.py set_grow) that shows this much sim growth (0..1) of a
    plant with these growth stages (geometry/growth.py stages): its first flower fully open at BLOOM,
    the whole plant at 1."""
    from geometry.growth import HEAD_OPEN
    end = stages["end"]
    flower = dict(stages["stages"]).get("Flower")
    opened = min(end, flower + HEAD_OPEN) if flower is not None else end * BLOOM
    if growth <= BLOOM:
        return opened * growth / BLOOM
    return opened + (end - opened) * (growth - BLOOM) / (1.0 - BLOOM)


def play(scenario, policy, until=None):
    """Run a scenario to its end (or `until` sim seconds), asking policy(sim) each second for an action
    (or None). The bot uses this to check fairness; the checks use it too."""
    sim = Sim(scenario)
    end = until if until is not None else (sim.limit or 300.0)
    while sim.result is None and sim.time < end - 1e-9:
        if sim.ticks % PER_SECOND == 0:
            action = policy(sim)
            if action:
                sim.act(action)
        sim.tick()
    return sim


def replay(scenario, log, ticks=None):
    """The run of this scenario with these actions ((tick, action)): up to this many ticks if given,
    else a Sim set to replay them as it's stepped (Sim.step; the sim screen's Replay)."""
    sim = Sim(scenario)
    sim.script = [tuple(a) for a in log]
    sim.replaying = True
    if ticks is not None:
        while sim.ticks < ticks and sim.result is None:
            sim.step(SIM_DT)
    return sim


PER_SECOND = round(1.0 / SIM_DT)   # ticks a sim second
AUTO_NEXT = 12.0                   # s (wall clock) after a run ends before Autoplay starts the next seed


def bot_action(sim):
    """A careful player who sees only what the sim screen shows: water when the soil gets dry, cover
    against rain on wet soil and against strong sun, heat against the cold. It is the hint (hint),
    so a player who follows the hints plays the way every scenario was checked winnable."""
    return hint(sim)[0]


# Hints (the sim screen's hint line, for new players; on in Sandbox, off elsewhere, a switch changes it).
SOON = 20.0                   # s: a weather change this close gets a word on what to get ready for
AHEAD = {"rain": "keep Cover ready if the soil is wet", "storm": "keep Cover ready if the soil is wet",
         "snow": "it turns cold, so keep the Heat lamp ready", "sunny": "strong sun dries the soil and heats the plant",
         "windy": "the wind can batter a tall plant: a Stake holds it"}
HELP_TITLE = "How to play Flower Sim"
HELP_LINES = (
    "Keep the Water and Temperature markers inside their green bands: that is what this flower likes.",
    "Read the weather: rain and snow wet the soil, strong sun dries and heats it, snow and frost bring cold.",
    "Water adds moisture at once. Cover keeps rain off and shades the plant. The Heat lamp warms it.",
    "Fertilizer feeds a hungry plant; rain washes food out and growing eats it. Too much burns the roots.",
    "Mulch keeps the soil moist for a while. A Stake holds a tall plant against wind and storms for good.",
    "Each action has a few charges, and a used one comes back after a while. Hover a button to see what it does.",
    "Turn on Hints for advice on what to do and when. Too much water rots the roots, so don't overdo it.",
    "Or turn on Autoplay and watch a careful player do it, run after run. Your own clicks still count.",
)


def gust_of(kind):
    """How windy this kind of weather is (geometry/weather.py EFFECTS gust)."""
    from geometry.weather import EFFECTS
    return EFFECTS[kind]["gust"]


def _n(x):
    """A number as the hints write it: rounded half up (the same in JavaScript, Math.floor(x + 0.5))."""
    return math.floor(x + 0.5)


def hint(sim):
    """What a careful player would do now, and why, in words for a new player: (action or None, text).
    The action is bot_action's; with none, the text says why to wait, or what's coming."""
    needs, c = sim.needs, sim.cond
    low, high = needs.water
    t_low, t_high, _ = needs.temp
    kind = sim.weather_kind
    flower = catalog.get(needs.flower_type).title.lower()
    weather = TITLES[kind].lower()
    w, t = _n(c.water), _n(c.temp)
    wet_weather = kind in ("rain", "storm", "snow", "fog")
    dry = c.water < low + 4.0
    rain_waters = wet_weather and sim.active["cover"] <= 0.0 and kind != "fog"
    cold = c.temp < max(t_low, needs.limit + 5.0)
    if dry and sim.can("water") and not rain_waters:
        return "water", f"Water now: the soil is at {w} % and a {flower} likes {_n(low)}–{_n(high)} %."
    if sim.active["cover"] <= 0.0 and sim.can("cover"):
        if wet_weather and c.water > high - 12.0:
            return "cover", (f"Cover now: the soil is already wet ({w} %) and the {weather} makes it wetter. "
                             "Soggy soil rots the roots.")
        if kind == "sunny" and c.temp > t_high - 2.0:
            return "cover", f"Cover now: strong sun is heating the plant to {t} °C (a {flower} likes up to {_n(t_high)} °C)."
        if kind == "sunny" and c.water < low + 10.0:
            return "cover", f"Cover now: strong sun dries the soil fast, and it is down to {w} %."
    if sim.active["heat"] <= 0.0 and sim.can("heat") and cold:
        return "heat", f"Heat lamp now: it is {t} °C and a {flower} likes {_n(t_low)}–{_n(t_high)} °C."
    f_low, f_high = needs.feed
    hungry = c.nutrients < f_low + 3.0
    windy = gust_of(kind) > needs.wind - 0.05
    nxt = sim.next_change()
    wind_coming = nxt is not None and nxt[1] <= SOON and gust_of(nxt[0]) > needs.wind - 0.05
    if (windy or wind_coming) and sim.can("stake"):
        return "stake", (f"Stake now: {'the wind is' if windy else 'wind is coming that is'} too strong for a "
                         f"{flower}, and a stake holds it for the rest of the run.")
    if hungry and c.nutrients + FEED_ADD <= f_high + 3.0 and sim.can("feed"):
        return "feed", f"Fertilizer now: the soil's food is down to {_n(c.nutrients)} and a {flower} likes {_n(f_low)}–{_n(f_high)}."
    if sim.active["mulch"] <= 0.0 and sim.can("mulch") and kind in ("sunny", "windy") and c.water < low + 15.0:
        return "mulch", f"Mulch now: the {weather} dries the soil and it is down to {w} %."
    if dry and rain_waters:
        return None, f"Wait: the {weather} is watering the soil, so save your Water."
    if dry and not sim.can("water"):
        return None, f"The soil is dry but there is no Water left: one more comes in {_n(sim.refill_in['water'])} s."
    if cold and sim.active["heat"] <= 0.0 and not sim.can("heat"):
        return None, f"It is cold but the Heat lamp is used up: one more comes in {_n(sim.refill_in['heat'])} s."
    if hungry and not sim.can("feed"):
        return None, f"The plant is hungry but there is no Fertilizer left: one more comes in {_n(sim.refill_in['feed'])} s."
    if nxt and nxt[1] <= SOON and nxt[0] in AHEAD:
        return None, f"Nothing to do now. {TITLES[nxt[0]]} in {_n(nxt[1])} s: {AHEAD[nxt[0]]}."
    if sim.symptoms():
        return None, "Nothing to do now: give the plant time to recover."
    return None, "Nothing to do now: the plant is fine. Keep an eye on the forecast."


def idle(sim):
    """A player who does nothing (the checks: most scenarios should be lost this way)."""
    return None
