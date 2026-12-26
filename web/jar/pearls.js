// The open bowl's string of pearls (Curio rowleyanus): thin stems with round leaves, a pea's size, that creep over the soil, climb over the rim and hang down outside.
// Only numbers (web/jar/grow.js tells what a model is). A string grows only at its tip.
//   middle: the angle on the rim it hangs over; at: where it was planted, on a small mound. shape.RIM: how far out and how high the rim reaches. In the many-sided one they hang out of its open face instead, over the two edges that meet at its lowest corner (gate)
// Gives two models: the plant, and what outgrows its place: strings that have reached the table and creep on over it.
// wild: how many more there is room for, that go on growing if nobody trims them (web/jar/wild_dry.js); around: what those go round, circles, [x, z, radius]
function makeJarPearls(Rng, seed, shape, { at: start, middle, kind, around = [] }, past = JAR_NO_PAST, wild = 0) {
  const H = jarHistory(Rng, seed, shape, past, 4), main = jarRandom(Rng, seed, 0x6e2b83 ^ H.salt), { add, cross, unit, mix } = jarV, { out: OUT, top: TOP } = shape.RIM, STEP = 0.018, gate = shape.FACES && shape.FACES.gate;
  const make = () => ({ strings: [], leaflets: [] }), hang = make(), more = make(), many = Math.round(main.ran(17, 24)), inside = Math.round(main.ran(9, 14)), size = main.ran(0.92, 1.12);
  // Its pearls, along path from `from` on; clear: which way they lean at a point of it; ends: how far along the whole string its tip will be
  function thread(into, path, { rnd, ran }, born, till, lean, me, first = 0) {
    const far = jarFar(path), whole = far[far.length - 1]; if (whole < 0.03) return; into.strings.push({ path, far, whole, born, till, unit: me }); let i = 1, q = Math.floor(rnd() * 9);
    for (let next = 0.012; next < whole; next += ran(0.0195, 0.0265) * size, q++) {
      while (i < path.length - 1 && far[i] < next) i++; const p = mix(path[i - 1], path[i], (next - far[i - 1]) / Math.max(1e-6, far[i] - far[i - 1])), u = unit(add(path[i], path[i - 1], -1)), n = lean(p), w = unit(cross(Math.abs(jarV.dot(n, u)) > 0.95 ? [n[1], n[2], n[0]] : n, u)), v = cross(u, w), a = q * 2.39996 + ran(-0.3, 0.3), t = next / whole;
      const x = unit(add(add(add(add([0, 0, 0], w, 0.95 * Math.cos(a)), v, 0.95 * Math.sin(a)), n, 0.72), u, 0.25)), back = jarV.dot(x, n), way = back < 0.12 ? unit(add(x, n, 0.12 - back)) : x;
      into.leaflets.push({ p, x: way, up: unit(add(cross(way, u), n, 0.4)), L: size * ran(0.0265, 0.0335), wide: ran(0.94, 1.06), at: first + next, t, string: into.strings.length - 1, turn: Math.min(0.985, Math.max(0, 0.96 * (1 - (first + next) / 1.05) + ran(-0.02, 0.02))), seed: rnd(), tone: Math.min(1, Math.max(0, 0.25 + 0.45 * t * t + ran(-0.16, 0.16))), kind, unit: me });
    }
  }
  const outside = p => { const k = jarRise(-0.012, 0.022, shape.FACES.over(p[0], p[1], p[2], 0)), l = Math.hypot(0.4 * p[0], 1); return unit([k * 0.4 * p[0] / l, 1 - k + 0.05, k / l]); };
  const over = p => Math.hypot(p[0], p[2]) > shape.MOUTH - 0.05 || p[1] > shape.TOP, lean = gate ? outside : p => { const r = Math.hypot(p[0], p[2]) || 1, k = over(p) ? jarRise(shape.TOP + 0.022, shape.TOP - 0.03, p[1]) : 0, o = r > shape.MOUTH ? k : 0; return unit([o * p[0] / r, 1 - o + 0.05, o * p[2] / r]); };
  const ground = (S, x, z, up) => [x, S.soil(x, z) + up, z];
  // The same out of the open face: by: which of its two edges it goes over, and how far up that, -1..1
  function drops(lots, by, S, ends) {
    const { ran } = lots, r0 = ran(0.0, 0.07), b = ran(0, 6.28), from = [start[0] + r0 * Math.cos(b), start[2] + r0 * Math.sin(b)], P = mix(gate[0], gate[by < 0 ? 2 : 1], 0.46 * Math.abs(by)), out = unit([0.4 * P[0], 0, 1]), d = Math.hypot(P[0], P[2]), c = P[0] / d, s = P[2] / d, path = [], bow = ran(-0.03, 0.03), lie = ran(0.008, 0.026), off = ran(0.014, 0.044), wave = ran(0, 6.28);
    const edge = shape.FACES.far(c, s, S.soil(0.95 * P[0], 0.95 * P[2])) - 0.030, to = [edge * c, edge * s], legs = Math.max(3, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / STEP));
    for (let k = 0; k <= legs; k++) { const t = k / legs, x = from[0] + (to[0] - from[0]) * t + bow * Math.sin(3.14159 * t), z = from[1] + (to[1] - from[1]) * t; path.push(ground(S, x, z, lie + 0.006 * Math.sin(k * 1.3 + wave) ** 2)); }
    const foot = path[path.length - 1], sill = add(add(P, [0, 0.022 + 0.3 * lie, 0]), out, -0.012), up = Math.max(1, Math.ceil(Math.hypot(sill[1] - foot[1], sill[2] - foot[2], sill[0] - foot[0]) / STEP)); for (let k = 1; k < up; k++) path.push(mix(foot, sill, k / up));
    const on = (far, y, side = 0) => path.push([P[0] + out[0] * far + out[2] * side, y, P[2] + out[2] * far - out[0] * side]); path.push(sill); on(0.010, P[1] + 0.024 + 0.5 * lie); on(0.022 + 0.4 * off, P[1] + 0.014 + 0.4 * lie); on(0.022 + 0.85 * off, P[1] - 0.006);
    for (let y = P[1] - 0.024; y > ends; y -= STEP) on(0.022 + off + 0.003 * Math.sin(y * 31 + wave), y, 0.007 * Math.sin(y * 17 + wave)); return { path, a: Math.atan2(P[2], P[0]), r: d + 0.022 + off };
  }
  // One string over the rim: across the soil, up, over, and down to where it ends
  function falls(lots, a, S, ends) {
    if (gate) return drops(lots, Math.max(-1, Math.min(1, (a - middle) / 0.52)), S, ends);
    const { ran } = lots, r0 = ran(0.0, 0.07), b = ran(0, 6.28), from = [start[0] + r0 * Math.cos(b), start[2] + r0 * Math.sin(b)], edge = shape.R - 0.024, to = [edge * Math.cos(a), edge * Math.sin(a)], path = [], legs = Math.max(3, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / STEP)), bow = ran(-0.03, 0.03), lie = ran(0.008, 0.026), off = ran(0.014, 0.044), wave = ran(0, 6.28);
    for (let k = 0; k <= legs; k++) { const t = k / legs, x = from[0] + (to[0] - from[0]) * t - Math.sin(a) * bow * Math.sin(3.14159 * t), z = from[1] + (to[1] - from[1]) * t + Math.cos(a) * bow * Math.sin(3.14159 * t); path.push(ground(S, x, z, lie + 0.006 * Math.sin(k * 1.3 + wave) ** 2)); }
    return { path: hangs(path, a, { lie, off, wave }, ends), a, r: OUT + off };
  }
  function hangs(path, a, { lie, off, wave }, ends) {   // on from the glass: up, over the rim and down
    const edge = shape.R - 0.024, on = (r, y, by = 0) => path.push([r * Math.cos(a + by), y, r * Math.sin(a + by)]), y0 = path[path.length - 1][1], up = Math.max(1, Math.ceil((TOP - y0) / STEP)); for (let k = 1; k < up; k++) on(edge + (shape.MOUTH - 0.006 - edge) * k / up, y0 + (TOP + 0.004 - y0) * k / up);
    on(shape.MOUTH - 0.002, TOP + 0.010 + 0.3 * lie); on((shape.MOUTH + OUT) / 2, TOP + 0.014 + 0.5 * lie); on(OUT + 0.4 * off, TOP + 0.006 + 0.4 * lie); on(OUT + 0.85 * off, TOP - 0.012);
    for (let y = TOP - 0.030; y > ends; y -= STEP) on(OUT + off + 0.003 * Math.sin(y * 31 + wave), y, 0.010 * Math.sin(y * 17 + wave)); return path;
  }
  const tops = [];
  for (let f = 0; f < many; f++) {
    const spread = (f + 0.5) / many * 2 - 1, a = middle + 0.50 * spread + main.ran(-0.05, 0.05), ends = main.rnd() < 0.55 ? main.ran(0.035, 0.12) : main.ran(0.12, 0.46), late = main.ran(0, 0.22), way = falls(main, a, H.soil(0), ends), own = [[way.path, main, late, Math.min(0.99, 0.72 + late + main.ran(0, 0.1))]]; if (ends < 0.13) tops.push(way);
    for (const [since, lost] of H.lives(f)) { let o = own[0]; if (since) { const R = H.chance(since, f); o = [falls(R, a, H.soil(since), ends).path, R, 0.02, 0.95]; } thread(hang, o[0], o[1], o[2], o[3], lean, H.unit(f, 0, since, lost)); }
  }
  for (let f = 0; f < inside; f++) {   // those that stay in the bowl, all over its mound and a little beyond
    const creep = ({ ran }, S) => { let a = middle + 3.14159 + ran(-1.9, 1.9), x = start[0] + ran(-0.03, 0.03), z = start[2] + ran(-0.03, 0.03); const path = [ground(S, x, z, 0.02)], legs = Math.round(ran(5, 13)); for (let k = 0; k < legs; k++) { a += ran(-0.32, 0.32); x += STEP * Math.cos(a); z += STEP * Math.sin(a); if (Math.hypot(x, z) > shape.R - 0.03) break; path.push(ground(S, x, z, 0.007 + 0.012 * (1 - k / legs))); } return path; };
    const path = creep(main, H.soil(0)), late = main.ran(0, 0.3); for (const [since, lost] of H.lives(100 + f)) { const R = since ? H.chance(since, 100 + f) : main; thread(hang, since ? creep(R, H.soil(since)) : path, R, since ? 0.02 : late, since ? 0.9 : Math.min(0.98, late + 0.7), () => [0, 1, 0], H.unit(100 + f, 0, since, lost)); }
  }
  tops.forEach(({ path, a, r }, f) => {   // on from the longest ones, down to the table and over it
    let [x, y, z] = path[path.length - 1], b = a + main.ran(-0.5, 0.5); const on = [path[path.length - 1]]; while (y > 0.030) { y -= STEP; on.push([x, Math.max(0.012, y), z]); } const legs = Math.round(main.ran(8, 19));
    for (let k = 0; k < legs; k++) { b += main.ran(-0.24, 0.24); x += STEP * Math.cos(b); z += STEP * Math.sin(b); const d = Math.hypot(x, z); if (d < r) { x *= r / d; z *= r / d; } on.push([x, 0.010, z]); } thread(more, on, main, 0.02 + 0.04 * (f % 6), 0.75 + 0.03 * (f % 6), p => p[1] > 0.05 ? lean(p) : [0, 1, 0], 0);
  });
  const on = wild ? makeJarWildPearls(Rng, seed, shape, jarTornSalt(past, 4), { start, middle, kind, size, many: wild, around, lean, hangs: gate ? (path, by, lots, ends, R) => drops(R, by, shape, ends).path : hangs }) : null;
  const beyond = [0, ...(on ? on.units : [])].map(id => ({ id, clump: 0, since: H.events.length, lost: 0 }));
  return [hang, more].map(({ strings, leaflets }, extra) => {
    const loose = extra ? on : null, base = leaflets.length; if (loose) leaflets.push(...loose.leaflets);
    const tubes = makeJarTubes([...strings.map(s => s.path.length), ...(loose ? loose.stems : [])], 4), m = H.of(makeJarLeaves(leaflets, tubes.mesh)); m.mat = 'rim'; if (extra) Object.assign(m, { units: beyond, clock: g => [g] }); m.tubeUnit = strings.map(s => s.unit).concat(loose ? loose.units : []); let laid = null; const { units } = m;
    m.pose = (all, limp = 0, cut = 0, G = m.clock(all)) => {
      let shown = 0; const long = strings.map(s => { const g = jarOwn(units[s.unit], G); return s.whole * Math.min(1, Math.max(0, (g - s.born) / (s.till - s.born) + (g > 0 && !extra ? 0.06 : 0))); }), key = long.map(l => Math.round(l / 0.002)).join() + cut;
      leaflets.forEach((l, i) => {
        if (i >= base) return; const s = strings[l.string], left = long[l.string] - l.t * s.whole, open = jarRise(0, 0.05, left); if (open <= 0 || l.turn < cut) { jarNoLeaf(m, i); return; }
        jarPutLeaf(m, i, l.p, l.x, l.up, l.L * (0.3 + 0.7 * open), l.L * l.wide * (0.3 + 0.7 * open), 1 - jarRise(0.02, 0.14, left)); shown++;
      });
      if (laid !== key) { laid = key; const reach = strings.map(() => 0); leaflets.forEach((l, i) => { if (i < base && m.there[i]) reach[l.string] = Math.max(reach[l.string], l.t * strings[l.string].whole + 0.006); });
        strings.forEach((s, f) => { const l = Math.min(long[f], cut > 0 ? reach[f] : 9), way = jarAlong(s.path, s.far, l); tubes.lay(f, way.length > 1 ? way : [], () => 0.0019, i => [Math.min(1, s.far[Math.min(i, s.far.length - 1)] / s.whole), i > way.length - 4 ? 0.8 : 0.1]); }); }
      if (loose) shown += loose.pose(m, base, tubes, strings.length, Math.max(0, all - 1), limp, cut);
      return shown;
    };
    m.area = 0.75;
    return m;
  });
}
