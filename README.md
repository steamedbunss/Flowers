# Flowers

A 3D flower garden you can watch grow, and a small plant-care game built on top of it.

Version 0.1.0. MIT license.

There are two ways to run it:

- **The browser page**, `Flower Garden.html`. Download it and open it with a double-click. No install and no server. It needs the internet the first time it opens, to download Python for the browser.
- **The desktop app**, in `flowers_py/`. A Python app (PyVista and Qt) with the Flower Garden and Flower Sim. What only the browser page has says so below.

Both run the same Python code for the flowers and the same rules for the game, so these behave the same way.

## What's inside

### Flower Garden

- 60 kinds of flowers, each made from points, petals, hairs and roots, swaying in the wind
- Each flower grows from seed: roots, stem, leaves, bud, then the open flower
- A glass box with a block of soil, so you can watch the roots grow underground
- Weather: Clear, Sunny, Rain, Storm, Snow, Fog and Windy, with clouds, a sun and falling rain or snow
- Time of day and lighting: dawn, day, dusk and night, plus a grow lamp and fill light
- A clock: Time and Weather start on Auto. Day and night go round at the speed you choose under Time (1×, 2× or 4×: a day takes 4, 2 or 1 minutes), and the weather changes on its own from a forecast, so the plant gets dry, soggy, hot or cold and recovers again. Pick a time or a weather yourself to hold it there
- A life cycle: with Time or Weather on Auto, the plant ages day by day. It blooms, fades, sets seed, withers and rests, then starts again. Drag the Life bar to see any moment
- 7 kinds of soil: loam, sandy, chalky, clay, woodland, acid and bark
- Water, temperature and food sliders; the plant shows when it's too wet, too dry, too cold, too hot, hungry or overfed
- Labels on each part of the plant: click one to read about it
- A card with two tabs for each flower (the browser page): Basic info (names, family, height, when it blooms, where it's from) and Care (light, water, soil, feeding, cold, planting). The sources are in [research/flower-facts.md](research/flower-facts.md)
- Two ways to look around: Follow cursor (the view tilts with the mouse) and Drag 360
- A light or dark page (the browser page): the sun/moon button right of the title, or D
- A sidebar on the left with every setting in groups (Plant, Weather, Time, Soil, Light and View). Open groups to see their choices (as many as fit; the oldest one closes to make room); a closed group shows what it is set to. In a narrow window it folds behind a Menu button

### Flower Sim

A game mode where you keep a plant alive with a few actions.

- **Modes:**
  - **Sandbox:** no limits, nothing dies
  - **Rescue:** bring a struggling plant back to stable
  - **Growth:** grow the plant from seed to full bloom
  - **Survival:** last 4 minutes of rough weather
- **Actions:** Water, Cover, Heat lamp, Fertilizer, Mulch and Stake. Each has a limited number of charges that refill over time. Hover a button to see what it does and how many are left.
- **Readings:** health, roots, growth, water, temperature and food, with the range each flower likes.
- **What's happening:** a card under the flower's name tells you what is going on and why: where the flower is from, what each growth stage does, why a problem harms it, why an action helps, a fact while all is well, and what helped and hurt most when the run ends. The part it describes lights up. In a narrow window it is one line; tap it to open.
- **Hints:** advice on which action to use and when.
- **Autoplay:** a careful player makes the moves and starts a new run when one ends.
- **New seed:** a new random flower, starting state and forecast, and a random mode.
- **Replay:** watch your run again, with your actions.
- **The dock's size** (the browser page): drag its left, right or top edge, or a top corner, to make all of it larger or smaller. Double-click an edge for the normal size.

Every run comes from a seed, so the same seed always plays out the same way, in the app and in the browser.

### Jar Garden (browser page only)

A terrarium on a long table by a window with blinds. The plants are young when it is planted and grow at the pace of real ones. The air in it behaves, too: water rises from the soil and settles on the glass when that is colder, so it fogs at night and clears by noon.

**Ten containers** to choose from when you replant:

| Containers | What grows in them |
| --- | --- |
| Jar, Bottle, Tall, Low (round glass with a lid), Aquarium (planted, no water), Tank (opens at the front), Wardian (a wooden case), Greenhouse | Six plants that like it damp: lemon button fern, nerve plant, spike moss, baby's tears, creeping fig and cushion moss |
| Bowl, Geometric (glass and brass, one side open) | Six that like it dry: jade plant, echeveria, zebra plant, stonecrop, string of pearls and pincushion cactus |

**Eight tiles** at the bottom left control it. The dot in a tile's corner is its Auto; the Auto button at the top (or A) is all of them at once.

- **Time:** on Auto, the jar ages by the calendar, also while the page is closed. Fast runs a day in 4 minutes, Lapse a year in about a minute. + Day, + Week, + Month and + Year skip ahead
- **Blinds, Lamp and Air con:** the light from the window, a plant lamp on the table, and the room's temperature. Cooling the room a lot fogs the glass
- **Lid:** opened, damp air leaves and the soil slowly dries; mold spores and now and then a fungus gnat come in. Some containers have a door, a roof or a vent instead; the open ones have none
- **Water:** sprays some water in. The drop shows how wet the soil is, from orange (dry) to purple (soaked)
- **Soil:** shakes a round container gently until the soil lies level again
- **Plants:** how full the container is, with Trim and Replant. On Auto it is kept tidy, about half full. Turn Auto off and nobody trims: the plants go on growing until it is overgrown

You can also use the blinds, the lamp, the lid, the water and the scissors in the room itself.

- **Plants show when something is wrong**, and the panel says what: they droop, scorch, turn brown or yellow, or get moldy. Put right in time, they grow back. Left in trouble for weeks, they die; on Auto that does not happen
- **Turn it gently.** Drag the jar to turn it. Turned too fast, plants tip over, leaves break off and the soil is thrown against the glass. They take root where they land and grow on from there, bent stems and all; only Replant gives a fresh jar. The tanks, the glass houses and the geometric one only turn slowly
- **Looking around:** in Follow cursor, dragging turns the jar. In Drag 360 the camera is free: drag to look from any side, scroll to go nearer
- **What's happening** and **Labels** explain what goes on and what each plant is
- **Photo** follows the light of this moment through the room, the glass and the leaves, for some minutes, until the picture is clean. Save keeps it as a picture
- **Every jar is different:** the soil's depth and hills, the pebbles, where the plants stand, how they branch and some of their colors. Your browser remembers your jar
- Where the graphics card is slow, the Jar is drawn less sharply instead of less smoothly

Add `#jar` to the page's address to link straight to the Jar (`#sim` leads to Flower Sim).

It is drawn with [three.js](https://threejs.org) and [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh), which the page downloads the first time you open the Jar, so it needs the internet then. Photo downloads [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer), too, the first time it is used (all three are under the MIT license). The soil's surface is a scan of real ground, [Brown Mud 02](https://polyhaven.com/a/brown_mud_02) from Poly Haven (CC0); the page carries it, which makes it about 2.5 MB.

Where the facts about the plants and containers come from, and what had to be estimated, is in [research/jar-facts.md](research/jar-facts.md).

## Keys

| Key | What it does |
| --- | --- |
| S | Switch between Flower Garden and Flower Sim |
| J | Open the Jar Garden, or go back to the Flower Garden (browser page only) |
| Space | Pause or resume |
| L | Labels on or off |
| T | Next time of day |
| I | Open the Light group |
| M | Switch between Follow cursor and Drag 360 |
| D | Switch between the dark and light page (browser page only) |
| F | Show or hide the frame rate (browser page only) |
| W | Next weather (not in the Sim) |
| G | Growth on or off (Garden only) |
| 2 | Growth speed 1× or 2× (Garden only) |
| A | Sim: autoplay on or off. Jar: Auto all on or off |

## Running the desktop app

You need Python 3.12 or newer.

```powershell
git clone https://github.com/steamedbunss/Flowers.git
cd Flowers\flowers_py
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python main.py
```

On macOS or Linux, activate the environment with `source .venv/bin/activate` instead.

If the app cannot start, it says why in one line (a missing package, a flower name that does not exist, or a graphics driver problem) and writes the full error to `flowers_py/error.log`.

Other ways to start it:

```powershell
python main.py --flower rose --seed 5   # a given flower and bouquet
python main.py --version                # print the version
python run.py                           # live reload: the app restarts when the code changes
python view.py --flower rose            # one bouquet in a plain window
```

## Building the browser page

The page carries a copy of the Python code it needs and runs it in the browser with Pyodide. After changing that code, or the page itself (`web/template.html` and the files it pulls in from `web/shared/`, `web/garden/` and `web/jar/`), build it again:

```powershell
cd flowers_py
python build_web.py
```

This writes `Flower Garden.html` next to the `flowers_py` folder.

## Checks

The `flowers_py/checks` folder has scripts that test the shapes, motion, weather, conditions, the sim, the Jar and the windows. From `flowers_py`:

```powershell
python checks/run_checks.py          # the quick checks, 2 to 3 minutes
python checks/run_checks.py --full   # every check (opens windows, slow)
```

`check_page_fresh.py` fails if `Flower Garden.html` was not rebuilt after a change. `check_apart.py` keeps the page's two sides, the Garden with the Sim and the Jar, from using each other's code.

`check_sim.py`, `check_story.py` and `check_clock.py` also check that the browser's copy of the sim, its card and the clock gives exactly the same results as the Python one (it needs Node.js).

## Project layout

```
Flower Garden.html     the browser page (built)
flowers_py/
  main.py              starts the app
  run.py               starts the app with live reload
  build_web.py         builds the browser page
  version.py           the version number
  catalog.py           the 60 flowers and what each one needs
  flower_info.py       the card with each flower's basic info and care
  geometry/            the flower shapes, growth, weather, soil, conditions and the sim
  render/              drawing, motion, lighting, labels and the camera
  ui/                  the app's window, menu and panels
  checks/              test scripts and reference pictures
web/                   the browser page's own files
  template.html        which files make up the page, and in what order
  shared/              what all three places use: the menu, the clock, the weather, the keys
  garden/              Flower Garden and Flower Sim
  jar/                 the Jar Garden (jar/soil/ is the scan of its soil)
research/              where the facts about the flowers and the Jar come from
```

## License

MIT. See [LICENSE](LICENSE).
