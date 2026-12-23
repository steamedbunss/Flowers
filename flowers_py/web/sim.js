// Flower Sim's model: geometry/sim.py, line for line and in the same arithmetic order, so a seed plays the
// same here as on the desktop (checks/check_sim.py runs both and compares whole runs). D is
// geometry/sim.py sim_data(): the sim's numbers, each flower's needs and soil, the conditions' numbers
// (geometry/conditions.py) and the snow's (geometry/weather.py). build_web.py puts this file in the page.
function makeSimModel(D) {
  const C = D.cond, SN = D.snow;
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const toward = (v, goal, up, down, dt) => goal > v ? Math.min(goal, v + dt / up) : Math.max(goal, v - dt / down);
  const rnd = (x, n) => { const p = 10 ** n; return Math.round(x * p) / p; };   // Python's round(x, n)

  class Rng {  // mulberry32
    constructor(seed) { this.a = seed >>> 0; }
    uint() {
      this.a = (this.a + 0x6D2B79F5) >>> 0;
      let t = this.a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return (t ^ (t >>> 14)) >>> 0;
    }
    random() { return this.uint() / 4294967296; }
    uniform(a, b) { return a + (b - a) * this.random(); }
    pick(items) { return items[Math.floor(this.random() * items.length)]; }
    weighted(weights) {
      let total = 0;
      for (const w of Object.values(weights)) total += w;
      let x = this.random() * total, key;
      for (const [k, w] of Object.entries(weights)) { key = k; x -= w; if (x < 0) return k; }
      return key;
    }
  }

  // geometry/conditions.py Needs.severity and Conditions.step
  function severity(n, water, temp, nutrients = null, wind = 0.0) {
    const [low, high] = n.water, [, tHigh, stressed] = n.temp, [fLow, fHigh] = n.feed;
    let cold = clamp((n.limit + 4.0 - temp) / 6.0);
    if (n.cold === 'hardy') cold = Math.max(cold, C.HARDY_FROST * clamp((C.FROST_BLOOMS + 1.0 - temp) / 3.0));
    return { too_wet: clamp((water - high) / 20.0), too_dry: clamp((low - water) / 25.0), too_cold: cold,
             too_hot: clamp((temp - tHigh) / (stressed - tHigh + 4.0)),
             hungry: nutrients === null ? 0.0 : clamp((fLow - nutrients) / 25.0),
             overfed: nutrients === null ? 0.0 : clamp((nutrients - fHigh) / 20.0), wind: clamp((wind - n.wind) / C.WIND_SPAN) };
  }
  function condStep(c, dt, kind, melted, soil, cover, heat, wind = 0.0, stake = 0.0, mulch = 0.0) {
    if (dt <= 0) return;
    const k = C.CLIMATE[kind];
    const drain = (C.DRAIN[soil] ?? 1.0) * (c.temp < 0.0 ? C.FROZEN : 1.0);
    const kept = 1.0 - C.COVER_KEEPS_OFF * cover;
    const rainIn = (k.rain * dt + C.MELT_WATER * melted) * kept;
    let water = c.water + rainIn;
    water -= k.dry * drain * dt * (1.0 - C.COVER_SHADE * cover) * (1.0 - C.MULCH_SHADE * mulch);
    if (water > C.FIELD) water -= C.DRAIN_RATE * drain * (water - C.FIELD) / (C.WATER_MAX - C.FIELD) * dt;
    c.water = clamp(water, C.WATER_MIN, C.WATER_MAX);
    const target = k.temp + 0.0 - (k.temp > C.COVER_COOL_FROM ? C.COVER_COOL * cover : 0.0) + C.HEAT * heat;
    const pull = (heat > 0.0 ? Math.max(k.pull, C.HEAT_PULL) : k.pull * (1.0 - C.MULCH_BUFFER * mulch)) * dt;
    c.temp = clamp(c.temp + clamp(target - c.temp, -pull, pull), C.TEMP_MIN, C.TEMP_MAX);
    const food = C.SOIL_FOOD[soil] ?? 50.0;
    const nutrients = c.nutrients + (food - c.nutrients) * C.MINERALIZE * dt - C.LEACH * rainIn * (C.DRAIN[soil] ?? 1.0);
    c.nutrients = clamp(nutrients, C.NUTRIENTS_MIN, C.NUTRIENTS_MAX);
    const goal = severity(c.needs, c.water, c.temp, c.nutrients, wind * (1.0 - C.STAKE_HOLDS * stake));
    for (const name of C.STRESSES) {
      const build = name === 'too_wet' ? c.needs.wetBuild : (C.BUILDS[name] ?? C.BUILD);
      c.stress[name] = toward(c.stress[name], goal[name], build, C.RECOVER, dt);
    }
  }
  // geometry/weather.py WeatherState, as far as the sim needs it: the snow cover, what melted, the wind
  const weatherOf = kind => ({ kind, snow: SN.of[kind], melted: 0, gust: SN.gust[kind] });
  const gustOf = kind => SN.gust[kind];
  function weatherStep(w, dt) {
    w.melted = 0;
    if (dt <= 0) return;
    w.gust = toward(w.gust, SN.gust[w.kind], SN.FADE, SN.FADE, dt);
    const snow = toward(w.snow, SN.of[w.kind], SN.SNOW_TIME, SN.MELT_TIME, dt);
    w.melted = Math.max(0.0, w.snow - snow);
    w.snow = snow;
  }

  // --- scenarios ---
  function forecastOf(rng, weights, length) {
    const slots = []; let total = 0.0, last = null;
    while (total < length) {
      const kind = rng.weighted(Object.fromEntries(Object.entries(weights).filter(([k]) => k !== last)));
      const seconds = rnd(rng.uniform(D.SLOT_MIN, D.SLOT_MAX), 1);
      slots.push([kind, seconds]); total += seconds; last = kind;
    }
    return slots;
  }
  function scenarioOf(mode, seed, attempt) {
    const m = D.MODES[mode];
    const rng = new Rng(seed * 1000003 + attempt * 7919 + D.MODE_ORDER.indexOf(mode));
    const flower = rng.pick(D.flowers);
    const flowerSeed = rng.uint();
    const needs = D.needs[flower];
    const [low, high] = needs.water, [tLow, tHigh, stressed] = needs.temp, [fLow, fHigh] = needs.feed;
    let nutrients = (fLow + fHigh) / 2;
    const length = (m.limit || 300.0) + 60.0;
    const forecast = forecastOf(rng, m.weather, length);
    let problem = null, water, temp, health, roots, growth;
    if (mode === 'rescue') {
      const problems = ['too_dry', 'too_wet', 'too_hot'].concat(needs.cold !== 'hardy' ? ['too_cold'] : [], ['hungry']);
      problem = rng.pick(problems);
      water = (low + high) / 2; temp = (tLow + tHigh) / 2;
      if (problem === 'too_dry') water = Math.max(2.0, low - rng.uniform(18.0, 28.0));
      else if (problem === 'too_wet') water = Math.min(100.0, high + rng.uniform(14.0, 22.0));
      else if (problem === 'too_hot') temp = stressed + rng.uniform(1.0, 3.0);
      else if (problem === 'too_cold') temp = needs.limit + rng.uniform(0.0, 2.0);
      else nutrients = Math.max(2.0, fLow - rng.uniform(18.0, 26.0));
      health = rng.uniform(32.0, 48.0); roots = rng.uniform(55.0, 80.0); growth = rng.uniform(0.6, 1.0);
    } else {
      water = rng.uniform(low + 5.0, high - 5.0);
      temp = clamp(C.CLIMATE[forecast[0][0]].temp + rng.uniform(-3.0, 3.0), tLow, tHigh);
      health = mode !== 'survival' ? 100.0 : rng.uniform(75.0, 90.0);
      roots = mode !== 'survival' ? 100.0 : rng.uniform(75.0, 95.0);
      growth = mode === 'growth' ? 0.0 : mode === 'survival' ? rng.uniform(0.5, 1.0) : 0.0;
    }
    const stress = severity(needs, water, temp, nutrients);
    for (const k in stress) stress[k] = rnd(stress[k], 4);
    return { mode, seed, attempt, flower, flower_seed: flowerSeed, soil: D.soil[flower], problem, nutrients: rnd(nutrients, 2),
             water: rnd(water, 2), temp: rnd(temp, 2), stress, health: rnd(health, 2), roots: rnd(roots, 2),
             growth: rnd(growth, 4), forecast, charges: m.charges ? { ...m.charges } : null };
  }
  function makeScenario(mode, seed) {
    for (let attempt = 0; attempt < D.TRIES; attempt++) {
      const scenario = scenarioOf(mode, seed, attempt);
      if (mode === 'sandbox' || play(scenario, botAction).result === 'won') return scenario;
    }
    throw new Error(`no fair ${mode} scenario for seed ${seed}`);
  }

  // --- the simulation ---
  class Sim {
    constructor(scenario) {
      this.scenario = scenario;
      this.mode = scenario.mode;
      const m = D.MODES[this.mode];
      this.limit = m.limit; this.refill = m.refill;
      this.unlimited = m.charges === null;
      this.needs = D.needs[scenario.flower];
      this.cond = { needs: this.needs, water: scenario.water, temp: scenario.temp, nutrients: scenario.nutrients,
                    stress: Object.fromEntries(C.STRESSES.map(k => [k, scenario.stress[k] ?? 0.0])) };
      this.forecast = scenario.forecast.map(s => [s[0], s[1]]);
      this.weather = weatherOf(this.forecast[0][0]);
      this.health = scenario.health; this.roots = scenario.roots; this.growth = scenario.growth;
      this.charges = scenario.charges ? { ...scenario.charges } : Object.fromEntries(D.RESOURCES.map(k => [k, 0]));
      this.maxCharges = { ...this.charges };
      this.refillIn = Object.fromEntries(D.RESOURCES.map(k => [k, this.refill]));
      this.active = { cover: 0.0, heat: 0.0, mulch: 0.0 };
      this.staked = false;
      this.ticks = 0; this.time = 0.0; this.dormant = false; this.bloom = null; this.stableFor = 0.0;
      this.harmed = { too_wet: 0.0, overfed: 0.0 };   // roots lost to it since it began (rot, burn)
      this.trend = 0.0; this.result = null; this.reason = '';
      this.log = []; this.script = []; this.replaying = false; this.carry = 0.0;
      this.hinted = false;   // hints showed during the run (the sim screen sets it)
      this.auto = false; this.autoplayed = false; this.said = null;   // Autoplay (sim.py)
    }
    get weatherKind() { return this.kindAt(this.time); }
    kindAt(time) {
      for (const [kind, seconds] of this.forecast) { if (time < seconds) return kind; time -= seconds; }
      return this.forecast[this.forecast.length - 1][0];
    }
    nextChange() {
      let t = 0.0;
      for (let i = 0; i < this.forecast.length; i++) {
        t += this.forecast[i][1];
        if (t > this.time && i + 1 < this.forecast.length) return [this.forecast[i + 1][0], t - this.time];
      }
      return null;
    }
    worst() {
      const s = { ...this.cond.stress };
      if (this.dormant) s.too_cold *= D.DORMANT_HURT;
      s.hungry *= D.HUNGER_HURT;
      return Math.max(...Object.values(s));
    }
    state() {
      if (this.health <= 0.0) return 'dead';
      if (this.health < 25.0) return 'wilting';
      if (this.dormant) return 'dormant';
      const worst = this.worst();
      if (worst >= C.SHOWS && this.trend < 0.0) return 'stressed';
      if (this.trend > 0.05 && this.health < 70.0) return 'recovering';
      if (this.health >= 80.0 && worst < C.SHOWS) return 'thriving';
      return 'stable';
    }
    symptoms() {
      return C.STRESSES.filter(k => this.cond.stress[k] >= C.SHOWS).sort((a, b) => this.cond.stress[b] - this.cond.stress[a]);
    }
    can(name) { return !(name === 'stake' && this.staked) && this.result === null && (this.unlimited || this.charges[name] > 0); }
    stage() {
      const g = this.growth;
      return g <= 0.0 ? 'Seed' : g < 0.12 ? 'Roots' : g < 0.4 ? 'Stem' : g < 0.7 ? 'Leaves' : g < D.BLOOM ? 'Bud' : 'Flower';
    }
    act(name) {
      if (!D.RESOURCES.includes(name) || !this.can(name)) return false;
      if (!this.unlimited) this.charges[name] -= 1;
      if (name === 'water') this.cond.water = clamp(this.cond.water + D.WATER_ADD, C.WATER_MIN, C.WATER_MAX);
      else if (name === 'feed') this.cond.nutrients = clamp(this.cond.nutrients + D.FEED_ADD, C.NUTRIENTS_MIN, C.NUTRIENTS_MAX);
      else if (name === 'cover') this.active.cover = D.COVER_TIME;
      else if (name === 'heat') this.active.heat = D.HEAT_TIME;
      else if (name === 'mulch') this.active.mulch = D.MULCH_TIME;
      else this.staked = true;
      this.log.push([this.ticks, name]);
      return true;
    }
    step(seconds) {
      this.carry += seconds;
      while (this.carry >= D.SIM_DT - 1e-9 && this.result === null) {
        this.carry -= D.SIM_DT;
        while (this.script.length && this.script[0][0] <= this.ticks) this.act(this.script.shift()[1]);
        if (this.auto && !this.replaying) {
          this.autoplayed = true;
          if (this.ticks % Math.round(1.0 / D.SIM_DT) === 0) {   // as play() asks its policy: once a sim second
            const [action, why] = hint(this);
            if (action && this.act(action)) this.said = [action, why, this.time];
          }
        }
        this.tick();
      }
      if (this.result !== null) this.carry = 0.0;
    }
    tick() {
      const dt = D.SIM_DT, kind = this.weatherKind;
      if (kind !== this.weather.kind) this.weather.kind = kind;
      weatherStep(this.weather, dt);
      const cover = this.active.cover > 0.0 ? 1.0 : 0.0, heat = this.active.heat > 0.0 ? 1.0 : 0.0;
      const mulch = this.active.mulch > 0.0 ? 1.0 : 0.0;
      condStep(this.cond, dt, kind, this.weather.melted, this.scenario.soil, cover, heat, this.weather.gust,
               this.staked ? 1.0 : 0.0, mulch);
      for (const k in this.active) this.active[k] = Math.max(0.0, this.active[k] - dt);
      const s = this.cond.stress;

      if (this.needs.cold === 'hardy' || this.needs.cold === 'light-frost') {
        if (this.cond.temp < D.DORMANT_BELOW) this.dormant = true;
        else if (this.dormant && this.cond.temp > D.WAKE_ABOVE) this.dormant = false;
      }

      const good = this.roots / 100.0;
      const rot = D.ROT * (this.needs.type === 'orchid' ? 2.0 : 1.0);
      const rotted = rot * Math.max(0.0, s.too_wet - D.TOLERATE) / (1.0 - D.TOLERATE) * dt;
      this.roots -= rotted;
      this.roots -= D.WITHER * Math.max(0.0, s.too_dry - 0.3) / 0.7 * dt;
      const burnt = D.BURN * Math.max(0.0, s.overfed - D.TOLERATE) / (1.0 - D.TOLERATE) * dt;
      this.roots -= burnt;
      this.harmed.too_wet = s.too_wet >= C.SHOWS ? this.harmed.too_wet + rotted : 0.0;
      this.harmed.overfed = s.overfed >= C.SHOWS ? this.harmed.overfed + burnt : 0.0;
      if (s.too_wet < C.SHOWS && s.too_dry < C.SHOWS && this.health > 10.0) this.roots += D.ROOT_HEAL * dt;
      this.roots = clamp(this.roots, 0.0, 100.0);

      const before = this.health, worst = this.worst();
      if (worst > D.TOLERATE) this.health -= D.DAMAGE * (worst - D.TOLERATE) / (1.0 - D.TOLERATE) * (1.5 - 0.5 * good) * dt;
      else if (worst < C.SHOWS) this.health += D.HEAL * (0.3 + 0.7 * good) * dt;
      if (this.roots < D.ROOTLESS_BELOW) this.health -= D.ROOTLESS * dt;
      this.health = clamp(this.health, this.mode === 'sandbox' ? 1.0 : 0.0, 100.0);
      this.trend += ((this.health - before) / dt - this.trend) * 0.05;

      if (this.health > 0.0 && !this.dormant && this.growth < 1.0) {
        const rate = clamp((this.health - 20.0) / 60.0) * (worst >= 0.5 ? 0.3 : 1.0) * (1.0 - 0.6 * s.hungry);
        const was = this.growth;
        this.growth = Math.min(1.0, this.growth + rate * dt / D.GROW_TIME);
        this.cond.nutrients = clamp(this.cond.nutrients - D.FEED_USE * (this.growth - was), C.NUTRIENTS_MIN, C.NUTRIENTS_MAX);
        if (was < D.BLOOM && D.BLOOM <= this.growth) this.bloom = rnd(this.health, 1);
      }

      if (!this.unlimited) {
        for (const k of D.RESOURCES) {
          if (this.charges[k] < this.maxCharges[k]) {
            this.refillIn[k] -= dt;
            if (this.refillIn[k] <= 0.0) { this.charges[k] += 1; this.refillIn[k] = this.refill; }
          } else this.refillIn[k] = this.refill;
        }
      }
      this.ticks += 1;
      this.time = this.ticks * D.SIM_DT;
      this.judge(worst);
    }
    judge(worst) {
      if (this.mode === 'sandbox') return;
      if (this.health <= 0.0) { this.result = 'lost'; this.reason = 'The plant died.'; return; }
      if (this.mode === 'rescue') {
        this.stableFor = worst < C.SHOWS && this.health >= D.STABLE_HEALTH ? this.stableFor + D.SIM_DT : 0.0;
        if (this.stableFor >= D.HOLD - 1e-9) { this.result = 'won'; this.reason = 'Rescued: the plant is stable again.'; }
      } else if (this.mode === 'growth' && this.growth >= 1.0) {
        this.result = 'won'; this.reason = `In full bloom (bloom quality ${Math.round(this.bloom)}).`;
      }
      if (this.result === null && this.limit !== null && this.time >= this.limit - 1e-9) {
        if (this.mode === 'survival') { this.result = 'won'; this.reason = 'It made it through the weather.'; }
        else { this.result = 'lost'; this.reason = 'Out of time.'; }
      }
    }
  }

  function vitality(sim) {
    const decline = clamp((D.DECLINE_FROM - sim.health) / D.DECLINE_FROM);
    const rest = sim.dormant ? 1.0 : 0.0;
    const poor = sim.bloom !== null ? clamp((D.POOR_FROM - sim.bloom) / D.POOR_SPAN) : 0.0;
    return [decline, rest, poor];
  }
  function play(scenario, policy, until = null) {
    const sim = new Sim(scenario);
    const end = until !== null ? until : (sim.limit || 300.0), perSecond = Math.round(1.0 / D.SIM_DT);
    while (sim.result === null && sim.time < end - 1e-9) {
      if (sim.ticks % perSecond === 0) { const a = policy(sim); if (a) sim.act(a); }
      sim.tick();
    }
    return sim;
  }
  function replay(scenario, log, ticks = null) {
    const sim = new Sim(scenario);
    sim.script = log.map(a => [a[0], a[1]]);
    sim.replaying = true;
    if (ticks !== null) while (sim.ticks < ticks && sim.result === null) sim.step(D.SIM_DT);
    return sim;
  }
  // the careful player is the hint (sim.py hint): [action or null, text]
  const n0 = x => Math.floor(x + 0.5);
  function hint(sim) {
    const needs = sim.needs, c = sim.cond, [low, high] = needs.water, [tLow, tHigh] = needs.temp;
    const kind = sim.weatherKind, wet = ['rain', 'storm', 'snow', 'fog'].includes(kind);
    const flower = D.titles[needs.type].toLowerCase(), weather = D.weatherTitles[kind].toLowerCase();
    const w = n0(c.water), t = n0(c.temp);
    const dry = c.water < low + 4.0;
    const rainWaters = wet && sim.active.cover <= 0.0 && kind !== 'fog';
    const cold = c.temp < Math.max(tLow, needs.limit + 5.0);
    if (dry && sim.can('water') && !rainWaters)
      return ['water', `Water now: the soil is at ${w} % and a ${flower} likes ${n0(low)}–${n0(high)} %.`];
    if (sim.active.cover <= 0.0 && sim.can('cover')) {
      if (wet && c.water > high - 12.0)
        return ['cover', `Cover now: the soil is already wet (${w} %) and the ${weather} makes it wetter. ` +
                         'Soggy soil rots the roots.'];
      if (kind === 'sunny' && c.temp > tHigh - 2.0)
        return ['cover', `Cover now: strong sun is heating the plant to ${t} °C (a ${flower} likes up to ${n0(tHigh)} °C).`];
      if (kind === 'sunny' && c.water < low + 10.0)
        return ['cover', `Cover now: strong sun dries the soil fast, and it is down to ${w} %.`];
    }
    if (sim.active.heat <= 0.0 && sim.can('heat') && cold)
      return ['heat', `Heat lamp now: it is ${t} °C and a ${flower} likes ${n0(tLow)}–${n0(tHigh)} °C.`];
    const [fLow, fHigh] = needs.feed;
    const hungry = c.nutrients < fLow + 3.0;
    const windy = gustOf(kind) > needs.wind - 0.05;
    const nxt = sim.nextChange();
    const windComing = nxt !== null && nxt[1] <= D.SOON && gustOf(nxt[0]) > needs.wind - 0.05;
    if ((windy || windComing) && sim.can('stake'))
      return ['stake', `Stake now: ${windy ? 'the wind is' : 'wind is coming that is'} too strong for a ` +
                       `${flower}, and a stake holds it for the rest of the run.`];
    if (hungry && c.nutrients + D.FEED_ADD <= fHigh + 3.0 && sim.can('feed'))
      return ['feed', `Fertilizer now: the soil's food is down to ${n0(c.nutrients)} and a ${flower} likes ${n0(fLow)}–${n0(fHigh)}.`];
    if (sim.active.mulch <= 0.0 && sim.can('mulch') && (kind === 'sunny' || kind === 'windy') && c.water < low + 15.0)
      return ['mulch', `Mulch now: the ${weather} dries the soil and it is down to ${w} %.`];
    if (dry && rainWaters) return [null, `Wait: the ${weather} is watering the soil, so save your Water.`];
    if (dry && !sim.can('water'))
      return [null, `The soil is dry but there is no Water left: one more comes in ${n0(sim.refillIn.water)} s.`];
    if (cold && sim.active.heat <= 0.0 && !sim.can('heat'))
      return [null, `It is cold but the Heat lamp is used up: one more comes in ${n0(sim.refillIn.heat)} s.`];
    if (hungry && !sim.can('feed'))
      return [null, `The plant is hungry but there is no Fertilizer left: one more comes in ${n0(sim.refillIn.feed)} s.`];
    if (nxt && nxt[1] <= D.SOON && D.AHEAD[nxt[0]])
      return [null, `Nothing to do now. ${D.weatherTitles[nxt[0]]} in ${n0(nxt[1])} s: ${D.AHEAD[nxt[0]]}.`];
    if (sim.symptoms().length) return [null, 'Nothing to do now: give the plant time to recover.'];
    return [null, 'Nothing to do now: the plant is fine. Keep an eye on the forecast.'];
  }
  const botAction = sim => hint(sim)[0];
  const idle = () => null;

  return { D, Rng, Sim, makeScenario, scenarioOf, play, replay, botAction, hint, idle, vitality, severity };
}
if (typeof module !== 'undefined') module.exports = { makeSimModel };
