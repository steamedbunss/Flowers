// The Jar's baby's tears (Soleirolia soleirolii), leaf by leaf: only numbers (web/jar/grow.js tells what a model is). A
// mat of thin creeping stems with thousands of nearly round leaves, 2 to 6 mm across. It spreads from where it was
// planted over whatever soil is left, in bays and tongues, and is thickest where it began.
//   from: the places it was planted, [x, z]; reach: how far it gets; taken: circles it leaves out, [x, z, radius], takenNow: the same where those plants stand now;
//   ground(x, z): how high the soil is, or the moss on it; many: leaves per square unit and layer; big: 1, or more for fewer, larger leaves;
//   late: pieces of it that may have taken root, [{at, since}]; past: what shaking the jar did (web/jar/grow.js)
// hard: what it doesn't grow over even then, circles again
// shoots: true: it is the open bowl's stonecrop (Sedum dasyphyllum) instead, which spreads in the same way: each "leaf" is then a whole short shoot of plump leaves, standing upright
// Where the mat was torn or pushed aside, it grows in again from its edges, and from its pieces.
// beyond: not the plant but what outgrows its place: a thick mat over its neighbours' feet and the moss.
// runners: (of that, and only for stonecrop) how many runners there is room for that creep over the rim if nobody trims it (web/jar/wild_dry.js)
const jarCovered = (parts, G) => { let sum = 0; for (const [at, since, share] of parts) sum += share * jarRise(at, at + 0.18, G[Math.min(since, G.length - 1)]); return Math.min(1, sum); };   // how much of a place is covered, by the clocks G
const makeJarTears = (...how) => jarAtOnce(growJarTears(...how));
function* growJarTears(Rng, seed, shape, { from, reach, taken, takenNow = taken, ground, many, big, kind, late = [], shoots = false, hard = [], runners = 0 }, beyond = false, past = JAR_NO_PAST) {
  const H = jarHistory(Rng, seed, shape, past, 3), main = jarRandom(Rng, seed, (beyond ? 0x77d2a1 : 0x19e4c5) ^ H.salt), { ran } = main, { unit } = jarV, leaflets = [], threads = [], cell = 1 / Math.sqrt(many), R = shape.R - 0.022;
  const w = Array.from({ length: 6 }, (_, i) => [ran(3, 7) * (i < 3 ? 1 : 2.4), ran(0, 6.28), ran(0, 6.28)]);
  const bays = (x, z) => w.reduce((s, [k, a, b], i) => s + (i < 3 ? 0.16 : 0.07) * Math.sin(k * (x * Math.cos(a) + z * Math.sin(a)) + b), 0);   // -0.7..0.7: where it lags behind, and where it runs ahead
  const layers = shoots ? 1 : 2, far = beyond ? 1.0 : reach, wide = Math.ceil(R / cell), deep = shape.BOX ? shape.RZ - 0.022 : R, isTaken = (all, x, z) => all.some(([tx, tz, tr]) => (x - tx) ** 2 + (z - tz) ** 2 < tr * tr);
  // A leaf for each layer of each square: its lots (all drawn first, so that one leaf left out changes no other), then where it is and when it comes. aheadOf(x, z): 0 where
  // it is thickest .. 1 at its edge, or more; since: after which event it begins; S: the jar with the soil it began on
  function* spread({ rnd, ran }, aheadOf, all, since, S, first) {
    let id = first; const out = [];
    for (let ix = -wide; ix <= R / cell; ix++) { if ((ix & 7) === 0) yield; for (let iz = -Math.ceil(deep / cell); iz <= deep / cell; iz++) for (let q = 0; q < layers; q++) {
      const x = (ix + rnd()) * cell, z = (iz + rnd()) * cell, r = Math.hypot(x, z), lift = Math.pow(rnd(), 0.55), lean = ran(0, 6.28), k = ran(0.05, 0.55), u = rnd(), v = rnd(), own = rnd(); id++;
      if ((shape.BOX ? Math.abs(x) > R || Math.abs(z) > deep : r > (shape.FACES ? Math.min(R, shape.inner(shape.soil(x, z)) - 0.036) : R)) || ((!beyond || shoots) && isTaken(beyond ? hard : all, x, z))) continue;
      const ahead = aheadOf(x, z); if (ahead > 1 || (q > 0 && u < ahead * (beyond ? 0.2 : 0.55))) continue;   // (thinner toward its edge)
      const s = beyond ? ground(x, z) : S.soil(x, z), thick = 1 - Math.min(1, Math.max(0, ahead));
      const hill = beyond ? 0.030 + 0.085 * Math.sqrt(thick) * (0.75 + 0.6 * bays(z * 1.7, x * 1.7)) : 0.010 + 0.058 * Math.pow(thick, 0.7) * (0.7 + 0.9 * bays(z * 2.1, x * 2.1)), h = Math.max(0.006, hill) * lift;
      const born = Math.min(0.84, Math.max(0, beyond ? 0.02 + 0.78 * Math.max(0, ahead) : 0.02 + 0.80 * Math.max(0, ahead) + 0.04 * (v - 0.5))), size = big * (beyond ? 1.15 : 1) * (0.0155 + 0.0085 * own) * (1 - 0.22 * Math.max(0, ahead));
      const up = unit([k * Math.cos(lean), 1, k * Math.sin(lean)]), y0 = 0.35 * (u - 0.4), xx = unit([Math.cos(lean + 1.9 + v), y0, Math.sin(lean + 1.9 + v)]);
      const d = up[0] * xx[0] + up[1] * xx[1] + up[2] * xx[2], Z = unit([up[0] - d * xx[0], up[1] - d * xx[1], up[2] - d * xx[2]]), Y = jarV.cross(Z, xx);
      const p = [x - xx[0] * size * 0.5, s, z - xx[2] * size * 0.5];
      if (shape.past(p[0] + xx[0] * size, s + h, p[2] + xx[2] * size, 0.006) || shape.past(p[0], s + h, p[2], 0.006)) continue;
      if (shoots) {
        const long = big * (beyond ? 1.12 : 1) * (0.046 + 0.030 * own + 0.022 * thick * (0.7 + 0.9 * bays(z * 2.1, x * 2.1))), up_ = unit([1.4 * k * Math.cos(lean), 1, 1.4 * k * Math.sin(lean)]), side = unit(jarV.cross(up_, [Math.cos(6.3 * v), 0, Math.sin(6.3 * v)])), foot = beyond ? S.soil(x, z) : s; if (Math.hypot(x + up_[0] * long, z + up_[2] * long) > shape.inner(foot + long) - 0.016 || r > R - 0.004) continue;
        const l = { p: [x, foot - 0.005, z], h: 0, X: up_, Y: jarV.cross(side, up_), Z: side, size: long, wide: ran(0.92, 1.10), born, turn: Math.min(0.985, (own * 7.31 + v * 3.1) % 1), seed: own, tone: Math.min(1, Math.max(0, 0.15 + 0.45 * (1 - thick) + 0.40 * (v - 0.35))), kind, id, c: [x, z], since, lost: 0, frozen: 0, piled: 0, left: 1, thread: null }; out.push(l);
        if (!beyond && ahead > 0.5 && v < 0.5) l.thread = { a: [x + 0.05 * Math.cos(lean), S.soil(x + 0.05 * Math.cos(lean), z + 0.05 * Math.sin(lean)) + 0.003, z + 0.05 * Math.sin(lean)], b: [x + 0.02 * Math.cos(lean), s + 0.004, z + 0.02 * Math.sin(lean)], c: [x, s + 0.002, z] }; continue;
      }
      const l = { p, h, X: xx, Y, Z, size, wide: ran(0.94, 1.12), born, turn: Math.min(0.985, (own * 7.31 + v * 3.1) % 1), seed: own, tone: Math.min(1, Math.max(0, 0.10 + 0.55 * lift * lift + 0.30 * (v - 0.35))), kind, id, c: [x, z], since, lost: 0, frozen: 0, piled: 0, left: 1, thread: null, most: beyond ? [2.1, 1.75, 1.4].find(k => !shape.past(p[0] + xx[0] * size, s + k * h, p[2] + xx[2] * size, 0.008) && !shape.past(p[0], s + k * h, p[2], 0.008)) || 1 : 1 }; out.push(l);   // (most: how many times higher it could be: web/jar/wild.js)
      if (!beyond && (ahead > 0.55 ? v < 0.10 : v < 0.02)) l.thread = { a: [x + 0.03 * Math.cos(lean), S.soil(x + 0.03 * Math.cos(lean), z + 0.03 * Math.sin(lean)) + 0.002, z + 0.03 * Math.sin(lean)], b: [x, s + h * 0.55 + 0.002, z], c: [p[0], s + h, p[2]] };
    } }
    return out;
  }
  let mat = yield* spread(main, (x, z) => Math.min(...from.map(([fx, fz]) => Math.hypot(x - fx, z - fz))) / far + bays(x, z) * (beyond ? 0.35 : 0.8), beyond ? [] : taken, beyond ? H.events.length : 0, H.soil(0), 0); const lying = [];
  // What each shaking did to it: patches torn off, the rest pushed along; then what grows in from the edges
  const G = 40, at = (x, z) => { const i = Math.floor((x / shape.R + 1) * G / 2), j = Math.floor((z / shape.R + 1) * G / 2); return i < 0 || j < 0 || i >= G || j >= G ? -1 : j * G + i; };
  if (!beyond) for (let k = 1; k <= H.events.length; k++) {
    const salt = k > 1 ? H.events[k - 2].salt : 0, lost = H.events[k - 1].lost[3], then = jarClocks(H.events.slice(0, k - 1), 3, H.events[k - 1].was[3]), stays = [], dense = new Float32Array(G * G), shut = new Uint8Array(G * G);
    for (const l of mat) {
      if (lost > 0 && jarPatch(salt, l.c[0], l.c[1], l.id) < lost) { if (k >= H.last && then[l.since] > l.born) lying.push({ ...l, lost: k, frozen: then[l.since] }); continue; }   // (if it was there yet)
      const [x, z, up] = jarPushed(shape, H.events, k - 1, l.p[0], l.p[2], l.c), dx = x - l.p[0], dz = z - l.p[2];
      if (dx || dz || up || lost) {
        const [h, piled, left] = jarPiled([l.h, l.piled, l.left], up, lost), f = shoots ? 1 : h / Math.max(1e-6, l.h), more = shoots ? h - l.h : 0, y = l.p[1]; l.p = [x, y, z]; l.h = h; l.piled = piled; l.left = left;
        if (l.thread) for (const q of ['a', 'b', 'c']) l.thread[q] = [l.thread[q][0] + dx, q === 'a' ? l.thread[q][1] : y + (l.thread[q][1] - y) * f + more, l.thread[q][2] + dz];
      }
      stays.push(l); const c = at(x, z); if (c >= 0) dense[c]++;
    }
    mat = stays; if (!(lost > 0) && Math.hypot(H.events[k - 1].go[0][3], H.events[k - 1].go[1][3]) < 0.05) continue;   // (it hardly moved)
    const full = 0.5 * many * (2 * shape.R / G) ** 2, edge = []; for (let c = 0; c < G * G; c++) if (dense[c] > full) { shut[c] = 1; edge.push([((c % G) + 0.5) / G * 2 * shape.R - shape.R, (Math.floor(c / G) + 0.5) / G * 2 * shape.R - shape.R]); }
    for (const o of late) if (o.since === k) edge.push([o.at[0], o.at[2]]);
    const near = new Float32Array(G * G).fill(9); for (let c = 0; c < G * G; c++) if (!shut[c]) { const x = ((c % G) + 0.5) / G * 2 * shape.R - shape.R, z = (Math.floor(c / G) + 0.5) / G * 2 * shape.R - shape.R; if (Math.hypot(x, z) < shape.R + 0.03) for (const [a, b] of edge) { const d = (x - a) ** 2 + (z - b) ** 2; if (d < near[c]) near[c] = d; } }
    yield; mat = mat.concat(yield* spread(H.chance(k, 7), (x, z) => { const c = at(x, z); return c < 0 || shut[c] ? 9 : Math.sqrt(near[c]) / 0.26 + 0.25 + bays(x, z) * 0.8; }, takenNow, k, H.soil(k), 100000 * k));
  }
  if (H.events.length && !beyond) for (const l of mat) { const y = shape.soil(l.p[0], l.p[2]), dy = y - l.p[1]; l.p = [l.p[0], y, l.p[2]]; if (l.thread) { for (const q of ['b', 'c']) l.thread[q][1] += dy; l.thread.a[1] = shape.soil(l.thread.a[0], l.thread.a[2]) + 0.002; } }   // (it lies on the soil as it is now)
  yield; for (const l of [...mat, ...lying]) { if (l.thread) threads.push({ ...l.thread, born: l.born, leaf: leaflets.length }); leaflets.push(l); }
  const wide_ = beyond && shoots && runners ? makeJarWildStone(Rng, seed, shape, jarTornSalt(past, 3), leaflets, { hard, many, big, kind, runners, since: H.events.length }) : null, base = wide_ ? wide_.base : leaflets.length;

  yield; const tubes = makeJarTubes([...threads.map(() => 3), ...(wide_ ? wide_.stems : [])], 3), m = Object.assign(H.of(makeJarLeaves(leaflets, tubes.mesh)), { mat: 'soil', units: leaflets, tubeUnit: threads.map(o => o.leaf).concat(wide_ ? wide_.lead : []) }); let laid = null, hills = null; if (beyond) m.clock = g => [g];
  m.pose = (all, limp = 0, cut = 0, G = m.clock(all), thin = 0) => {
    let shown = 0; const M = m.matrix, wild = beyond && (!shoots || wide_) && all > 1 ? (hills = hills || makeJarWildMat(Rng, seed, jarTornSalt(past, 3), leaflets))(all - 1, thin) : null, sink = 1 - 0.62 * limp, fold = 1 - 0.40 * limp;
    for (let i = 0; i < base; i++) {
      const l = leaflets[i], g = jarOwn(l, G), open = jarRise(l.born, l.born + 0.13, g);
      if (open <= 0 || l.turn < cut) { if (m.there[i] || M[16 * i + 15] !== 1) jarNoLeaf(m, i); continue; }
      const more = wild ? wild(i, l.seed, l.most ?? 1) : null; if (wild && !more) { if (m.there[i]) jarNoLeaf(m, i); continue; }
      const L = l.size * (0.2 + 0.8 * open) * (more ? more[1] : 1), W = L * l.wide * fold, j = 16 * i, h = l.h * (0.3 + 0.7 * open) * sink * (more ? more[0] : 1) + 0.004;
      for (let c = 0; c < 3; c++) { M[j + c] = l.X[c] * L; M[j + 4 + c] = l.Y[c] * W; M[j + 8 + c] = l.Z[c] * L; M[j + 12 + c] = l.p[c]; }
      M[j + 13] += h; M[j + 15] = 1;
      m.at[3 * i] = l.p[0] + l.X[0] * L * 0.5; m.at[3 * i + 1] = l.p[1] + h + (shoots ? l.X[1] * L * 0.5 : 0); m.at[3 * i + 2] = l.p[2] + l.X[2] * L * 0.5;
      m.there[i] = 1; m.fresh[i] = more && more[2] ? more[2] : 1 - jarRise(l.born + 0.05, l.born + 0.28, g); shown++;
    }
    if (laid === null || Math.abs(limp - laid[1]) > 0.05 || G.some((g, k) => !(Math.abs(g - laid[0][k]) <= 0.01))) {
      laid = [G.slice(), limp];
      threads.forEach((o, k) => { const open = jarRise(o.born, o.born + 0.08, jarOwn(leaflets[o.leaf], G)); tubes.lay(k, open > 0 ? [o.a, jarV.mix(o.a, o.b, open), jarV.mix(o.a, [o.c[0], o.a[1] + (o.c[1] - o.a[1]) * sink, o.c[2]], open)] : [], () => shoots ? 0.0020 : 0.0011, i => [i / 2, 0]); });
    }
    if (wide_) shown += wide_.pose(m, wild, tubes, threads.length, Math.max(0, all - 1), limp, cut);
    return shown;
  };
  // What covers a place on the soil: [[when, since which event, how much of it], ...] (jarCovered)
  if (!H.events.length || beyond) m.cover = (x, z) => {
    if (!beyond && isTaken(taken, x, z)) return [];
    const ahead = Math.min(...from.map(([fx, fz]) => Math.hypot(x - fx, z - fz))) / far + bays(x, z) * (beyond ? 0.35 : 0.8); return ahead > 0.94 ? [] : [[0.05 + 0.80 * Math.max(0, ahead), 0, 1]];
  };
  else {   // (by its leaves: for each square, those of which age are most, and when they come)
    const n = Array.from({ length: G * G }, () => new Map()), full = 0.35 * many * (2 * shape.R / G) ** 2; for (const l of mat) { const c = at(l.p[0], l.p[2]); if (c < 0) continue; const o = n[c].get(l.since) || [0, 0]; o[0]++; o[1] += l.born; n[c].set(l.since, o); }
    m.cover = (x, z) => { const c = at(x, z); return c < 0 ? [] : Array.from(n[c], ([since, [many_, born]]) => [born / many_ + 0.03, since, Math.min(1, many_ / full)]); };
  }
  m.area = shoots ? 0.30 : 0.74;
  return m;
}
