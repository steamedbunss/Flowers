// The Jar's two mosses, only numbers (web/jar/grow.js tells what a model is).
//
// Spike moss (Selaginella kraussiana), which is no moss: flat sprays that fork again and again, clothed in scale-like
// leaves 2 to 4 mm long. One "leaf" of this model is a short piece of a branch with all its scales; each hangs on the
// piece before it, so a spray lengthens, and curls up when it is dry, as a whole.
function makeJarSpike(Rng, seed, shape, clumps, few = 1, past = JAR_NO_PAST) {  // clumps: [{at: on the soil, size, kind: its colouring, id, since: after which event it began}]; few: the share of its sprays that a phone gets
  const H = jarHistory(Rng, seed, shape, past, 2), main = jarRandom(Rng, seed, 0x6b03d7 ^ H.salt), { add, cross, unit } = jarV, bits = [], turned = (v, w, s) => unit(add(v, w, s));
  for (const { at, size, kind, id = 0, since: began = 0 } of clumps) {
    const lots = began ? H.chance(began, id) : main, sprays = Math.round(lots.ran(30, 40) * size * few), first = lots.rnd() * 6.28, dense = lots.ran(0.85, 1.15);
    const spray = ({ rnd, ran }, f, at, S) => {   // S: the jar with the soil it began on
      const bits = [], out = (f + 0.5) / sprays, az = first + f * 2.39996 + ran(-0.35, 0.35), L = size * ran(0.17, 0.26) * (0.80 + 0.35 * out - 0.25 * out * out), away = 0.120 * size * Math.pow(out, 0.62), born = 0.02 + 0.46 * out;
      const foot = [at[0] + away * Math.cos(az), 0, at[2] + away * Math.sin(az)], steps = 7, pitch = 1.50 - 0.85 * out + ran(-0.22, 0.22), sway = ran(-0.6, 0.6), roll = ran(-0.45, 0.45); foot[1] = S.soil(foot[0], foot[2]) + 0.002;
      const put = (from, a, u, up, long, wide, late, lvl, t) => { bits.push({ from, foot, S, a, u, up, long, wide, born: Math.min(0.82, born + late), lvl, t, turn: Math.min(0.985, 0.45 * rnd() + 0.53 * (1 - t)), seed: rnd(), tone: Math.min(1, Math.max(0, 0.05 + 0.75 * t * t + ran(-0.10, 0.12))), kind }); return bits.length - 1; };
      const fork = (from, a, u, up, long, late, lvl, t) => {   // a branch: a piece, and at its end two more
        const me = put(from, a, u, up, long, 0.0245 - 0.003 * lvl, late, lvl, t), w = unit(cross(up, u)), more = lvl < 2 ? long * ran(0.62, 0.86) : lvl === 2 && rnd() < 0.45 * dense ? long * 0.7 : 0;
        if (more > 0.012) for (const s of [-1, 1]) if (lvl < 1 || rnd() < 0.86 * dense) { const spread = ran(0.30, 0.62); fork(me, 0.90, turned(turned(u, w, s * spread), up, ran(-0.18, 0.10)), turned(up, w, s * ran(-0.15, 0.25)), more, late + 0.05, lvl + 1, Math.min(1, t + 0.18)); }
      };
      let from = -1;
      for (let i = 0; i < steps; i++) {
        const t = i / steps, a = pitch - 0.95 * Math.pow(t, 1.15), h = az + sway * t, u = [Math.cos(h) * Math.cos(a), Math.sin(a), Math.sin(h) * Math.cos(a)], across = unit(cross(u, [0, 1, 0])), up = turned(cross(across, u), across, roll), w = unit(cross(up, u)), s = i % 2 ? 1 : -1;
        from = put(from, 1, u, up, L / steps, 0.0215, 0.20 * t, 0, 0.55 * t);
        if (i > 0) fork(from, 0.35, turned(turned(u, w, s * ran(0.85, 1.25)), up, ran(-0.12, 0.12)), up, L * (0.255 - 0.115 * t) * ran(0.85, 1.12), 0.05 + 0.20 * t, 0, 0.35 + 0.45 * t);
      }
      fork(from, 0.95, [bits[from].u[0], bits[from].u[1] - 0.12, bits[from].u[2]], bits[from].up, L * 0.13, 0.26, 0, 0.8); return bits;
    };
    for (let f = 0; f < sprays; f++) {
      const slot = 64 * id + f, own = spray(lots, f, at, H.soil(began));
      for (const [since, lost] of H.lives(slot, began)) {
        const clump = H.stand(id, at[0], at[2], began, since), all = since === began ? own : spray(H.chance(since, slot), f, H.clumps[clump].at, H.soil(since)), me = H.unit(slot, clump, since, lost), first_ = bits.length;
        for (const b of all) { b.unit = me; if (b.from >= 0) b.from += first_; bits.push(b); }
      }
    }
  }
  const m = H.of(makeJarLeaves(bits)), long = new Float32Array(bits.length), ways = bits.map(b => b.u), feet = new Float32Array(3 * bits.length);
  m.pose = (all, limp = 0, cut = 0, G = H.clock(all)) => {
    let shown = 0; const grown = H.units.map(u => jarOwn(u, G));
    for (let i = 0; i < bits.length; i++) {
      const b = bits[i], g = grown[b.unit], shape = b.S, open = jarRise(b.born, b.born + 0.17, g), j = b.from; let p = b.foot, u = b.u;
      if (j >= 0) p = [0, 1, 2].map(c => feet[3 * j + c] + ways[j][c] * long[j] * b.a);
      if (limp > 0) { const curl = limp * (0.30 + 0.35 * b.lvl); u = unit([u[0] * (1 - 0.35 * curl) - (p[0] - b.foot[0]) * 5 * curl, u[1] + curl * (b.lvl ? 0.55 : -0.30), u[2] * (1 - 0.35 * curl) - (p[2] - b.foot[2]) * 5 * curl]); }   // (dry, its branches curl inward)
      const L = b.long * (0.05 + 0.95 * open); p = jarInside(shape, p, 0.014); const y = shape.soil(p[0], p[2]) + 0.005; if (p[1] < y) p = [p[0], y, p[2]];
      u = jarClear(shape, p, u, L, 0.010); feet[3 * i] = p[0]; feet[3 * i + 1] = p[1]; feet[3 * i + 2] = p[2]; long[i] = L; ways[i] = u;
      if (open <= 0 || b.turn < cut) { jarNoLeaf(m, i); continue; }
      jarPutLeaf(m, i, p, u, b.up, L * 1.10, b.wide * (0.45 + 0.55 * open) * (1 - 0.35 * limp), 1 - jarRise(b.born + 0.08, b.born + 0.36, g)); shown++;
    }
    return shown;
  };
  m.area = 0.62;
  return m;
}

