// Flower Sim's "What's happening" card: which message shows, and when (geometry/story.py, line for line;
// checks/check_story.py runs both). D: story_data(); S: sim_data() (its numbers, for the words).
function makeStoryModel(D, S, severity) {   // severity: web/sim.js's
  const STRESSES = S.cond.STRESSES, SHOWS = S.cond.SHOWS;
  const n0 = x => Math.floor(x + 0.5);
  const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => values[k]);
  const messageOf = (key, kind, title, text, note, part) => ({ key, kind, title, text, note, part });

  class Story {
    constructor(sim) {
      this.sim = sim; this.flower = sim.needs.type;
      this.clock = 0.0;
      this.waiting = new Map(); this.order = 0; this.stage = null;
      this.on = new Set(); this.real = new Set(); this.rested = false; this.logged = 0;
      this.used = {}; this.said = new Set();
      this.hurt = Object.fromEntries(STRESSES.map(k => [k, 0.0]));
      this.seen = sim.time; this.facts = 0; this.told = new Set();
      const [home, care] = D.facts[this.flower];
      this.show(messageOf('start', 'start', D.FACT_TITLES.home, home, care, ''), D.RANK.start);
    }

    // -- words --
    numbers() {
      const n = this.sim.needs;
      return { low: n0(n.water[0]), high: n0(n.water[1]), cool: n0(n.temp[0]),
               warm: n0(n.temp[1]), lean: n0(n.feed[0]), rich: n0(n.feed[1]),
               room: n0(n.feed[1] - S.FEED_ADD), weather: this.weather() };
    }
    weather() { return { rain: 'rain', storm: 'storm', snow: 'snow', fog: "fog's drizzle" }[this.sim.weatherKind] || 'weather'; }
    trouble(name) {
      const [title, text, part] = D.TROUBLE[name], numbers = this.numbers();
      let note = '';
      if (name !== 'dormant') {
        const stress = D.ABOUT_STRESS[name] || name;
        note = D.careFor[this.flower][stress] || fill(D.RANGE[stress], numbers);
      }
      return messageOf(name, 'trouble', title, fill(text, numbers), note, part);
    }
    better(name) {
      const [title, text, part] = D.BETTER[D.ABOUT_STRESS[name] || name];
      return messageOf('better ' + name, 'better', title, text, '', part);
    }
    eased(name) {   // whether what caused this trouble has gone, and the plant only has to get over it
      if (name === 'dormant') return false;
      const sim = this.sim, c = sim.cond;
      const wind = S.snow.gust[sim.weatherKind] * (1.0 - S.cond.STAKE_HOLDS * (sim.staked ? 1.0 : 0.0));
      return severity(sim.needs, c.water, c.temp, c.nutrients, wind)[D.ABOUT_STRESS[name] || name] < SHOWS;
    }
    action(name) {
      const [title, text, part, good] = D.ACTIONS[name + ' ' + this.how(name)];
      if (good) this.used[name] = (this.used[name] || 0) + 1;
      return messageOf('act ' + name, 'action', title, fill(text, this.numbers()), '', part);
    }
    how(name) {   // how things were when this action was used: which of its texts fits
      const n = this.sim.needs, c = this.sim.cond, kind = this.sim.weatherKind;
      if (name === 'water') return c.water > n.water[1] ? 'wet' : c.water - S.WATER_ADD < n.water[0] + 5.0 ? 'dry' : 'fine';
      if (name === 'cover') return ['rain', 'storm', 'snow', 'fog'].includes(kind) ? (c.water < n.water[0] + 5.0 ? 'dry' : 'wet') : kind === 'sunny' ? 'sun' : 'fine';
      if (name === 'heat') return c.temp < Math.max(n.temp[0], n.limit + 5.0) + 1.0 ? 'cold' : 'fine';
      if (name === 'feed') return c.nutrients > n.feed[1] + 5.0 ? 'much' : c.nutrients - S.FEED_ADD < n.feed[0] + 4.0 ? 'hungry' : 'fine';
      if (name === 'mulch') return kind === 'sunny' || kind === 'windy' ? 'dry' : 'fine';
      return S.snow.gust[kind] > n.wind - 0.05 ? 'windy' : 'fine';
    }
    fact() {   // the next thing to say while all is well
      const [home, care, fact] = D.facts[this.flower];
      const said = [[D.FACT_TITLES.fact, fact, ''], D.STAGES[this.stage] || ['', '', ''], [D.FACT_TITLES.care, care, ''],
                    ...D.more[this.flower], [D.FACT_TITLES.home, home, '']];
      for (;;) {
        const i = this.facts % said.length, [title, text, part] = said[i];
        this.facts += 1;
        if ((i === 1 && (!title || this.told.has(title))) || (i > 2 && part && !D.LEAFY.includes(this.stage))) continue;
        return messageOf(i === 1 ? 'stage' : 'fact', 'fact', title, text, '', part);
      }
    }
    end() {
      const sim = this.sim;
      let worst = '', best = '';
      for (const k of STRESSES) if (this.hurt[k] >= D.HURT && (!worst || this.hurt[k] > this.hurt[worst])) worst = k;
      for (const k in D.HELPS) if ((this.used[k] || 0) > 0 && (!best || this.used[k] > this.used[best])) best = k;
      const title = D.ENDS[sim.result === 'won' ? 'won' : sim.health <= 0.0 ? 'dead' : 'time'];
      const text = (worst ? fill(D.HURT_MOST, { hurt: D.HURTS[worst] }) : D.HURT_NONE) + ' ' +
                   (best ? fill(D.HELPED_MOST, { help: D.HELPS[best] }) : D.HELPED_NONE);
      return messageOf('end', 'end', title, text, fill(D.NEXT[worst], this.numbers()), '');
    }

    // -- what happens --
    wait(key, rank, message) {
      this.order += 1;
      this.waiting.set(key, { rank: D.RANK[rank], order: this.order, when: this.clock, message });
    }
    troubles() {   // what is wrong now, worst first (resting is no harm: last)
      const sim = this.sim, s = sim.cond.stress, out = [];
      for (let k of STRESSES.slice().sort((a, b) => s[b] - s[a])) {
        if (s[k] < SHOWS || (k === 'too_cold' && sim.dormant)) continue;
        if (k in sim.harmed && sim.harmed[k] >= D.HARMED) k = k === 'too_wet' ? 'rot' : 'burn';
        out.push(k);
      }
      if (sim.dormant) out.push('dormant');
      return out;
    }
    watch(stage) {
      const sim = this.sim, s = sim.cond.stress, dt = sim.time - this.seen;
      this.seen = sim.time;
      for (const k of STRESSES) {
        const hurts = s[k] * (k === 'too_cold' && sim.dormant ? S.DORMANT_HURT : k === 'hungry' ? S.HUNGER_HURT : 1.0);
        this.hurt[k] += Math.max(0.0, hurts - S.TOLERATE) * dt;
      }
      for (const [, name] of sim.log.slice(this.logged)) {
        const again = this.said.has(name);
        this.said.add(name);
        this.wait('act ' + name, !sim.auto ? 'yours' : again ? 'again' : 'action', this.action(name));
      }
      this.logged = sim.log.length;
      if (stage !== this.stage) {
        if (this.stage !== null && D.STAGES[stage]) {
          const [title, text, part] = D.STAGES[stage];
          this.wait('stage', 'stage', messageOf('stage', 'stage', title, text, '', part));
        }
        this.stage = stage;
      }
      for (const k of STRESSES.slice().sort((a, b) => s[a] - s[b])) {   // (the worst last: it is shown first)
        if (s[k] >= SHOWS && !this.on.has(k) && !(k === 'too_cold' && sim.dormant)) {
          this.on.add(k);
          this.wait(k, 'trouble', this.trouble(k));
        } else if (s[k] < SHOWS * D.AGAIN_BELOW) this.on.delete(k);
      }
      for (const [name, k] of [['rot', 'too_wet'], ['burn', 'overfed']]) {
        const real = sim.harmed[k] >= D.HARMED;
        if (real && !this.real.has(name)) {
          this.real.add(name);
          this.wait(name, 'trouble', this.trouble(name));
        } else if (sim.harmed[k] <= 0.0) this.real.delete(name);
      }
      if (sim.dormant && !this.rested) this.wait('dormant', 'trouble', this.trouble('dormant'));
      this.rested = sim.dormant;
    }

    // -- what shows --
    holdOf(message) {
      const letters = message.title.length + message.text.length + message.note.length;
      const hold = Math.min(Math.max(D.HOLD + D.PER_CHAR * letters, D.HOLD_MIN), D.HOLD_MAX);
      return message.kind === 'start' ? Math.min(hold, D.START_MAX) : hold;
    }
    show(message, rank) {
      this.now = message; this.rank = rank; this.age = 0.0; this.hold = this.holdOf(message);
      if (message.key === 'stage') this.told.add(message.title);
    }
    mayFollow(rank, message) {
      if (this.age >= this.hold) return true;
      if (this.age < D.MIN_SHOW) return false;
      if (message.kind === 'action' && !this.sim.auto) return true;   // what you just did
      if (D.ABOUT_STRESS[message.key] === this.now.key) return true;   // at risk no more: it is rotting (as the label says)
      return this.rank <= D.CUTS_IN && rank > this.rank;
    }
    update(dt, speed, stage) {
      this.clock += dt; this.age += dt;
      this.watch(stage);
      if (this.sim.result !== null) {
        if (this.now.kind !== 'end') { this.waiting.clear(); this.show(this.end(), D.RANK.end); }
        return this.now;
      }
      const troubles = this.troubles();
      let best = null;
      for (const [key, w] of [...this.waiting]) {
        const kind = w.message.kind;
        const stale = kind === 'trouble' ? !troubles.includes(key) || this.eased(key)
          : kind === 'action' || kind === 'stage' ? this.clock - w.when > D.WAIT : false;
        if (stale) this.waiting.delete(key);
        else if (!(speed >= D.FAST && w.rank < D.FAST_RANK) &&
                 (best === null || w.rank > best.rank || (w.rank === best.rank && w.order > best.order))) best = { ...w, key };
      }
      if (best !== null) {
        if (this.mayFollow(best.rank, best.message)) { this.waiting.delete(best.key); this.show(best.message, best.rank); }
        return this.now;
      }
      if (this.age < this.hold) return this.now;
      const { kind, key } = this.now;
      if (troubles.length) {   // still in trouble: back to what is wrong now, or to how it is getting over it
        if (kind === 'action' && this.age < this.hold + D.LINGER) return this.now;
        const still = troubles.filter(k => !this.eased(k));
        if (still.length && !(kind === 'trouble' && still.includes(key))) this.show(this.trouble(still[0]), D.RANK.trouble);
        else if (!still.length && !(kind === 'better' && troubles.includes(key.slice(7)))) this.show(this.better(troubles[0]), D.RANK.better);
      } else if (kind !== 'fact' || (this.age >= D.FACT_HOLD && speed < D.FAST)) this.show(this.fact(), D.RANK.fact);
      return this.now;
    }
    lit() { return this.age < D.LIGHT ? D.LIT[this.now.part] || [] : []; }
  }
  return { D, Story };
}
if (typeof module !== 'undefined') module.exports = { makeStoryModel };
