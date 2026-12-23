"""The 60 flowers: each is a shape builder plus a hue and saturation."""
from dataclasses import dataclass


@dataclass(frozen=True)
class Flower:
    type: str
    title: str
    shape: str
    hue: float
    saturation: float
    description: str


_F = Flower

FLOWERS = [
    _F("rose", "Rose", "rose", 350, 0.82, "Layered petals curl inward around a velvet center."),
    _F("sunflower", "Sunflower", "sunflower", 43, 0.9, "A golden crown surrounds a broad seed head."),
    _F("hydrangea", "Hydrangea", "cluster", 225, 0.68, "Many small blue florets gather in a rounded cluster."),
    _F("lavender", "Lavender", "spike", 275, 0.58, "A slender spike carries rows of purple florets."),
    _F("peony", "Peony", "round", 338, 0.66, "Full, ruffled petals form a lush rounded bloom."),
    _F("daisy", "Daisy", "daisy", 52, 0.08, "Bright petals radiate from a golden disk."),
    _F("orchid", "Orchid", "round", 305, 0.62, "A vivid pink-purple bloom with sweeping petals."),
    _F("tulip", "Tulip", "tulip", 5, 0.82, "A smooth cup of broad, overlapping petals."),
    _F("lily", "Lily", "lily", 350, 0.7, "A star-shaped bloom with long, curling petals."),
    _F("chrysanthemum", "Chrysanthemum", "round", 30, 0.86, "A dense dome of many small warm-colored florets."),
    _F("dahlia", "Dahlia", "round", 12, 0.8, "A rounded head of tightly packed red-orange florets."),
    _F("daffodil", "Daffodil", "cup", 48, 0.9, "A bright yellow spring bloom with a cup-like form."),
    _F("iris", "Iris", "lily", 255, 0.72, "A dramatic violet-blue bloom with arcing petals."),
    _F("periwinkle", "Periwinkle", "daisy", 225, 0.62, "A small blue-violet flower with a bright center."),
    _F("azalea", "Azalea", "cluster", 330, 0.72, "Pink blossoms gather into a colorful cluster."),
    _F("calla-lily", "Calla lily", "cup", 45, 0.14, "A graceful, ivory-colored bloom wraps around its center."),
    _F("carnation", "Carnation", "round", 345, 0.72, "Frilled pink petals create a softly ruffled head."),
    _F("marigold", "Marigold", "sunflower", 28, 0.92, "A bright orange-gold flower with a full crown."),
    _F("violet", "Violet", "daisy", 275, 0.72, "A compact flower in rich shades of purple."),
    _F("begonia", "Begonia", "round", 5, 0.7, "Rounded red petals layer into a soft bloom."),
    _F("gardenia", "Gardenia", "round", 48, 0.12, "Creamy white petals curl into a fragrant rosette."),
    _F("hyacinth", "Hyacinth", "spike", 280, 0.68, "A thick flower spike carries many purple florets."),
    _F("kale", "Kale", "cluster", 115, 0.5, "A clustered ornamental bloom in leafy green tones."),
    _F("amaranthus", "Amaranthus", "spike", 340, 0.68, "A vivid magenta flower form rises in a slender plume."),
    _F("geranium", "Geranium", "cluster", 5, 0.8, "Red florets form a rounded, cheerful cluster."),
    _F("gladiolus", "Gladiolus", "spike", 350, 0.72, "A tall stem is lined with bold pink blossoms."),
    _F("petunia", "Petunia", "cup", 285, 0.68, "A broad purple bloom opens into a soft trumpet-like face."),
    _F("ranunculus", "Ranunculus", "round", 22, 0.8, "Many delicate orange petals build a rounded flower."),
    _F("zinnia", "Zinnia", "round", 330, 0.78, "Bright pink petals ring a contrasting central disk."),
    _F("anemone", "Anemone", "daisy", 5, 0.75, "Vivid red petals surround a dark central eye."),
    _F("aster", "Aster", "daisy", 265, 0.64, "Slender violet petals spread from a golden center."),
    _F("black-eyed-susan", "Black-eyed Susan", "sunflower", 42, 0.88, "Golden petals frame a deep, dark center."),
    _F("buttercup", "Buttercup", "daisy", 52, 0.94, "Glossy yellow petals form a simple open bloom."),
    _F("larkspur", "Larkspur", "spike", 235, 0.68, "Blue florets climb a tall, tapered flower spike."),
    _F("pansy", "Pansy", "daisy", 285, 0.74, "A bold violet flower with a softly contrasting face."),
    _F("snapdragon", "Snapdragon", "spike", 345, 0.78, "Pink blossoms are arranged along an upright stem."),
    _F("delphinium", "Delphinium", "spike", 225, 0.72, "A tall spire of vivid blue flowers."),
    _F("gerbera-daisy", "Gerbera daisy", "gerbera", 5, 0.9, "Dense red rays surround a rounded, dark central disk."),
    _F("yarrow", "Yarrow", "cluster", 50, 0.72, "Tiny golden florets pack into a broad flower head."),
    _F("allium", "Allium", "cluster", 275, 0.75, "A spherical cluster of small purple florets."),
    _F("astilbe", "Astilbe", "spike", 350, 0.64, "A feathery upright plume of pink blooms."),
    _F("cornflower", "Cornflower", "daisy", 220, 0.78, "A vivid blue flower with a bright central disk."),
    _F("crocus", "Crocus", "cup", 275, 0.7, "A compact purple cup opens in early spring."),
    _F("dianthus", "Dianthus", "round", 330, 0.72, "Pink petals form a softly fringed flower head."),
    _F("phlox", "Phlox", "cluster", 330, 0.7, "Pink florets gather into a rounded, colorful cluster."),
    _F("alstroemeria", "Alstroemeria", "lily", 12, 0.76, "A red, lily-like bloom with long sweeping petals."),
    _F("california-poppy", "California poppy", "cup", 28, 0.94, "A vivid orange cup-shaped flower."),
    _F("celosia", "Celosia", "spike", 5, 0.82, "A striking red plume rises above the foliage."),
    _F("agapanthus", "Agapanthus", "spike", 230, 0.68, "Blue florets gather on tall, graceful stems."),
    _F("lisianthus", "Lisianthus", "round", 265, 0.52, "Soft lavender petals unfold in layered whorls."),
    _F("freesia", "Freesia", "cup", 50, 0.82, "A golden, trumpet-like bloom with open petals."),
    _F("campanula", "Campanula", "cup", 240, 0.62, "A violet bell-shaped bloom with a flared opening."),
    _F("dusty-miller", "Dusty Miller", "spike", 205, 0.12, "A silvery, softly colored flower spike."),
    _F("liatris", "Liatris", "spike", 280, 0.72, "A tall purple spike covered in small florets."),
    _F("gypsophila", "Gypsophila", "cluster", 350, 0.18, "Many tiny pale blooms form a light, airy cluster."),
    _F("scabiosa", "Scabiosa", "daisy", 220, 0.66, "A blue-violet pincushion bloom with a rounded center."),
    _F("stock", "Stock", "spike", 315, 0.56, "Fragrant pink florets line a tall stem."),
    _F("hypericum", "Hypericum", "cluster", 45, 0.8, "Golden blooms gather in a bright, compact cluster."),
    _F("eryngium", "Eryngium", "spike", 205, 0.48, "A distinctive steel-blue flower rises on a tapered spike."),
    _F("brunia", "Brunia", "cluster", 165, 0.2, "A pale green cluster of small, rounded florets."),
]

