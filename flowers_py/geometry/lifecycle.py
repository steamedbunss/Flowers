"""The life cycle: a plant from seed to seed (the Garden's; Flower Sim has its own model, geometry/sim.py).

    Seed > Sprout > Growing > Bud > Bloom > Fading > Seed set > Withering > Rest > (round again)

One model for the app and the page (web/garden/lifecycle.js is the same, line for line; checks/check_lifecycle.py
runs both). It owns the stages, their order and lengths (DAYS, in the Garden's days, geometry/clock.py), what
each kind of plant does (catalog.py LIFE: annual, perennial, bulb), what each stage says (stage_text) and how
it looks (Life.look).

A new plant first grows quickly, in seconds, to full bloom as it always has (geometry/growth.py; `quick`), so
nobody waits days for a flower. From there the clock ages it. At the end an annual starts again from the seed
it dropped; a perennial or bulb rests underground and sprouts again from the same roots (its later rounds
begin at Sprout, `cycle` 1 and on).

Stress (geometry/conditions.py) never kills it here: it leaves a mark (`strain`, easing toward the worst
stress over STRAIN_HOURS) that slows its growth, pales its bloom and brings on its withering sooner.

The look is what the shaders already take (render/motion.py): the growth clock (the shoots' and the roots'
own), and uVital = (decline, rest, poor bloom, petal drop). In Rest the shoots crumble away: their growth clock
runs back to 0, each point going up to CRUMBLE seconds before or after its neighbors.
"""
import math

import catalog

STAGES = (("seed", "Seed"), ("sprout", "Sprout"), ("grow", "Growing"), ("bud", "Bud"), ("bloom", "Bloom"),
          ("fade", "Fading"), ("seedset", "Seed set"), ("wither", "Withering"), ("rest", "Rest"))
KEYS = tuple(key for key, _ in STAGES)
SEED, SPROUT, GROW, BUD, BLOOM, FADE, SEEDSET, WITHER, REST = range(9)
# How long each stage lasts, in days (a day is geometry/clock.py DAY_SECONDS: 4 minutes at 1x).
DAYS = {
    "annual": (0.5, 0.5, 1.5, 0.75, 2.25, 0.75, 0.75, 0.5, 0.5),      # one long show, then its seed
    "perennial": (0.5, 0.5, 1.5, 0.75, 2.5, 0.75, 0.75, 0.75, 1.0),
    "bulb": (0.5, 0.5, 1.25, 0.75, 1.75, 0.75, 0.5, 1.0, 2.0),        # a short show, a long sleep
}
KINDS = tuple(DAYS)
KIND_TITLES = {"annual": "Annual", "perennial": "Perennial", "bulb": "Bulb"}
# The growth clock (geometry/growth.py seconds) through the first stages: buds until the first flower is open
# (BUD_PART of the way from the first bud to fully grown), the rest open over the first OPENING of the bloom.
BUD_PART, OPENING, SETTLE = 0.4, 0.25, 0.1
CRUMBLE = 1.0          # seconds of the growth clock the crumbling is spread over (render/motion.py)
DIEBACK = 0.45         # the shoots are gone by this much of Rest
STRAIN_HOURS = 12.0    # how fast stress leaves its mark, and how fast it heals
SLOWED, HASTE = 0.5, 1.0   # fully strained: it grows this much slower, and ages this much faster from its bloom on
POOR_FROM, POOR_TO, POOR_MAX = 0.2, 0.8, 0.8   # strain that pales its bloom

TEXT = {
    "seed": "The seed drinks, splits, and sends its first root down.",
    "sprout": "The shoot pushes up through the soil toward the light.",
    "grow": "The stem climbs and the leaves open; they make the plant's food from light.",
    "bud": "The flowers form, closed tight, and the first begin to open.",
    "bloom": "In full flower: color and scent call in the pollinators.",
    "fade": "Its work done, the color drains and the petals fall.",
    "seedset": "The petals are gone; the plant puts what it has left into its seeds.",
    "wither": "Leaves and stem brown and dry out.",
}
REST_TEXT = {
    "annual": "An annual lives once: it dies, and a seed it dropped starts the next plant.",
    "perennial": "The top dies back, but the roots live on and will send up new shoots.",
    "bulb": "The top dies back; below ground it sleeps on the food it stored, ready to sprout again.",
}
WOODY_REST = "The roots rest and will grow again. (A real shrub keeps its woody stems standing; here it starts afresh.)"
STILL = "The clock is stopped, so it stays as it is: set Time or Weather to Auto and it ages."


def kind_of(flower_type):
    """This flower's kind of life (catalog.py LIFE)."""
    return catalog.LIFE_OF.get(flower_type, "perennial")


def stage_text(flower_type, stage):
    """What is happening to this flower in this stage (its number)."""
    if stage != REST:
        return TEXT[KEYS[stage]]
    return WOODY_REST if catalog.ROOT_TYPES.get(flower_type) == "woody" else REST_TEXT[kind_of(flower_type)]


def _clamp(x):
    return min(max(x, 0.0), 1.0)


def _smooth(x):
    x = _clamp(x)
    return x * x * (3.0 - 2.0 * x)


def starts_of(kind):
    """The day each stage starts, and the day the last one ends."""
    out = [0.0]
    for days in DAYS[kind]:
        out.append(out[-1] + days)
    return out


