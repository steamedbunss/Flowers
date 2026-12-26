// What can be asked of the Garden and Flower Sim (web/shared/places.js says what each entry is). It comes before the rest of their
// files, so it only says where to look.
const flowersHere = p => p === 'garden' || p === 'sim';
SIDES.flowers = {
  before: (now, dt) => stepBouquets(now, dt),
  step: (now, dt, hours) => stepFlowers(dt, hours),
  covers: () => true,   // (they are always there, behind the others)
  draw: (now, dt) => { drawFlowers(now, dt); return true; },
  sharp: () => '',
  save: () => ({ flower: flowerType, seed, mode: controlMode, growth: growthOn, speed: growSpeed, soil: soilChoice, tab: infoTab, simMode, lights: [...lightsOn], brightness: lightLevel,
    clock: [gameClock.seed, Math.round(gameClock.hours * 1000) / 1000],
    water: Math.round(conditions.water * 10) / 10, temp: Math.round(conditions.temp * 10) / 10, food: Math.round(conditions.food * 10) / 10,
    life: cur && cur.life && !cur.life.quick ? [cur.life.days, cur.life.cycle, cur.life.strain] : flowersHere(play) ? null : savedLife,
    ...(play === 'sim' ? { weather: gardenWeather, time: gardenTime } : {}) }),   // (what is on in Flower Sim is the run's)
  layout: () => { layoutConditions(); layoutSim(); },
  settings: { plant: key => PLANT_CLICKS[key](), soil: key => { chooseSoil(key); saveState(); }, light: key => clickLight(key) },
  showClock: text => showCondClock(text),
  closeCard: () => closeCard(false),
};
function leaveFlowers(to) { if (!flowersHere(to)) { closeCard(false); closeFlowerSuggestions(); } }
const FLOWER_PLACE = {   // the same in both
  escape: () => closeCard(true),
  view: { mode: () => controlMode, set: mode => { if (mode !== controlMode) { setControlMode(mode); saveState(); } }, nameless: () => false,
          get tips() { return { follow: SIDEBAR.tips['view.follow'], drag: SIDEBAR.tips['view.drag'], labels: SIDEBAR.tips['view.labels'] }; } },
  card: { close: () => closeCard(true), step: by => stepCard(by) },
};
const FLOWER_CLOCK = { now: () => gameClock, step: dt => gameClock.step(dt, CLOCK_DATA.speeds[clockSpeed]), hour: () => gameClock.hour, holds: () => false };
PLACES.garden = { ...FLOWER_PLACE, title: 'Flower Garden', hides: [], panel: () => conditionsPanel,
  enter() {}, leave: leaveFlowers, ready: () => flowersReady(),
  keys: { g: () => toggleGrowth(), 2: () => toggleSpeed(), i: () => toggleLightList() },
  wind: () => windHeld, clock: FLOWER_CLOCK };
PLACES.sim = { ...FLOWER_PLACE, title: 'Flower Sim', key: 's', hides: ['plant', 'weather', 'soil'], panel: () => simPanel,
  enter: () => setSimOn(true), leave: to => { setSimOn(false); leaveFlowers(to); }, ready: () => simReady(), ahead: () => buildAhead(),
  keys: { g: null, 2: null, w: null, a: () => toggleAutoplay(), i: () => toggleLightList() },   // (the run sets the others)
  wind: () => null, clock: { ...FLOWER_CLOCK, still: true } };   // (the run has a time and a weather of its own)