BY_TYPE = {flower.type: flower for flower in FLOWERS}


def get(flower_type):
    """Look up a flower by its type id, falling back to the lily."""
    return BY_TYPE.get(flower_type, BY_TYPE["lily"])


# Each flower's root system (geometry/roots.py grows them), as the plant
# usually grows it:
#   taproot   one thick root straight down, thin side roots
#   fibrous   a spreading mat of many thin roots
#   woody     fewer, thicker, darker roots (shrubs)
#   bulb      a layered bulb with a tuft of roots under it; scaly: the lily's
#   corm      a solid, flattened round base with roots under it
#   tuber     fat spindle-shaped storage roots; claws: ranunculus's small
#             bunch; fingers: alstroemeria's long fleshy ones
#   rhizome   a thick stem creeping sideways underground, roots hanging from
#             it; fleshy: short with thick roots; creeping: thin and long
#   aerial    thick silvery roots that sprawl over the ground and into the air
ROOT_TYPES = {
    **dict.fromkeys(["sunflower", "california-poppy", "gypsophila", "eryngium", "cornflower", "larkspur", "stock",
                     "kale", "amaranthus", "dusty-miller"], "taproot"),
    **dict.fromkeys(["chrysanthemum", "carnation", "dianthus", "marigold", "zinnia", "geranium", "petunia", "pansy",
                     "snapdragon", "periwinkle", "begonia", "celosia", "phlox", "scabiosa", "campanula",
                     "gerbera-daisy", "lisianthus", "daisy", "black-eyed-susan", "buttercup", "delphinium"],
                    "fibrous"),
    **dict.fromkeys(["rose", "hydrangea", "azalea", "gardenia", "lavender", "hypericum", "brunia"], "woody"),
    **dict.fromkeys(["tulip", "daffodil", "hyacinth", "allium"], "bulb"),
    "lily": "scaly-bulb",
    **dict.fromkeys(["gladiolus", "crocus", "freesia", "liatris", "anemone"], "corm"),
    **dict.fromkeys(["dahlia", "peony"], "tuber"),
    "ranunculus": "claws",
    "alstroemeria": "fingers",
    **dict.fromkeys(["iris", "calla-lily"], "rhizome"),
    "agapanthus": "fleshy-rhizome",
    **dict.fromkeys(["yarrow", "astilbe", "aster", "violet"], "creeping-rhizome"),
    "orchid": "aerial",
}