class Life:
    """One plant's life: kind (KINDS), growth (geometry/growth.py stages: when it grows what)."""

    def __init__(self, kind, growth, clock=0.0):
        self.kind = kind
        self.starts = starts_of(kind)
        self.length = self.starts[-1]
        at = {name: start for name, start in growth["stages"]}
        end = growth["end"]
        stem = min(at.get("Stem", 1.0), end)
        leaf = min(max(at.get("Leaves", stem), stem), end)
        flower = min(max(at.get("Flower", leaf), leaf), end)
        bloom, long = self.starts[BLOOM], DAYS[kind][BLOOM]
        # (day, growth clock) corners, straight lines between
        self.track = [(0.0, 0.0), (self.starts[SPROUT], stem), (self.starts[GROW], leaf), (self.starts[BUD], flower),
                      (bloom, flower + BUD_PART * (end - flower)), (bloom + OPENING * long, end),
                      (bloom + (OPENING + SETTLE) * long, end + CRUMBLE)]
        self.days, self.cycle, self.strain, self.quick = 0.0, 0, 0.0, True
        self.follow(clock)

    # -- the growth clock and the days ------------------------------------------------

    def clock_at(self, days):
        """The growth clock at this day (before Rest)."""
        for (d0, c0), (d1, c1) in zip(self.track, self.track[1:]):
            if days < d1:
                return c0 + (c1 - c0) * (days - d0) / (d1 - d0)
        return self.track[-1][1]

    def follow(self, clock):
        """Growing quickly: the day this growth clock stands for; fully grown, the days take over."""
        if clock >= self.track[-1][1]:
            self.days, self.quick = self.track[-1][0], False
            return
        for (d0, c0), (d1, c1) in zip(self.track, self.track[1:]):
            if clock < c1:
                self.days = d0 + (d1 - d0) * (clock - c0) / (c1 - c0)
                return

    def step(self, hours, stress=0.0):
        """On by this many hours of the clock, this stressed (the worst, 0..1)."""
        self.strain += (stress - self.strain) * (1.0 - math.exp(-hours / STRAIN_HOURS))
        if self.quick:
            return
        stage = self.stage
        rate = 1.0 - SLOWED * self.strain if stage < BLOOM else 1.0 + HASTE * self.strain if stage < REST else 1.0
        self.days += hours / 24.0 * rate
        if self.days >= self.length:   # round again: from a new seed, or from the roots that lived on
            self.days = self.days - self.length + (0.0 if self.kind == "annual" else self.starts[SPROUT])
            self.cycle += 1

    def scrub(self, days):
        """The life bar moved here. (Back at Seed, it is a plant from seed again.)"""
        self.days = min(max(days, 0.0), self.length)
        self.quick = False
        if self.days < self.starts[SPROUT]:
            self.cycle = 0

    def release(self):
        """The life bar let go: a plant not yet fully grown goes on growing quickly."""
        self.quick = self.days < self.track[-1][0]

    # -- what it is now ---------------------------------------------------------------

    @property
    def stage(self):
        i = REST
        while self.days < self.starts[i]:
            i -= 1
        return i

    @property
    def part(self):
        """How far through its stage, 0..1."""
        i = self.stage
        return _clamp((self.days - self.starts[i]) / (self.starts[i + 1] - self.starts[i]))

    def look(self):
        """(the shoots' growth clock, the roots', uVital)."""
        stage, u = self.stage, self.part
        full = self.track[-1][1]
        grow = roots = self.clock_at(self.days)
        if self.kind != "annual" and self.cycle > 0:
            roots = full   # (they lived on)
        poor = POOR_MAX * _smooth((self.strain - POOR_FROM) / (POOR_TO - POOR_FROM))
        decline = drop = 0.0
        if stage == FADE:
            decline, poor, drop = 0.1 * u, max(poor, 0.9 * _smooth(1.6 * u)), u
        elif stage == SEEDSET:
            decline, poor, drop = 0.1 + 0.15 * u, 0.9, 1.0
        elif stage == WITHER:
            decline, poor, drop = 0.25 + 0.75 * _smooth(u), 0.9, 1.0
        elif stage == REST:
            decline, poor, drop = 1.0, 0.9, 1.0
            after = _clamp((u - DIEBACK) / (1.0 - DIEBACK))
            grow = full * (1.0 - _clamp(u / DIEBACK))
            if self.kind == "annual":
                roots = full * (1.0 - after)
            else:
                decline = 1.0 - _smooth(after)   # the roots recover
        return grow, roots, (decline, 0.0, poor, drop)

    def text(self):
        """The life bar's readout: "Age 3 of 8" (days)."""
        return f"Age {min(int(self.days) + 1, int(self.length))} of {int(self.length)}"


def life_data():
    """What the page needs (build_web.py; web/garden/lifecycle.js)."""
    return {"stages": STAGES, "days": DAYS, "kindTitles": KIND_TITLES, "budPart": BUD_PART, "opening": OPENING,
            "settle": SETTLE, "crumble": CRUMBLE, "dieback": DIEBACK, "strainHours": STRAIN_HOURS, "slowed": SLOWED,
            "haste": HASTE, "poor": [POOR_FROM, POOR_TO, POOR_MAX], "text": TEXT, "restText": REST_TEXT,
            "woodyRest": WOODY_REST, "still": STILL, "lifeOf": {f.type: kind_of(f.type) for f in catalog.FLOWERS},
            "woody": [f.type for f in catalog.FLOWERS if catalog.ROOT_TYPES.get(f.type) == "woody"]}