// Cushion moss (Leucobryum glaucum): dense domes of small shoots, each a tuft of narrow, pointed leaves 3 to 9 mm
// long. One "leaf" of this model is a tuft. A dome widens as it grows, and new tufts come up between the others.
//   domes: [{at: its middle, on the soil, r: its radius when full grown, flat: its height by its radius, id, since: after which event it began}]; close: how near the tufts stand
// Where patches of tufts broke off, new ones come up in the same dome.
const jarDomeGap = D => 0.85 * D.r + 0.01;   // how near to the glass its middle can slide
function makeJarCushion(Rng, seed, shape, domes, close, kind, past = JAR_NO_PAST) {
  const H = jarHistory(Rng, seed, shape, past, 5), main = jarRandom(Rng, seed, 0x0e58ab ^ H.salt), { unit } = jarV, tufts = [], first = domes.filter(D => !D.since).length;
  domes.forEach((D, k) => {
    const { rnd, ran } = D.since ? H.chance(D.since, D.id) : main, began = D.since || 0; D.stand = H.stand(D.id ?? k, D.at[0], D.at[2], began, began, jarDomeGap(D), 0.012);
    const many = Math.round(6.28 * D.r * D.r * 0.92 / (close * close * 0.80)), knobs = Array.from({ length: 5 }, () => [ran(-1, 1), ran(0.2, 1), ran(-1, 1), ran(0.03, 0.09)]);
    D.born = D.since ? 0.02 : 0.02 + 0.30 * k / first; D.many = many;
    D.bump = q => 1 + knobs.reduce((s, [x, y, z, a]) => s + a * Math.exp(-3.5 * ((q[0] - x) ** 2 + (q[1] - y) ** 2 + (q[2] - z) ** 2)), 0) + 0.02 * Math.sin(9 * q[0] + k) * Math.cos(8 * q[2]);   // (it is never quite round)
    for (let i = 0; i < many; i++) {
      const y = 1 - 1.06 * (i + 0.5) / many, a = i * 2.39996 + ran(-0.25, 0.25), r = Math.sqrt(Math.max(0, 1 - y * y)), q = [r * Math.cos(a), y, r * Math.sin(a)], b = D.bump(q), way = unit([q[0] + ran(-0.16, 0.16), q[1] / D.flat + 0.12 + ran(-0.1, 0.1), q[2] + ran(-0.16, 0.16)]), s = rnd() * 6.28;
      const side = Math.abs(way[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], w = unit(jarV.cross(way, side)), v = jarV.cross(way, w), up = [0, 1, 2].map(c => w[c] * Math.cos(s) + v[c] * Math.sin(s));
      const c = [D.at[0] + q[0] * D.r + 0.4 * q[1] * D.r, D.at[2] + q[2] * D.r], id = 4096 * (D.id ?? k) + i, tuft = { k, clump: D.stand, id, c, q: q.map(c => c * b), way, up, order: ((i * 0.5698403) % 1), long: close * ran(1.65, 2.55), wide: ran(0.9, 1.15), turn: Math.min(0.985, 0.5 * (1 - y) + 0.5 * ((i * 0.7548777) % 1)), seed: rnd(), tone: Math.min(1, Math.max(0, 0.30 + 0.40 * (b - 1.02) * 6 + 0.25 * Math.sin(5 * q[0] + 3 * k) * Math.cos(6 * q[2]) + ran(-0.18, 0.18))), kind };
      let since = began; for (let e = began + 1; e <= H.events.length; e++) if (jarPatch(e > 1 ? H.events[e - 2].salt : 0, c[0], c[1], id) < H.events[e - 1].lost[5]) {
        if (e >= H.last) tufts.push({ ...tuft, since, lost: e, frozen: jarClocks(H.events.slice(0, e - 1), 5, H.events[e - 1].was[5])[since] }); since = e;
      }
      tufts.push({ ...tuft, since, lost: 0, again: since > began });
    }
  });
  const m = Object.assign(H.of(makeJarLeaves(tufts)), { units: tufts });
  m.domes = domes; m.size = domes.map(() => 0);   // size: how wide each dome is now (web/jar/leaves.js draws its dark inside)
  m.pose = (all, limp = 0, cut = 0, G = H.clock(all)) => {
    let shown = 0; const wide = domes.map((D, k) => { const g = G[Math.min(D.since || 0, G.length - 1)], o = jarRise(D.born, 0.96, g + 0.12 * (1 - D.born)); m.size[k] = g > D.born ? D.r * (0.34 + 0.66 * o) * (1 - 0.05 * limp) : 0; return m.size[k]; });
    for (let i = 0; i < tufts.length; i++) {
      const t = tufts[i], D = domes[t.k], r = wide[t.k], share = (r / D.r) ** 2, shape = H.soil(D.since), whole = r > 0 ? jarRise(t.order * 0.92 - 0.10, t.order * 0.92 + 0.06, share) : 0, open = t.again ? whole * jarRise(0.5 * t.order, 0.5 * t.order + 0.25, G[Math.min(t.since, G.length - 1)]) : whole;
      if (open <= 0 || t.turn < cut) { if (m.there[i] || m.matrix[16 * i + 15] !== 1) jarNoLeaf(m, i); continue; }
      let p = [D.at[0] + t.q[0] * r, D.at[1] + t.q[1] * r * D.flat, D.at[2] + t.q[2] * r]; p = jarInside(shape, p, 0.022); p[1] = Math.max(p[1], shape.soil(p[0], p[2]) + 0.001);
      const L = t.long * (0.3 + 0.7 * open), tip = [0, 1, 2].map(c => p[c] + t.way[c] * L), free = jarInside(shape, tip, 0.006); for (const c of [0, 2]) p[c] += free[c] - tip[c];   // (its tips don't grow through the glass, either)
      jarPutLeaf(m, i, p, t.way, t.up, L, L * t.wide * (1 - 0.30 * limp), 1 - jarRise(t.order * 0.92, t.order * 0.92 + 0.35, share)); shown++;
    }
    return shown;
  };
  m.area = 0.55;
  return m;
}
