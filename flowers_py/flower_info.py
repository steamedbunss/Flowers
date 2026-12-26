"""The card under a flower's name in the Garden (web/garden/info_card.js): its Basic info and its Care, a few words to a row.
research/flower-facts.md has the sources of every line. What a flower goes through in Flower Sim is another card (geometry/story.py).

INFO: type -> (basic, care), one text for each row below ("" leaves the row out)
  basic: botanical name, other names, family, kind of plant, height, when it blooms[, where it's from]
  care:  light, water, feeding, cold, planting, how to get new plants
A cold that is a number is the coldest USDA zone it lives in: cold_text() turns that into the winter it survives.
Where it's from and the last row of Basic info are the Sim's own facts (geometry/facts.py), so they are written once.
Its soil comes from catalog.SOILS.
"""
from geometry.facts import FACTS

TABS = (("info", "Basic info"), ("care", "Care"))
BASIC_ROWS = ("Botanical", "Also called", "Family", "Type", "Height", "Blooms", "From", "Did you know")
CARE_ROWS = ("Light", "Water", "Soil", "Feeding", "Cold", "Planting", "New plants")

INFO = {
    "agapanthus": (
        ("Agapanthus species and hybrids", "African lily, lily of the Nile", "Amaryllis (Amaryllidaceae)",
         "Perennial with fleshy roots", "20–150 cm (8 in–5 ft)", "Midsummer to early autumn", "Southern Africa"),
        ("Full sun; few flowers in shade", "Moist while it grows, never waterlogged", "Pots: from spring to autumn",
         "To about −12 °C / 10 °F; evergreen kinds can't take frost",
         "Spring, 5 cm (2 in) deep", "Divide clumps in spring")),
    "allium": (
        ("Allium giganteum", "Giant onion, ornamental onion", "Amaryllis (Amaryllidaceae)",
         "Perennial, grows from a bulb", "Up to 1.8 m (6 ft)", "Early summer, for 2 to 3 weeks"),
        ("Full sun", "Moist while it grows, dry in summer", "None needed", 4,
         "Autumn, 20 cm (8 in) deep, 30 cm (12 in) apart", "Small bulbs beside the old one, or seed")),
    "alstroemeria": (
        ("Alstroemeria hybrids", "Peruvian lily, lily of the Incas", "Alstroemeria (Alstroemeriaceae)",
         "Perennial with finger-like roots", "30–120 cm (1–4 ft)", "Early summer to late autumn"),
        ("Sun or part shade", "Even moisture; yellow leaves mean thirst", "Pots: a high-potassium feed in summer",
         7, "Spring or autumn, roots spread over a mound of soil",
         "Divide old clumps gently: the roots snap")),
    "amaranthus": (
        ("Amaranthus caudatus", "Love-lies-bleeding, tassel flower", "Amaranth (Amaranthaceae)", "Annual",
         "90–150 cm (3–5 ft)", "Summer until frost"),
        ("Sun or part shade", "Keep the soil moist", "Little needed in the ground", "Frost kills it",
         "After the last frost, 30–90 cm (1–3 ft) apart", "Seed")),
    "anemone": (
        ("Anemone coronaria", "Poppy anemone, windflower", "Buttercup (Ranunculaceae)",
         "Perennial that rests below ground in summer", "25–45 cm (10–18 in)", "Spring"),
        ("Sun or light shade", "Moist while it grows, dry while it rests", "None needed in rich soil",
         7, "Autumn, 5–8 cm (2–3 in) deep; soak it first",
         "Divide it, or sow seed")),
    "aster": (
        ("Symphyotrichum novae-angliae", "New England aster", "Daisy (Asteraceae)", "Perennial",
         "90–180 cm (3–6 ft)", "Late summer to autumn"),
        ("Full sun, copes with part shade", "Steady moisture", "A layer of compost each spring", 4,
         "Early spring, 30–90 cm (1–3 ft) apart", "Divide every 3 to 5 years in early spring, or sow seed")),
    "astilbe": (
        ("Astilbe × arendsii", "False spirea", "Saxifrage (Saxifragaceae)", "Perennial with creeping roots",
         "45–135 cm (1½–4½ ft)", "Late spring to autumn, depending on the variety"),
        ("Part or dappled shade", "Never let it dry out", "None needed in rich, moist soil", 3,
         "Spring or autumn, 30–90 cm (1–3 ft) apart", "Divide every 4 years, in spring or autumn")),
    "azalea": (
        ("Rhododendron hybrids", "", "Heather (Ericaceae)", "Shrub, a kind of rhododendron",
         "1.8–3 m (6–10 ft)", "Spring"),
        ("Dappled shade, no hot afternoon sun", "Moist but never soggy", "Little needed in good acid soil", 4,
         "Spring or autumn, with the roots just covered", "Cuttings, layering or grafting")),
    "begonia": (
        ("Begonia hybrids", "", "Begonia (Begoniaceae)", "Tender perennial, often grown as an annual",
         "20–60 cm (8–24 in)", "Summer to autumn"),
        ("Shade or part shade; morning sun is fine", "Regular, but soggy soil rots its roots", "Monthly",
         "Frost kills it; keep it indoors in winter", "Once the soil reaches 16 °C (60 °F), 30 cm (1 ft) apart",
         "Stem cuttings, which root in 3 to 4 weeks")),
    "black-eyed-susan": (
        ("Rudbeckia hirta", "Gloriosa daisy", "Daisy (Asteraceae)", "Short-lived perennial", "60–120 cm (2–4 ft)",
         "Midsummer to mid-autumn"),
        ("Sun or part shade", "Moist; copes with dry spells", "Little: too much means fewer flowers", 3,
         "Sow in early spring for flowers the same year", "Seed; it also sows itself")),
    "brunia": (
        ("Brunia noduliflora", "", "Brunia (Bruniaceae)", "Slow-growing evergreen shrub", "60–150 cm (2–5 ft)",
         "Autumn to winter; the heads last for years"),
        ("Full sun", "Moderate", "", "Takes only a brief dip to about −1 °C (30 °F)",
         "In acid soil that drains well, best on a slope", "Cuttings in spring or autumn")),
    "buttercup": (
        ("Ranunculus acris", "Meadow buttercup, tall buttercup", "Buttercup (Ranunculaceae)", "Perennial",
         "50–100 cm (20–40 in)", "Spring to summer"),
        ("Sun or part shade", "Damp soil that doesn't dry out", "None needed", 4,
         "Spring or autumn, up to 30 cm (12 in) apart", "Divide in spring or autumn; it also seeds itself")),
    "california-poppy": (
        ("Eschscholzia californica", "", "Poppy (Papaveraceae)", "Annual; lives longer where winters are mild",
         "30–60 cm (1–2 ft)", "Spring to midsummer"),
        ("Full sun; it won't grow in shade", "Little; it stands drought", "None: poor soil suits it",
         8, "Sow outdoors in autumn, or indoors 3 weeks before the last frost",
         "Seed; it also sows itself")),
    "calla-lily": (
        ("Zantedeschia aethiopica", "Arum lily, altar lily", "Arum (Araceae)", "Perennial, grows from a rhizome",
         "60–100 cm (2–3¼ ft)", "Late spring to summer"),
        ("Sun or part shade", "Plenty; it even grows in shallow water", "None needed in rich soil",
         8,
         "Spring, after the last frost, 10 cm (4 in) deep", "Divide clumps in early spring")),
    "campanula": (
        ("Campanula persicifolia", "Peach-leaved bellflower", "Bellflower (Campanulaceae)", "Perennial",
         "45–90 cm (1½–3 ft)", "Early to midsummer"),
        ("Sun or part shade", "Even moisture, more where it's hot", "None needed in average soil", 3,
         "Spring or autumn, 30–90 cm (1–3 ft) apart", "Divide every 2 to 4 years; it also sows itself")),
    "carnation": (
        ("Dianthus caryophyllus", "Clove pink, gillyflower", "Pink (Caryophyllaceae)",
         "Perennial, often grown as an annual", "30–120 cm (1–4 ft)", "Midsummer"),
        ("Sun and cool air", "In long dry spells; never soggy", "None needed in the ground",
         6, "Spring, up to 30 cm (12 in) apart", "Stem cuttings, or seed")),
    "celosia": (
        ("Celosia argentea", "Cockscomb, feather celosia", "Amaranth (Amaranthaceae)", "Annual",
         "23–45 cm (9–18 in)", "Summer to autumn"),
        ("Full sun", "Moderate; soggy soil rots its roots", "Compost-rich soil", "Can't take cold; keep it above frost",
         "After the last frost, 30–90 cm (1–3 ft) apart", "Seed")),
    "chrysanthemum": (
        ("Chrysanthemum hybrids", "Mum", "Daisy (Asteraceae)", "Perennial", "60–120 cm (2–4 ft)",
         "Late summer to autumn"),
        ("Full sun", "Never let it dry out, or stand in water", "Compost in the ground; a liquid feed in pots",
         "Depends on the kind; many need cover in winter",
         "Late spring, after the last frost, 30–45 cm (12–18 in) apart", "Cuttings in spring, or divide clumps")),
    "cornflower": (
        ("Centaurea cyanus", "Bachelor's button, bluebottle", "Daisy (Asteraceae)", "Annual", "30–90 cm (1–3 ft)",
         "Summer"),
        ("Full sun; stems flop in shade", "Moderate; copes with dry soil", "None needed",
         "Young plants live through a mild winter", "Sow outdoors in autumn, or indoors 6 to 8 weeks before the last frost",
         "Seed; it also sows itself")),
    "crocus": (
        ("Crocus species and hybrids", "", "Iris (Iridaceae)", "Perennial, grows from a corm",
         "5–15 cm (2–6 in)", "Early spring"),
        ("Sun or part shade", "Moist while it grows; stands dry summers", "None needed in the ground", 3,
         "Autumn, 7–10 cm (3–4 in) deep", "Divide crowded clumps in late summer")),
    "daffodil": (
        ("Narcissus species and hybrids", "Narcissus, jonquil", "Amaryllis (Amaryllidaceae)",
         "Perennial, grows from a bulb", "20–75 cm (8–30 in)", "Late winter to late spring"),
        ("Sun or light shade", "Moist while it grows; stands dry summers", "Pots: until the leaves die back", 4,
         "Early autumn, 20 cm (8 in) deep", "Divide clumps once the leaves die back")),
    "dahlia": (
        ("Dahlia hybrids", "", "Daisy (Asteraceae)", "Tender perennial, grows from tubers", "30–180 cm (1–6 ft)",
         "Late summer to the first frost"),
        ("Sun, copes with part shade", "Plenty", "Plenty of compost; feed pots every two weeks",
         "Tubers are harmed below about −4 °C (25 °F)", "After the last frost, 8 cm (3 in) deep",
         "Divide the tubers or take cuttings, in spring")),
    "daisy": (
        ("Leucanthemum × superbum", "Shasta daisy", "Daisy (Asteraceae)", "Perennial", "60–120 cm (2–4 ft)",
         "Spring to summer", "A garden cross, made by Luther Burbank in the 1890s"),
        ("Sun or part shade", "Moderate; hates a wet winter", "Compost-rich soil", 5,
         "Spring or autumn, 30–90 cm (1–3 ft) apart", "Divide every 2 to 3 years, in spring or autumn")),
    "delphinium": (
        ("Delphinium elatum", "Candle larkspur, bee delphinium", "Buttercup (Ranunculaceae)", "Short-lived perennial",
         "90–150 cm (3–5 ft)", "Early to midsummer, and again if cut back"),
        ("Full sun", "Moist, but well drained", "Often: it's a hungry plant", 3,
         "Spring or early summer, with a stake", "Divide clumps, take cuttings or sow seed")),
    "dianthus": (
        ("Dianthus species and hybrids", "Pinks", "Pink (Caryophyllaceae)", "Mostly perennials", "10–90 cm (4–36 in)",
         "Spring to summer"),
        ("Full sun, copes with some shade", "Little once settled", "None needed in the ground", 4, "Spring",
         "Cuttings, layering or seed")),
    "dusty-miller": (
        ("Jacobaea maritima", "Silver ragwort", "Daisy (Asteraceae)", "Evergreen perennial", "15–45 cm (6–18 in)",
         "Summer to autumn, from its second year"),
        ("Sun or part shade", "Little once settled; too much rots it", "None needed; it stands poor soil",
         7, "Spring, or start seed 10 to 15 weeks before the last frost",
         "Stem cuttings, or seed")),
    "eryngium": (
        ("Eryngium planum", "Flat sea holly, blue eryngo", "Carrot (Apiaceae)", "Perennial", "60–90 cm (2–3 ft)",
         "Early summer to early autumn"),
        ("Full sun: more sun, bluer flowers", "Little; wet soil rots its roots", "None: rich soil makes it flop", 5,
         "Spring or autumn, 30–90 cm (1–3 ft) apart", "Split young plants from its base")),
    "freesia": (
        ("Freesia hybrids", "", "Iris (Iridaceae)", "Perennial, grows from a corm", "30–60 cm (1–2 ft)",
         "Spring or summer, depending on when it's planted"),
        ("Morning sun, some afternoon shade", "Moist until the leaves turn yellow, then none",
         "Every 2 weeks once 15 cm (6 in) tall", "Takes only a little frost; needs a mild winter",
         "Spring, 5 cm (2 in) deep", "Small corms that grow beside the old one")),
    "gardenia": (
        ("Gardenia jasminoides", "Cape jasmine", "Coffee (Rubiaceae)", "Evergreen shrub", "1.2–2.4 m (4–8 ft)",
         "Spring to summer"),
        ("Part shade or bright, indirect light", "Moist, but well drained", "Rich soil; no feed in autumn",
         "Shelter it from frost and cold wind; USDA zone 7b and up", "In acid soil, 90–180 cm (3–6 ft) apart",
         "Stem cuttings, layering or grafting")),
    "geranium": (
        ("Pelargonium × hybridum", "Zonal geranium, pelargonium", "Geranium (Geraniaceae)", "Tender perennial",
         "30–60 cm (1–2 ft)", "All summer"),
        ("Full sun", "Let it dry out between waterings", "Every 2 weeks while it grows",
         "Frost kills it; keep it above 4 °C (40 °F) in winter", "After the last frost",
         "Stem cuttings in mid to late summer")),
    "gerbera-daisy": (
        ("Gerbera jamesonii", "Barberton daisy, Transvaal daisy", "Daisy (Asteraceae)", "Tender perennial",
         "30–45 cm (12–18 in)", "Spring to autumn"),
        ("Full sun, shade on hot afternoons", "Keep moist, never soggy", "Lightly",
         "Bring it in when nights drop below 5 °C (41 °F)", "Spring, with its crown level with the soil",
         "Divide it, or sow seed")),
    "gladiolus": (
        ("Gladiolus hybrids", "Sword lily", "Iris (Iridaceae)", "Perennial, grows from a corm", "30–180 cm (1–6 ft)",
         "Late summer to autumn"),
        ("Full sun", "Don't let the soil dry out", "At planting, and again as it comes into flower",
         "Lift the corms in autumn, or mulch them in USDA zone 7 and up", "Spring, 10–15 cm (4–6 in) deep",
         "Small corms that grow around the old one")),
    "gypsophila": (
        ("Gypsophila paniculata", "Baby's breath", "Pink (Caryophyllaceae)", "Perennial with a deep root",
         "60–90 cm (2–3 ft)", "Summer to autumn"),
        ("Full sun", "Little; it stands drought", "None needed", 3,
         "Spring or autumn, where it can stay: it hates being moved", "Seed")),
    "hyacinth": (
        ("Hyacinthus orientalis", "Dutch hyacinth, garden hyacinth", "Asparagus (Asparagaceae)",
         "Perennial, grows from a bulb", "20–30 cm (8–12 in)", "Mid-spring"),
        ("Sun or part shade", "Moist while it grows, less after bloom", "Pots: until 6 weeks after it flowers", 4,
         "Early autumn, 10 cm (4 in) deep", "Small bulbs beside the old one, slowly")),
    "hydrangea": (
        ("Hydrangea macrophylla", "Bigleaf hydrangea, hortensia", "Hydrangea (Hydrangeaceae)",
         "Shrub that drops its leaves", "90–180 cm (3–6 ft)", "Summer"),
        ("Part or dappled shade", "Keep moist, more in hot weather", "Go easy: too much gives leaves, not flowers", 6,
         "Spring or autumn, no deeper than it was in its pot", "Cuttings in spring to early summer")),
    "hypericum": (
        ("Hypericum calycinum", "Aaron's beard, St John's wort", "St John's wort (Hypericaceae)",
         "Low, spreading shrub", "30–45 cm (12–18 in)", "Summer"),
        ("Sun or shade; most flowers in sun", "Moderate; stands dry spells", "Fertile soil is enough", 5,
         "30–90 cm (1–3 ft) apart; it spreads fast", "Divide it, or sow seed")),
    "iris": (
        ("Iris × germanica", "Bearded iris, German iris", "Iris (Iridaceae)", "Perennial, grows from a rhizome",
         "30–120 cm (1–4 ft)", "Late spring to early summer"),
        ("Full sun", "Little; it rots in wet soil", "Once, in early spring", 3,
         "Mid to late summer, the rhizome at the surface", "Divide every 3 to 5 years, after it flowers")),
    "kale": (
        ("Brassica oleracea", "Flowering kale, ornamental cabbage", "Cabbage (Brassicaceae)",
         "Cool-season annual, grown for its leaves", "20–90 cm (8–36 in)", "Best leaf color in autumn and winter",
         "Western Europe"),
        ("Full sun", "Keep it well watered", "Rich soil with plenty of nitrogen",
         "To about −15 °C (5 °F) once it's used to cold", "As days cool, the lowest leaves level with the soil",
         "Seed, sown in midsummer")),
    "larkspur": (
        ("Consolida ajacis", "", "Buttercup (Ranunculaceae)", "Annual", "90–120 cm (3–4 ft)", "Spring to summer"),
        ("Full sun", "Its soil must drain well", "Rich soil",
         "Young plants live through winter from an autumn sowing", "Sow outdoors in early spring or autumn, 6 mm (¼ in) deep",
         "Seed, chilled for a week first")),
    "lavender": (
        ("Lavandula angustifolia", "English lavender", "Mint (Lamiaceae)", "Evergreen shrub", "30–60 cm (1–2 ft)",
         "Summer"),
        ("Full sun", "Little; too much kills it", "None needed; poor soil suits it", 5,
         "Spring, never winter, 90 cm (3 ft) apart", "Cuttings in early to midsummer")),
    "liatris": (
        ("Liatris spicata", "Blazing star, gayfeather", "Daisy (Asteraceae)", "Perennial, grows from a corm",
         "90–180 cm (3–6 ft)", "Mid to late summer"),
        ("Full sun", "Moist in summer; a wet winter can rot it", "Little: rich soil makes it flop", 3,
         "Early spring, 30–40 cm (12–15 in) apart", "Divide clumps in spring, or sow seed")),
    "lily": (
        ("Lilium species and hybrids", "", "Lily (Liliaceae)", "Perennial, grows from a bulb", "30–180 cm (1–6 ft)",
         "Summer"),
        ("Sun on its leaves, shade on its roots", "Moist but never soggy", "Fertile soil", 3,
         "Autumn, 20 cm (8 in) deep", "Grow the bulb's scales or small bulbs")),
    "lisianthus": (
        ("Eustoma grandiflorum", "Prairie gentian, Texas bluebell", "Gentian (Gentianaceae)",
         "Usually grown as an annual", "30–90 cm (1–3 ft)", "Summer to the first frost"),
        ("Morning sun, afternoon shade", "Moderate; stands short dry spells", "Little in the ground; feed pots",
         8, "Start indoors 10 to 12 weeks before the last frost",
         "Seed; about 5 months to its first flower")),
    "marigold": (
        ("Tagetes erecta", "African marigold, Aztec marigold", "Daisy (Asteraceae)", "Annual", "30–120 cm (1–4 ft)",
         "Summer to autumn"),
        ("Full sun, light afternoon shade is fine", "Even moisture; it copes with dry soil",
         "Little in the ground; feed pots", "Frost kills it",
         "Start indoors 6 to 8 weeks before the last frost, plant out after it", "Seed")),
    "orchid": (
        ("Phalaenopsis hybrids", "Moth orchid, moon orchid", "Orchid (Orchidaceae)", "Perennial that lives on trees",
         "Up to 60 cm (2 ft)", "Any time of year"),
        ("Bright light, no direct summer sun", "Weekly; let it drain well", "Lightly but regularly, with orchid feed",
         "Keep it above 16 °C (60 °F)", "In a pot of bark, changed about every 2 years",
         "Small plants (keikis) that sprout on its stem")),
    "pansy": (
        ("Viola × wittrockiana", "Lady's delight", "Violet (Violaceae)", "Usually grown as an annual",
         "10–23 cm (4–9 in)", "Autumn to spring, until it gets hot"),
        ("Sun or part shade", "Keep it moist", "Rich soil", 6,
         "Autumn, up to 30 cm (12 in) apart", "Seed")),
    "peony": (
        ("Paeonia hybrids", "Garden peony", "Peony (Paeoniaceae)", "Perennial that can live for decades",
         "30–90 cm (1–3 ft)", "Late spring to early summer"),
        ("Full sun or light shade", "Plenty in spring", "Once a year, in spring", 3,
         "Autumn, the buds no deeper than 5 cm (2 in)", "Divide in autumn")),
    "periwinkle": (
        ("Vinca minor", "Lesser periwinkle, running myrtle", "Dogbane (Apocynaceae)", "Evergreen ground cover",
         "8–15 cm (3–6 in)", "Spring to early summer"),
        ("Sun or shade", "Moist; copes with dry spells", "None needed in most soils", 4,
         "Up to 30 cm (12 in) apart; it can take over", "Divide it, or take cuttings")),
    "petunia": (
        ("Petunia × hybrida", "Garden petunia", "Nightshade (Solanaceae)", "Usually grown as an annual",
         "15–45 cm (6–18 in)", "Summer until frost"),
        ("Full sun; fewer flowers in shade", "Moderate; stands short dry spells", "At planting; every 3 weeks from midsummer",
         "Frost kills it", "After the last frost, 30–90 cm (1–3 ft) apart", "Seed, sown indoors in late winter")),
    "phlox": (
        ("Phlox paniculata", "Garden phlox, summer phlox", "Phlox (Polemoniaceae)", "Perennial",
         "60–120 cm (2–4 ft)", "Midsummer to mid-autumn"),
        ("Sun or part shade", "In dry summers; wet the soil, not the leaves", "Fertile soil", 4,
         "Spring or autumn, 30–90 cm (1–3 ft) apart", "Divide in early spring, or root cuttings in winter")),
    "ranunculus": (
        ("Ranunculus asiaticus", "Persian buttercup", "Buttercup (Ranunculaceae)",
         "Perennial, grows from a claw-like tuber", "30–60 cm (1–2 ft)", "Late spring to early summer"),
        ("Full sun", "Moderate while it grows; let it drain", "", "Harmed below about −2 °C (28 °F)",
         "A few weeks before the last frost, claws down, 5 cm (2 in) deep", "Divide the tubers, or sow seed")),
    "rose": (
        ("Rosa species and hybrids", "", "Rose (Rosaceae)", "Shrub or climber", "30–240 cm (1–8 ft)",
         "Summer, often into autumn"),
        ("Full sun", "Don't let it dry out in summer", "Hungry: spread manure around it", 5,
         "Bare roots go in from late autumn to early spring", "Cuttings or grafting")),
    "scabiosa": (
        ("Scabiosa atropurpurea", "Pincushion flower, sweet scabious", "Honeysuckle (Caprifoliaceae)",
         "Short-lived perennial, often grown as an annual", "60–90 cm (2–3 ft)", "Late spring to midsummer or later"),
        ("Full sun", "Little; it hates wet feet", "Rich soil is enough", "Lives on only where winters are mild",
         "Spring, 23 cm (9 in) apart, once the soil warms", "Seed; it also sows itself")),
    "snapdragon": (
        ("Antirrhinum majus", "Garden snapdragon", "Plantain (Plantaginaceae)", "Usually grown as an annual",
         "15–90 cm (6–36 in)", "Early summer to autumn"),
        ("Sun or part shade", "Keep moist; wet the soil, not the leaves", "Rich soil",
         7, "Up to 30 cm (12 in) apart; tall ones need a stake", "Seed")),
    "stock": (
        ("Matthiola incana", "Gillyflower, ten-week stock", "Cabbage (Brassicaceae)", "Usually grown as an annual",
         "30–90 cm (1–3 ft)", "Late spring to autumn, in cool summers"),
        ("Full sun, light shade is fine", "Even moisture", "Average to rich soil is enough",
         6, "Sow outdoors, or indoors 6 to 8 weeks before the last frost",
         "Seed")),
    "sunflower": (
        ("Helianthus annuus", "Common sunflower", "Daisy (Asteraceae)", "Annual", "45–300 cm (1½–10 ft)",
         "Midsummer to autumn"),
        ("Full sun", "Moist at first; later it stands drought", "A high-potassium feed boosts its flowers",
         "Frost kills it", "Sow after the last frost, 30–90 cm (1–3 ft) apart", "Seed")),
    "tulip": (
        ("Tulipa species and hybrids", "", "Lily (Liliaceae)", "Perennial, grows from a bulb", "10–70 cm (4–28 in)",
         "Mid to late spring"),
        ("Full sun", "Moderate in spring, dry in summer", "Weekly from spring, until the leaves turn yellow", 3,
         "Autumn, two to three times as deep as the bulb is tall", "Its bulbs multiply, slowly")),
    "violet": (
        ("Viola odorata", "Sweet violet, English violet", "Violet (Violaceae)", "Perennial that spreads by runners",
         "10–15 cm (4–6 in)", "Spring"),
        ("Part or dappled shade", "Moist, but well drained", "None needed in most soils", 4,
         "Spring or autumn, up to 30 cm (12 in) apart", "Divide it, or sow seed")),
    "yarrow": (
        ("Achillea millefolium", "Milfoil, thousandleaf", "Daisy (Asteraceae)", "Perennial with creeping roots",
         "30–90 cm (1–3 ft)", "Summer to autumn"),
        ("Full sun", "Little; it stands drought", "None needed; it stands poor soil", 3,
         "Spring or autumn, 30–90 cm (1–3 ft) apart", "Divide clumps, or sow seed")),
    "zinnia": (
        ("Zinnia elegans", "Common zinnia", "Daisy (Asteraceae)", "Annual", "15–90 cm (6–36 in)", "Summer to autumn"),
        ("Full sun", "In hot, dry weather; keep the leaves dry", "Compost-rich soil; feed pots in flower", "Frost kills it",
         "After the last frost, 30–90 cm (1–3 ft) apart", "Seed")),
}


def cold_text(zone):
    """The winter a plant of this USDA zone survives: zone 1 starts at -60 °F, and each zone is 10 °F."""
    f = -60 + 10 * (zone - 1)
    c = round((f - 32) / 1.8)
    return f"To about {c} °C / {f} °F (USDA zone {zone})".replace("-", "−")


def home_of(flower_type):
    """Where it's from: the first sentence of the Sim's line about it."""
    return FACTS[flower_type][0].split(". ")[0].rstrip(".")


def rows_of(flower_type):
    """What each row of the two tabs says ("" leaves it out; the soil is filled in by the page, which knows the soil shown)."""
    basic, (light, water, feeding, cold, planting, new) = INFO[flower_type]
    home = basic[6] if len(basic) > 6 else home_of(flower_type)
    return ([*basic[:6], home, FACTS[flower_type][2]],
            [light, water, "", feeding, cold if isinstance(cold, str) else cold_text(cold), planting, new])


def info_data():
    return {"tabs": TABS, "rows": [BASIC_ROWS, CARE_ROWS], "soilRow": CARE_ROWS.index("Soil"),
            "flowers": {t: rows_of(t) for t in sorted(INFO)}}
