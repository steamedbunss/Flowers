// The Garden's clock: geometry/clock.py, line for line and in the same arithmetic order, so a seed gives the
// same days here as on the desktop (checks/check_clock.py runs both and compares them). D is geometry/clock.py
// clock_data(), Rng web/sim.js's (mulberry32), LOOKS geometry/lighting.py LOOKS. build_web.py puts this file
// in the page.
function makeClockModel(D, Rng, LOOKS) {
  const HOUR_SECONDS = D.daySeconds / 24.0;
  const mod = (x, m) => { const r = x % m; return r < 0 ? r + m : r; };   // Python's % (exactly, for x >= 0)
  const blend = (a, b, f) => Array.isArray(a) ? a.map((x, i) => blend(x, b[i], f)) : a + (b - a) * f;

  function lookAt(hour) {
    let h = mod(hour, 24.0);
    if (h < D.keys[0][0]) h += 24.0;
    const keys = [...D.keys, [D.keys[0][0] + 24.0, D.keys[0][1]]];
    let i = 0;
    while (i < keys.length - 2 && h > keys[i + 1][0]) i++;
    const [h0, a] = keys[i], [h1, b] = keys[i + 1];
    let f = (h - h0) / (h1 - h0);
    f = f * f * (3.0 - 2.0 * f);
    const la = LOOKS[a], lb = LOOKS[b], look = {};
    for (const key of Object.keys(la)) look[key] = blend(la[key], lb[key], f);
    if (la.sun_amount === 0.0) look.sun = [...lb.sun];   // the sun fades in where it rises, out where it sets
    else if (lb.sun_amount === 0.0) look.sun = [...la.sun];
    return look;
  }

  function nameAt(hour) {
    const h = mod(hour, 24.0);
    let name = D.names[D.names.length - 1][1];
    for (const [start, key] of D.names) if (h >= start) name = key;
    return name;
  }

  const span = hours => {
    const minutes = Math.max(10, Math.floor(hours * 6.0 + 0.5) * 10);
    return minutes < 60 ? `${minutes} min` : `${Math.max(1, Math.floor(hours + 0.5))} h`;
  };
  const pad = n => String(n).padStart(2, '0');

  class GameClock {
    constructor(seed, hours = D.startHour) {
      this.seed = seed >>> 0;
      this.hours = hours;
      this.rng = new Rng(this.seed);
      this.starts = []; this.kinds = []; this.end = 0.0;
    }
    extend(until) {
      while (this.end <= until) {
        const last = this.kinds.length ? this.kinds[this.kinds.length - 1] : null;
        const h = mod(this.end, 24.0);
        const day = D.sunHours[0] <= h && h < D.sunHours[1];
        const weights = {};
        for (const [k, w] of Object.entries(D.weights)) if (k !== last && (day || k !== 'sunny')) weights[k] = w;
        const kind = this.rng.weighted(weights);
        const length = this.rng.uniform(D.slotHours[0], D.slotHours[1]) * (D.short[kind] ?? 1.0);
        this.starts.push(this.end); this.kinds.push(kind);
        this.end += length;
      }
    }
    step(dt, speed = 1.0) { this.hours += Math.max(dt, 0.0) * speed / HOUR_SECONDS; }
    slot() {
      this.extend(this.hours + 0.001);
      let i = 0;
      while (i < this.starts.length && this.starts[i] <= this.hours) i++;   // bisect_right
      return i - 1;
    }
    get weather() { return this.kinds[this.slot()]; }
    nextChange() {
      const i = this.slot();
      if (i + 1 >= this.starts.length) this.extend(this.end);
      return [this.kinds[i + 1], this.starts[i + 1] - this.hours];
    }
    get day() { return Math.floor(this.hours / 24.0) + 1; }
    get hour() { return mod(this.hours, 24.0); }
    text(weather = true) {
      const minutes = Math.floor(this.hour * 60.0);
      let s = `Day ${this.day} \u00b7 ${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
      if (weather) {
        const [kind, wait] = this.nextChange();
        s += ` \u00b7 ${D.titles[this.weather]}, then ${D.titles[kind]} in ${span(wait)}`;
      }
      return s;
    }
  }

  return { D, lookAt, nameAt, GameClock };
}
if (typeof module !== 'undefined') module.exports = { makeClockModel };
