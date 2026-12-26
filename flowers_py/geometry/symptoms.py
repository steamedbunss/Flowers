"""What a stressed plant's labels say (geometry/conditions.py stresses).

When the plant is too wet, too dry, too cold or too hot (a stress of at least
conditions.SHOWS), the labels of the parts that show it change: "Leaf" becomes
"Yellowing leaf", and its card says what is happening, why, and what helps.
Each part shows its strongest stress that has a card here (CARDS); a part with
none keeps its own label. Gentle: the plant recovers when its conditions do.

symptom_card(part, stress, needs_note, harmed) -> (title, text, note) or None
    stress: {"too_wet": 0..1, ...}; needs_note: what this flower likes
    (the card's note, e.g. "Lily: happiest at 30-65 % water and 10-24 °C");
    harmed: Flower Sim's count of the roots lost (geometry/sim.py Sim.harmed).
The roots are only "at risk" (RISKS) until the harm is real: in the Sim, once
HARMED roots are lost; in the Garden, which has no such count, from HARMS_AT.
needs_note(title, needs) -> that note, from conditions.Needs.
The page has the same (web/garden/labels.js symptomCard; CARDS goes over in
build_web.py's conditions data).
"""
from .conditions import SHOWS, STRESSES

_BLOOM = ("petal", "floret")
_MIDDLE = ("disk", "center", "stamen", "pistil")

# part -> stress -> (title, text)
CARDS = {
    "leaf": {
        "too_wet": ("Yellowing leaf",
                    "Waterlogged roots can't breathe, so they stop taking up nutrients. The oldest, lowest "
                    "leaves turn yellow first, in patches, and the plant droops even though the soil is wet. "
                    "Let the soil dry out before watering again."),
        "too_dry": ("Crisp brown leaf tip",
                    "With too little water the plant loses more through its leaves than its roots can replace. "
                    "The edges and tips, furthest from the veins, dry out first and turn brown and crisp. "
                    "Water deeply, then keep the soil evenly moist."),
        "too_cold": ("Frost-bitten leaf",
                     "Ice crystals form inside the leaf and break its cells. The leaf goes dark and limp, "
                     "with a frosty sheen. Warmth brings back what wasn't killed; tender plants need shelter "
                     "before it freezes."),
        "too_hot": ("Scorched leaf",
                    "In strong heat the leaf can't cool itself fast enough. Its edges scorch brown, and the "
                    "plant wilts in the afternoon to save water. Shade and a cooler spot help."),
    },
    "stem": {
        "too_wet": ("Yellowing stem base",
                    "Soggy soil keeps the base of the stem wet, and it starts to soften and yellow. Rot can "
                    "creep up from the roots. Let the soil drain and dry a little."),
        "too_dry": ("Wilting stem",
                    "Stems stay upright because their cells are full of water. Short of water, they go "
                    "soft and the plant slumps. It stands up again within hours of a good watering."),
        "too_cold": ("Frosted stem",
                     "Frost has settled on the stem and chilled it through. Hardy plants shrug it off; "
                     "tender ones go soft where the ice formed."),
        "too_hot": ("Wilting stem",
                    "The heat draws water out faster than the roots can bring it up, so the stem loses its "
                    "stiffness and the plant leans. It recovers in the cool of the evening."),
    },
    "roots": {
        "too_wet": ("Rotting roots",
                    "In waterlogged soil there is no air, and the roots suffocate. They turn brown and soft "
                    "instead of pale and firm, and can no longer feed the plant. Water less and let the soil drain."),
        "too_dry": ("Thirsty roots",
                    "The soil around the roots has dried out, so they have nothing to draw up. Roots grow "
                    "deeper looking for water, but the plant above wilts first."),
    },
    "petal": {
        "too_hot": ("Faded petal",
                    "Heat and strong sun break down the pigments in the petals, washing the colour out, "
                    "and the flower droops and goes over sooner. Flowers last longer somewhere cooler."),
        "too_cold": ("Frosted petal",
                     "Petals are thin and full of water, so frost marks them quickly: a frosty sheen, then "
                     "darker, limp patches. Open flowers are the first part to suffer."),
        "too_dry": ("Drooping flower",
                    "Without enough water the flower stalk can't hold the head up, and the petals go limp. "
                    "Flowers are the plant's first saving: it lets them droop before its leaves."),
    },
    "bud": {
        "too_dry": ("Drooping bud",
                    "Short of water, the plant can't open its buds; they hang and may drop without opening."),
        "too_cold": ("Frosted bud",
                     "A cold snap has frosted the bud. Buds are tougher than open flowers, but hard frost "
                     "can stop them opening."),
        "too_hot": ("Drooping bud",
                    "In the heat the bud hangs to save water, and may open early and fade fast."),
    },
}
# Hungry, overfed and wind-battered (render/motion.py uStress2): pale yellowing, fertilizer burn, torn edges.
CARDS["leaf"].update({
    "hungry": ("Pale yellow leaf",
               "Short of food, the plant moves nitrogen from its oldest leaves to its newest, so the lower "
               "leaves turn evenly pale yellow-green and growth slows. A dose of fertilizer greens it up "
               "within days."),
    "overfed": ("Burnt leaf edge",
                "Too much fertilizer leaves salts in the soil that pull water out of the roots. The leaf "
                "edges brown and crisp as if dry, even in moist soil. Water deeply to wash the salts through, "
                "and feed less."),
    "wind": ("Torn leaf",
             "Strong wind whips the leaves against each other and the stem, bruising and tearing them; "
             "the torn edges brown. A stake or shelter keeps the plant still."),
})
CARDS["stem"].update({
    "hungry": ("Thin, weak stem",
               "Without enough food the plant can't build strong stems: they stay thin and pale, and the "
               "flowers come small. Feed it and new growth thickens."),
    "wind": ("Bent stem",
             "The wind rocks the plant at its base and bends the stem, loosening the roots; tall stems "
             "can snap or flop. Tie it to a stake."),
})
CARDS["roots"]["overfed"] = ("Burnt roots",
                             "Fertilizer salts around the roots draw water out of them: the root tips brown and "
                             "stop growing. Flush the soil with plenty of water and hold off feeding.")
