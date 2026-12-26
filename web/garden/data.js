// The Garden's and Flower Sim's data: what the Python code gives the page (flowers_py/build_web.py), and the plant that is shown.
// The flowers are built by the Python code in flowers_py, run in the browser by Pyodide inside a Web Worker (worker.js).
const cv = document.getElementById('gl');
const gl = cv.getContext('webgl', { antialias: true, alpha: false, preserveDrawingBuffer: true });

const PYODIDE_URL = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';
const VERSION = /*@VERSION@*/'';  // flowers_py/version.py
const SOURCES = /*@SOURCES@*/{};   // path in Pyodide -> Python source
let FLOWERS = /*@CATALOG@*/[];   // catalog.FLOWERS
let WIND = /*@WIND@*/{};         // render/wind.py: GLSL_WIND and the timing
const SOIL_INFO = /*@SOILS@*/{};  // catalog.py SOILS (which flowers grow in which soil, and why), SOIL_NOTES; the fade (s)
const SOIL_OF = {};
for (const [key, soil] of Object.entries(SOIL_INFO.soils)) for (const type of soil.flowers) SOIL_OF[type] = key;
const soilOf = type => SOIL_OF[type] || 'loam';
const lowerSoil = k => { const n = SOIL_INFO.soils[k].name; return n[0].toLowerCase() + n.slice(1); };
// The Soil list (ui/window.py choose_soil): 'best' (each flower in its own) or every flower in one kind; Flower Sim keeps the best.
let soilChoice = 'best';
const soilNow = type => soilChoice === 'best' || play === 'sim' ? soilOf(type) : soilChoice;
const soilLine = type => 'Grows best in ' + lowerSoil(soilOf(type)) + (soilNow(type) !== soilOf(type) ? ' · now in ' + lowerSoil(soilNow(type)) : '');
let flowerType = savedState && FLOWERS.some(f => f.type === savedState.flower) ? savedState.flower : 'lily';
let seed = null, pendingSeed = null;
let growthOn = !(savedState && savedState.growth === false);  // whole-plant growth (the Growth button)
const GROW_SPEEDS = [1, 2], GROW_GLOW = 0.35;  // render/viewer.py, render/motion.py
let growSpeed = savedState && GROW_SPEEDS.includes(savedState.speed) ? savedState.speed : 1;  // the Speed button
// The box on screen (geometry/frames.py; the only one): {b (its lines' buffer), n (vertices), soil ({b, n}: the soil
// block's triangles, geometry/soil.py), earth (its picture, a texture), distance (the camera's),
// rest ([yaw, pitch] Follow cursor turns around), fit: [shift, half_h, half_w]} (render/fit.py).
let frame = null;

// Buds swelling and opening, leaves unrolling (render/motion.py GLSL_OPEN, open_up): the function and its
// numbers. Each point's piece (a head or leaf) is in its code; the pieces' pivots and axes are uniforms.
const OPEN = /*@OPEN@*/{};
// Flower Sim's stake (geometry/stake.py build_stake): triangles, x y z r g b a corner.
const STAKE = /*@STAKE@*/[];
let stakeBuffer = null;
const mulchLook = (left, total) => left <= 0 ? 0 : Math.min(1, left / 3) * Math.min(1, (total - left) / 0.8 + 0.05);  // geometry/stake.py mulch_look
// Flower Sim (geometry/sim.py sim_data): its numbers; and its model (sim.js), the same as the desktop's.
const SIM_DATA = /*@SIM@*/{};
const SIM = makeSimModel(SIM_DATA, Rng);
// Its "What's happening" card (geometry/story.py story_data) and the rules for what it says (story.js).
const STORY = makeStoryModel(/*@STORY@*/{}, SIM_DATA, SIM.severity);
// The life cycle (geometry/lifecycle.py life_data): its numbers and texts; and its model (lifecycle.js).
const LIFE_DATA = /*@LIFE@*/{};
const LIFE = makeLifeModel(LIFE_DATA);
let simMode = 'growth', gardenWeather = 'clear', gardenTime = 'auto';   // the sim's mode; the Garden's weather and time meanwhile
let gameClock = (() => {
  const c = savedState && savedState.clock;
  if (Array.isArray(c) && c.length === 2 && c.every(v => typeof v === 'number')) return new CLOCK.GameClock(c[0], c[1]);
  return new CLOCK.GameClock(Math.floor(Math.random() * 4294967296));
})();
const NO_PIECES = { piv: new Float32Array(3 * OPEN.maxPieces), ax: new Float32Array(3 * OPEN.maxPieces) };
