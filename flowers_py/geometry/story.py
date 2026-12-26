"""Flower Sim's "What's happening" card: what is happening to the plant, and why.

    story = Story(sim); every frame: story.update(dt, speed, stage) -> the message now

Hints say what to do; this says what is going on: where the flower is from as a run starts, what each growth
stage does, why a problem harms it and when it is getting over it, why an action helps (yours or Autoplay's),
facts while all is well, and what helped and hurt most when the run ends. A message is a dict: key,
kind (start, stage, trouble, better, action, fact, end), title, text, note ("" if none), part (LIT: the part of the
plant that lights up while it is new, or "").

One message at a time, held long enough to read (_hold: real seconds, whatever the sim's speed). What waits is
shown by rank: trouble, then actions, then stages; facts only when nothing else is going on. Your own action
is answered at once; Autoplay's wait their turn. At 4x (FAST) only the important ones show.

The page does the same (web/garden/story.js, line for line; story_data brings the words; checks/check_story.py
compares whole runs).
"""
import catalog
from geometry.conditions import SHOWS, STAKE_HOLDS, STRESSES
from geometry.facts import ABOUT, FACTS, care_for
from geometry.part_info import PARTS
from geometry.symptoms import HARMED

RANK = {"fact": 0, "again": 1, "stage": 2, "better": 2, "start": 3, "action": 3, "trouble": 4, "yours": 5, "end": 6}
#        (again: one of Autoplay's it has used before; yours: the player's own action)
CUTS_IN = 2            # a message of this rank or less makes way for a higher one before it has been read
FAST = 4               # at this speed ...
FAST_RANK = 2          # ... only this rank and up
MIN_SHOW = 2.5         # s: no message goes sooner than this
HOLD, PER_CHAR, HOLD_MIN, HOLD_MAX = 1.5, 0.05, 4.0, 11.0   # s to read a message: HOLD + PER_CHAR a letter
START_MAX = 6.0        # the first message makes way sooner: the run is on
LINGER = 8.0           # an action's message stays this much longer before a trouble that is still on comes back
FACT_HOLD = 16.0       # s for each fact, while all is well
WAIT = 12.0            # an action's message not shown by then is stale
AGAIN_BELOW = 0.5      # a stress must fall under this share of SHOWS before it is news again
LIGHT = 5.0            # s its part of the plant is lit
HURT = 1.0             # seconds of full stress beyond what it tolerates that count as "hurt" at the end

# What lights up for each part (the first the flower has a label for).
LIT = {"roots": ("roots",), "stem": ("stem",), "leaf": ("leaf", "stem"), "bud": ("bud", "petal", "floret"),
       "flower": ("petal", "floret")}