CARDS["petal"].update({
    "hungry": ("Small, pale flower",
               "A hungry plant has little to put into its flowers: they open smaller and paler, and fewer of "
               "them. Feeding helps the next flowers."),
    "wind": ("Battered petal",
             "Petals are thin and easily bruised: the wind tears and browns them and shakes the flower "
             "loose. Staked and sheltered flowers last longer."),
})
CARDS["bud"]["hungry"] = ("Stunted bud",
                          "Short of food, the plant holds back its buds: they stay small and some never open.")
CARDS["floret"] = {k: (title.replace("petal", "floret"), text) for k, (title, text) in CARDS["petal"].items()}
for _part in _MIDDLE:
    CARDS[_part] = {"too_cold": (f"Frosted {_part}",
                                 "Frost has settled on the flower's middle. Its pollen and stigma are delicate; "
                                 "a hard frost can stop it setting seed.")}

# The roots before the harm is done: the soil is wrong already, the roots are still sound.
RISKS = {
    "too_wet": ("Roots at risk",
                "The soil is so wet that the roots are running out of air. They are still sound: if the soil "
                "drains now, they won't rot."),
    "overfed": ("Roots at risk",
                "Fertilizer salts are building up around the roots. They are still sound: water washes the "
                "salts away before they burn."),
}
HARMED, HARMS_AT = 1.0, 0.4


def harm_is_real(name, stress, harmed=None):
    """Whether this stress has begun to harm the roots (else they are only at risk)."""
    return harmed[name] >= HARMED if harmed is not None else stress.get(name, 0.0) >= HARMS_AT


def needs_note(title, needs):
    """The card's note: what this flower likes (needs: geometry/conditions.py Needs)."""
    (w0, w1), (t0, t1), (f0, f1) = needs.water, needs.temp[:2], needs.feed
    return f"{title}: happiest at {w0:.0f}–{w1:.0f} % water, {t0:.0f}–{t1:.0f} °C and {f0:.0f}–{f1:.0f} food."


def symptom_card(part, stress, note="", harmed=None):
    """(title, text, note) for this part of a plant this stressed, or None: it shows nothing."""
    cards = CARDS.get(part)
    if not cards:
        return None
    shown = [(stress.get(name, 0.0), name) for name in STRESSES if name in cards and stress.get(name, 0.0) >= SHOWS]
    if not shown:
        return None
    _, name = max(shown)
    title, text = cards[name]
    if part == "roots" and name in RISKS and not harm_is_real(name, stress, harmed):
        title, text = RISKS[name]
    return title, text, note