# How each flower lives (geometry/lifecycle.py): an annual flowers once and leaves seed; a bulb (corm or tuber)
# dies back to the food it stored; the rest are perennials, whose roots live on. As gardens grow them: some
# annuals here are short-lived perennials that rarely see a second year in the open.
LIFE = {
    "annual": ["sunflower", "marigold", "petunia", "zinnia", "cornflower", "larkspur", "california-poppy", "celosia",
               "amaranthus", "pansy", "snapdragon", "stock", "kale", "lisianthus"],
    "bulb": ["tulip", "daffodil", "hyacinth", "allium", "lily", "gladiolus", "crocus", "freesia", "liatris", "anemone",
             "dahlia", "ranunculus"],
}
LIFE_OF = {flower: kind for kind, flowers in LIFE.items() for flower in flowers}


# The soil each flower grows best in (geometry/soil.py draws each kind; the
# soil labels' cards say why). Many grow in other soils too: this is the one
# that suits them best (RHS and university extension guides).
SOILS = {
    "loam": {"name": "Loam", "summary": "rich, crumbly and moist, but well-drained",
             "why": "It grows best in loam: rich, crumbly soil that holds moisture and food but lets extra water "
                    "drain away, the soil most garden flowers like.",
             "flowers": ["rose", "sunflower", "peony", "daisy", "chrysanthemum", "dahlia", "daffodil", "marigold",
                         "kale", "geranium", "petunia", "zinnia", "snapdragon", "delphinium", "phlox",
                         "alstroemeria", "celosia", "agapanthus", "lisianthus", "hypericum", "amaranthus"]},
    "sandy": {"name": "Sandy soil", "summary": "light, gritty and fast-draining",
              "why": "It grows best in sandy soil: light and gritty, so water drains away fast and its bulbs, "
                     "corms or crown never sit wet and rot.",
              "flowers": ["tulip", "hyacinth", "iris", "gladiolus", "ranunculus", "anemone", "gerbera-daisy", "allium",
                          "crocus", "freesia", "liatris", "yarrow", "california-poppy", "eryngium", "dusty-miller",
                          "brunia"]},
    "chalky": {"name": "Chalky soil", "summary": "alkaline, stony and free-draining",
               "why": "It grows best in chalky soil: thin, stony and alkaline over chalk, dry in summer, the "
                      "lime-loving soil of downland meadows.",
               "flowers": ["lavender", "carnation", "dianthus", "gypsophila", "scabiosa", "larkspur", "stock",
                           "campanula", "cornflower"]},
    "clay": {"name": "Damp clay", "summary": "heavy, rich and slow to drain",
             "why": "It grows best in damp clay: heavy soil that stays moist all summer and holds plenty of food.",
             "flowers": ["calla-lily", "astilbe", "aster", "black-eyed-susan", "buttercup"]},
    "woodland": {"name": "Woodland soil", "summary": "cool, moist and full of leaf mould",
                 "why": "It grows best in woodland soil: dark leaf mould under fallen leaves, cool, moist and rich, "
                        "like a shady forest floor.",
                 "flowers": ["lily", "violet", "periwinkle", "pansy", "begonia"]},
    "acid": {"name": "Acid peat", "summary": "lime-free and acidic",
             "why": "It grows best in acid soil: peaty and lime-free (pH about 4.5 to 6), where its roots can take "
                    "up the iron it needs.",
             "flowers": ["azalea", "gardenia", "hydrangea"]},
    "bark": {"name": "Orchid bark", "summary": "coarse bark chunks with air around the roots",
             "why": "It grows best in orchid bark, not soil: in the wild it clings to trees, so its roots need air "
                    "and drain dry between waterings; ordinary soil smothers and rots them.",
             "flowers": ["orchid"]},
}
SOIL_OF = {flower: key for key, soil in SOILS.items() for flower in soil["flowers"]}

