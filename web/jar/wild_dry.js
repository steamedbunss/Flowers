// What goes on growing in the open bowl and the many-sided vessel if nobody trims them: only numbers (web/jar/grow.js tells what a model is; the damp jar's: web/jar/wild.js). The string of
// pearls comes over the rim farther and farther round, down to the table, and trails over that; stonecrop piles up and creeps over the rim, too. Each string and each runner has its years, then it dries up from its foot
// on, and another grows somewhere else. A string gets 90 cm long, in one to two years; stonecrop fills half a meter in two to five. How long either lives was not to be found: that is an estimate.
// Time is counted in years of good growing (care.wild, web/jar/care.js).
const JAR_WILD_DRY = { STRINGS: 0.42, PEARLS: 112, POINTS: 110, RATE: 2.3, LONGEST: 3.4, TABLE: 1.28, RUNNERS: 0.58, SHOOTS: 30, WAY: 34, CREEPS: 0.40, HILL: 0.13 };
// STRINGS, RUNNERS: how many for each of the damp jar's shoots (detail.shoots); PEARLS, SHOOTS: how many leaves one has at the most; POINTS, WAY: points of its stem; RATE, CREEPS: how far one gets in a year; TABLE: how far from the middle they lie on the table (the lamp and the scissors
// stand farther out); HILL: how much higher stonecrop piles up

// Which of its turns something is in that lives, dies and comes again: [turn, how old it is now, how long it lasts]. ends: how long the first one lives
const jarTurnOf = ({ born, life, ends }, years) => { const age = years - born, turn = age < ends ? 0 : 1 + Math.floor((age - ends) / life); return [turn, turn ? (age - ends) % life : age, turn ? life : ends]; };

