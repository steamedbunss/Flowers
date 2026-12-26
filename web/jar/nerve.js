// The Jar's nerve plant (a small Fittonia albivenis), leaf by leaf: only numbers (web/jar/grow.js tells what a model is).
// Stems creep out from where it was planted and turn up at their tips; the leaves sit on them in pairs, each pair
// turned a quarter against the last, and turn their faces to the light. A new pair opens at the tip, folded together at
// first. Leaves of the small kinds are 2.5 to 5 cm long. It is the first to go limp: then its stems lie down.
function makeJarNerve(Rng, seed, shape, clumps, past = JAR_NO_PAST) {  // clumps: [{at: on the soil, size: 1 for a usual one, kind: its veins' colour, id, since: after which event it began (web/jar/grow.js)}]
  const H = jarHistory(Rng, seed, shape, past, 1), main = jarRandom(Rng, seed, 0x51c7e3 ^ H.salt), { add, cross, unit } = jarV, shoots = [], leaflets = [], EACH = 4;   // EACH: points of the stem between two pairs
  for (const { at, size, kind, id = 0, since: began = 0 } of clumps) {
    const lots = began ? H.chance(began, id) : main, many = Math.round(lots.ran(9, 14) * size), first = lots.rnd() * 6.28;
    const shoot = ({ rnd, ran }, f, at, S) => {   // S: the jar with the soil it began on
      const leaves = [], out = f / many, az = first + f * 2.39996 + ran(-0.3, 0.3), nodes = Math.max(3, Math.round(ran(4.4, 7.4) - 1.6 * out)), away = ran(0.01, 0.055) * size, o = { az, nodes, S, joints: [], leaves: [] };
      o.base = [at[0] + away * Math.cos(az), 0, at[2] + away * Math.sin(az)]; o.base[1] = S.soil(o.base[0], o.base[2]) - 0.004;
      const pitch = ran(0.75, 1.30) - 0.30 * out, fall = ran(0.5, 1.0), born = 0.02 + 0.42 * out, sway = ran(-0.9, 0.9), leaf = size * ran(0.128, 0.170);
      for (let k = 0; k < nodes; k++) {
        const t = k / Math.max(1, nodes - 1);
        o.joints.push({ long: size * ran(0.040, 0.064) * (1 - 0.35 * t), pitch: pitch - fall * Math.sin(1.9 * t) + 0.25 * t * t, az: az + sway * t * t, born: born + 0.30 * t });
        for (const s of [-1, 1]) {
          leaves.push({ k, s, L: leaf * [0.72, 0.94, 1, 0.97][Math.min(k, 3)] * (1 - 0.42 * Math.pow(t, 3)) * ran(0.90, 1.10), wide: ran(0.92, 1.08), tilt: [ran(-0.22, 0.22), ran(-0.22, 0.22)], swing: ran(-0.25, 0.25),
                          turn: Math.min(0.985, 0.55 * rnd() + 0.43 * (1 - t)), seed: rnd(), tone: Math.min(1, Math.max(0, 0.12 + 0.35 * t * t + ran(-0.10, 0.14))), kind });
        }
      }
      return [o, leaves];
    };
    for (let f = 0; f < many; f++) {   // (its lots are drawn even if it has broken off, so that the others stay as they are)
      const slot = 64 * id + f, own = shoot(lots, f, at, H.soil(began));
      for (const [since, lost] of H.lives(slot, began)) {
        const clump = H.stand(id, at[0], at[2], began, since), [o, leaves] = since === began ? own : shoot(H.chance(since, slot), f, H.clumps[clump].at, H.soil(since)); o.unit = H.unit(slot, clump, since, lost);
        for (const l of leaves) { o.leaves.push(leaflets.length); l.unit = o.unit; leaflets.push(l); } shoots.push(o);
      }
    }
  }
  const tubes = makeJarTubes(shoots.map(o => o.nodes * EACH + 1)), m = H.of(makeJarLeaves(leaflets, tubes.mesh)); m.tubeUnit = shoots.map(o => o.unit);
  m.pose = (all, limp = 0, cut = 0, G = H.clock(all)) => {
    let shown = 0;
    shoots.forEach((o, f) => {
      const shape = o.S, g = jarOwn(H.units[o.unit], G); let p = o.base, top = 0; const path = [p], far = [0];
      for (let k = 0; k < o.nodes; k++) if (leaflets[o.leaves[2 * k]].turn >= cut || leaflets[o.leaves[2 * k + 1]].turn >= cut) top = k + 1;
      for (let k = 0; k < o.nodes; k++) {
        const j = o.joints[k], grown = jarRise(j.born, j.born + 0.24, g), pitch = (j.pitch + 0.25 * (1 - grown)) * (1 - 0.55 * limp) - limp * (0.22 + 0.10 * k), long = j.long * (0.04 + 0.96 * grown);
        const u = [Math.cos(j.az) * Math.cos(pitch), Math.sin(pitch), Math.sin(j.az) * Math.cos(pitch)];
        for (let i = 1; i <= EACH; i++) {
          let q = jarInside(shape, add(p, u, long / EACH), 0.055); q = [q[0], Math.max(q[1], shape.soil(q[0], q[2]) + 0.007), q[2]];
          if (k < top && grown > 0) { path.push(q); far.push(far[far.length - 1] + long / EACH); } p = q;
        }
        const across = unit(cross(u, [0, 1, 0])), over = cross(across, u);
        for (let c = 0; c < 2; c++) {
          const i = o.leaves[2 * k + c], l = leaflets[i], open = jarRise(j.born + 0.03, j.born + 0.27, g);
          if (open <= 0 || l.turn < cut) { jarNoLeaf(m, i); continue; }
          const way = k % 2 ? over : across, side = [way[0] * l.s + u[0] * l.swing, way[1] * l.s, way[2] * l.s + u[2] * l.swing], folded = 1.5 * (1 - open);
          let x = unit([side[0] + Math.cos(j.az) * 0.35 + u[0] * folded, 0.45 * side[1] + 0.20 + u[1] * folded, side[2] + Math.sin(j.az) * 0.35 + u[2] * folded]);
          if (limp > 0) x = unit([x[0] * (1 - 0.45 * limp), x[1] - 1.5 * limp, x[2] * (1 - 0.45 * limp)]);
          const L = l.L * (0.16 + 0.84 * open); x = jarClear(shape, p, x, L, 0.018);
          const up = [l.tilt[0] - x[0] * 0.25 + p[0] * -0.15 + side[0] * folded * -0.6, 1 - 0.35 * limp, l.tilt[1] - x[2] * 0.25 + p[2] * -0.15 - side[2] * folded * 0.6];
          jarPutLeaf(m, i, p, x, up, L, L * l.wide * (1 - 0.25 * limp), 1 - jarRise(j.born + 0.12, j.born + 0.50, g)); shown++;
        }
      }
      const whole = far[far.length - 1] || 1;
      tubes.lay(f, path, i => 0.0036 - 0.0014 * far[i] / whole, i => [far[i] / whole, 0.3]);
    });
    return shown;
  };
  m.area = 0.52;   // (of a leaf 1 long and 1 wide: how much of that it covers)
  return m;
}