STAGES = {   # growth stage (geometry/growth.py STAGES) -> (title, text, part)
    "Seed": ("The seed wakes", "The seed drinks, splits, and sends its first root down.", ""),
    "Roots": ("Roots first", "The first roots spread out. They hold the plant still and start bringing up water and "
                             "food from the soil.", "roots"),
    "Stem": ("The stem climbs", "It grows toward the light. Inside it, fine tubes carry water up from the roots and "
                                "sugar down from the leaves.", "stem"),
    "Leaves": ("The leaves open", "They start making the plant's food from light, water and air. Healthy leaves now "
                                  "mean faster growth.", "leaf"),
    "Bud": ("Buds form", "The flowers are ready but closed tight, to protect the parts inside. A thirsty or hungry "
                         "plant makes fewer of them.", "bud"),
    "Flower": ("In bloom", "Color, scent and nectar call in the animals that carry its pollen. The healthier the "
                           "plant is now, the better the bloom.", "flower"),
}
TROUBLE = {   # stress -> (title, text, part); {low} etc.: _numbers (what it is now is on the dock, and moves)
    "too_wet": ("Roots at risk", "The soil is wetter than this plant likes ({low}–{high} %). Water has filled the gaps "
                                 "where the roots get their air.", "roots"),
    "rot": ("The roots are rotting", "The soil stayed wet too long. Roots without air die and turn soft, and with "
                                     "fewer roots the plant drinks and eats less.", "roots"),
    "too_dry": ("Thirsty", "The soil is drier than this plant likes ({low}–{high} %). Without water the leaves go limp "
                           "and stop making food.", "leaf"),
    "too_cold": ("Too cold", "It is colder than this plant can take. Cold slows everything inside it, and frost draws "
                             "the water out of its cells and bursts them.", "leaf"),
    "too_hot": ("Too hot", "It is warmer than this plant likes (up to {warm} °C). Its leaves lose water faster than "
                           "the roots can bring it up.", "leaf"),
    "hungry": ("Hungry", "The soil is short of food (this plant likes {lean}–{rich}). It takes what it lacks from its "
                         "old leaves: they turn yellow and it grows slowly.", "leaf"),
    "overfed": ("Too much food", "The soil holds more food than this plant likes ({lean}–{rich}). The extra salts pull "
                                 "water out of the roots instead of in.", "roots"),
    "burn": ("The roots are burning", "Salts from too much fertilizer are drying out the root tips, so the plant "
                                      "can't drink even from moist soil.", "roots"),
    "wind": ("Battered by wind", "The wind is stronger than this plant can take. It tears leaves and petals, and can "
                                 "snap the stem.", "stem"),
    "dormant": ("Gone to rest", "It is so cold that the plant has stopped growing to sit it out. Resting, it is "
                                "harmed much less. It wakes when it warms up.", "stem"),
}
BETTER = {   # the same, once its cause has gone and only the effect is left (_eased)
    "too_wet": ("The soil is draining", "Air is getting back to the roots, and new ones grow in as it dries.", "roots"),
    "too_dry": ("Drinking again", "The soil is moist enough again. Water is rising through the stem, and the leaves "
                                  "are firming up.", "leaf"),
    "too_cold": ("Warming up", "The cold has stopped harming it, and it can start to recover.", "leaf"),
    "too_hot": ("Cooling down", "The roots can keep up with the leaves again, so the leaves fill back out.", "leaf"),
    "hungry": ("Fed again", "The soil has food again. New leaves come in green, though the old yellow ones won't.", "leaf"),
    "overfed": ("The salts are easing", "Water moves into the roots again, as it should.", "roots"),
    "wind": ("Out of the wind", "The wind no longer bends it too far. Torn leaves stay torn, but new ones replace "
                                "them.", "stem"),
}
RANGE = {   # a trouble's note, if the flower's care line has nothing on it
    "too_wet": "", "too_dry": "", "too_cold": "It likes {cool}–{warm} °C.", "too_hot": "", "hungry": "",
    "overfed": "", "wind": "",
}
ABOUT_STRESS = {"rot": "too_wet", "burn": "overfed"}   # the stress behind a trouble (else its own name)