// The strings. hangs(path, a, lots, ends): makeJarPearls' own: on over the rim and down; (in the many-sided one: the whole way, out of its open face); lean(p): which way pearls lean there; around: circles nothing creeps through, [x, z, radius]; middle: where on the rim they began
// Gives, as makeJarWildFig does: their leaves, their stems' lengths, and pose(m, from, tubes, tube, years, limp, cut)
function makeJarWildPearls(Rng, seed, shape, salt, { start, middle, kind, size, many, hangs, lean, around }) {
  const { PEARLS, POINTS, RATE, LONGEST, TABLE } = JAR_WILD_DRY, { add, cross, unit, mix } = jarV, main = jarRandom(Rng, seed, 0x71c4d5 ^ salt), STEP = 0.030, NEAR = 0.62, leaflets = [], half = Math.ceil(many / 2), gate = !!shape.FACES;
  function string(slot, turn) {
    const { rnd, ran } = jarRandom(Rng, seed, jarHash(0x51e7 ^ salt, slot, turn)), side = slot % 2 ? 1 : -1, off = ((slot >> 1) + rnd()) / half, a = gate ? 1.95 * side * off : middle + side * (0.10 + 2.0 * off), lots = { lie: ran(0.010, 0.040), off: ran(0.014, 0.060), wave: ran(0, 6.28) }; let path = [];
    if (!gate) {   // round along the glass, past what stands there, to where it goes over the rim
      const a0 = Math.atan2(start[2], start[0]), r0 = Math.hypot(start[0], start[2]) + ran(-0.06, 0.05), edge = shape.R - 0.024, legs = Math.max(4, Math.ceil((0.2 + 0.68 * Math.abs(a - a0)) / STEP)), bow = ran(-0.05, 0.02);
      for (let k = 0; k <= legs; k++) {
        const t = k / legs, b = a0 + (a - a0) * t, r = r0 + (edge - r0) * jarRise(0.1, 0.9, t) + bow * Math.sin(3.14159 * t); let x = r * Math.cos(b), z = r * Math.sin(b);
        for (const [cx, cz, cr] of around) { const d = Math.hypot(x - cx, z - cz); if (d < cr && d > 1e-4) { x = cx + (x - cx) * cr / d; z = cz + (z - cz) * cr / d; } } const d = Math.hypot(x, z); if (d > edge) { x *= edge / d; z *= edge / d; }
        path.push([x, shape.soil(x, z) + lots.lie + 0.008 * Math.sin(k * 1.3 + lots.wave) ** 2, z]);
      }
    }
    path = hangs(path, a, lots, 0.03, jarRandom(Rng, seed, jarHash(0x3d19 ^ salt, slot, turn))); const long = Math.min(LONGEST, ran(1.9, 3.5)), low = ran(0.009, 0.024), turns = rnd() < 0.5 ? 1 : -1;
    let [x, , z] = path[path.length - 1], b = Math.atan2(z, x) + ran(-0.6, 0.6), all = jarFar(path).pop(); path.push([x, 0.5 * (0.03 + low), z]);
    while (all < long) {   // over the table, out and then round the bowl
      b += ran(-0.30, 0.30); const r = Math.hypot(x, z), way = b - Math.atan2(z, x); if (r > TABLE - 0.24 && Math.cos(way) > 0) b += 0.5 * turns * jarRise(TABLE - 0.24, TABLE - 0.04, r); if (r < NEAR + 0.06 && Math.cos(way) < 0.1) b += Math.sin(way) > 0 ? -0.5 : 0.5;
      x += STEP * Math.cos(b); z += STEP * Math.sin(b); const d = Math.hypot(x, z), to = Math.min(TABLE, Math.max(NEAR, d)); x *= to / d; z *= to / d; path.push([x, low, z]); all += STEP;
    }
    const high = shape.RIM.top, way = path.filter((p, i) => i % 2 === 0 || i === path.length - 1 || (p[1] > high - 0.06 && p[1] < high + 0.36)).slice(0, POINTS), far = jarFar(way), whole = far[far.length - 1], leaves = []; let i = 1, q = Math.floor(rnd() * 9);
    for (let next = 0.02; next < whole && leaves.length < PEARLS; next += ran(0.0235, 0.0335) * size, q++) {
      while (i < way.length - 1 && far[i] < next) i++; const p = mix(way[i - 1], way[i], (next - far[i - 1]) / Math.max(1e-6, far[i] - far[i - 1])), u = unit(add(way[i], way[i - 1], -1)), n = p[1] < 0.05 ? [0, 1, 0] : lean(p), w = unit(cross(Math.abs(jarV.dot(n, u)) > 0.95 ? [n[1], n[2], n[0]] : n, u)), v = cross(u, w), c = q * 2.39996 + ran(-0.3, 0.3), t = next / whole;
      const x = unit(add(add(add(add([0, 0, 0], w, 0.95 * Math.cos(c)), v, 0.95 * Math.sin(c)), n, 0.72), u, 0.25)), back = jarV.dot(x, n), to = back < 0.12 ? unit(add(x, n, 0.12 - back)) : x;
      leaves.push({ p, x: to, up: unit(add(cross(to, u), n, 0.4)), L: size * ran(0.0265, 0.0345), wide: ran(0.94, 1.06), t, lot: rnd() });
    }
    return { turn, path: way, far, whole, leaves };
  }
  const strings = Array.from({ length: many }, (_, slot) => {
    for (let k = 0; k < PEARLS; k++) leaflets.push({ unit: 1 + slot, wild: slot, turn: Math.min(0.985, main.rnd()), seed: main.rnd(), tone: Math.min(1, 0.22 + 0.34 * k / PEARLS + main.ran(-0.08, 0.14)), kind });
    const life = main.ran(2.1, 3.3); return { ...string(slot, 0), born: 0.02 + 0.85 * (slot >> 1) / half + main.ran(0, 0.55), life, ends: life * main.ran(0.62, 1.5) };
  });
  return { leaflets, stems: strings.map(() => POINTS), units: strings.map((_, k) => 1 + k), pose(m, from, tubes, tube, years, limp, cut) {
    let shown = 0;
    strings.forEach((o, slot) => {
      const [turn, now, lasts] = jarTurnOf(o, years), first = from + slot * PEARLS; if (now > 0 && turn !== o.turn) Object.assign(o, string(slot, turn)); const long = Math.min(o.whole, now * RATE), ends = lasts - 0.22;
      for (let k = 0; k < PEARLS; k++) {
        const i = first + k, l = o.leaves[k], left = l ? long - l.t * o.whole : 0, dies = l ? ends - 0.70 * (1 - 0.75 * l.t - 0.25 * l.lot) : 0;   // (from its foot on, as old strings do)
        if (!l || now <= 0 || left <= 0 || now >= dies + 0.24 || m.leaflets[i].turn < cut) { if (m.there[i] || m.matrix[16 * i + 15] !== 1) jarNoLeaf(m, i); continue; }
        const open = 0.3 + 0.7 * jarRise(0, 0.05, left), rust = jarRise(dies, dies + 0.14, now); jarPutLeaf(m, i, l.p, l.x, l.up, l.L * open, l.L * l.wide * open * (1 - 0.30 * rust), rust > 0.02 ? -1 - rust : 1 - jarRise(0.02, 0.14, left)); shown++;
      }
      const way = now > 0 && now < ends + 0.18 && cut < 0.99 ? jarAlong(o.path, o.far, long) : []; tubes.lay(tube + slot, way.length > 1 ? way : [], () => 0.0019, i => [i / POINTS, i > way.length - 4 ? 0.8 : 0.1]);
    });
    return shown;
  } };
}

