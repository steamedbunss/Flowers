// What every place on the page uses: the Garden and Flower Sim (web/garden/) and the Jar (web/jar/). The page is made by
// flowers_py/build_web.py from web/template.html, which lists the files it is put together from, in their order. They all
// run as one script, so what one defines the others can use; which side may use what: see places.js.
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
function smooth01(a, b, x) { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); }
let W, H;   // the window, in pixels
const measureWindow = () => { W = innerWidth; H = innerHeight; };
addEventListener('resize', measureWindow); measureWindow();
// The weather (geometry/weather.py, render/weather.py): the particles' GLSL, the wind's lean (render/motion.py
// GLSL_GUST), the soil's wetness and snow (GLSL_SOIL_WEATHER), and the numbers of each kind.
const WEATHER = /*@WEATHER@*/{};
// The conditions: the climate each weather brings, and what it does to the flowers and how they show it (geometry/conditions.py,
// render/motion.py GLSL_SYMPTOM).
const COND = /*@CONDITIONS@*/{};
const CLOCK_DATA = /*@CLOCK@*/{};
let play = 'garden';   // the place that is open: 'garden', 'sim' or 'jar' (setPlay)
