# Flower facts for the Sim's "What's happening" card, and for the Garden's

Research for all 60 flowers. The Sim's lines are in the app (`flowers_py/geometry/facts.py`); this file keeps their sources. The Garden's card has a section of its own below.

Each flower has three short lines, sized for a card under the flower's name:

- **Home** is for the start of a run.
- **Care** says what this flower is weak to, and is for when something goes wrong or an action helps.
- **Fact** is for calm moments.

Growing needs come mainly from NC State Extension's plant database. The other facts come from the sources listed with each flower.

## Where the app may be wrong

These were the app's settings that the sources disagree with. All six suggested changes are now made (`flowers_py/catalog.py`).

| Flower | The app says | The sources say | Suggested change |
|---|---|---|---|
| California poppy | Likes warmth, 18 to 30 °C | A cool-season plant that may go dormant in summer heat; one guide gives about 10 to 24 °C | Use the "mild" range, 10 to 24 °C |
| Liatris | Likes dry soil | The common garden species grows in moist prairies and damp meadows; only wet winters harm it | Use the middle water range |
| Calla lily | Harmed just above freezing | The white species is the hardy one: the RHS leaves it outdoors all winter in most of the UK, with mulch | Use "light frost" |
| Amaranthus | Likes dry soil | It survives drought, but NC State says to keep the soil moist | Use the middle water range |
| Marigold | Stands up to wind well | Tall African marigolds may need a stake and shelter | Use "average" for wind |
| Stock, Gardenia | "Fragrant-looking" | Both are strongly scented | Say "fragrant" |

The sources disagree with each other on these, so I would leave them alone:

- **Carnation:** NC State says moist soil; the RHS says to water only in long dry spells.
- **Ranunculus:** NC State reports injury below about -2 °C; Wikipedia says it survives to -10 °C. The app uses -4 °C.
- **Dahlia:** Michigan State puts the best range at 19 to 24 °C. The app's 18 to 30 °C is wider, but covers it.

## Which plant I looked up

Some names cover many species. I used the common garden one:

- **Daisy:** Shasta daisy. (Closing at night belongs to the small lawn daisy; the petal label now says so.)
- **Orchid:** moth orchid. **Aster:** New England aster. **Allium:** giant onion.
- **Iris:** bearded iris. **Geranium:** pelargonium. **Marigold:** African marigold.
- **Campanula:** peach-leaved bellflower. **Hypericum:** Aaron's beard. **Eryngium:** flat sea holly.
- **Liatris:** dense blazing star. **Calla lily:** the white arum lily. **Buttercup:** meadow buttercup.

## Popular claims I left out

- **"Violets numb your nose."** I found no good source for it.
- **"Cool nights make moth orchids bloom."** Studies disagree. Warm days are the clearer cause of no flowers.
- **"The zinnia was the first flower in space."** It wasn't: a sunflower bloomed on the Space Station in 2012.

## The Garden's card (Basic info and Care)

