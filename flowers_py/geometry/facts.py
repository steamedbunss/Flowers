"""What Flower Sim's card says about each flower (geometry/story.py): where it comes from, what it needs
or suffers from, and a fact. research/flower-facts.md has the sources of every line.

FACTS: type -> (home, care, fact)
care_for(type, stress) -> the part of its care line that is about this stress ("" if none is)
"""
import re

FACTS = {
    "agapanthus": (
        "Southern Africa, though it's often called lily of the Nile. It isn't a lily.",
        "Wet ground rots its fleshy roots, so let it drain. The tall stems catch the wind.",
        "It blooms best when its roots are crowded. Its name joins the Greek words for love and flower."),
    "allium": (
        "The mountains and dry lands of central Asia. It's an onion, grown for its flowers.",
        "Damp soil rots the bulb. Keep it moist while it grows, then let it dry out.",
        "Each ball holds thousands of tiny flowers: one grower counted 5,286 on a single head."),
    "alstroemeria": (
        "South America, mostly Chile and Brazil. Also called the Peruvian lily.",
        "Its finger-like roots are brittle and rot in soggy soil, but thirst yellows its leaves.",
        "Its leaves grow upside down: each one twists half a turn at its base."),
    "amaranthus": (
        "The Andes, from Ecuador to Argentina, where its relatives are grown for grain.",
        "Frost kills it. It copes with drought, but steady moisture keeps its color best.",
        "Its name comes from the Greek for unfading, because the flowers last so long."),
    "anemone": (
        "The Mediterranean, where it flowers in the cool, wet season.",
        "Heat sends it to sleep: it dies back and waits underground for cooler days.",
        "The name means \"daughter of the wind\", which is why it's also called windflower."),
    "aster": (
        "Meadows and stream banks of eastern North America.",
        "It likes steady moisture. Tall plants may need a stake.",
        "It flowers late, feeding bees and migrating monarch butterflies when little else is in bloom."),
    "astilbe": (
        "Mountain ravines and damp woods in Asia and North America.",
        "Never let it dry out: in dry soil and hot sun its leaf edges scorch brown.",
        "Its name means \"without brightness\", after the dull leaves of some wild species."),
    "azalea": (
        "Woods and mountains across the northern half of the world.",
        "It needs acid soil that drains well. Afternoon sun scorches its leaves and wet clay rots its roots.",
        "Every azalea is a rhododendron, but not every rhododendron is an azalea."),
    "begonia": (
        "The shady floor of tropical forests.",
        "Frost kills it, and it wants damp soil that still drains.",
        "Male and female flowers grow separately on the same plant. There are over 2,000 species."),
    "black-eyed-susan": (
        "Fields and prairies of eastern North America.",
        "Go easy on fertilizer: moderate food gives the most flowers.",
        "Its petals carry a bullseye in ultraviolet, which bees can see and we can't."),
    "brunia": (
        "The fynbos shrublands of South Africa's Western Cape.",
        "It wants sun and sandy, acid soil that drains fast.",
        "Its home burns regularly. Some species regrow from a fireproof base; others drop their seeds after the fire."),
    "buttercup": (
        "Damp meadows of Europe and Asia.",
        "It thrives in moist soil and suffers when it dries out.",
        "Its gloss is a mirror: a film in the petals bounces light toward the center, which may help warm it."),
    "california-poppy": (
        "Dry slopes and grassland of the western United States.",
        "It likes poor, dry soil and mild weather. In summer heat the top may die back and rest.",
        "Its petals close at night and on rainy or cloudy days. It's California's state flower."),
    "calla-lily": (
        "Marshes, ponds and stream banks of southern Africa.",
        "It loves wet soil and even grows in shallow water. Dry soil hurts it first.",
        "It isn't a lily. The white \"petal\" is a leaf wrapped around a spike of tiny flowers."),
    "campanula": (
        "Mountain meadows of Europe and western Asia.",
        "It likes cool weather. In hot places it needs afternoon shade and extra water.",
        "Its name is Latin for \"little bell\"."),
    "carnation": (
        "The Mediterranean, and grown by people for over 2,000 years.",
        "Heat wears it down, and it hates wet feet: cool air and good drainage suit it.",
        "It smells of cloves. It can't make blue pigment, so no carnation is naturally blue."),
    "celosia": (
        "Tropical Africa.",
        "It thrives in heat and humidity. Cold is its enemy.",
        "Its name comes from the Greek for burning, after its flame-shaped plumes."),
    "chrysanthemum": (
        "East Asia, above all China.",
        "Good drainage and rich soil keep it going into autumn.",
        "It waits for long nights: about 10 and a half hours of unbroken dark tell it to make flowers."),
    "cornflower": (
        "European grain fields, where it once grew as a weed.",
        "It gets by on poor soil with no feeding. Tall stems can flop.",
        "Its blue uses the same pigment as a red rose; metals in the petal turn it blue."),
    "crocus": (
        "The Mediterranean and eastern Europe to China.",
        "It needs gritty soil that drains. Its leaves must stay after bloom to feed next year's flower.",
        "Flowers close at night and in dull weather. Saffron comes from one autumn species."),
    "daffodil": (
        "Europe and northern Africa.",
        "It needs moisture in spring, then a dry rest. Let the leaves yellow: they refill the bulb.",
        "Its roots can shrink and pull the bulb deeper into the soil."),
    "dahlia": (
        "The mountains of Mexico and Central America.",
        "It's thirsty and hungry, flags in high heat, and its heavy heads need a stake.",
        "It comes in nearly every color except true blue."),
    "daisy": (
        "A garden cross made by Luther Burbank in the 1890s, named after snowy Mount Shasta.",
        "Wet winter soil is what kills it. Once settled, it handles dry spells.",
        "Each daisy is a crowd: the yellow middle is made of tiny flowers."),
    "delphinium": (
        "Meadows and river banks from Europe to Mongolia.",
        "It's hungry, dislikes heat, and its tall spikes snap in wind and heavy rain without a stake.",
        "Its name comes from the Greek for dolphin, after the shape of its buds."),
    "dianthus": (
        "Mostly Europe and Asia.",
        "Soggy soil rots its roots, so it needs good drainage and moving air.",
        "It's called a pink for its zigzag petal edges, as if cut with pinking shears, not for its color."),
    "dusty-miller": (
        "Rocky Mediterranean coasts.",
        "It stands heat, drought and poor soil. Too much water is the bigger risk.",
        "Fine white hairs make its leaves silver. They reflect sun and slow water loss."),
    "eryngium": (
        "Dry, rocky and coastal places in Europe and Asia.",
        "Poor, dry soil suits it, and it stands up to salty wind.",
        "The more sun it gets, the bluer it turns. It looks like a thistle but belongs to the carrot family."),
    "freesia": (
        "Eastern and southern Africa.",
        "It wants cool days, about 16 to 21 °C. Warmth makes it spindly and ends its bloom.",
        "Its stem bends just below the buds, so every flower faces up."),
    "gardenia": (
        "Stream banks of southern China and Japan.",
        "It needs acid soil and shelter from cold wind. Its shallow roots hate being disturbed.",
        "It's a cousin of coffee, and one of the most strongly scented flowers."),
    "geranium": (
        "South Africa, mostly.",
        "Let it dry out between waterings. Frost kills it.",
        "It isn't a true geranium but a pelargonium, named after the stork for its beak-shaped seed pods."),
    "gerbera-daisy": (
        "South Africa.",
        "Keep it moist but feed it lightly, and keep its crown at soil level.",
        "It's named after a German doctor and botanist, Traugott Gerber."),
    "gladiolus": (
        "Africa, Madagascar and Eurasia.",
        "Tall and heavy with flowers, it needs shelter from wind. Don't let the soil dry out.",
        "Its name means \"little sword\". The flowers open one at a time, from the bottom up."),
    "gypsophila": (
        "Dry, stony grassland of eastern Europe.",
        "It likes lean, chalky soil and stands drought.",
        "Its taproot can reach 4 meters down. Dry plants snap off and roll away, scattering seed."),
    "hyacinth": (
        "Turkey, Syria, Lebanon and northern Israel.",
        "Water it while it grows, then ease off as the bulb goes to sleep.",
        "Ants plant it: they carry the seeds home to eat a fatty part attached to them."),
    "hydrangea": (
        "Japan.",
        "Shade it from hot afternoon sun, and never let it get too dry.",
        "Soil sets its color: acid soil frees aluminum, which turns the flowers blue. Limy soil gives pink."),
    "hypericum": (
        "Southern Europe and Turkey.",
        "Easy-going: it takes sun, shade, clay and dry spells.",
        "The powder-puff middle is a mass of stamens. It spreads by underground stems."),
    "iris": (
        "An old natural cross from the Balkans.",
        "Plant it shallow and keep it on the dry side: buried or soggy, its rhizome rots.",
        "It was named \"German\" by mistake."),
    "kale": (
        "The same species as cabbage, broccoli and cauliflower.",
        "It loves the cold. Rich soil and cool days suit it.",
        "Cold brings out its color: the pigment builds up only below about 15 °C."),
    "larkspur": (
        "Europe and Asia.",
        "It needs a cold spell to flower well, and summer heat finishes it. Tall spikes need a stake.",
        "It's poisonous, seeds included."),
    "lavender": (
        "Dry, stony hillsides around the Mediterranean.",
        "Overwatering is what kills it. It wants sun and sharp drainage, never wet feet.",
        "\"English\" lavender isn't from England."),
    "liatris": (
        "Moist prairies and meadows of eastern North America.",
        "It enjoys moisture in summer, but wet winter soil can rot its corm.",
        "Unlike most flower spikes, it opens from the top down."),
    "lily": (
        "Cool regions of North America, Europe and Asia.",
        "Shade its roots and let the sun reach its flowers. Soggy soil rots the bulb.",
        "Its roots can shrink and pull the bulb down to the right depth."),
    "lisianthus": (
        "Prairies from Nebraska to Texas. Also called Texas bluebell.",
        "Heat while it's young can stop it flowering that year.",
        "It takes patience: about 5 months from seed to first flower."),
    "marigold": (
        "Mexico and Guatemala, despite the name African marigold.",
        "Frost kills it. Heavy flower heads can snap tall stems in wind or rain.",
        "Its living roots release a chemical that harms some of the tiny worms that attack crops."),
    "orchid": (
        "Trees in the forests of tropical Asia, where it grows on bark, not in soil.",
        "Let its roots drain and dry between waterings. Cold harms it.",
        "Its name means \"moth-like\". Days that stay too warm, above about 26 °C, stop it making flower spikes."),
    "pansy": (
        "A garden cross of European violets.",
        "It's happiest in cool weather. Summer heat finishes it.",
        "It can bloom for 4 to 6 months, and the flowers are edible."),
    "peony": (
        "China and Siberia.",
        "It needs a cold winter to bloom. Its heavy flowers flop without support.",
        "It can live 100 years. The ants on its buds only want the nectar and do no harm."),
    "periwinkle": (
        "Woodlands of Europe.",
        "It copes with deep shade and dry spells.",
        "Its stems root wherever they touch the soil, so it can carpet a whole forest floor."),
    "petunia": (
        "South America. It's related to tobacco, tomatoes and potatoes.",
        "It takes heat but not frost, and flowers less in shade.",
        "An attempt to make a deeper purple petunia turned some white, an early clue to how genes are silenced."),
    "phlox": (
        "The eastern United States.",
        "Keep its roots cool and moist. Damp, still air brings powdery mildew.",
        "Its flowers are long tubes, made for the long tongues of butterflies, moths and hummingbirds."),
    "ranunculus": (
        "The eastern Mediterranean.",
        "It loves cool, sunny days and sandy soil. In summer heat it goes to sleep.",
        "It grows from a bunch of small claws, planted pointing down."),
    "rose": (
        "Mostly Asia, with others from Europe, North America and Africa.",
        "It's a hungry plant that wants full sun and rich soil that drains.",
        "Roses have no thorns. The sharp points are prickles, which grow from the skin of the stem."),
    "scabiosa": (
        "The Mediterranean.",
        "It wants chalky soil that drains, and dislikes wet feet, heat and humidity.",
        "It looks like a pincushion full of pins. Its name comes from the Latin for itch, for its rough leaves."),
    "snapdragon": (
        "Southwestern Europe.",
        "It tires in summer heat and wilts quickly when dry. Tall ones need a stake.",
        "The flower stays shut until a bumblebee lands: its weight pulls the mouth open."),
    "stock": (
        "The coast of southern Europe, from Spain to Greece.",
        "It fades above about 27 °C, and hot nights are hard on it. It dislikes acid soil.",
        "It smells of cloves. It belongs to the cabbage family."),
    "sunflower": (
        "The western United States and Mexico.",
        "It wants warmth, about 21 to 29 °C. Tall stems need shelter from wind.",
        "Young flowers follow the sun. Grown ones face east, where the morning warmth brings more bees."),
    "tulip": (
        "The mountains of central Asia.",
        "It needs a cold winter, then a cool spring. It weakens once the soil reaches 21 °C.",
        "Cut tulips keep growing in the vase, and bend toward the light."),
    "violet": (
        "Europe and western Asia.",
        "It likes moist soil and light shade, not full sun.",
        "It makes two kinds of flower: scented ones for insects, and closed ones that make seed on their own."),
    "yarrow": (
        "Fields and roadsides of Europe, Asia and North America.",
        "Poor, dry soil suits it. Wet soil rots its roots.",
        "Its Latin name honors Achilles, said to have carried it to treat his soldiers' wounds."),
    "zinnia": (
        "Mexico.",
        "It loves sun and warmth. Damp, still air brings leaf disease.",
        "Astronauts grew one in space: a zinnia bloomed on the Space Station in January 2016."),
}