ACTIONS = {   # (action, how it was) -> (title, text, part, whether it helped)
    ("water", "dry"): ("Watered", "The dry soil is moist again, so the roots can drink and the leaves can firm up.", "roots", True),
    ("water", "fine"): ("Watered", "The soil had enough already. This is a reserve for sun and wind, but a lot more "
                                   "would push the air out of it.", "roots", False),
    ("water", "wet"): ("Watered", "The soil is now wetter than it likes. Water fills the gaps where the roots get "
                                  "their air, so let it dry.", "roots", False),
    ("cover", "wet"): ("Covered", "The {weather} is kept off, so the soil can drain and the roots get air again.", "roots", True),
    ("cover", "dry"): ("Covered", "The {weather} is kept off, but this soil is dry: the {weather} would have watered it "
                                  "for free.", "roots", False),
    ("cover", "sun"): ("Covered", "The shade keeps the leaves cooler, and the soil dries more slowly.", "leaf", True),
    ("cover", "fine"): ("Covered", "There is little to keep off right now. A cover helps most in rain, snow or strong sun.", "", False),
    ("heat", "cold"): ("Heat lamp on", "The air around the plant warms up, so the cold stops harming its leaves and it can "
                                       "keep growing.", "leaf", True),
    ("heat", "fine"): ("Heat lamp on", "It was warm enough already. Much hotter, and its leaves lose water faster than "
                                       "the roots can bring it up.", "leaf", False),
    ("feed", "hungry"): ("Fed", "Nitrogen for green leaves, phosphorus and potassium for roots and flowers: it can "
                                "grow at full speed again.", "leaf", True),
    ("feed", "fine"): ("Fed", "It had enough for now. Growing uses food up, so this will be needed later.", "leaf", False),
    ("feed", "much"): ("Fed", "That is more than it can use. The extra salts pull water out of the roots; watering "
                              "washes them away.", "roots", False),
    ("mulch", "dry"): ("Mulched", "The mulch shades the soil like a blanket: sun and wind take less water out of it.", "roots", True),
    ("mulch", "fine"): ("Mulched", "The mulch slows how fast the soil dries, and how fast heat and cold reach the "
                                   "plant.", "roots", False),
    ("stake", "windy"): ("Staked", "The cane holds the stem, so the wind can't bend it until it snaps.", "stem", True),
    ("stake", "fine"): ("Staked", "It is calm now, but the cane stays for the whole run and will hold the stem when "
                                  "wind comes.", "stem", True),
}

HURTS = {"too_wet": "soggy soil", "too_dry": "dry soil", "too_cold": "the cold", "too_hot": "the heat",
         "hungry": "too little food", "overfed": "too much fertilizer", "wind": "the wind"}
HELPS = {"water": "watering", "cover": "the cover", "heat": "the Heat lamp", "feed": "feeding", "mulch": "the mulch",
         "stake": "the stake"}
NEXT = {   # the one thing to try next time
    "too_wet": "Next time, cover it as soon as rain falls on wet soil, and don't water just before rain.",
    "too_dry": "Next time, water before the soil falls under {low} %, and mulch before sun or wind.",
    "too_cold": "Next time, switch on the Heat lamp as the cold arrives: the forecast shows it coming.",
    "too_hot": "Next time, cover it as strong sun starts: shade keeps it cooler.",
    "hungry": "Next time, feed it before its food falls under {lean}: growing uses it up.",
    "overfed": "Next time, wait until its food is under {room} before you feed it.",
    "wind": "Next time, stake it early: one stake holds for the whole run.",
    "": "Next time, try it with Hints and Autoplay off.",
}
ENDS = {"won": "It made it", "dead": "It died", "time": "Out of time"}
HURT_MOST, HURT_NONE = "What hurt most: {hurt}.", "Nothing hurt it for long."
HELPED_MOST, HELPED_NONE = "What helped most: {help}.", "No action helped it much."
CARD_TITLE = "What's happening"
FACT_TITLES = {"fact": "Did you know?", "care": "What it needs", "home": "Where it's from"}
LEAFY = ("Leaves", "Bud", "Flower")   # the stages with leaves to talk about


def more_of(flower_type):
    """More to say about this flower while all is well: (title, text, part), about its soil, needs and parts."""
    notes = [("Its soil", catalog.SOIL_NOTES.get(flower_type)), ("What it needs", catalog.NEEDS_NOTES.get(flower_type))]
    return ([(title, text, "") for title, text in notes if text]
            + [("What the leaves do", PARTS["leaf"][1], "leaf"), ("What the stem does", PARTS["stem"][1], "stem")])