# What the research says about some flowers in particular (the soil card's note).
SOIL_NOTES = {
    "california-poppy": "It flowers best in poor soil: rich soil gives more leaves and fewer flowers.",
    "eryngium": "Poor, dry soil keeps it compact, spiny and blue.",
    "brunia": "A South African fynbos shrub: it wants acidic, sandy, mineral soil and no fertilizer.",
    "calla-lily": "A bog plant: it even grows in shallow water at a pond's edge.",
    "hydrangea": "Its flowers stay blue only in acid soil (about pH 5 to 5.5); in limy soil they turn pink.",
    "lisianthus": "It likes soil close to neutral (pH 6.5 to 7).",
    "liatris": "Its corms rot in wet clay over winter.",
    "gerbera-daisy": "Its crown rots if the soil stays wet.",
    "lavender": "It comes from dry, stony hillsides around the Mediterranean.",
    "buttercup": "It grows wild in damp, heavy meadows.",
    "dusty-miller": "It grows wild on sandy and rocky coasts.",
    "lily": "It likes its roots cool and shaded and its flowers in the sun.",
    "azalea": "In limy soil its leaves turn yellow: it can't take up iron there.",
}


def soil_of(flower_type):
    """The key of the soil this flower grows best in (SOILS)."""
    return SOIL_OF.get(flower_type, "loam")