The rows are in `flowers_py/flower_info.py`. Each flower's **Card** line below lists where they come from: NC State Extension's plant database for names, family, height, light, water and cold, and a growing guide (mostly the RHS's) for feeding, planting and new plants. "From" and "Did you know" are the Sim's Home and Fact.

- **Cold** is the coldest USDA zone the plant lives in, turned into a temperature: zone 3 starts at -40 °F (-40 °C), and each zone after it is 10 °F warmer. The Sim's own cold settings are not changed by it.
- **Soil** is the app's (`catalog.SOILS`), so the card and the Soil list always agree.
- A row with no source is left out: feeding, for brunia and ranunculus.
- NC State's pages only say how rich a soil a plant likes. Where no guide says how to feed it, the Feeding row says that.

The sources disagree on these:

- **Delphinium:** NC State says to feed it often; the RHS feeds only those in pots. The card says often.
- **Petunia:** the RHS feeds no annuals in beds; the University of Minnesota feeds petunias every 3 weeks from July. The card follows Minnesota.
- **Hyacinth:** NC State still uses the older family, Hyacinthaceae. The card has Asparagaceae, now the usual one.
- **Alstroemeria:** the RHS divides old clumps; NC State warns that it dislikes being moved. The card says to do it gently.
- **Kale:** heights differ between NC State and the University of Wisconsin, so the card gives the whole range.

## The flowers

### Agapanthus

- **Home:** Southern Africa, though it's often called lily of the Nile. It isn't a lily.
- **Care:** Wet ground rots its fleshy roots, so let it drain. The tall stems catch the wind.
- **Fact:** It blooms best when its roots are crowded. Its name joins the Greek words for love and flower.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/agapanthus/)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/agapanthus/), [RHS](https://www.rhs.org.uk/plants/agapanthus/growing-guide)

### Allium

- **Home:** The mountains and dry lands of central Asia. It's an onion, grown for its flowers.
- **Care:** Damp soil rots the bulb. Keep it moist while it grows, then let it dry out.
- **Fact:** Each ball holds thousands of tiny flowers: one grower counted 5,286 on a single head.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/allium-giganteum/), [Wikipedia: Allium giganteum](https://en.wikipedia.org/wiki/Allium_giganteum)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/allium-giganteum/), [RHS](https://www.rhs.org.uk/plants/allium/growing-guide)

### Alstroemeria

- **Home:** South America, mostly Chile and Brazil. Also called the Peruvian lily.
- **Care:** Its finger-like roots are brittle and rot in soggy soil, but thirst yellows its leaves.
- **Fact:** Its leaves grow upside down: each one twists half a turn at its base.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/alstroemeria/), [Frontiers in Plant Science](https://www.frontiersin.org/articles/10.3389/fpls.2012.00182/full)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/alstroemeria/), [RHS](https://www.rhs.org.uk/plants/alstroemeria/growing-guide)

### Amaranthus

- **Home:** The Andes, from Ecuador to Argentina, where its relatives are grown for grain.
- **Care:** Frost kills it. It copes with drought, but steady moisture keeps its color best.
- **Fact:** Its name comes from the Greek for unfading, because the flowers last so long.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/amaranthus-caudatus/), [Wikipedia: Amaranthus caudatus](https://en.wikipedia.org/wiki/Amaranthus_caudatus)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/amaranthus-caudatus/), [RHS, annuals](https://www.rhs.org.uk/plants/types/annuals-biennials/growing-guide)

### Anemone

- **Home:** The Mediterranean, where it flowers in the cool, wet season.
- **Care:** Heat sends it to sleep: it dies back and waits underground for cooler days.
- **Fact:** The name means "daughter of the wind", which is why it's also called windflower.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/anemone-coronaria/), [Heat and dormancy study](https://link.springer.com/article/10.1007/BF00147188)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/anemone-coronaria/), [RHS](https://www.rhs.org.uk/plants/anemone/spring-flowering/growing-guide)

### Aster

- **Home:** Meadows and stream banks of eastern North America.
- **Care:** It likes steady moisture. Tall plants may need a stake.
- **Fact:** It flowers late, feeding bees and migrating monarch butterflies when little else is in bloom.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/symphyotrichum-novae-angliae/), [NDSU Extension](https://www.ndsu.edu/agriculture/node/2470)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/symphyotrichum-novae-angliae/), [RHS](https://www.rhs.org.uk/plants/aster/growing-guide)

### Astilbe

- **Home:** Mountain ravines and damp woods in Asia and North America.
- **Care:** Never let it dry out: in dry soil and hot sun its leaf edges scorch brown.
- **Fact:** Its name means "without brightness", after the dull leaves of some wild species.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/astilbe-x-arendsii/), [Penn State Extension](https://extension.psu.edu/astilbe-diseases)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/astilbe-x-arendsii/), [RHS](https://www.rhs.org.uk/plants/astilbe/growing-guide)

### Azalea

- **Home:** Woods and mountains across the northern half of the world.
- **Care:** It needs acid soil that drains well. Afternoon sun scorches its leaves and wet clay rots its roots.
- **Fact:** Every azalea is a rhododendron, but not every rhododendron is an azalea.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/rhododendron/)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/rhododendron/), [RHS](https://www.rhs.org.uk/plants/rhododendron/growing-guide)

### Begonia

- **Home:** The shady floor of tropical forests.
- **Care:** Frost kills it, and it wants damp soil that still drains.
- **Fact:** Male and female flowers grow separately on the same plant. There are over 2,000 species.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/begonia/), [Wikipedia: Begonia](https://en.wikipedia.org/wiki/Begonia)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/begonia/), [University of Minnesota](https://extension.umn.edu/flowers/begonia)

### Black-eyed Susan

- **Home:** Fields and prairies of eastern North America.
- **Care:** Go easy on fertilizer: moderate food gives the most flowers.
- **Fact:** Its petals carry a bullseye in ultraviolet, which bees can see and we can't.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/rudbeckia-hirta/), [Biology Open study](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4001241/)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/rudbeckia-hirta/), [RHS](https://www.rhs.org.uk/plants/rudbeckia/growing-guide)

### Brunia

- **Home:** The fynbos shrublands of South Africa's Western Cape.
- **Care:** It wants sun and sandy, acid soil that drains fast.
- **Fact:** Its home burns regularly. Some species regrow from a fireproof base; others drop their seeds after the fire.
- Sources: [SANBI](https://pza.sanbi.org/brunia-noduliflora)
- Card: [SANBI, seen only in search results](https://pza.sanbi.org/brunia-noduliflora)

### Buttercup

- **Home:** Damp meadows of Europe and Asia.
- **Care:** It thrives in moist soil and suffers when it dries out.
- **Fact:** Its gloss is a mirror: a film in the petals bounces light toward the center, which may help warm it.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/ranunculus-acris/), [Royal Society Interface study](https://pmc.ncbi.nlm.nih.gov/articles/PMC5332578)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/ranunculus-acris/), [RHS](https://www.rhs.org.uk/plants/ranunculus/growing-guide), [RHS, meadow buttercup](https://www.rhs.org.uk/plants/50360/ranunculus-acris/details)

### California poppy

- **Home:** Dry slopes and grassland of the western United States.
- **Care:** It likes poor, dry soil and mild weather. In summer heat the top may die back and rest.
- **Fact:** Its petals close at night and on rainy or cloudy days. It's California's state flower.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/eschscholzia-californica/), [USDA plant guide](https://plants.usda.gov/DocumentLibrary/plantguide/pdf/pg_esca2.pdf)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/eschscholzia-californica/)

### Calla lily

- **Home:** Marshes, ponds and stream banks of southern Africa.
- **Care:** It loves wet soil and even grows in shallow water. Dry soil hurts it first.
- **Fact:** It isn't a lily. The white "petal" is a leaf wrapped around a spike of tiny flowers.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/zantedeschia-aethiopica/), [RHS](https://www.rhs.org.uk/plants/zantedeschia/growing-guide)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/zantedeschia-aethiopica/), [RHS](https://www.rhs.org.uk/plants/zantedeschia/growing-guide)

### Campanula

- **Home:** Mountain meadows of Europe and western Asia.
- **Care:** It likes cool weather. In hot places it needs afternoon shade and extra water.
- **Fact:** Its name is Latin for "little bell".
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/campanula-persicifolia/), [Wikipedia: Campanula](https://en.wikipedia.org/wiki/Campanula)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/campanula-persicifolia/), [RHS, perennials](https://www.rhs.org.uk/plants/types/perennials/growing-guide)

### Carnation

- **Home:** The Mediterranean, and grown by people for over 2,000 years.
- **Care:** Heat wears it down, and it hates wet feet: cool air and good drainage suit it.
- **Fact:** It smells of cloves. It can't make blue pigment, so no carnation is naturally blue.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/dianthus-caryophyllus/), [RHS](https://www.rhs.org.uk/plants/dianthus/growing-guide)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/dianthus-caryophyllus/), [RHS](https://www.rhs.org.uk/plants/dianthus/growing-guide)

### Celosia

- **Home:** Tropical Africa.
- **Care:** It thrives in heat and humidity. Cold is its enemy.
- **Fact:** Its name comes from the Greek for burning, after its flame-shaped plumes.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/celosia-argentea/)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/celosia-argentea/)

### Chrysanthemum

- **Home:** East Asia, above all China.
- **Care:** Good drainage and rich soil keep it going into autumn.
- **Fact:** It waits for long nights: about 10 and a half hours of unbroken dark tell it to make flowers.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/chrysanthemum/), [Oregon State Extension](https://extension.oregonstate.edu/news/day-length-plays-key-role-plant-flowering)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/chrysanthemum/), [RHS](https://www.rhs.org.uk/plants/chrysanthemum/growing-guide)

### Cornflower

- **Home:** European grain fields, where it once grew as a weed.
- **Care:** It gets by on poor soil with no feeding. Tall stems can flop.
- **Fact:** Its blue uses the same pigment as a red rose; metals in the petal turn it blue.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/centaurea-cyanus/), [Pigment study](https://pubmed.ncbi.nlm.nih.gov/16005311/)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/centaurea-cyanus/)

### Crocus

- **Home:** The Mediterranean and eastern Europe to China.
- **Care:** It needs gritty soil that drains. Its leaves must stay after bloom to feed next year's flower.
- **Fact:** Flowers close at night and in dull weather. Saffron comes from one autumn species.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/crocus/), [Wikipedia: Crocus](https://en.wikipedia.org/wiki/Crocus)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/crocus/), [RHS](https://www.rhs.org.uk/plants/crocus/growing-guide)

### Daffodil

- **Home:** Europe and northern Africa.
- **Care:** It needs moisture in spring, then a dry rest. Let the leaves yellow: they refill the bulb.
- **Fact:** Its roots can shrink and pull the bulb deeper into the soil.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/narcissus/), [Wikipedia: Narcissus](https://en.wikipedia.org/wiki/Narcissus_%28plant%29)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/narcissus/), [RHS](https://www.rhs.org.uk/plants/daffodils/growing-guide)

### Dahlia

- **Home:** The mountains of Mexico and Central America.
- **Care:** It's thirsty and hungry, flags in high heat, and its heavy heads need a stake.
- **Fact:** It comes in nearly every color except true blue.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/dahlia/), [Michigan State](https://www.canr.msu.edu/uploads/resources/pdfs/crops-with-low-optimums.pdf)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/dahlia/), [RHS](https://www.rhs.org.uk/plants/dahlia/growing-guide)

### Daisy

- **Home:** A garden cross made by Luther Burbank in the 1890s, named after snowy Mount Shasta.
- **Care:** Wet winter soil is what kills it. Once settled, it handles dry spells.
- **Fact:** Each daisy is a crowd: the yellow middle is made of tiny flowers.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/leucanthemum-x-superbum/)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/leucanthemum-x-superbum/), [RHS, perennials](https://www.rhs.org.uk/plants/types/perennials/growing-guide)

### Delphinium

- **Home:** Meadows and river banks from Europe to Mongolia.
- **Care:** It's hungry, dislikes heat, and its tall spikes snap in wind and heavy rain without a stake.
- **Fact:** Its name comes from the Greek for dolphin, after the shape of its buds.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/delphinium-elatum/)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/delphinium-elatum/), [RHS](https://www.rhs.org.uk/plants/delphinium/perennial/growing-guide)

### Dianthus

- **Home:** Mostly Europe and Asia.
- **Care:** Soggy soil rots its roots, so it needs good drainage and moving air.
- **Fact:** It's called a pink for its zigzag petal edges, as if cut with pinking shears, not for its color.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/dianthus/)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/dianthus/), [RHS](https://www.rhs.org.uk/plants/dianthus/growing-guide)

### Dusty Miller

- **Home:** Rocky Mediterranean coasts.
- **Care:** It stands heat, drought and poor soil. Too much water is the bigger risk.
- **Fact:** Fine white hairs make its leaves silver. They reflect sun and slow water loss.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/jacobaea-maritima/), [University of Missouri](https://ipm.missouri.edu/MEG/2022/7/grayFoliage-DT)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/jacobaea-maritima/)

### Eryngium

- **Home:** Dry, rocky and coastal places in Europe and Asia.
- **Care:** Poor, dry soil suits it, and it stands up to salty wind.
- **Fact:** The more sun it gets, the bluer it turns. It looks like a thistle but belongs to the carrot family.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/eryngium-planum/)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/eryngium-planum/), [RHS, perennials](https://www.rhs.org.uk/plants/types/perennials/growing-guide)

### Freesia

- **Home:** Eastern and southern Africa.
- **Care:** It wants cool days, about 16 to 21 °C. Warmth makes it spindly and ends its bloom.
- **Fact:** Its stem bends just below the buds, so every flower faces up.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/freesia/), [RHS](https://www.rhs.org.uk/plants/freesia/growing-guide)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/freesia/), [RHS](https://www.rhs.org.uk/plants/freesia/growing-guide)

### Gardenia

- **Home:** Stream banks of southern China and Japan.
- **Care:** It needs acid soil and shelter from cold wind. Its shallow roots hate being disturbed.
- **Fact:** It's a cousin of coffee, and one of the most strongly scented flowers.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/gardenia-jasminoides/), [Wikipedia: Gardenia jasminoides](https://en.wikipedia.org/wiki/Gardenia_jasminoides)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/gardenia-jasminoides/)

### Geranium

- **Home:** South Africa, mostly.
- **Care:** Let it dry out between waterings. Frost kills it.
- **Fact:** It isn't a true geranium but a pelargonium, named after the stork for its beak-shaped seed pods.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/pelargonium/), [Wikipedia: Pelargonium × hortorum](https://en.wikipedia.org/wiki/Pelargonium_%C3%97_hortorum)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/pelargonium/), [RHS](https://www.rhs.org.uk/plants/pelargonium/growing-guide)

### Gerbera daisy

- **Home:** South Africa.
- **Care:** Keep it moist but feed it lightly, and keep its crown at soil level.
- **Fact:** It's named after a German doctor and botanist, Traugott Gerber.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/gerbera-jamesonii/)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/gerbera-jamesonii/), [RHS](https://www.rhs.org.uk/plants/gerbera/growing-guide)

### Gladiolus

- **Home:** Africa, Madagascar and Eurasia.
- **Care:** Tall and heavy with flowers, it needs shelter from wind. Don't let the soil dry out.
- **Fact:** Its name means "little sword". The flowers open one at a time, from the bottom up.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/gladiolus/), [Wikipedia: Gladiolus](https://en.wikipedia.org/wiki/Gladiolus)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/gladiolus/), [RHS](https://www.rhs.org.uk/plants/gladioli/growing-guide), [Iowa State University](https://yardandgarden.extension.iastate.edu/faq/when-should-i-plant-gladiolus-bulbs-outdoors)

### Gypsophila

- **Home:** Dry, stony grassland of eastern Europe.
- **Care:** It likes lean, chalky soil and stands drought.
- **Fact:** Its taproot can reach 4 meters down. Dry plants snap off and roll away, scattering seed.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/gypsophila-paniculata/), [Montana State](https://montana.edu/extension/lila_extn/lila_spring-summer_24/InvasiveOrnamentalBabysBreath.html)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/gypsophila-paniculata/), [RHS, perennials](https://www.rhs.org.uk/plants/types/perennials/growing-guide)

### Hyacinth

- **Home:** Turkey, Syria, Lebanon and northern Israel.
- **Care:** Water it while it grows, then ease off as the bulb goes to sleep.
- **Fact:** Ants plant it: they carry the seeds home to eat a fatty part attached to them.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/hyacinthus-orientalis/), [Wikipedia: Hyacinthus orientalis](https://en.wikipedia.org/wiki/Hyacinthus_orientalis)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/hyacinthus-orientalis/), [RHS](https://www.rhs.org.uk/plants/hyacinth/growing-guide), [Wikipedia, for its family](https://en.wikipedia.org/wiki/Hyacinth_(plant))

### Hydrangea

- **Home:** Japan.
- **Care:** Shade it from hot afternoon sun, and never let it get too dry.
- **Fact:** Soil sets its color: acid soil frees aluminum, which turns the flowers blue. Limy soil gives pink.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/hydrangea-macrophylla/), [Wikipedia: Hydrangea macrophylla](https://en.wikipedia.org/wiki/Hydrangea_macrophylla)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/hydrangea-macrophylla/), [RHS](https://www.rhs.org.uk/plants/hydrangea/shrubby/growing-guide)

### Hypericum

- **Home:** Southern Europe and Turkey.
- **Care:** Easy-going: it takes sun, shade, clay and dry spells.
- **Fact:** The powder-puff middle is a mass of stamens. It spreads by underground stems.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/hypericum-calycinum/)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/hypericum-calycinum/)

