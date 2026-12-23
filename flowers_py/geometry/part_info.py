"""What the label cards say about each part of a flower.

card(part, flower) -> (title, text, note): the part's name, what it is and
does, and a note for this flower's shape or this flower itself ("" if none).

To label a new kind of part: tag it where it is built (BuildContext.part,
geometry/helpers.py), say where its arrow points (geometry/labels.py RULES)
and add its text to PARTS here. Notes are optional: SHAPE_NOTES by
(part, catalog shape), FLOWER_NOTES by (part, catalog flower type); a flower
note wins over a shape note.
"""
import catalog

PARTS = {
    "petal": ("Petal",
              "Petals are modified leaves that surround the flower's reproductive parts. Their colors, "
              "patterns and scent draw in pollinators such as bees, butterflies and birds. Together the "
              "petals are called the corolla."),
    "stem": ("Stem",
             "The stem holds the flower up toward the light. Inside, the xylem carries water and minerals "
             "up from the roots, and the phloem carries sugar made in the leaves to the rest of the plant."),
    "leaf": ("Leaf",
             "Leaves make the plant's food. Chlorophyll captures sunlight, and with carbon dioxide taken in "
             "through tiny pores (stomata) and water from the roots, photosynthesis makes sugar and "
             "releases oxygen."),
    "bud": ("Bud",
            "A bud is a flower that hasn't opened yet. Green sepals wrap it and protect the petals folded "
            "inside until it blooms."),
    "stamen": ("Stamen",
               "The stamen is the male part of the flower. A thin stalk, the filament, holds up the anther, "
               "which makes pollen. Visiting insects carry the pollen to other flowers."),
    "pistil": ("Pistil",
               "The pistil (or carpel) is the female part. Pollen lands on the sticky stigma at the top, "
               "grows a tube down the style, and reaches the ovary at the base, where the seeds form."),
    "disk": ("Disk",
             "The center is made of hundreds of tiny disk florets, each a complete little flower with its "
             "own stamens and pistil. After pollination each one can become a seed."),
    "center": ("Center",
               "The middle of the bloom, where the stamens and pistil sit. In full, many-petaled blooms the "
               "inner petals crowd around them and can hide them almost completely."),
    "floret": ("Floret",
               "A floret is one of many small flowers packed together into one head. Together they look "
               "like a single big flower, and a pollinator can visit dozens of them in one stop."),
}

ROOTS = {
    "taproot": ("Taproot",
                "One thick main root grows straight down, with thinner side roots branching off it. It "
                "anchors the plant firmly and reaches water deep in the soil."),
    "fibrous": ("Fibrous roots",
                "Many thin roots of about the same size spread out from the base of the stem in a dense "
                "mat. They hold the soil together and soak up water near the surface."),
    "woody": ("Woody roots",
              "The roots of a shrub: year after year they thicken and turn woody, anchoring a plant that "
              "lives for a long time."),
    "bulb": ("Bulb",
             "A bulb is an underground bud wrapped in fleshy leaf bases full of stored food. Roots grow from "
             "the flat basal plate underneath, and the plant comes back from the bulb every year."),
    "scaly-bulb": ("Scaly bulb",
                   "A lily bulb is made of loose, overlapping fleshy scales, without the papery skin of a "
                   "tulip bulb. A single scale can grow into a new bulb."),
    "corm": ("Corm",
             "A corm looks like a bulb, but inside it is a solid, swollen stem base. It stores food for "
             "the next season, and each year a new corm forms on top of the old one."),
    "tuber": ("Tuberous roots",
              "Swollen roots that store food and water, so the plant can rest through the winter and grow "
              "again in spring."),
    "claws": ("Tuberous roots",
              "Small swollen roots bunched together like a claw. They store food through the plant's resting "
              "season; gardeners plant them with the claws pointing down."),
    "fingers": ("Tuberous roots",
                "Thick, finger-like storage roots growing from a short underground stem. They keep the "
                "plant going through dry or cold spells."),
    "rhizome": ("Rhizome",
                "A rhizome is a stem that grows sideways just under the surface. Roots hang from its "
                "underside and new shoots rise from it, so the plant slowly spreads."),
    "fleshy-rhizome": ("Rhizome",
                       "A short rhizome with thick, fleshy roots that store water, so the plant can get "
                       "through long dry spells."),
    "creeping-rhizome": ("Creeping rhizome",
                         "Thin rhizomes creep through the soil and send up new shoots along the way, which "
                         "is how these plants spread into patches."),
    "aerial": ("Aerial roots",
               "In the wild many orchids grow on trees. Their thick roots, coated in a silvery, spongy layer "
               "(velamen), cling to bark and soak up water from rain and damp air; the green tips can even "
               "photosynthesize."),
}

