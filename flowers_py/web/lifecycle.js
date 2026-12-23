// The life cycle: geometry/lifecycle.py, line for line and in the same arithmetic order, so a plant lives the
// same life here as on the desktop (checks/check_lifecycle.py runs both and compares them). D is
// geometry/lifecycle.py life_data(). build_web.py puts this file in the page.
function makeLifeModel(D) {
  const SEED = 0, SPROUT = 1, GROW = 2, BUD = 3, BLOOM = 4, FADE = 5, SEEDSET = 6, WITHER = 7, REST = 8;
  const clamp = x => Math.min(Math.max(x, 0.0), 1.0);
  const smooth = x => { x = clamp(x); return x * x * (3.0 - 2.0 * x); };
  const kindOf = type => D.lifeOf[type] || 'perennial';
  const stageText = (type, stage) => stage !== REST ? D.text[D.stages[stage][0]]
    : D.woody.includes(type) ? D.woodyRest : D.restText[kindOf(type)];
  function startsOf(kind) {
    const out = [0.0];
    for (const days of D.days[kind]) out.push(out[out.length - 1] + days);
    return out;
  }

  class Life {
    constructor(kind, growth, clock = 0.0) {
      this.kind = kind;
      this.starts = startsOf(kind);
      this.length = this.starts[this.starts.length - 1];
      const at = Object.fromEntries(growth.stages), end = growth.end;
      const stem = Math.min(at.Stem ?? 1.0, end);
      const leaf = Math.min(Math.max(at.Leaves ?? stem, stem), end);
      const flower = Math.min(Math.max(at.Flower ?? leaf, leaf), end);
      const bloom = this.starts[BLOOM], long = D.days[kind][BLOOM];
      // (day, growth clock) corners, straight lines between
      this.track = [[0.0, 0.0], [this.starts[SPROUT], stem], [this.starts[GROW], leaf], [this.starts[BUD], flower],
                    [bloom, flower + D.budPart * (end - flower)], [bloom + D.opening * long, end],
                    [bloom + (D.opening + D.settle) * long, end + D.crumble]];
      this.days = 0.0; this.cycle = 0; this.strain = 0.0; this.quick = true;
      this.follow(clock);
    }
    get full() { return this.track[this.track.length - 1]; }
    clockAt(days) {
      for (let i = 1; i < this.track.length; i++) {
        const [d0, c0] = this.track[i - 1], [d1, c1] = this.track[i];
        if (days < d1) return c0 + (c1 - c0) * (days - d0) / (d1 - d0);
      }
      return this.full[1];
    }
    follow(clock) {  // growing quickly: the day this growth clock stands for; fully grown, the days take over
      if (clock >= this.full[1]) { this.days = this.full[0]; this.quick = false; return; }
      for (let i = 1; i < this.track.length; i++) {
        const [d0, c0] = this.track[i - 1], [d1, c1] = this.track[i];
        if (clock < c1) { this.days = d0 + (d1 - d0) * (clock - c0) / (c1 - c0); return; }
      }
    }
    step(hours, stress = 0.0) {
      this.strain += (stress - this.strain) * (1.0 - Math.exp(-hours / D.strainHours));
      if (this.quick) return;
      const stage = this.stage;
      const rate = stage < BLOOM ? 1.0 - D.slowed * this.strain : stage < REST ? 1.0 + D.haste * this.strain : 1.0;
      this.days += hours / 24.0 * rate;
      if (this.days >= this.length) {   // round again: from a new seed, or from the roots that lived on
        this.days = this.days - this.length + (this.kind === 'annual' ? 0.0 : this.starts[SPROUT]);
        this.cycle += 1;
      }
    }
    scrub(days) {
      this.days = Math.min(Math.max(days, 0.0), this.length);
      this.quick = false;
      if (this.days < this.starts[SPROUT]) this.cycle = 0;
    }
    release() { this.quick = this.days < this.full[0]; }
    get stage() {
      let i = REST;
      while (this.days < this.starts[i]) i--;
      return i;
    }
    get part() {
      const i = this.stage;
      return clamp((this.days - this.starts[i]) / (this.starts[i + 1] - this.starts[i]));
    }
    look() {  // {grow: the shoots' growth clock, roots: the roots', vital: uVital}
      const stage = this.stage, u = this.part, full = this.full[1];
      let grow = this.clockAt(this.days), roots = grow;
      if (this.kind !== 'annual' && this.cycle > 0) roots = full;   // (they lived on)
      let poor = D.poor[2] * smooth((this.strain - D.poor[0]) / (D.poor[1] - D.poor[0])), decline = 0.0, drop = 0.0;
      if (stage === FADE) { decline = 0.1 * u; poor = Math.max(poor, 0.9 * smooth(1.6 * u)); drop = u; }
      else if (stage === SEEDSET) { decline = 0.1 + 0.15 * u; poor = 0.9; drop = 1.0; }
      else if (stage === WITHER) { decline = 0.25 + 0.75 * smooth(u); poor = 0.9; drop = 1.0; }
      else if (stage === REST) {
        decline = 1.0; poor = 0.9; drop = 1.0;
        const after = clamp((u - D.dieback) / (1.0 - D.dieback));
        grow = full * (1.0 - clamp(u / D.dieback));
        if (this.kind === 'annual') roots = full * (1.0 - after);
        else decline = 1.0 - smooth(after);   // the roots recover
      }
      return { grow, roots, vital: [decline, 0.0, poor, drop] };
    }
    text() { return `Age ${Math.min(Math.floor(this.days) + 1, Math.floor(this.length))} of ${Math.floor(this.length)}`; }
  }
  return { D, Life, kindOf, stageText, startsOf };
}
if (typeof module !== 'undefined') module.exports = { makeLifeModel };