### Iris

- **Home:** An old natural cross from the Balkans.
- **Care:** Plant it shallow and keep it on the dry side: buried or soggy, its rhizome rots.
- **Fact:** It was named "German" by mistake.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/iris-germanica/)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/iris-germanica/), [RHS](https://www.rhs.org.uk/plants/iris/border/growing-guide), [Iowa State University, dividing](https://yardandgarden.extension.iastate.edu/how-to/transplanting-and-dividing-iris), [irises](https://yardandgarden.extension.iastate.edu/how-to/irises-home-landscape), [Penn State](https://extension.psu.edu/german-bearded-iris)

### Kale

- **Home:** The same species as cabbage, broccoli and cauliflower.
- **Care:** It loves the cold. Rich soil and cool days suit it.
- **Fact:** Cold brings out its color: the pigment builds up only below about 15 °C.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/brassica-oleracea/), [Ornamental kale study](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9917897/)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/brassica-oleracea/), [University of Wisconsin](https://hort.extension.wisc.edu/articles/ornamental-cabbage-and-kale-brassica-oleracea/)

### Larkspur

- **Home:** Europe and Asia.
- **Care:** It needs a cold spell to flower well, and summer heat finishes it. Tall spikes need a stake.
- **Fact:** It's poisonous, seeds included.
- Sources: [Johnny's growing guide](https://www.johnnyseeds.com/growers-library/flower-library/larkspur-consolida-spp/)
- Card: [Johnny's Selected Seeds](https://www.johnnyseeds.com/growers-library/flowers/larkspur-consolida/larkspur-key-growing-information.html)

### Lavender

- **Home:** Dry, stony hillsides around the Mediterranean.
- **Care:** Overwatering is what kills it. It wants sun and sharp drainage, never wet feet.
- **Fact:** "English" lavender isn't from England.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/lavandula-angustifolia/), [Wikipedia: Lavandula angustifolia](https://en.wikipedia.org/wiki/Lavandula_angustifolia)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/lavandula-angustifolia/), [RHS](https://www.rhs.org.uk/plants/lavender/growing-guide)

### Liatris

- **Home:** Moist prairies and meadows of eastern North America.
- **Care:** It enjoys moisture in summer, but wet winter soil can rot its corm.
- **Fact:** Unlike most flower spikes, it opens from the top down.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/liatris-spicata/), [University of Wisconsin](https://hort.extension.wisc.edu/articles/liatris/)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/liatris-spicata/), [University of Wisconsin](https://hort.extension.wisc.edu/articles/liatris/)

### Lily

- **Home:** Cool regions of North America, Europe and Asia.
- **Care:** Shade its roots and let the sun reach its flowers. Soggy soil rots the bulb.
- **Fact:** Its roots can shrink and pull the bulb down to the right depth.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/lilium/), [Wikipedia: Lilium](https://en.wikipedia.org/wiki/Lilium)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/lilium/), [RHS, propagating bulbs](https://www.rhs.org.uk/plants/types/bulbs/propagation)

### Lisianthus

- **Home:** Prairies from Nebraska to Texas. Also called Texas bluebell.
- **Care:** Heat while it's young can stop it flowering that year.
- **Fact:** It takes patience: about 5 months from seed to first flower.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/eustoma-grandiflorum/), [University of Arkansas](https://uaex.uada.edu/yard-garden/resource-library/plant-week/lisianthus-8-11-06.aspx)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/eustoma-grandiflorum/), [RHS, annuals](https://www.rhs.org.uk/plants/types/annuals-biennials/growing-guide)

### Marigold

- **Home:** Mexico and Guatemala, despite the name African marigold.
- **Care:** Frost kills it. Heavy flower heads can snap tall stems in wind or rain.
- **Fact:** Its living roots release a chemical that harms some of the tiny worms that attack crops.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/tagetes-erecta/), [University of Florida](https://ask.ifas.ufl.edu/publication/NG045)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/tagetes-erecta/), [RHS, annuals](https://www.rhs.org.uk/plants/types/annuals-biennials/growing-guide)

### Orchid

- **Home:** Trees in the forests of tropical Asia, where it grows on bark, not in soil.
- **Care:** Let its roots drain and dry between waterings. Cold harms it.
- **Fact:** Its name means "moth-like". Days that stay too warm, above about 26 °C, stop it making flower spikes.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/phalaenopsis/), [Michigan State](https://www.canr.msu.edu/uploads/resources/pdfs/4_-_growing_the_best_phals_part_3.pdf)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/phalaenopsis/), [RHS](https://www.rhs.org.uk/plants/phalaenopsis/growing-guide)

### Pansy

- **Home:** A garden cross of European violets.
- **Care:** It's happiest in cool weather. Summer heat finishes it.
- **Fact:** It can bloom for 4 to 6 months, and the flowers are edible.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/viola-x-wittrockiana/)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/viola-x-wittrockiana/)

### Peony

- **Home:** China and Siberia.
- **Care:** It needs a cold winter to bloom. Its heavy flowers flop without support.
- **Fact:** It can live 100 years. The ants on its buds only want the nectar and do no harm.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/paeonia-herbaceous-types/), [University of Missouri](https://extension.missouri.edu/news/peonies-thrive-on-neglect-can-live-more-than-100-years)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/paeonia-herbaceous-types/), [RHS](https://www.rhs.org.uk/plants/peony/herbaceous/growing-guide), [University of Missouri](https://ipm.missouri.edu/MEG/2017/9/peonies)

### Periwinkle

- **Home:** Woodlands of Europe.
- **Care:** It copes with deep shade and dry spells.
- **Fact:** Its stems root wherever they touch the soil, so it can carpet a whole forest floor.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/vinca-minor/)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/vinca-minor/), [RHS, perennials](https://www.rhs.org.uk/plants/types/perennials/growing-guide)

### Petunia

- **Home:** South America. It's related to tobacco, tomatoes and potatoes.
- **Care:** It takes heat but not frost, and flowers less in shade.
- **Fact:** An attempt to make a deeper purple petunia turned some white, an early clue to how genes are silenced.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/petunia-x-hybrida/), [The Plant Cell](https://pmc.ncbi.nlm.nih.gov/articles/PMC6588294)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/petunia-x-hybrida/), [RHS, annuals](https://www.rhs.org.uk/plants/types/annuals-biennials/growing-guide), [University of Minnesota](https://extension.umn.edu/flowers/growing-petunias)

### Phlox

- **Home:** The eastern United States.
- **Care:** Keep its roots cool and moist. Damp, still air brings powdery mildew.
- **Fact:** Its flowers are long tubes, made for the long tongues of butterflies, moths and hummingbirds.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/phlox-paniculata/), [Penn State Extension](https://extension.psu.edu/phlox-in-the-home-garden)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/phlox-paniculata/), [RHS](https://www.rhs.org.uk/plants/phlox/border/growing-guide)

### Ranunculus

- **Home:** The eastern Mediterranean.
- **Care:** It loves cool, sunny days and sandy soil. In summer heat it goes to sleep.
- **Fact:** It grows from a bunch of small claws, planted pointing down.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/ranunculus-asiaticus/)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/ranunculus-asiaticus/), [RHS](https://www.rhs.org.uk/plants/ranunculus/growing-guide)

### Rose

- **Home:** Mostly Asia, with others from Europe, North America and Africa.
- **Care:** It's a hungry plant that wants full sun and rich soil that drains.
- **Fact:** Roses have no thorns. The sharp points are prickles, which grow from the skin of the stem.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/rosa/)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/rosa/), [RHS](https://www.rhs.org.uk/plants/roses/growing-guide)

### Scabiosa

- **Home:** The Mediterranean.
- **Care:** It wants chalky soil that drains, and dislikes wet feet, heat and humidity.
- **Fact:** It looks like a pincushion full of pins. Its name comes from the Latin for itch, for its rough leaves.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/scabiosa-atropurpurea/), [RHS](https://www.rhs.org.uk/plants/popular/scabious)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/scabiosa-atropurpurea/)

### Snapdragon

- **Home:** Southwestern Europe.
- **Care:** It tires in summer heat and wilts quickly when dry. Tall ones need a stake.
- **Fact:** The flower stays shut until a bumblebee lands: its weight pulls the mouth open.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/antirrhinum-majus/), [Cambridge Botanic Garden](https://www.botanic.cam.ac.uk/learning/trails/design-technology/snapdragon-antirrhinum/)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/antirrhinum-majus/), [RHS, annuals](https://www.rhs.org.uk/plants/types/annuals-biennials/growing-guide)

### Stock

- **Home:** The coast of southern Europe, from Spain to Greece.
- **Care:** It fades above about 27 °C, and hot nights are hard on it. It dislikes acid soil.
- **Fact:** It smells of cloves. It belongs to the cabbage family.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/matthiola-incana/)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/matthiola-incana/)