SHAPE_NOTES = {
    ("petal", "gerbera"): "Each \"petal\" here is really a ray floret: a tiny flower with one long petal.",
    ("petal", "sunflower"): "Each \"petal\" here is really a ray floret: a tiny flower with one long petal.",
    ("petal", "lily"): "These flowers have tepals: three petals and three sepals that look almost the same.",
    ("petal", "tulip"): "Tulips have tepals: three petals and three sepals that look almost the same.",
    ("petal", "cup"): "Here the petals are joined at the base into a cup or trumpet.",
    ("disk", "sunflower"): "The florets are packed in crossing spirals; their counts are usually Fibonacci "
                           "numbers, such as 34 and 55.",
    ("floret", "spike"): "On a spike the florets grow along one tall stem and usually open from the bottom up.",
    ("floret", "cluster"): "Here the florets are gathered into a rounded cluster.",
}

FLOWER_NOTES = {
    ("stamen", "lily"): "Lily anthers carry rust-orange pollen that stains cloth, so florists often snip "
                        "them off.",
    ("petal", "rose"): "Wild roses have five petals; garden roses have many more, because breeding turned "
                       "stamens into extra petals.",
    ("petal", "daisy"): "Each \"petal\" is really a ray floret. The name comes from \"day's eye\", after the "
                        "small lawn daisy, which closes at night. This is its larger cousin, the Shasta daisy.",
    ("petal", "aster"): "Each \"petal\" here is really a ray floret: a tiny flower with one long petal.",
    ("petal", "cornflower"): "Each frilly \"petal\" is really a floret, open like a little trumpet.",
    ("petal", "iris"): "An iris has three drooping falls (sepals) and three upright standards (petals).",
    ("petal", "california-poppy"): "California poppy petals are separate, not joined, and they close up "
                                   "at night and on cloudy days.",
    ("floret", "kale"): "Ornamental kale's \"flower\" is really a rosette of colorful leaves.",
    ("floret", "dusty-miller"): "Dusty miller is grown mostly for its silvery, felted leaves.",
    ("floret", "agapanthus"): "In a real agapanthus the florets spread from one point at the top of the "
                              "stem, like the spokes of an umbrella (an umbel).",
    ("floret", "eryngium"): "The cone is a head of tiny florets, ringed by spiny bracts.",
    ("petal", "daffodil"): "The trumpet in the middle is the corona, ringed by six tepals.",
    ("petal", "calla-lily"): "The white \"petal\" is a spathe, a modified leaf wrapped around the spadix, "
                             "where the real tiny flowers are.",
    ("floret", "hydrangea"): "The colorful parts of the florets are mostly sepals. In some hydrangeas their "
                             "color depends on the soil: blue in acid soil, pink in alkaline soil.",
    ("floret", "lavender"): "The scent comes from tiny oil glands on the flowers and their sepals.",
    ("floret", "gladiolus"): "The florets open one after another from the bottom of the spike up.",
    ("center", "dahlia"): "A dahlia is a composite flower: its center is made of tiny disk florets.",
    ("center", "chrysanthemum"): "A chrysanthemum is a composite flower: its center is made of tiny disk "
                                 "florets.",
    ("center", "zinnia"): "A zinnia is a composite flower: its center is made of tiny disk florets.",
    ("petal", "carnation"): "Carnation petals have toothed, frilly edges. The genus name Dianthus means "
                            "\"flower of the gods\".",
}


# Flowers whose head is a composite of florets (the daisy family). Other
# flowers drawn with a disk (pansy, violet, buttercup...) get the "center" card.
COMPOSITES = {"daisy", "aster", "cornflower", "sunflower", "marigold", "black-eyed-susan", "gerbera-daisy"}


def card(part, flower):
    """(title, text, note) for a part of this catalog flower ("roots": its root type)."""
    if part == "roots":
        title, text = ROOTS[catalog.ROOT_TYPES.get(flower.type, "fibrous")]
    elif part == "disk" and flower.type not in COMPOSITES:
        title, text = PARTS["center"]
    else:
        title, text = PARTS[part]
    note = FLOWER_NOTES.get((part, flower.type)) or SHAPE_NOTES.get((part, flower.shape), "")
    return title, text, note
