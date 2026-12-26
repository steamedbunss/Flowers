// The lists of the menu that are only the flowers': Plant (Growth and its Speed), Soil and Light.
// Growth (ui/window.py toggle_growth): each new plant grows in place; off, it blows in whole. Turned
// off, a plant still growing shows whole at once (its roots go on growing) and stays in bloom; turned back on,
// the plant on screen lives on from its bloom and can be dragged on the life bar again.
function setGrowthOn(on) {
  growthOn = on;
  sideToggle('plant', 'growth', on);
  if (!on) { for (const layer of [cur, inc]) if (layer) { layer.whole = false; endLife(layer); } }
  else draggableAgain();
  setGrowSpeed(growSpeed);  // greyed out while Growth is off
}
function draggableAgain() {  // Growth is on: the plant on screen, if shown whole, can be dragged on the life bar again,
  if (!growthOn || change || play === 'sim' || !cur || cur.whole) return;   // as it is: fully grown (roots still growing finish)
  cur.whole = true;
  cur.growClock = Math.max(cur.growClock || 0, cur.growth && cur.growth.end || 0);
}
function toggleGrowth() { setGrowthOn(!growthOn); saveState(); }
// Speed (ui/window.py toggle_speed): the growth clocks run 1x or 2x as fast, from now on. Only while
// Growth is on (off, only the roots grow, at the speed chosen).
function setGrowSpeed(speed) {
  growSpeed = speed;
  sideTag('plant', 'speed', speed + '×');
  sideEnabled('plant', 'speed', growthOn);
  sideValue('plant', `Growth ${growthOn ? 'on' : 'off'} · ${speed}×`);
}
function toggleSpeed() {
  if (!growthOn) return;
  setGrowSpeed(GROW_SPEEDS[(GROW_SPEEDS.indexOf(growSpeed) + 1) % GROW_SPEEDS.length]); saveState();
}
setGrowthOn(growthOn);  // the buttons show the saved choices

// The Soil list (ui/menu.py SOIL_CHOICES): each flower in its best soil, or every flower in one kind.
const SOIL_CHOICES = ['best', ...Object.keys(SOIL_INFO.soils)];
function chooseSoil(k) {
  soilChoice = SOIL_CHOICES.includes(k) ? k : 'best';
  const title = soilChoice === 'best' ? 'Best' : SOIL_INFO.soils[soilChoice].name;
  sideChosen('soil', soilChoice); sideValue('soil', title);
  showSoilText(FLOWERS[activeIndex] ? FLOWERS[activeIndex].type : flowerType);
  resoil();
}
chooseSoil(savedState && SOIL_CHOICES.includes(savedState.soil) ? savedState.soil : 'best');

// Light: the Light group, the brightness (one chosen) and the lights (each on or off, geometry/lighting.py). I opens it.
function lightSummary() {  // geometry/lighting.py summary
  return lightsOn.size === 0 ? 'Off' : LIGHTS.levelTitles[lightLevel];
}
function showLights() {
  sideChosen('light', lightLevel);
  for (const k of LIGHTS.lights) sideToggle('light', k, lightsOn.has(k));
  sideValue('light', lightsOn.size ? `${LIGHTS.levelTitles[lightLevel]} · ${lightsOn.size} on` : 'Off');
}
if (savedState && Array.isArray(savedState.lights) && LIGHTS.levels.includes(savedState.brightness)) {
  lightsOn = new Set(savedState.lights.filter(k => LIGHTS.lights.includes(k))); lightLevel = savedState.brightness;
  if (savedState.lights.includes('night') && !savedState.time) savedState.time = 'night';   // (Night was a light before)
}
showLights();
const PLANT_CLICKS = { random: chooseRandom, refresh: () => requestScene(flowerType), growth: toggleGrowth, speed: toggleSpeed };
function clickLight(key) {
  if (LIGHTS.levels.includes(key)) lightLevel = key; else if (lightsOn.has(key)) lightsOn.delete(key); else lightsOn.add(key);
  showLights(); saveState();
}
function toggleLightList() { if (side.opened.includes('light') && sideTree.offsetParent) sideCloseGroup('light'); else sideOpenGroup('light'); }
