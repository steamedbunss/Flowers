// The Jar's creeping fig (Ficus pumila, in its young form), leaf by leaf: only numbers (web/jar/grow.js tells what a model
// is). Runners cross the soil to the glass, hold on to it with small roots and climb, and branch as they go. The
// leaves, under 2.5 cm long and lopsided at their base, sit left and right in turn, flat against what they climb. A
// runner grows only at its tip, so its leaves come one after the other, small and light at first.
//   start: where it was planted; middle: the angle on the glass it makes for; late: pieces of it that may have taken root, [{at, id, since}]; past: what shaking the jar did (web/jar/grow.js)
// wild: what outgrows its place goes on until the jar is full, with so many more shoots at the most (web/jar/wild.js)
// Gives two models: the plant, and what outgrows its place. A branch that was torn off the glass is replaced by one that climbs somewhere else; one whose top was cut off grows on from there.
function makeJarFig(Rng, seed, shape, { start, middle, kind, late = [] }, past = JAR_NO_PAST, wild = 0) {
  const H = jarHistory(Rng, seed, shape, past, 4), lots = jarRandom(Rng, seed, 0x2f61b9 ^ H.salt), { ran, rnd } = lots, { add, cross, unit, mix } = jarV, grown = ran(0.88, 1.12);
  const wall = (a, y, off = 0.026) => shape.wall(a, y, off), inward = shape.BOX ? A => { const [x, z] = shape.out(A[0], A[2], A[1]); return [-x, -z]; } : A => [-A[0], -A[2]], angle = A => shape.angle(A[0], A[2]);   // (which way is away from the glass; and where on it that is)
  const make = () => ({ runners: [], leaflets: [], feet: [] });

  const hung = (p, x, L, h) => h > 0 ? jarClear(shape, p, unit([x[0] * (1 - h), x[1] * (1 - h) - h, x[2] * (1 - h)]), L, 0.008) : x;   // where a leaf points once it hangs (h: 0..1)
  function offGlass(p, x, up, L) {  // its foot, moved in until its edges and its tip are clear of the glass, hanging or not
    if (shape.BOX) {
      for (let k = 0; k < 4; k++) {
        let mx = 0, mz = 0; const more = (m, v, most) => { const e = Math.abs(v) - most; return e > Math.abs(m) ? Math.sign(v) * e : m; };
        for (const h of [0, 0.44, 0.8]) { const u = hung(p, x, L, h), w = unit(cross(up, u)); for (const [a, b] of [[0, 0], [1, 0], [0.5, 0.42], [0.5, -0.42]]) { const q = add(add(p, u, a * L), w, b * L); mx = more(mx, q[0], shape.RX - 0.003); mz = more(mz, q[2], shape.deep(q[1]) - 0.003); } }
        if (!mx && !mz) break; p = [p[0] - mx, p[1], p[2] - mz];
      }
      return p;
    }
    for (let k = 0; k < 4; k++) {
      let most = -1;
      for (const h of [0, 0.44, 0.8]) { const u = hung(p, x, L, h), w = unit(cross(up, u)); for (const [a, b] of [[0, 0], [1, 0], [0.5, 0.42], [0.5, -0.42]]) { const q = add(add(p, u, a * L), w, b * L); most = Math.max(most, Math.hypot(q[0], q[2]) - shape.inner(q[1]) + 0.003); } }
      if (most <= 0) break;
      const r = Math.hypot(p[0], p[2]); p = [p[0] * (1 - most / r), p[1], p[2] * (1 - most / r)];
    }
    return p;
  }
  function runner(into, path, from, to, { rnd, ran }, shape) {  // from, to: when its first and its last leaf come; then its lots, and the jar with the soil it began on
    const far = jarFar(path), whole = far[far.length - 1]; if (whole < 0.05) return;
    into.runners.push({ path, far, whole, from, to });
    let s = rnd() < 0.5 ? 1 : -1, i = 1;
    for (let next = 0.02; next < whole; next += ran(0.0155, 0.0235) * grown) {
      while (i < path.length - 1 && far[i] < next) i++;
      const t = next / whole, A = mix(path[i - 1], path[i], (next - far[i - 1]) / Math.max(1e-6, far[i] - far[i - 1])), u = unit(add(path[i], path[i - 1], -1)), flat = A[1] < shape.soil(A[0], A[2]) + 0.045;
      const facing = flat ? [ran(-0.2, 0.2), 1, ran(-0.2, 0.2)] : unit([inward(A)[0] + ran(-0.12, 0.12), ran(0.05, 0.40) - (shape.EAVES && A[1] > shape.EAVES ? 0.9 : 0), inward(A)[1] + ran(-0.12, 0.12)]), w = unit(cross(facing, u)), long = grown * ran(0.042, 0.068) * (1 - 0.35 * t * t * t);
      const x = jarClear(shape, A, unit(add(add(add([0, 0, 0], u, ran(0.42, 0.80)), w, s), facing, ran(0.12, 0.30))), long, 0.010), born = Math.min(0.84, from + (to - from) * t);
      into.leaflets.push({ p: offGlass(add(A, facing, 0.004), x, facing, long), x, up: facing, L: long, wide: ran(0.92, 1.08), s, born, flat, turn: Math.min(0.985, rnd()), seed: rnd(), tone: Math.min(1, Math.max(0, 0.18 + 0.20 * t + ran(-0.14, 0.16))), kind });
      if (!flat && rnd() < 0.55) for (let k = 0; k < 2; k++) { const y = A[1] + ran(-0.010, 0.004), a = angle(A) + ran(-0.012, 0.012); into.feet.push({ path: [A, mix(A, wall(a, y, 0.002), 0.6), wall(a + ran(-0.006, 0.006), y - 0.004, 0.0015)], born }); }
      s = -s;
    }
  }
  function climb(a, y, top, lean, wander, { ran }) {  // a wandering way up the glass; gives its points, and the angle and height of each
    const path = [], at = [];
    while (y < top) { path.push(wall(a, y)); at.push([a, y]); lean = 0.80 * lean + ran(-wander, wander); y += 0.030 * Math.cos(Math.min(1.2, Math.abs(lean))); a += 0.030 * lean / shape.ARC; }
    return { path, at };
  }
  const main = make(), more = make(), tops = [], many = Math.round(ran(5, 9)), spread = ran(0.20, 0.34);
  // One branch, from start to the glass at angle a and up it, with its side runners
  const branch = (lots, f, start, a, shape) => {
    const into = make(), { rnd, ran, pick } = lots, top = ran(shape.CLIMB - (shape.BOX ? 0.6 * (shape.CLIMB - 0.5) : 0.64), shape.CLIMB) * (rnd() < 0.2 ? 0.85 : 1), from = 0.02 + 0.22 * f / many + ran(0, 0.05), foot = wall(a, 0.5), path = [];
    const legs = 9, side = ran(-0.10, 0.10), away = unit([-(foot[2] - start[2]), 0, foot[0] - start[0]]);
    for (let k = 0; k < legs; k++) { const p = add(mix(start, foot, k / legs), away, side * Math.sin(Math.PI * k / legs) + 0.014 * Math.sin(k * 1.9 + f)); p[1] = shape.soil(p[0], p[2]) + 0.008 + 0.007 * Math.sin(k * 2.3 + f) ** 2; path.push(jarInside(shape, p, 0.03)); }
    const low = shape.soil(foot[0], foot[2]) + 0.012, up = climb(a, low, Math.max(top, low + 0.16), ran(-0.5, 0.5), 0.34, lots), on = path.length; path.push(...up.path);
    const whole = path.length, to = Math.min(0.84, from + 0.62), when = k => from + (to - from) * k / whole;
    runner(into, path, from, to, lots, shape);
    for (let k = 4 + Math.floor(rnd() * 6), s = pick([-1, 1]); k < up.at.length - 3; k += 4 + Math.floor(rnd() * 6), s = -s) {   // side runners
      const [a0, y0] = up.at[k], long = Math.floor(ran(5, 15)), b = [up.path[k]]; let lean = s * ran(0.9, 1.5), a2 = a0, y2 = y0;
      for (let q = 0; q < long && y2 < shape.CLIMB + 0.02; q++) { a2 += 0.028 * Math.sin(lean) / shape.ARC; y2 += 0.028 * Math.cos(lean); lean = 0.93 * lean + ran(-0.22, 0.22); b.push(wall(a2, y2)); }
      runner(into, b, Math.min(0.72, when(on + k) + 0.05), Math.min(0.84, when(on + k) + 0.08 + 0.022 * long), lots, shape);
    }
    return Object.assign(into, { up, top: [...up.at[up.at.length - 1], when(whole)] });
  };
  const put = (b, unit) => { for (const k of ['runners', 'leaflets', 'feet']) for (const o of b[k]) { o.unit = unit; main[k].push(o); } };
  const stands = (own, id, began, start) => {   // own: how it began; what of it stands there now, and what lies about
    for (const [since, lost] of H.lives(id, began)) {
      let b = own, S = H.soil(since); if (since > began) { const R = H.chance(since, id), a = middle + R.ran(-1.7, 1.7); b = branch(R, id % 9, [start[0], S.soil(start[0], start[2]), start[2]], a, S); } put(b, H.unit(id, 0, since, lost)); if (lost) continue;
      for (let from = since, up = b.up.at, me = id;;) {   // (its top was cut off: it grows on from there, each time)
        const cut = H.events.findIndex((e, k) => k >= from && e.snip > 0); if (cut < 0) break;
        const high = jarSnipped(H.events[cut].snip), k = up.findIndex(([a, y]) => y - S.soil(shape.R * Math.cos(a), shape.R * Math.sin(a)) > high - 0.03), R = H.chance(cut + 1, id), on = make(); if (k < 0) break;
        const [a, y] = up[k], way = climb(a, y, Math.max(y + 0.2, R.ran(shape.CLIMB - 0.57, shape.CLIMB)), R.ran(-1, 1), 0.34, R), [[, lost]] = H.lives(me += 100, cut + 1); runner(on, way.path, 0.03, 0.7, R, shape); put(on, H.unit(me, 0, cut + 1, lost)); if (lost || H.lives(me, cut + 1).length > 1) break; from = cut + 1; up = way.at;
      }
    }
  };
  for (let f = 0; f < many; f++) { const a = middle + spread * (f - (many - 1) / 2) + ran(-0.16, 0.16), own = branch(lots, f, start, a, H.soil(0)); tops.push(own.top); stands(own, f, 0, start); }
  for (const { at, id, since } of late) { const R = H.chance(since, id), own = branch(R, id % 9, at, Math.atan2(at[2], at[0]) + R.ran(-0.4, 0.4), H.soil(since)); stands(own, id, since, at); }
  // What outgrows its place: on from the tops to the lid and round the neck, and up the glass toward the front.
  tops.forEach(([a, y], f) => {
    const path = [], way = f % 2 ? 1 : -1, off = h => 0.026 + 0.035 * jarRise(shape.CLIMB - 0.04, shape.CLIMB + 0.10, h);   // (clear of the bend at the neck)
    while (y < shape.ROOF - 0.03) { path.push(wall(a, y, off(y))); y += 0.035; a += 0.05 * ran(-0.7, 0.7); }
    for (let k = 0; k < 9; k++) { path.push(wall(a, Math.min(shape.ROOF + 0.015, y), off(y))); a += way * 0.11; y += 0.006; }
    runner(more, path, 0.02 + 0.05 * (f % 5), 0.62 + 0.03 * f, lots, shape);
  });
  for (let f = 0; f < 5; f++) {
    const a = middle + (f % 2 ? 1 : -1) * (spread * many / 2 + 0.24 + 0.17 * f) + ran(-0.1, 0.1), foot = wall(a, 0.5);
    runner(more, climb(a, shape.soil(foot[0], foot[2]) + 0.015, Math.max(shape.soil(foot[0], foot[2]) + 0.2, ran(shape.CLIMB - 0.57, shape.CLIMB - 0.17)), ran(-0.4, 0.4), 0.36, lots).path, 0.08 + 0.05 * f, 0.84, lots, shape);
  }

  const on = wild ? makeJarWildFig(Rng, seed, shape, jarTornSalt(past, 4), kind, grown, wild, { hung, offGlass, wall, inward }) : null;
  const beyond = [{ id: 0, clump: 0, since: H.events.length, lost: 0 }]; if (on) for (const id of on.units) beyond.push({ id, clump: 0, since: H.events.length, lost: 0 }); for (const k of ['runners', 'leaflets', 'feet']) for (const o of more[k]) o.unit = 0;
  return [main, more].map(({ runners, leaflets, feet }, over) => {
    const shoots = over ? on : null, base = leaflets.length; if (shoots) leaflets.push(...shoots.leaflets);
    const tubes = makeJarTubes([...runners.map(r => r.path.length), ...feet.map(() => 3), ...(shoots ? shoots.stems : [])], 4), m = H.of(makeJarLeaves(leaflets, tubes.mesh)); let laid = null; m.mat = 'glass'; if (over) Object.assign(m, { units: beyond, clock: g => [g] }); m.tubeUnit = [...runners, ...feet].map(o => o.unit).concat(shoots ? shoots.units : []); const { units } = m;
    m.pose = (all, limp = 0, cut = 0, G = m.clock(all)) => {
      let shown = 0; const grown = units.map(u => jarOwn(u, G)), key = grown.map(g => Math.round(g / 0.004)).join();
      leaflets.forEach((l, i) => {
        if (i >= base) return; const g = grown[l.unit], open = jarRise(l.born, l.born + 0.15, g);
        if (open <= 0 || l.turn < cut) { jarNoLeaf(m, i); return; }
        const L = l.L * (0.18 + 0.82 * open), x = hung(l.p, l.x, L, 0.8 * limp);
        jarPutLeaf(m, i, l.p, x, l.up, L, L * l.wide * l.s, 1 - jarRise(l.born + 0.06, l.born + 0.34, g)); shown++;   // (s: every other one is the mirror image)
      });
      if (laid !== key) {
        laid = key;
        runners.forEach((r, f) => { const g = grown[r.unit], way = jarAlong(r.path, r.far, r.whole * Math.min(1, Math.max(0, (g - r.from) / (r.to - r.from) + 0.02))); tubes.lay(f, g > r.from ? way : [], i => 0.0024 - 0.0012 * r.far[Math.min(i, r.far.length - 1)] / r.whole, i => [r.far[Math.min(i, r.far.length - 1)] / r.whole, i > way.length - 5 ? 0.8 : 0.1]); });
        feet.forEach((o, f) => { const k = jarRise(o.born + 0.05, o.born + 0.12, grown[o.unit]); tubes.lay(runners.length + f, k > 0 ? o.path : [], i => 0.0008 * k * (1 - 0.25 * i), () => [0.1, 0]); });
      }
      if (shoots) shown += shoots.pose(m, base, tubes, runners.length + feet.length, Math.max(0, all - 1), limp, cut);
      return shown;
    };
    m.area = 0.62;
    return m;
  });
}
