"""Check the flowers' needs (catalog.py WATER, TEMPERATURE, COLD) and the
conditions model (geometry/conditions.py): the weather moving water and
temperature, the soils draining, the stress building and recovering, the
status line.

    python checks/check_conditions.py
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import catalog  # noqa: E402
from geometry.conditions import (BUILD, CLIMATE, FIELD, RECOVER, STRESSES, Conditions, Needs, wet_look,  # noqa: E402
                                 water_word)

ok = True


def expect(cond, what):
    global ok
    if not cond:
        ok = False
    print(("  ok   " if cond else "  FAIL ") + what)


def run(c, seconds, kind="clear", soil="loam", dt=1 / 60):
    for _ in range(int(round(seconds / dt))):
        c.step(dt, kind, 0.0, soil)


def needs(flower):
    return Needs(flower, *catalog.needs_of(flower))


print("Needs data")
types = {f.type for f in catalog.FLOWERS}
for name, table in (("WATER", catalog.WATER), ("TEMPERATURE", catalog.TEMPERATURE), ("COLD", catalog.COLD)):
    listed = [f for flowers in table.values() for f in flowers]
    expect(len(listed) == len(set(listed)) and set(listed) <= types,
           f"{name}: every flower named once at most, all real ({len(listed)} listed)")
expect(set(f for fl in catalog.TEMPERATURE.values() for f in fl) == types, "every flower has a temperature band")
expect({k: len(v) for k, v in catalog.WATER.items()} == {"dry": 15, "moist": 9, "wet": 3}, "water bands: 15 dry, 9 moist, 3 wet")
expect({k: len(v) for k, v in catalog.TEMPERATURE.items()} == {"cool": 11, "mild": 26, "warm": 20, "hot": 3},
       "temperature bands: 11 cool, 26 mild, 20 warm, 3 hot")
expect(len(catalog.COLD["tropical"]) == 2 and len(catalog.COLD["tender"]) == 14 and len(catalog.COLD["light-frost"]) == 13,
       "cold: 2 tropical, 14 frost-tender, 13 light frost, the rest hardy")
for flower in sorted(types):
    n = needs(flower)
    lo, hi = n.water
    happy = n.severity((lo + hi) / 2, (n.temp[0] + n.temp[1]) / 2)
    if max(happy.values()) > 0:
        expect(False, f"{flower} is unstressed in the middle of its ranges ({happy})")
expect(ok, "every flower is happy in the middle of its own ranges")

print("Weather moves the sliders")
c = Conditions(needs("rose"), water=40.0, temp=18.0)
run(c, 6.0, "rain")
expect(c.water > 60.0 and c.temp < 18.0, f"rain wets the soil and cools (6 s: {c.water:.0f} %, {c.temp:.1f} °C)")
run(c, 30.0, "rain")
expect(85.0 < c.water < 100.0, f"long rain: soggy, though some drains away ({c.water:.0f} %)")
for soil, low, high in (("sandy", 75.0, 85.0), ("clay", 99.0, 100.0)):
    c = Conditions(needs("rose"), water=50.0, temp=18.0)
    run(c, 60.0, "rain", soil)
    expect(low <= c.water <= high, f"... in {soil}: {c.water:.0f} %")
for kind in ("sunny", "windy", "clear"):
    c = Conditions(needs("rose"), water=50.0, temp=18.0)
    run(c, 10.0, kind)
    expect(c.water < 50.0, f"{kind} dries the soil (10 s: {c.water:.1f} %)")
c = Conditions(needs("rose"), water=50.0, temp=18.0)
run(c, 20.0, "sunny")
expect(c.temp > 26.0, f"sun warms it (20 s: {c.temp:.1f} °C)")
c = Conditions(needs("rose"), water=50.0, temp=18.0)
run(c, 40.0, "snow")
expect(abs(c.temp - CLIMATE["snow"]["temp"]) < 1e-9 and abs(c.water - 50.0) < 1e-9,
       f"snow chills it to {CLIMATE['snow']['temp']} °C and the frozen soil keeps its water ({c.temp:.1f} °C, {c.water:.1f} %)")
c = Conditions(needs("rose"), water=30.0, temp=5.0)
c.step(0.1, "clear", 0.5, "loam")
expect(c.water > 45.0, f"melting snow wets the soil ({c.water:.1f} %)")

print("Soils drain at their own speeds")
left = {}
for soil in ("sandy", "loam", "clay"):
    c = Conditions(needs("rose"), water=95.0, temp=18.0)
    run(c, 20.0, "clear", soil)
    left[soil] = c.water
expect(left["sandy"] < left["loam"] < left["clay"], "after rain, sand drains first and clay last ("
       + ", ".join(f"{k} {v:.0f} %" for k, v in left.items()) + ")")
expect(left["clay"] > FIELD, f"clay is still soggy after 20 s ({left['clay']:.0f} %)")

print("Dragging")
c = Conditions(needs("rose"))
c.set_water(120)
c.set_temp(-30)
expect(c.water == 100.0 and c.temp == -10.0, "the sliders' values stay in range (0..100 %, -10..40 °C)")

print("Stress builds and recovers")
c = Conditions(needs("lavender"), water=95.0, temp=18.0)   # a dry-lover in soggy soil
for _ in range(int(BUILD * 60 / 2)):
    c.step(1 / 60, "clear", 0.0, "clay")
    c.set_water(95.0)
half = c.stress["too_wet"]
for _ in range(int(BUILD * 60)):
    c.step(1 / 60, "clear", 0.0, "clay")
    c.set_water(95.0)
expect(0.35 < half < 0.65 and c.stress["too_wet"] == 1.0,
       f"lavender in soggy soil: too wet builds over {BUILD:.0f} s ({half:.2f} at half, then {c.stress['too_wet']:.2f})")
expect(c.status() == "Soil: soggy · 18 °C · Too wet", c.status())
c.set_water(30.0)
for _ in range(int(RECOVER * 60 / 2)):
    c.step(1 / 60, "clear", 0.0, "clay")
    c.set_water(30.0)
expect(0.35 < c.stress["too_wet"] < 0.65, f"and recovers over {RECOVER:.0f} s ({c.stress['too_wet']:.2f} at half)")

o = Conditions(needs("orchid"), water=95.0, temp=24.0)
r = Conditions(needs("rose"), water=95.0, temp=18.0)
for _ in range(240):
    for x in (o, r):
        x.step(1 / 60, "clear", 0.0, "loam")
        x.set_water(95.0)
expect(o.stress["too_wet"] > 1.8 * r.stress["too_wet"] * 0.99, f"the orchid's roots rot twice as fast "
       f"({o.stress['too_wet']:.2f} vs the rose's {r.stress['too_wet']:.2f} after 4 s)")
h, rose = needs("hydrangea"), needs("rose")
expect(h.severity(60, 23)["too_hot"] > 0 and rose.severity(60, 23)["too_hot"] == 0,
       "the hydrangea droops in heat sooner than the rose (23 °C)")

print("Cold")
for flower, temp, harmed in (("orchid", 9.0, True), ("orchid", 18.0, False), ("dahlia", 0.0, True), ("dahlia", 8.0, False),
                             ("snapdragon", -5.0, True), ("snapdragon", 2.0, False), ("rose", -4.0, True),
                             ("rose", 3.0, False), ("kale", -6.0, True)):
    s = needs(flower).severity(50, temp)["too_cold"]
    expect((s > 0.3) == harmed, f"{flower} at {temp:.0f} °C: {'harmed' if harmed else 'fine'} ({s:.2f})")
expect(needs("rose").severity(50, -8)["too_cold"] <= 0.35 + 1e-9, "a hardy rose: only its open flowers frost (at most 0.35)")

print("Hot")
for flower, temp, hot in (("tulip", 24.0, True), ("tulip", 15.0, False), ("zinnia", 34.0, False), ("zinnia", 38.0, True),
                          ("rose", 31.0, True)):
    s = needs(flower).severity(50, temp)["too_hot"]
    expect((s > 0.3) == hot, f"{flower} at {temp:.0f} °C: {'too hot' if hot else 'fine'} ({s:.2f})")

print("Words")
expect([water_word(w) for w in (5, 20, 50, 70, 90)] == ["parched", "dry", "moist", "wet", "soggy"], "water words")
expect(wet_look(20) == 0.0 and wet_look(85) == 1.0 and 0 < wet_look(60) < 1, "the soil looks wet from 35 % to 85 %")
c = Conditions(needs("rose"), water=50.0, temp=18.0)
expect(c.status() == "Soil: moist · 18 °C · Happy", c.status())
c.stress.update(too_wet=0.6, too_hot=0.8)
expect(c.status() == "Soil: moist · 18 °C · Too hot and too wet", c.status())
expect(STRESSES[:4] == ("too_wet", "too_dry", "too_cold", "too_hot") and set(STRESSES[4:]) == {"hungry", "overfed", "wind"},
       "four weather stresses, then hungry, overfed and wind")

# the soil's food (nutrients), the wind, mulch
from geometry.conditions import Needs as _N  # noqa: E402
sun = Conditions(_N("sunflower"))
expect(sun.nutrients == 67.5, f"a sunflower starts fed in the middle of its band ({sun.nutrients})")
for _ in range(600):
    sun.step(0.1, "clear", 0.0, "sandy")
expect(sun.nutrients < 67.5 - 5, f"in lean sand the food drifts down ({sun.nutrients:.1f} after 60 s)")
wet = Conditions(_N("sunflower")); dry = Conditions(_N("sunflower"))
for _ in range(300):
    wet.step(0.1, "rain", 0.0, "sandy"); dry.step(0.1, "clear", 0.0, "sandy")
expect(wet.nutrients < dry.nutrients - 5, f"rain washes it out ({wet.nutrients:.1f} vs {dry.nutrients:.1f})")
sun.set_nutrients(10.0)
for _ in range(600):
    sun.step(0.1, "clear", 0.0, "loam")
expect(sun.stress["hungry"] > 0.3, f"a starved sunflower goes hungry ({sun.stress['hungry']:.2f})")
lav = Conditions(_N("lavender")); lav.set_nutrients(95.0)
for _ in range(300):
    lav.step(0.1, "clear", 0.0, "sandy")
expect(lav.stress["overfed"] > 0.3, f"overfed lavender burns ({lav.stress['overfed']:.2f})")
a, b = Conditions(_N("delphinium")), Conditions(_N("delphinium"))
for _ in range(300):
    a.step(0.1, "windy", 0.0, "loam", wind=0.9); b.step(0.1, "windy", 0.0, "loam", wind=0.9, stake=1.0)
expect(a.stress["wind"] > 0.3 and b.stress["wind"] < 0.05, f"wind batters a delphinium, a stake holds it ({a.stress['wind']:.2f} / {b.stress['wind']:.2f})")
a, b = Conditions(_N("lily")), Conditions(_N("lily"))
for _ in range(300):
    a.step(0.1, "sunny", 0.0, "loam"); b.step(0.1, "sunny", 0.0, "loam", mulch=1.0)
expect(b.water > a.water + 5, f"mulch keeps the soil moist ({b.water:.0f} % vs {a.water:.0f} %)")
garden = Conditions(_N("delphinium"))
for _ in range(300):
    garden.step(0.1, "storm", 0.0, "loam")
expect(garden.stress["wind"] == 0.0, "the Garden's plants are sheltered from the wind")

# Symptom labels (geometry/symptoms.py): the part's strongest shown stress with a card; none when happy.
from geometry.helpers import PARTS  # noqa: E402
from geometry.conditions import SHOWS, START_TEMP  # noqa: E402
from geometry.symptoms import CARDS, needs_note, symptom_card  # noqa: E402
# A new plant goes into soil watered to suit it: no flower arrives stressed, whatever the last one had.
arrivals = []
for flower in catalog.FLOWERS:
    c = Conditions(needs("lily"), 3.0, START_TEMP)
    c.stress["too_dry"] = 1.0
    c.plant(needs(flower.type))
    arrivals.append((flower.type, max(needs(flower.type).severity(c.water, c.temp).values()), c.stress["too_dry"]))
worst = max(arrivals, key=lambda a: a[1])
expect(all(s == 0 and d == 0 for _, s, d in arrivals), f"every flower arrives happy at {START_TEMP} °C (worst {worst})")

calm = dict.fromkeys(STRESSES, 0.0)
expect(all(symptom_card(p, calm) is None for p in PARTS), "happy: every label keeps its part's name")
expect(all(name in STRESSES for cards in CARDS.values() for name in cards), "symptom cards only for known stresses")
expect(all(p in PARTS for p in CARDS), "symptom cards only for known parts")
expect(symptom_card("leaf", {**calm, "too_wet": 0.9})[0] == "Yellowing leaf", "too wet: Yellowing leaf")
expect(symptom_card("roots", {**calm, "too_wet": 0.5})[0] == "Rotting roots", "too wet: Rotting roots")
expect(symptom_card("roots", {**calm, "too_wet": 0.2})[0] == "Roots at risk", "a little too wet: Roots at risk")
expect(symptom_card("roots", {**calm, "too_wet": 0.9}, "", {"too_wet": 0.9})[0] == "Roots at risk"
       and symptom_card("roots", {**calm, "too_wet": 0.9}, "", {"too_wet": 1.0})[0] == "Rotting roots",
       "Flower Sim: at risk until roots are lost, then Rotting roots")
expect(symptom_card("leaf", {**calm, "too_wet": 0.3, "too_dry": 0.0, "too_hot": 0.6})[0] == "Scorched leaf",
       "the strongest stress wins")
expect(symptom_card("leaf", {**calm, "too_dry": SHOWS * 0.9}) is None, "below SHOWS: nothing shows")
expect(symptom_card("roots", {**calm, "too_cold": 1.0}) is None, "a stress a part has no card for: its own name")
expect(symptom_card("floret", {**calm, "too_hot": 1.0})[0] == "Faded floret", "florets as petals")
note = needs_note("Lily", needs("lily"))
expect(note == "Lily: happiest at 30\u201365 % water, 10\u201324 \u00b0C and 50\u201385 food.", f"needs note: {note}")
expect(symptom_card("stem", {**calm, "too_dry": 1.0}, note)[2] == note, "the card's note says what it likes")
print("ALL PASS" if ok else "SOME FAILED")
