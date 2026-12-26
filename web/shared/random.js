// Random numbers that a seed always gives in the same order, the same as the desktop's (geometry/sim.py Rng).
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
if (typeof module !== 'undefined') module.exports = { Rng };
