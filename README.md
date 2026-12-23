# Flowers

A 3D flower garden you can watch grow, and a small plant-care game built on top of it.

Version 0.1.0. MIT license.

There are two ways to run it:

- **The browser page**, `Flower Garden.html`. Download it and open it with a double-click. No install and no server. It needs the internet the first time it opens, to download Python for the browser.
- **The desktop app**, in `flowers_py/`. A Python app (PyVista and Qt) with the same look and features.

Both are built from the same Python code, so they behave the same way.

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

Every run comes from a seed, so the same seed always plays out the same way, in the app and in the browser.

## Keys

| Key | What it does |
| --- | --- |
| S | Switch between Flower Garden and Flower Sim |
| Space | Pause or resume |
| L | Labels on or off |
| T | Next time of day |
| I | Open the Light group |
| M | Switch between Follow cursor and Drag 360 |
| D | Switch between the dark and light page (browser page only) |
| W | Next weather (Garden only) |
| G | Growth on or off (Garden only) |
| 2 | Growth speed 1× or 2× (Garden only) |
| A | Autoplay on or off (Sim only) |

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

The page carries a copy of the Python code it needs and runs it in the browser with Pyodide. After changing that code, or the page itself (`flowers_py/web/template.html` and its parts in `flowers_py/web/`: `page.css`, `worker.js` and the script's pieces such as `shaders.js`, `labels.js` and `frame.js`), build it again:

```powershell
cd flowers_py
python build_web.py
```

This writes `Flower Garden.html` next to the `flowers_py` folder.

## Checks

The `flowers_py/checks` folder has scripts that test the shapes, motion, weather, conditions, the sim and the windows. From `flowers_py`:

```powershell
python checks/run_checks.py          # the quick checks, 2 to 3 minutes
python checks/run_checks.py --full   # every check (opens windows, slow)
```

`check_page_fresh.py` fails if `Flower Garden.html` was not rebuilt after a change.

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
  geometry/            the flower shapes, growth, weather, soil, conditions and the sim
  render/              drawing, motion, lighting, labels and the camera
  ui/                  the app's window, menu and panels
  web/                 the browser page's template and the sim in JavaScript
  checks/              test scripts and reference pictures
```

## License

MIT. See [LICENSE](LICENSE).
