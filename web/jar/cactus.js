// The open bowl's pincushion cactus (Mammillaria): globes set with small knobs (tubercles), each with a star of spines at its tip. Only numbers (web/jar/grow.js tells what a
// model is); one "leaf" of this model is a knob with its spines. New knobs come at the top, each the golden angle on from the last: that is what makes the spirals; the older ones move down the sides.
//   domes: [{at: its middle, on the soil, r: its radius when full grown, flat: its height by its radius, kind: its spines, id, since}]. Nothing breaks off it; it can only roll over, as a whole
function makeJarCactus(Rng, seed, shape, domes, past = JAR_NO_PAST) {
  const H = jarHistory(Rng, seed, shape, past, 5), main = jarRandom(Rng, seed, 0x41f7c9 ^ H.salt), { unit, cross } = jarV, knobs = [], NEAR = 0.0235;   // NEAR: how far apart the knobs are
  domes.forEach((D, k) => {
    const { rnd, ran } = D.since ? H.chance(D.since, D.id) : main, began = D.since || 0, near = NEAR * (D.kind === 1 ? 0.86 : 1) * ran(0.94, 1.08), turn = rnd() * 6.28; D.stand = H.stand(D.id ?? k, D.at[0], D.at[2], began, began, jarDomeGap(D), 0.012); const me = H.unit(D.id ?? k, D.stand, began, 0);
    D.most = Math.round(6.28 * D.r * D.r * (0.35 + 0.65 * D.flat) / (near * near * 0.92)); D.first = Math.round(D.most * 0.9); D.near = near;   // (how many there is room for; and how many have come and gone at its foot meanwhile)
    for (let i = 0; i < D.most + D.first; i++) knobs.push({ k, i, unit: me, a: turn + i * 2.39996323, L: near * ran(1.20, 1.38), spin: rnd() * 6.28, turn: Math.min(0.985, 0.35 * rnd() + 0.63 * i / (D.most + D.first)), seed: rnd(), tone: Math.min(1, Math.max(0, 0.4 + ran(-0.25, 0.25))), kind: D.kind });
  });
  const m = H.of(makeJarLeaves(knobs)); m.domes = domes; m.size = domes.map(() => 0);
  m.pose = (all, limp = 0, cut = 0, G = H.clock(all)) => {
    let shown = 0; const now = domes.map((D, k) => { const g = Math.min(1, G[Math.min(D.since || 0, G.length - 1)] / 0.97), r = D.r * (0.40 + 0.60 * Math.pow(g, 0.7)) * (1 - 0.09 * limp); m.size[k] = g > 0 ? r : 0; const room = D.most * (r / D.r) ** 2; return { r, room, count: room + D.first * g }; });
    for (let i = 0; i < knobs.length; i++) {
      const t = knobs[i], D = domes[t.k], { r, room, count } = now[t.k], rank = count - t.i, y = 1 - 1.03 * rank / room; if (rank <= 0 || y < -0.03 || !(m.size[t.k] > 0) || t.turn < cut) { if (m.there[i] || m.matrix[16 * i + 15] !== 1) jarNoLeaf(m, i); continue; }
      const q = Math.sqrt(Math.max(0, 1 - y * y)), c = Math.cos(t.a), s = Math.sin(t.a), open = Math.min(1, 0.45 + rank / 9), way = unit([q * c, y / D.flat, q * s]), side = unit(cross(way, Math.abs(way[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v = cross(way, side), sink = 1 - 0.10 * Math.exp(-rank / 6);   // (its top is a little sunk)
      const up = [0, 1, 2].map(j => side[j] * Math.cos(t.spin) + v[j] * Math.sin(t.spin)), S = H.soil(D.since || 0); let p = [D.at[0] + q * c * r * sink, D.at[1] + y * r * D.flat * sink, D.at[2] + q * s * r * sink]; p = jarInside(S, p, 0.030); p[1] = Math.max(p[1], S.soil(p[0], p[2]) - 0.004);
      jarPutLeaf(m, i, p, way, up, t.L * open, t.L * open * (1 - 0.06 * limp), Math.max(0, 1 - rank / 14)); shown++;
    }
    return shown;
  };
  m.area = 0.30;
  return m;
}
