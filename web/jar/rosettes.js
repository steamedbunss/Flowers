// The open bowl's echeveria and zebra plant (Haworthiopsis attenuata): leaves in a rosette, each the golden angle on from the last. Only numbers (web/jar/grow.js tells
// what a model is). New leaves come up in the middle, folded together; as more follow, each is pushed outward and lies lower, and the oldest wither under the others.
// Both make small plants beside themselves.
//   clumps: [{at: on the soil, size: 1 for a usual one, kind: its colouring, id, since: after which event it began}]; as: which of the six. A leaf that broke off is grown again where it was
const JAR_ROSETTES = {
  1: { leaves: [44, 56], keep: [30, 38], long: [0.150, 0.186], inner: 0.24, pitch: [1.46, 0.16, 0.72], foot: [0.008, 0.026], high: 0.040, chicks: [0, 0, 1, 2, 3], away: [0.90, 1.08], small: [0.32, 0.55], area: 0.40, salt: 0x3c91e7 },   // (keep: how many it has at once; inner: how long its youngest are against its longest; pitch: in the middle and at the rim (radians), and how it goes from one to the other; foot: how far from the middle they sit; away, small: where the small ones stand, and their size)
  2: { leaves: [26, 36], keep: [20, 27], long: [0.205, 0.262], inner: 0.34, pitch: [1.50, 0.50, 0.85], foot: [0.006, 0.024], high: 0.022, chicks: [1, 2, 3, 3, 4], away: [0.42, 0.62], small: [0.50, 0.85], area: 0.17, salt: 0x58d3a5 },
};
function makeJarRosettes(Rng, seed, shape, clumps, as, past = JAR_NO_PAST) {
  const P = JAR_ROSETTES[as], H = jarHistory(Rng, seed, shape, past, as), main = jarRandom(Rng, seed, P.salt ^ H.salt), { unit } = jarV, rosettes = [], leaflets = [];
  for (const { at, size, kind, id = 0, since: began = 0 } of clumps) {
    const lots = began ? H.chance(began, id) : main, { rnd, ran, pick } = lots, S = H.soil(began), clump = H.stand(id, at[0], at[2], began, began, 0.6 * P.long[0] * size), chicks = pick(P.chicks), first = rnd() * 6.28;
    for (let c = 0; c <= chicks; c++) {
      const mine = size * (c ? ran(...P.small) : 1), R = P.long[1] * size, a = first + c * 2.2 + ran(-0.4, 0.4), d = c ? R * ran(...P.away) : 0; let x = at[0] + d * Math.cos(a), z = at[2] + d * Math.sin(a); const far = Math.hypot(x, z), most = shape.R - 0.03 - 0.45 * mine * P.long[1]; if (c && far > most) { x *= most / far; z *= most / far; }
      const n = Math.round(ran(...P.leaves) * (c ? 0.7 : 1)), o = { at: [x, S.soil(x, z), z], S, keep: ran(...P.keep) * (c ? 0.75 : 1), L: mine * ran(...P.long), born: c ? ran(0.30, 0.62) : 0, began, n, leaves: [], turn: rnd() * 6.28, lean: [ran(-0.10, 0.10), ran(-0.10, 0.10)] };
      for (let i = 0; i < n; i++) {
        const own = { rosette: o, i, a: o.turn + i * 2.39996 + ran(-0.07, 0.07), L: ran(0.92, 1.08), wide: ran(0.93, 1.08), dip: ran(-0.06, 0.06), turn: Math.min(0.985, 0.40 * rnd() + 0.58 * i / n), seed: rnd(), tone: Math.min(1, Math.max(0, 0.30 + ran(-0.24, 0.30))), kind };
        for (const [since, lost] of H.lives(4096 * id + 128 * c + i, began)) { o.leaves.push(leaflets.length); leaflets.push({ ...own, unit: H.unit(4096 * id + 128 * c + i, clump, since, lost) }); }
      }
      rosettes.push(o);
    }
  }
  const m = H.of(makeJarLeaves(leaflets));
  m.pose = (all, limp = 0, cut = 0, G = H.clock(all), thin = 0) => {   // (thin: how much it lacks light: then it opens and lies flat)
    let shown = 0;
    for (const o of rosettes) for (const i of o.leaves) {
      const l = leaflets[i], u = H.units[l.unit], whole = u.lost ? u.frozen : G[Math.min(o.began, G.length - 1)], g = (whole - o.born) / (1 - o.born), again = u.since > o.began ? jarRise(0, 0.5, jarOwn(u, G)) : 1;
      const count = 6 + (o.n - 6) * Math.pow(Math.max(0, g), 0.85), rank = count - l.i, size = 0.42 + 0.58 * jarRise(0, 0.95, g), f = Math.min(1, rank / o.keep), old = 1 - jarRise(o.keep, o.keep + 3, rank);   // (rank: how many came after it)
      if (g <= 0 || rank <= 0 || old <= 0 || again <= 0 || l.turn < cut) { jarNoLeaf(m, i); continue; }
      const open = Math.min(1, rank / 2.5), [p0, p1, bow] = P.pitch, pitch = Math.max(0.02, p0 + (p1 - p0) * Math.pow(f, bow) + l.dip - limp * (as === 1 ? 0.20 : 0.12) * f - 0.45 * thin * (1 - f) * f), L = o.L * size * l.L * (P.inner + (1 - P.inner) * jarRise(0, 0.42, f)) * (0.35 + 0.65 * open) * old * again;
      const c = Math.cos(l.a), s = Math.sin(l.a), r = o.L / P.long[1] * size * (P.foot[0] + (P.foot[1] - P.foot[0]) * f), p = [o.at[0] + r * c, o.at[1] + (P.high * (1 - f) + 0.006) * size * o.L / P.long[1], o.at[2] + r * s], cp = Math.cos(pitch), sp = Math.sin(pitch);
      const x = jarClear(o.S, p, unit([c * cp + o.lean[0] * sp, sp, s * cp + o.lean[1] * sp]), L, 0.010); jarPutLeaf(m, i, p, x, [-c * sp, cp + 1e-3, -s * sp], L, L * l.wide * (1 - 0.10 * limp), 1 - jarRise(0.02, 0.55, f)); shown++;
    }
    return shown;
  };
  m.area = P.area;
  return m;
}