def story_data():
    """What web/garden/story.js needs (build_web.py puts it in the page)."""
    names = ("RANK CUTS_IN FAST FAST_RANK MIN_SHOW HOLD PER_CHAR HOLD_MIN HOLD_MAX START_MAX LINGER FACT_HOLD WAIT "
             "AGAIN_BELOW LIGHT HURT LIT STAGES TROUBLE BETTER LEAFY RANGE ABOUT_STRESS HURTS HELPS NEXT ENDS HURT_MOST HURT_NONE "
             "HELPED_MOST HELPED_NONE CARD_TITLE FACT_TITLES")
    data = {k: globals()[k] for k in names.split()}
    data["ACTIONS"] = {f"{action} {how}": v for (action, how), v in ACTIONS.items()}
    data["HARMED"] = HARMED
    data["facts"] = {t: list(v) for t, v in FACTS.items()}
    data["more"] = {t: more_of(t) for t in FACTS}
    data["careFor"] = {t: {k: care_for(t, k) for k in ABOUT if care_for(t, k)} for t in FACTS}
    return data


class Story:
    """The card for one run (sim: geometry/sim.py Sim), made as the run begins."""

    def __init__(self, sim):
        self.sim = sim
        self.flower = sim.needs.flower_type
        self.clock = 0.0             # real seconds since the run began
        self.now = None              # the message on the card (from the start: where it is from)
        self.age = self.hold = 0.0   # how long it has been there, and how long it needs to be read
        self.rank = 0
        self.waiting = {}            # key -> (rank, order, when, message)
        self.order = 0
        self.stage = None
        self.on = set()              # stresses told of and not yet over
        self.real = set()            # "rot" / "burn" told of
        self.rested = False
        self.logged = 0              # actions of the run's log seen
        self.used = {}               # action -> times it helped
        self.said = set()            # actions told of before
        self.hurt = {k: 0.0 for k in STRESSES}
        self.seen = sim.time
        self.facts = 0               # facts said
        self.told = set()            # the titles of the stages told of
        home, care, _ = FACTS[self.flower]
        self._show(self._message("start", "start", FACT_TITLES["home"], home, care, ""), RANK["start"])

    # -- words --
    def _numbers(self):
        from geometry.sim import FEED_ADD, _n
        n = self.sim.needs
        return {"low": _n(n.water[0]), "high": _n(n.water[1]), "cool": _n(n.temp[0]), "warm": _n(n.temp[1]), "lean": _n(n.feed[0]),
                "rich": _n(n.feed[1]), "room": _n(n.feed[1] - FEED_ADD), "weather": self._weather()}

    def _weather(self):
        return {"rain": "rain", "storm": "storm", "snow": "snow", "fog": "fog's drizzle"}.get(self.sim.weather_kind, "weather")

    @staticmethod
    def _message(key, kind, title, text, note, part):
        return {"key": key, "kind": kind, "title": title, "text": text, "note": note, "part": part}

    def _trouble(self, name):
        title, text, part = TROUBLE[name]
        numbers = self._numbers()
        note = ""
        if name != "dormant":
            stress = ABOUT_STRESS.get(name, name)
            note = care_for(self.flower, stress) or RANGE[stress].format(**numbers)
        return self._message(name, "trouble", title, text.format(**numbers), note, part)

    def _better(self, name):
        title, text, part = BETTER[ABOUT_STRESS.get(name, name)]
        return self._message("better " + name, "better", title, text, "", part)

    def _eased(self, name):
        """Whether what caused this trouble has gone, and the plant only has to get over it."""
        if name == "dormant":
            return False
        from geometry.sim import gust_of
        sim, c = self.sim, self.sim.cond
        wind = gust_of(sim.weather_kind) * (1.0 - STAKE_HOLDS * (1.0 if sim.staked else 0.0))
        return sim.needs.severity(c.water, c.temp, c.nutrients, wind)[ABOUT_STRESS.get(name, name)] < SHOWS

    def _action(self, name):
        how = self._how(name)
        title, text, part, good = ACTIONS[name, how]
        if good:
            self.used[name] = self.used.get(name, 0) + 1
        return self._message("act " + name, "action", title, text.format(**self._numbers()), "", part)

    def _how(self, name):
        """How things were when this action was used: which of its texts fits (ACTIONS)."""
        from geometry.sim import FEED_ADD, WATER_ADD, gust_of
        n, c, kind = self.sim.needs, self.sim.cond, self.sim.weather_kind
        if name == "water":
            return "wet" if c.water > n.water[1] else "dry" if c.water - WATER_ADD < n.water[0] + 5.0 else "fine"
        if name == "cover":
            if kind in ("rain", "storm", "snow", "fog"):
                return "dry" if c.water < n.water[0] + 5.0 else "wet"
            return "sun" if kind == "sunny" else "fine"
        if name == "heat":
            return "cold" if c.temp < max(n.temp[0], n.limit + 5.0) + 1.0 else "fine"
        if name == "feed":
            return "much" if c.nutrients > n.feed[1] + 5.0 else "hungry" if c.nutrients - FEED_ADD < n.feed[0] + 4.0 else "fine"
        if name == "mulch":
            return "dry" if kind in ("sunny", "windy") else "fine"
        return "windy" if gust_of(kind) > n.wind - 0.05 else "fine"

    def _fact(self):
        """The next thing to say while all is well: a fact, what this stage does if that is not told yet, what it
        needs, more about it, where it's from; then round again."""
        home, care, fact = FACTS[self.flower]
        said = ([(FACT_TITLES["fact"], fact, ""), STAGES.get(self.stage, ("", "", "")), (FACT_TITLES["care"], care, "")]
                + more_of(self.flower) + [(FACT_TITLES["home"], home, "")])
        while True:
            i = self.facts % len(said)
            title, text, part = said[i]
            self.facts += 1
            if (i == 1 and (not title or title in self.told)) or (i > 2 and part and self.stage not in LEAFY):
                continue
            return self._message("stage" if i == 1 else "fact", "fact", title, text, "", part)

    def _end(self):
        sim = self.sim
        worst = ""
        for k in STRESSES:
            if self.hurt[k] >= HURT and (not worst or self.hurt[k] > self.hurt[worst]):
                worst = k
        best = ""
        for k in HELPS:
            if self.used.get(k, 0) > 0 and (not best or self.used[k] > self.used[best]):
                best = k
        title = ENDS["won" if sim.result == "won" else "dead" if sim.health <= 0.0 else "time"]
        text = ((HURT_MOST.format(hurt=HURTS[worst]) if worst else HURT_NONE) + " "
                + (HELPED_MOST.format(help=HELPS[best]) if best else HELPED_NONE))
        return self._message("end", "end", title, text, NEXT[worst].format(**self._numbers()), "")

    # -- what happens --
    def _wait(self, key, rank, message):
        self.order += 1
        self.waiting[key] = (RANK[rank], self.order, self.clock, message)

    def _troubles(self):
        """What is wrong now (TROUBLE), worst first."""
        sim, s = self.sim, self.sim.cond.stress
        out = []
        for k in sorted(STRESSES, key=lambda k: -s[k]):
            if s[k] < SHOWS or (k == "too_cold" and sim.dormant):
                continue
            if k in sim.harmed and sim.harmed[k] >= HARMED:
                k = "rot" if k == "too_wet" else "burn"
            out.append(k)
        return out + ["dormant"] if sim.dormant else out   # (resting is no harm: last)

    def _watch(self, stage):
        sim, s = self.sim, self.sim.cond.stress
        dt = sim.time - self.seen
        self.seen = sim.time
        from geometry.sim import DORMANT_HURT, HUNGER_HURT, TOLERATE
        for k in STRESSES:
            hurts = s[k] * (DORMANT_HURT if k == "too_cold" and sim.dormant else HUNGER_HURT if k == "hungry" else 1.0)
            self.hurt[k] += max(0.0, hurts - TOLERATE) * dt
        for _, name in sim.log[self.logged:]:
            again = name in self.said
            self.said.add(name)
            self._wait("act " + name, "yours" if not sim.auto else "again" if again else "action", self._action(name))
        self.logged = len(sim.log)
        if stage != self.stage:
            if self.stage is not None and stage in STAGES:
                title, text, part = STAGES[stage]
                self._wait("stage", "stage", self._message("stage", "stage", title, text, "", part))
            self.stage = stage
        for k in sorted(STRESSES, key=lambda k: s[k]):   # (the worst last: it is shown first)
            if s[k] >= SHOWS and k not in self.on and not (k == "too_cold" and sim.dormant):
                self.on.add(k)
                self._wait(k, "trouble", self._trouble(k))
            elif s[k] < SHOWS * AGAIN_BELOW:
                self.on.discard(k)
        for name, k in (("rot", "too_wet"), ("burn", "overfed")):
            real = sim.harmed[k] >= HARMED
            if real and name not in self.real:
                self.real.add(name)
                self._wait(name, "trouble", self._trouble(name))
            elif sim.harmed[k] <= 0.0:
                self.real.discard(name)
        if sim.dormant and not self.rested:
            self._wait("dormant", "trouble", self._trouble("dormant"))
        self.rested = sim.dormant

    # -- what shows --
    def _hold(self, message):
        letters = len(message["title"]) + len(message["text"]) + len(message["note"])
        hold = min(max(HOLD + PER_CHAR * letters, HOLD_MIN), HOLD_MAX)
        return min(hold, START_MAX) if message["kind"] == "start" else hold

    def _show(self, message, rank):
        self.now, self.rank, self.age, self.hold = message, rank, 0.0, self._hold(message)
        if message["key"] == "stage":
            self.told.add(message["title"])

    def _may_follow(self, rank, message):
        """Whether this message may take the card now."""
        if self.age >= self.hold:
            return True
        if self.age < MIN_SHOW:
            return False
        if message["kind"] == "action" and not self.sim.auto:   # what you just did
            return True
        if ABOUT_STRESS.get(message["key"]) == self.now["key"]:   # at risk no more: it is rotting (as the label says)
            return True
        return self.rank <= CUTS_IN and rank > self.rank

    def update(self, dt, speed, stage):
        """The message now. dt: real seconds since the last (0 while paused); speed: the sim's; stage: the
        growth stage shown (geometry/growth.py STAGES)."""
        self.clock += dt
        self.age += dt
        self._watch(stage)
        if self.sim.result is not None:
            if self.now["kind"] != "end":
                self.waiting = {}
                self._show(self._end(), RANK["end"])
            return self.now
        troubles = self._troubles()
        best = None
        for key in list(self.waiting):
            rank, order, when, message = self.waiting[key]
            stale = (key not in troubles or self._eased(key) if message["kind"] == "trouble" else
                     self.clock - when > WAIT if message["kind"] in ("action", "stage") else False)
            if stale:
                del self.waiting[key]
            elif not (speed >= FAST and rank < FAST_RANK) and (best is None or (rank, order) > best[:2]):
                best = (rank, order, key, message)
        if best is not None:
            rank, _, key, message = best
            if self._may_follow(rank, message):
                del self.waiting[key]
                self._show(message, rank)
            return self.now
        if self.age < self.hold:
            return self.now
        kind, key = self.now["kind"], self.now["key"]
        if troubles:   # still in trouble: back to what is wrong now, or to how it is getting over it
            if kind == "action" and self.age < self.hold + LINGER:
                return self.now
            still = [k for k in troubles if not self._eased(k)]
            if still and not (kind == "trouble" and key in still):
                self._show(self._trouble(still[0]), RANK["trouble"])
            elif not still and not (kind == "better" and key[7:] in troubles):
                self._show(self._better(troubles[0]), RANK["better"])
        elif kind != "fact" or (self.age >= FACT_HOLD and speed < FAST):
            self._show(self._fact(), RANK["fact"])
        return self.now

    def lit(self):
        """The parts to light up now (label parts, the first the flower has), or ()."""
        return LIT.get(self.now["part"], ()) if self.age < LIGHT else ()