# Which flowers' care lines have something to say about each stress, and the words that mark the sentence.
ABOUT = {
    "too_wet": (r"rot|drain|soggy|wet|damp|overwater|too much water|dry out between",
                "agapanthus allium alstroemeria azalea begonia brunia carnation chrysanthemum crocus daisy dianthus "
                "dusty-miller geranium iris lavender liatris lily orchid rose scabiosa yarrow"),
    "too_dry": (r"thirst|dry out|dries out|too dry|moist|dry soil|when dry",
                "alstroemeria amaranthus aster astilbe buttercup calla-lily dahlia gerbera-daisy gladiolus hydrangea "
                "liatris phlox snapdragon violet"),
    "too_cold": (r"frost|cold", "amaranthus begonia celosia gardenia geranium marigold orchid petunia"),
    "too_hot": (r"heat|hot|warmth|cool|scorch|shade|weakens",
                "anemone azalea california-poppy campanula carnation dahlia delphinium freesia hydrangea kale larkspur "
                "lily lisianthus pansy phlox ranunculus scabiosa snapdragon stock tulip violet"),
    "hungry": (r"hungry|rich soil", "chrysanthemum dahlia delphinium kale rose"),
    "overfed": (r"poor|fertilizer|no feeding|lightly|lean",
                "black-eyed-susan california-poppy cornflower dusty-miller eryngium gerbera-daisy gypsophila yarrow"),
    "wind": (r"wind|stake|flop|snap",
             "agapanthus aster cornflower dahlia delphinium gardenia gladiolus larkspur marigold peony snapdragon "
             "sunflower"),
}


def care_for(flower_type, stress):
    """The sentences of this flower's care line that are about this stress ("" if it has none)."""
    words, flowers = ABOUT[stress]
    if flower_type not in flowers.split():
        return ""
    return " ".join(s for s in re.split(r"(?<=[.]) ", FACTS[flower_type][1]) if re.search(words, s, re.I))