# What each flower needs (geometry/conditions.py turns these into ranges): how
# wet it likes its soil, the temperatures that suit it, and how much cold it
# takes before it is harmed (RHS and university extension guides). A flower
# not listed under WATER is "moderate"; not under COLD, "hardy".
WATER = {
    "dry": ["lavender", "yarrow", "eryngium", "dianthus", "gypsophila", "california-poppy", "dusty-miller", "iris",
            "brunia", "allium", "carnation", "geranium", "zinnia", "cornflower", "scabiosa"],
    "moist": ["hydrangea", "azalea", "gardenia", "violet", "pansy", "kale", "delphinium", "aster", "phlox"],
    "wet": ["calla-lily", "astilbe", "buttercup"],
}
TEMPERATURE = {
    "cool": ["crocus", "hyacinth", "daffodil", "tulip", "pansy", "kale", "stock", "ranunculus", "anemone", "freesia",
             "violet"],
    "mild": ["rose", "peony", "daisy", "lily", "chrysanthemum", "iris", "periwinkle", "azalea", "hydrangea",
             "carnation", "larkspur", "snapdragon", "delphinium", "campanula", "cornflower", "allium", "astilbe",
             "alstroemeria", "scabiosa", "gypsophila", "dianthus", "hypericum", "buttercup", "aster", "brunia",
             "california-poppy"],
    "warm": ["sunflower", "lavender", "marigold", "dahlia", "geranium", "gladiolus", "petunia", "black-eyed-susan",
             "yarrow", "phlox", "agapanthus", "lisianthus", "dusty-miller", "liatris", "eryngium",
             "gerbera-daisy", "calla-lily", "gardenia", "orchid", "begonia"],
    "hot": ["zinnia", "celosia", "amaranthus"],
}
COLD = {
    "tropical": ["orchid", "begonia"],
    "tender": ["sunflower", "dahlia", "marigold", "geranium", "gladiolus", "petunia", "zinnia", "amaranthus", "celosia",
               "gerbera-daisy", "lisianthus", "freesia", "gardenia", "agapanthus"],
    "light-frost": ["calla-lily", "ranunculus", "anemone", "snapdragon", "stock", "larkspur", "cornflower", "california-poppy",
                    "dusty-miller", "alstroemeria", "brunia", "chrysanthemum", "carnation"],
}
WATER_OF = {flower: band for band, flowers in WATER.items() for flower in flowers}
TEMPERATURE_OF = {flower: band for band, flowers in TEMPERATURE.items() for flower in flowers}
COLD_OF = {flower: kind for kind, flowers in COLD.items() for flower in flowers}
# What the research says about some flowers' needs in particular (the cards).
NEEDS_NOTES = {
    "orchid": "Its roots rot fast if the bark stays wet: water it, then let it drain and dry.",
    "tulip": "A spring bulb: it flowers in the cool of spring and fades fast in heat.",
    "daffodil": "A spring bulb: it flowers in the cool of spring and fades fast in heat.",
    "hyacinth": "A spring bulb: it flowers in the cool of spring and fades fast in heat.",
    "crocus": "A spring bulb: it flowers in the cool of spring and fades fast in heat.",
    "kale": "Cold makes its leaves sweeter and their colours brighter.",
    "hydrangea": "Its big leaves droop on hot afternoons even when the soil is moist.",
}


# How much food each flower wants (geometry/conditions.py FEED_RANGE): light feeders flower best in lean soil
# (rich soil gives them soft, floppy growth and fewer flowers); heavy feeders want rich, well-fed soil.
FEED = {
    "light": ["california-poppy", "eryngium", "brunia", "lavender", "dusty-miller", "gypsophila", "yarrow",
              "cornflower", "scabiosa", "orchid", "liatris", "nasturtium", "allium"],
    "heavy": ["sunflower", "dahlia", "rose", "chrysanthemum", "kale", "petunia", "zinnia", "peony", "delphinium",
              "amaranthus", "celosia", "hydrangea", "lily", "begonia", "gardenia"],
}
# How well each stands up to wind (geometry/conditions.py WIND_TOLERANCE): tall, heavy-headed or hollow-stemmed
# flowers snap or flop without a stake; low and wiry ones shrug it off.
WIND = {
    "fragile": ["sunflower", "delphinium", "gladiolus", "dahlia", "lily", "larkspur", "snapdragon", "peony",
                "amaranthus", "agapanthus", "calla-lily", "hydrangea", "liatris", "stock"],
    "sturdy": ["violet", "pansy", "crocus", "dusty-miller", "lavender", "periwinkle", "begonia",
               "dianthus", "carnation", "yarrow", "eryngium", "brunia", "kale", "california-poppy"],
}
FEED_OF = {flower: band for band, flowers in FEED.items() for flower in flowers}
WIND_OF = {flower: kind for kind, flowers in WIND.items() for flower in flowers}


def feed_of(flower_type):
    """How much food it wants: "light", "moderate" or "heavy" (FEED)."""
    return FEED_OF.get(flower_type, "moderate")


def wind_of(flower_type):
    """How well it stands up to wind: "fragile", "average" or "sturdy" (WIND)."""
    return WIND_OF.get(flower_type, "average")


def needs_of(flower_type):
    """(water band, temperature band, cold class) of this flower (WATER, TEMPERATURE, COLD)."""
    return (WATER_OF.get(flower_type, "moderate"), TEMPERATURE_OF.get(flower_type, "mild"),
            COLD_OF.get(flower_type, "hardy"))