// Stonecrop: a second storey of shoots over its mat, on hills that wander (makeJarWildMat), and runners over the rim that hang down outside, their tips turned up.
//   leaflets: the mat's own (makeJarTears), which these are put behind; hard: circles it leaves out; many: shoots per square unit; runners: how many. Gives {stems, lead: for each stem the leaf that tells where it belongs, pose}: as above
function makeJarWildStone(Rng, seed, shape, salt, leaflets, { hard, many, big, kind, runners, since }) {
  const { SHOOTS, WAY, CREEPS, HILL } = JAR_WILD_DRY, { add, cross, unit, mix } = jarV, main = jarRandom(Rng, seed, 0x2e90bb ^ salt), base = leaflets.length, cell = 1 / Math.sqrt(0.85 * many), R = shape.R - 0.030, { out: OUT, top: TOP } = shape.RIM, gate = shape.FACES && shape.FACES.gate;
  const taken = (x, z) => hard.some(([tx, tz, tr]) => (x - tx) ** 2 + (z - tz) ** 2 < tr * tr), like = { h: 0, lost: 0, frozen: 0, piled: 0, left: 1, thread: null, kind, since };
  for (let ix = -Math.ceil(R / cell); ix <= R / cell; ix++) for (let iz = -Math.ceil(R / cell); iz <= R / cell; iz++) {
    const { rnd, ran } = main, x = (ix + rnd()) * cell, z = (iz + rnd()) * cell, lean = ran(0, 6.28), k = ran(0.08, 0.75), own = rnd(), v = rnd(), lot = rnd(), high = HILL * ran(0.55, 1.05); if (Math.hypot(x, z) > R || taken(x, z)) continue;
    const s = shape.soil(x, z), long = big * (0.052 + 0.034 * own), X = unit([k * Math.cos(lean), 1, k * Math.sin(lean)]), side = unit(cross(X, [Math.cos(6.3 * v), 0, Math.sin(6.3 * v)])), tip = [x + X[0] * long, s + high + X[1] * long, z + X[2] * long]; if (shape.past(...tip, 0.012) || shape.past(tip[0], s + X[1] * long, tip[2], 0.012) || shape.past(x, s + high, z, 0.012)) continue;
    leaflets.push({ ...like, p: [x, s - 0.004, z], X, Y: cross(side, X), Z: side, size: long, wide: ran(0.92, 1.10), high, lot, turn: Math.min(0.985, (own * 7.31 + v * 3.1) % 1), seed: own, tone: Math.min(1, Math.max(0, 0.30 + 0.45 * (v - 0.30))), id: 500000 + leaflets.length, c: [x, z], wild: -1 });
  }
  const second = leaflets.length;
  function runner(slot, turn) {
    const { rnd, ran } = jarRandom(Rng, seed, jarHash(0x66b3 ^ salt, slot, turn)), path = [], lie = ran(0.006, 0.030), wave = ran(0, 6.28), hang = ran(0.06, 0.40); let out;   // out: which way is outward where it goes over
    if (gate) {
      const by = 1.95 * ((slot + rnd()) / runners * 2 - 1), P = mix(gate[0], gate[by < 0 ? 2 : 1], 0.46 * Math.abs(by)), d = Math.hypot(P[0], P[2]), c = P[0] / d, s = P[2] / d, edge = shape.FACES.far(c, s, shape.soil(0.95 * P[0], 0.95 * P[2])) - 0.032, y0 = shape.soil(edge * c, edge * s) + lie; out = unit([0.4 * P[0], 0, 1]);
      for (let r = edge - ran(0.08, 0.16); r < edge; r += 0.024) path.push([r * c, shape.soil(r * c, r * s) + lie, r * s]); const foot = [edge * c, y0, edge * s], sill = add(add(P, [0, 0.020 + lie, 0]), out, -0.016), up = Math.max(1, Math.ceil(Math.hypot(sill[0] - foot[0], sill[1] - foot[1], sill[2] - foot[2]) / 0.024)); for (let k = 0; k <= up; k++) path.push(mix(foot, sill, k / up));
      const on = (far, y, aside = 0) => path.push([P[0] + out[0] * far + out[2] * aside, y, P[2] + out[2] * far - out[0] * aside]); on(0.012, P[1] + 0.026 + lie); on(0.034, P[1] + 0.012); for (let q = 0.012; q < hang; q += 0.024) on(0.040 + 0.4 * lie, P[1] - q, 0.03 * Math.sin(q * 9 + wave));
    } else {
      let a = 6.28318 * (slot + rnd()) / runners; for (let k = 0; k < 12 && taken((shape.R - 0.08) * Math.cos(a), (shape.R - 0.08) * Math.sin(a)); k++) a += 0.12; const c = Math.cos(a), s = Math.sin(a), edge = shape.R - 0.030, on = (r, y, by = 0) => path.push([r * Math.cos(a + by), y, r * Math.sin(a + by)]); out = [c, 0, s];
      for (let r = edge - ran(0.08, 0.16); r < edge; r += 0.024) on(r, shape.soil(r * c, r * s) + lie); const y0 = shape.soil(edge * c, edge * s) + lie, up = Math.max(1, Math.ceil((TOP - y0) / 0.024)); for (let k = 0; k <= up; k++) on(edge + (shape.MOUTH - 0.012 - edge) * k / up, y0 + (TOP + 0.012 - y0) * k / up);
      on(0.5 * (shape.MOUTH + OUT), TOP + 0.022 + lie); on(OUT + 0.014, TOP + 0.010); for (let q = 0.012; q < hang; q += 0.024) on(OUT + 0.020 + 0.4 * lie, TOP - q, 0.035 * Math.sin(q * 9 + wave));
    }
    const way = path.slice(0, WAY), far = jarFar(way), whole = far[far.length - 1], leaves = []; let i = 1, q = Math.floor(rnd() * 9);
    for (let next = 0.012; next < whole + 0.012 && leaves.length < SHOOTS; next += big * ran(0.019, 0.029), q++) {
      while (i < way.length - 1 && far[i] < next) i++; const f = Math.min(1, (next - far[i - 1]) / Math.max(1e-6, far[i] - far[i - 1])), p = mix(way[i - 1], way[i], f), over = jarRise(-0.030, 0.022, gate ? shape.FACES.over(p[0], p[1], p[2], 0) : Math.hypot(p[0], p[2]) - shape.MOUTH + 0.010), aside = [out[2], 0, -out[0]], t = next / whole, tip = jarRise(0.80, 1.0, t);
      let X = unit(add(add([(over - 0.42) * out[0], 1.05 - 0.45 * over, (over - 0.42) * out[2]], aside, 0.85 * Math.sin(q * 2.4) + ran(-0.2, 0.2)), [0, 1, 0], ran(-0.25, 0.15))); const long = big * ran(0.044, 0.070) * (1 - 0.30 * tip); if (over < 0.5 && p[1] < TOP - 0.02) X = jarClear(shape, p, X, long, 0.012);
      const side = unit(cross(X, [Math.cos(q * 1.7), 0.2, Math.sin(q * 1.7)])); leaves.push({ p, X, Y: cross(side, X), Z: side, size: long, wide: ran(0.92, 1.10), t, lot: rnd() });
    }
    return { turn, path: way, far, whole, leaves };
  }
  const all = Array.from({ length: runners }, (_, slot) => {
    const o = runner(slot, 0), c = [o.path[0][0], o.path[0][2]], life = main.ran(3.4, 5.2); for (let k = 0; k < SHOOTS; k++) leaflets.push({ ...like, p: o.path[0], X: [0, 1, 0], Y: [0, 0, 1], Z: [1, 0, 0], size: 0.05, wide: 1, turn: Math.min(0.985, main.rnd()), seed: main.rnd(), tone: Math.min(1, 0.25 + 0.35 * k / SHOOTS + main.ran(-0.1, 0.15)), id: 700000 + slot, c, hangs: true, wild: slot });
    return { ...o, born: 0.10 + main.ran(0, 1.3), life, ends: life * main.ran(0.62, 1.5) };
  });
  function put(m, i, l, p, L, W, fresh) {
    const M = m.matrix, j = 16 * i; for (let c = 0; c < 3; c++) { M[j + c] = l.X[c] * L; M[j + 4 + c] = l.Y[c] * W; M[j + 8 + c] = l.Z[c] * L; M[j + 12 + c] = p[c]; m.at[3 * i + c] = p[c] + l.X[c] * L * 0.5; } M[j + 3] = M[j + 7] = M[j + 11] = 0; M[j + 15] = 1; m.there[i] = 1; m.fresh[i] = fresh;
  }
  return { base, stems: all.map(() => WAY), lead: all.map((_, slot) => second + slot * SHOOTS), pose(m, mat, tubes, tube, years, limp, cut) {   // mat: how the mat lies now (makeJarWildMat), or null: nothing has outgrown its place yet
    let shown = 0; const fold = 1 - 0.40 * limp, sink = 1 - 0.30 * limp;
    for (let i = base; i < second; i++) {
      const l = m.leaflets[i], open = jarRise(1.3 * l.lot, 1.3 * l.lot + 0.45, years), more = mat && open > 0 && l.turn >= cut ? mat(i, l.seed, 2) : null; if (!more) { if (m.there[i] || m.matrix[16 * i + 15] !== 1) jarNoLeaf(m, i); continue; }
      const L = l.size * (0.25 + 0.75 * open) * more[1]; put(m, i, l, [l.p[0], l.p[1] + l.high * Math.max(0, more[0] - 1) * sink, l.p[2]], L, L * l.wide * fold, more[2] || 1 - jarRise(0.3, 1, open)); shown++;
    }
    all.forEach((o, slot) => {
      const [turn, now, lasts] = jarTurnOf(o, years), first = second + slot * SHOOTS; if (now > 0 && turn !== o.turn) Object.assign(o, runner(slot, turn)); const long = Math.min(o.whole, now * CREEPS), ends = lasts - 0.25;
      for (let k = 0; k < SHOOTS; k++) {
        const i = first + k, l = o.leaves[k], left = l ? long - l.t * o.whole : 0, dies = l ? ends - 0.6 * (1 - 0.6 * l.t - 0.4 * l.lot) : 0; if (!l || now <= 0 || left <= 0 || now >= dies + 0.24 || m.leaflets[i].turn < cut) { if (m.there[i] || m.matrix[16 * i + 15] !== 1) jarNoLeaf(m, i); continue; }
        const open = 0.25 + 0.75 * jarRise(0, 0.06, left), rust = jarRise(dies, dies + 0.16, now), L = l.size * open; put(m, i, l, l.p, L, L * l.wide * fold * (1 - 0.25 * rust), rust > 0.02 ? -1 - rust : 1 - jarRise(0.02, 0.10, left)); shown++;
      }
      const way = now > 0 && now < ends + 0.2 && cut < 0.99 ? jarAlong(o.path, o.far, long) : []; tubes.lay(tube + slot, way.length > 1 ? way : [], () => 0.0030, i => [i / WAY, 0]);
    });
    return shown;
  } };
}