### Sunflower

- **Home:** The western United States and Mexico.
- **Care:** It wants warmth, about 21 to 29 °C. Tall stems need shelter from wind.
- **Fact:** Young flowers follow the sun. Grown ones face east, where the morning warmth brings more bees.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/helianthus-annuus/), [Wikipedia: Common sunflower](https://en.wikipedia.org/wiki/Common_sunflower)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/helianthus-annuus/), [RHS](https://www.rhs.org.uk/plants/helianthus/growing-guide)

### Tulip

- **Home:** The mountains of central Asia.
- **Care:** It needs a cold winter, then a cool spring. It weakens once the soil reaches 21 °C.
- **Fact:** Cut tulips keep growing in the vase, and bend toward the light.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/tulipa/), [Wikipedia: Tulip](https://en.wikipedia.org/wiki/Tulip), [Thursd](https://thursd.com/articles/why-tulips-keep-growing-in-vase)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/tulipa/), [RHS](https://www.rhs.org.uk/plants/tulip/growing-guide)

### Violet

- **Home:** Europe and western Asia.
- **Care:** It likes moist soil and light shade, not full sun.
- **Fact:** It makes two kinds of flower: scented ones for insects, and closed ones that make seed on their own.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/viola-odorata/), [Plants (MDPI) study](https://pmc.ncbi.nlm.nih.gov/articles/PMC8537809)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/viola-odorata/), [RHS, perennials](https://www.rhs.org.uk/plants/types/perennials/growing-guide)

### Yarrow

- **Home:** Fields and roadsides of Europe, Asia and North America.
- **Care:** Poor, dry soil suits it. Wet soil rots its roots.
- **Fact:** Its Latin name honors Achilles, said to have carried it to treat his soldiers' wounds.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/achillea-millefolium/)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/achillea-millefolium/), [RHS, perennials](https://www.rhs.org.uk/plants/types/perennials/growing-guide)

### Zinnia

- **Home:** Mexico.
- **Care:** It loves sun and warmth. Damp, still air brings leaf disease.
- **Fact:** Astronauts grew one in space: a zinnia bloomed on the Space Station in January 2016.
- Sources: [NC State Extension](https://plants.ces.ncsu.edu/plants/zinnia-elegans/), [NASA](https://www.nasa.gov/image-article/first-flower-grown-space-stations-veggie-facility)
- Card: [NC State Extension](https://plants.ces.ncsu.edu/plants/zinnia-elegans/), [RHS](https://www.rhs.org.uk/plants/zinnia/growing-guide)
