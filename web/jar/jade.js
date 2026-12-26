// The open bowl's jade plant (Crassula ovata), a small tree: only numbers (web/jar/grow.js tells what a model is). Its leaves come in pairs, each
// pair turned a quarter against the last, and stay only near the ends of its branches: the lower ones drop. Where a branch
// ends it forks, from the feet of its last leaves. Stems are green at first, then thick and brown.
// If nobody trims it, it goes on getting larger beyond its place, more and more slowly, as its roots have no more room: old: for how many years it has (an estimate: 1 m and more in the ground, a third larger in the bowl)
//   start: {at: on the soil, size: 1 for a usual one, kind: its colouring}; past: what shaking did (web/jar/grow.js). The trunk never breaks (firm); each limb with all that is on it is a part of its own, and grows again from the same place
function makeJarJade(Rng, seed, shape, { at, size, kind }, past = JAR_NO_PAST) {
  const H = jarHistory(Rng, seed, shape, past, 0), main = jarRandom(Rng, seed, 0x2a7d19 ^ H.salt), { add, cross, unit } = jarV, EACH = 3, branches = [], leaflets = [];
  const LEVELS = [{ nodes: [4, 5], long: 0.046, r: 0.030 }, { nodes: [4, 5], long: 0.036, r: 0.017 }, { nodes: [3, 5], long: 0.028, r: 0.0095 }, { nodes: [3, 4], long: 0.023, r: 0.0066 }];
  const aside = u => { const w = unit(cross(u, Math.abs(u[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0])); return [w, cross(w, u)]; }, round = ([w, v], a) => add(add([0, 0, 0], w, Math.cos(a)), v, Math.sin(a));
  // A branch and all that grows from it, into list. from: the branch of list it leaves (-1: whatever the whole begins on), after how many of its joints; born: when it begins; pace: how long each joint takes
  function sprout(list, { rnd, ran }, from, node, u, level, born, pace) {
    const L = LEVELS[level], nodes = L.nodes[0] + Math.floor(rnd() * (L.nodes[1] - L.nodes[0] + 1)), turned = ran(0, 1.57), o = { from, node, level, born, r: size * L.r * ran(0.88, 1.12), joints: [], leaves: [] }, me = list.push(o) - 1, last = level === 3 || (level === 2 && rnd() < 0.45);
    for (let k = 0; k < nodes; k++) {
      u = unit([u[0] + ran(-0.15, 0.15), u[1] + (level ? 0.13 : 0.04) + ran(-0.05, 0.05), u[2] + ran(-0.15, 0.15)]); const t = k / nodes;
      o.joints.push({ u, long: size * L.long * ran(0.85, 1.15) * (1 - 0.2 * t), born: born + pace * k });
      if (level === 0 && k < 1) continue;
      for (const s of [0, 1]) o.leaves.push({ k, a: turned + k * 1.5708 + s * 3.14159 + ran(-0.14, 0.14), el: ran(0.30, 0.62) + 0.35 * t * (last ? 1 : 0), L: size * ran(0.078, 0.108) * (level === 0 ? 0.8 : last && k === nodes - 1 ? 0.72 : 1), wide: ran(0.92, 1.10), born: born + pace * k + 0.01, fall: 9,
                                                turn: Math.min(0.985, 0.55 * rnd() + 0.43 * t), seed: rnd(), tone: Math.min(1, Math.max(0, 0.18 + 0.5 * t * t + ran(-0.12, 0.16))), kind });
    }
    const end = born + pace * nodes; for (const l of o.leaves) { const next = born + pace * (l.k + 4) + 0.06 + 0.05 * rnd(); if (l.k + 4 < nodes || !last) l.fall = Math.min(next, last ? 9 : end + 0.10 + 0.06 * rnd()); }
    if (last) return;
    const forks = rnd() < (level ? 0.35 : 0.6) ? 3 : 2, F = aside(u), first = turned + nodes * 1.5708;   // (from the feet of its last leaves; a third one goes on straight)
    for (let k = 0; k < forks; k++) { const open = k === 2 ? 0.10 : ran(0.55, 0.90), w = round(F, first + k * 3.14159 + ran(-0.3, 0.3)); sprout(list, { rnd, ran }, me, nodes, unit(add(u, w, open)), level + 1, end - 0.03 + 0.03 * k, pace * 0.92); }
    if (level === 0) for (let k = 2; k < nodes; k++) if (rnd() < 0.45) { const w = round(aside(o.joints[k - 1].u), turned + k * 1.5708); sprout(list, { rnd, ran }, me, k, unit(add(o.joints[k - 1].u, w, ran(0.9, 1.3))), 1 + (rnd() < 0.4 ? 1 : 0), end + 0.02 + 0.03 * k, pace); }
  }
  const clump = H.stand(0, at[0], at[2], 0, 0, 0.16), foot = [at[0], H.soil(0).soil(at[0], at[2]) - 0.012, at[2]], trunk = H.unit(999, clump, 0, 0), all = []; H.units[trunk].firm = true;
  sprout(all, main, -1, 0, unit([main.ran(-0.16, 0.16), 1, main.ran(-0.16, 0.16)]), 0, 0, 0.036);
  // One forks more often than another: timed so that the last joint of each is grown when the tree is, and none stands still long before
  const slow = 0.80 / Math.max(...all.map(o => o.joints[o.joints.length - 1].born)); for (const o of all) { o.born *= slow; for (const j of o.joints) j.born *= slow; for (const l of o.leaves) { l.born *= slow; if (l.fall < 9) l.fall = Math.min(0.94, l.fall * slow); } }
  // The limbs: what begins on the trunk (all[0]), each with the branches on it. One that broke off is grown anew, with lots of its own
  const put = (list, me, joins) => { const first = branches.length; for (const o of list) { branches.push({ ...o, from: o.from < 0 ? joins : o.from + first, unit: me, leaves: o.leaves.map(l => { leaflets.push({ ...l, unit: me }); return leaflets.length - 1; }) }); } };
  put([all[0]], trunk, -1);
  all.forEach((o, b) => {
    if (o.from !== 0) return; const mine = [], known = new Map([[0, -1]]); for (let k = b; k < all.length; k++) if (k === b || known.has(all[k].from) && all[k].from !== 0) { known.set(k, mine.length); mine.push({ ...all[k], from: k === b ? -1 : known.get(all[k].from) }); }
    for (const [since, lost] of H.lives(b)) {
      let list = mine; if (since) { list = []; sprout(list, H.chance(since, b), -1, o.node, o.joints[0].u, o.level, 0.02, 0.045); list[0].node = o.node; }
      put(list, H.unit(b, clump, since, lost), 0);
    }
  });
  const tubes = makeJarTubes(branches.map(o => o.joints.length * EACH + 1), 8), m = H.of(makeJarLeaves(leaflets, tubes.mesh)); m.tubeUnit = branches.map(o => o.unit); const posts = [];
  m.pose = (g_, limp = 0, cut = 0, G = H.clock(g_), thin = 0, old = 0) => {
    let shown = 0; const more = 1 + (shape.FACES ? 0.16 : 0.34) * (1 - Math.exp(-old / 2.5));
    branches.forEach((o, b) => {
      const g = jarOwn(H.units[o.unit], G), parent = branches[o.from], S = shape.first; let p = parent ? posts[o.from][Math.min(o.node, posts[o.from].length - 1)] : foot; const at_ = posts[b] = [p], path = [p]; let top = 0;
      const old_ = 0.26 + 0.74 * jarRise(o.born, 1.04, g), root = o.r * old_ * more, tip = Math.min(root, size * 0.0052 * more), many = o.joints.length;
      o.joints.forEach((j, k) => {
        const grown = jarRise(j.born, j.born + 0.16, g), long = j.long * grown * more, u = limp && o.level ? unit([j.u[0], j.u[1] - 0.10 * limp * o.level, j.u[2]]) : j.u; if (grown > 0) top = k + 1;
        for (let i = 1; i <= EACH; i++) { let q = jarInside(S, add(p, u, long / EACH), 0.045); if (grown > 0) path.push(q); p = q; } at_.push(p);
      });
      for (const i of o.leaves) {
        const l = leaflets[i], j = o.joints[l.k], open = jarRise(l.born, l.born + 0.20, g), gone = jarRise(l.fall, l.fall + 0.05, g);
        if (open <= 0 || gone >= 1 || l.turn < cut) { jarNoLeaf(m, i); continue; }
        const way = round(aside(j.u), l.a), el = l.el + 0.85 * (1 - open) - 0.55 * limp, q = at_[l.k + 1], thick = root + (tip - root) * (l.k + 1) / many, L = l.L * (0.22 + 0.78 * open) * (1 - gone) * (1 + 0.4 * (more - 1));
        let x = unit(add(add([0, 0, 0], way, Math.cos(el)), j.u, Math.sin(el))); x = jarClear(S, q, x, L, 0.018);
        jarPutLeaf(m, i, add(q, way, thick * 0.6), x, j.u, L, L * l.wide, 1 - jarRise(l.born + 0.10, l.born + 0.42, g)); shown++;
      }
      const base = [0, 0.34, 0.60, 0.74][o.level], span = [0.34, 0.26, 0.30, 0.26][o.level], n = Math.max(1, path.length - 1), whole = many * EACH;
      tubes.lay(b, top ? path : [], i => (root + (tip - root) * Math.pow(i / whole, o.level ? 0.8 : 1.3)) * (o.from < 0 && i === 0 ? 1.35 : 1), i => [Math.min(1, base + span * i / n), Math.max(0, 1 - 2.2 * jarRise(o.born, o.born + 0.5, g))]);
    });
    return shown;
  };
  m.area = 0.44;   // (of a leaf 1 long and 1 wide: how much of that it covers)
  return m;
}
