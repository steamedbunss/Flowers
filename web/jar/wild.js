// What goes on growing in a damp jar that nobody trims: only numbers (web/jar/grow.js tells what a model is). Creeping fig fills the glass, reaches the lid and hangs back down; baby's
// tears piles up into hills; the fern sends out runners with new crowns (makeJarFern, its beyond). None of it stands still: every shoot has its years, then its leaves turn brown one
// by one and fall, and another grows somewhere else. How long a shoot lives was not to be found: that is an estimate. Time is counted in years of good growing (care.wild, web/jar/care.js).
const JAR_WILD = { SHOOTS: 96, EACH: 50, POINTS: 36, RATE: 0.95 };   // the fig's shoots at the most, the leaves of one, the points of its stem, and how far one gets in a year (25 cm)

// The fig's shoots. many: how many at the most; tools: makeJarFig's own; grown: how large its leaves are. Gives their leaves and their stems' lengths for makeJarFig's second model, and pose(m, from, tubes, tube, years,
// limp, cut): puts them where they are after so many years; from, tube: which of its leaves and of its stems are the first of these
function makeJarWildFig(Rng, seed, shape, salt, kind, grown, many, { hung, offGlass, wall, inward }) {
  const { EACH, POINTS, RATE } = JAR_WILD, SHOOTS = many, { add, cross, unit, mix } = jarV, main = jarRandom(Rng, seed, 0x5c3a91 ^ salt), leaflets = [];
  const facesFront = p => p[2] / (shape.BOX ? shape.RZ : shape.R);   // -1 at the window .. 1 on the side to look in at
  // One shoot: its way, and its leaves along it. It climbs the glass from somewhere, and once at the top it lets go and hangs into the jar; every fourth starts up there
  function shoot(slot, turn) {
    const { rnd, ran } = jarRandom(Rng, seed, jarHash(0x2b9d ^ salt, slot, turn)), top = shape.CLIMB + ran(-0.06, 0.03), long = ran(0.62, 0.92), step = 0.030, path = [], hangs = [];
    let a = 0, y = 0, foot = null; for (let k = 0; k < 14; k++) { a = rnd() * shape.ROUND; foot = wall(a, 0.5); if (rnd() < (facesFront(foot) > 0.25 ? 0.36 : 1)) break; }
    const low = shape.soil(foot[0], foot[2]) + 0.03, free = slot % 4 === 3, b = rnd() * 6.28318, reach = ran(0.05, 0.34), side = rnd() < 0.5 ? 1 : -1; y = free ? top : low + ran(0, 0.62) * Math.max(0, top - low - 0.2);
    let lean = side * ran(0, 1.15), p = wall(a, y), off = -1, way = [0, 0];
    for (let s = 0; s < long && path.length < POINTS; s += step) {
      path.push(p); hangs.push(off >= 0);
      if (off < 0 && y >= top) { off = 0; const n = inward(p), l = Math.hypot(n[0], n[1]) || 1; way = [n[0] / l - 0.7 * side * n[1] / l, n[1] / l + 0.7 * side * n[0] / l]; }
      if (off < 0) { a += step * Math.sin(lean) / shape.ARC; y += step * Math.cos(lean); lean = 0.94 * lean + ran(-0.24, 0.24); p = wall(a, Math.min(y, top)); continue; }
      const level = Math.exp(-((off / reach) ** 2)), u = unit([way[0] * level + ran(-0.16, 0.16), -(1 - level) + 0.10 * level, way[1] * level + ran(-0.16, 0.16)]); off += step; p = jarInside(shape, add(p, u, step), 0.040);
      if (p[1] < shape.soil(p[0], p[2]) + 0.16) break;
    }
    const far = jarFar(path), whole = far[far.length - 1], leaves = []; let s = side, i = 1;
    for (let next = 0.02; next < whole && leaves.length < EACH; next += ran(0.0165, 0.0225) * grown) {
      while (i < path.length - 1 && far[i] < next) i++;
      const t = next / whole, A = mix(path[i - 1], path[i], (next - far[i - 1]) / Math.max(1e-6, far[i] - far[i - 1])), u = unit(add(path[i], path[i - 1], -1)), free = hangs[i], n = inward(A);
      const facing = free ? unit([0.8 * Math.cos(b) + ran(-0.2, 0.2), ran(0.35, 0.75), 0.8 * Math.sin(b) + ran(-0.2, 0.2)]) : unit([n[0] + ran(-0.14, 0.14), ran(0.05, 0.40) - (shape.EAVES && A[1] > shape.EAVES ? 0.9 : 0), n[1] + ran(-0.14, 0.14)]);
      const w = unit(cross(facing, u)), L = grown * ran(0.044, 0.070) * (1 - 0.35 * t * t * t), x = jarClear(shape, A, unit(add(add(add([0, free ? -0.25 : 0, 0], u, ran(0.42, 0.80)), w, s), facing, ran(0.12, 0.30))), L, 0.010);
      leaves.push({ p: offGlass(add(A, facing, 0.004), x, facing, L), x, up: facing, L, wide: ran(0.92, 1.08) * s, t, lot: rnd() }); s = -s;
    }
    return { turn, path, far, whole, leaves };
  }
  const shoots = Array.from({ length: SHOOTS }, (_, slot) => {
    const first = shoot(slot, 0); for (let k = 0; k < EACH; k++) leaflets.push({ unit: 1 + slot, wild: slot, turn: Math.min(0.985, main.rnd()), seed: main.rnd(), tone: Math.min(1, 0.18 + 0.20 * k / EACH + main.ran(0, 0.16)), kind });
    const life = main.ran(2.0, 3.1); return { ...first, born: 0.04 + 0.50 * (1 + facesFront(first.path[0])) + main.ran(0, 0.65), life, ends: life * main.ran(0.62, 1.5) };   // (from the back round to the front. ends: how long the first one lives there: or they would all die together)
  });
  return { leaflets, stems: shoots.map(() => POINTS), units: shoots.map((_, k) => 1 + k), pose(m, from, tubes, tube, years, limp, cut) {
    let shown = 0;
    for (let slot = 0; slot < SHOOTS; slot++) {
      const o = shoots[slot], age = years - o.born, turn = age < o.ends ? 0 : 1 + Math.floor((age - o.ends) / o.life), now = turn ? (age - o.ends) % o.life : age, lasts = turn ? o.life : o.ends, first = from + slot * EACH; if (age > 0 && turn !== o.turn) Object.assign(o, shoot(slot, turn));
      const takes = o.whole / RATE, ends = lasts - 0.24;
      for (let k = 0; k < EACH; k++) {
        const i = first + k, l = o.leaves[k], born = l ? l.t * takes : 0, dies = l ? ends - 0.55 * (1 - 0.6 * l.t - 0.4 * l.lot) : 0;
        if (!l || age <= 0 || now <= born || now >= dies + 0.22 || m.leaflets[i].turn < cut) { if (m.there[i] || m.matrix[16 * i + 15] !== 1) jarNoLeaf(m, i); continue; }
        const open = jarRise(born, born + 0.14, now), rust = jarRise(dies, dies + 0.14, now), L = l.L * (0.18 + 0.82 * open);
        jarPutLeaf(m, i, l.p, hung(l.p, l.x, L, Math.min(0.8, 0.8 * limp + 0.6 * rust)), l.up, L, L * l.wide * (1 - 0.25 * rust), rust > 0.02 ? -1 - rust : 1 - jarRise(born + 0.05, born + 0.30, now)); shown++;
      }
      const way = age > 0 && now < ends + 0.2 && cut < 0.99 ? jarAlong(o.path, o.far, o.whole * Math.min(1, now / takes + 0.02)) : []; tubes.lay(tube + slot, way, i => 0.0022 - 0.0010 * i / POINTS, i => [i / POINTS, i > way.length - 5 ? 0.8 : 0.1]);
    }
    return shown;
  } };
}

// How the mat of baby's tears lies after so many years: hills that wander, and in between patches that die back and close again. thin: the share it has lost in the shade.
// Gives for a leaf (its number of its own; at x, z; most: how many times higher it could get here): [how much higher it is, its size, how brown or how new], or null: it isn't there
function makeJarWildMat(Rng, seed, salt, leaves) {
  const { ran } = jarRandom(Rng, seed, 0x3e71 ^ salt), waves = Array.from({ length: 4 }, (_, i) => { const k = ran(5.5, 12), a = ran(0, 6.28318); return [k * Math.cos(a), k * Math.sin(a), ran(0, 6.28318), (i % 2 ? 1 : -1) * 6.28318 / ran(2.3, 3.9)]; }), at = new Float32Array(8 * leaves.length), out = [0, 0, 0];
  leaves.forEach(({ c: [x, z] }, i) => waves.forEach(([kx, kz, b], k) => { at[8 * i + 2 * k] = Math.sin(kx * x + kz * z + b); at[8 * i + 2 * k + 1] = Math.cos(kx * x + kz * z + b); }));
  return (years, thin) => {
    const turns = waves.map(([, , , w]) => [Math.sin(w * years), Math.cos(w * years), w]), high = jarRise(0, 1.8, years), rest = 1.55 - 3.4 * Math.min(0.8, 0.06 + 0.85 * thin) + 2.6 * (1 - jarRise(0.4, 1.6, years));   // (rest: how high the field is where the mat begins to die back)
    return (i, seed, most) => {
      let v = 0, rises = 0; for (let k = 0; k < 4; k++) { const s = at[8 * i + 2 * k], c = at[8 * i + 2 * k + 1], [a, b, w] = turns[k]; v += s * b + c * a; rises += w * (c * b - s * a); } v *= 0.707;
      const e = v - rest + 0.5 * (seed - 0.5); out[0] = 1 + (most - 1) * high * Math.min(1, Math.max(0.1, 0.72 - 0.30 * v)); out[1] = 1; out[2] = 0;
      if (rises > 0) { if (e > 0.55) return null; if (e > 0) { out[2] = -1 - Math.min(1, e / 0.3); if (e > 0.3) { const k = (0.55 - e) / 0.25; out[0] *= 0.25 + 0.75 * k; out[1] = 0.5 + 0.5 * k; } } }
      else { if (e > 0.35) return null; if (e > -0.3) { const k = Math.min(1, (0.35 - e) / 0.35); out[1] = 0.25 + 0.75 * k; out[0] *= 0.35 + 0.65 * k; out[2] = Math.min(1, (e + 0.3) / 0.5); } }
      return out;
    };
  };
}

// After a plant is posed. thin: the share of its leaves it has lost in the others' shade: the nerve plant its lowest first, the mosses in patches; old: for how many years it has gone on beyond its
// place: from then on the leaves that were there before have their time, too, the fern's a frond at a time.
const JAR_RENEWS = 2.7;   // the years between two leaves in the same place
// set: 1: the open bowl's six. There the rosettes lose their oldest leaves first; the cactus loses none, it only fades; a string of pearls dries up from its foot to its tip
const jarDryLots = (m, as) => { if (as !== 1 && as !== 2) return m.leaflets.map(l => as === 4 ? 0.88 * ((0.618034 * l.string + 0.11) % 1) + 0.12 * l.t : (l.seed * 7.13) % 1); const there = m.leaflets.map((_, i) => i).filter(i => m.full[16 * i + 8] || m.full[16 * i + 9] || m.full[16 * i + 10]).sort((a, b) => m.leaflets[a].i - m.leaflets[b].i), first = new Map(), lots = m.leaflets.map(() => 0); for (const i of there) { const o = m.leaflets[i].rosette, k = first.get(o) || 0; lots[i] = k; first.set(o, k + 1); } for (const i of there) lots[i] = (lots[i] + 0.5) / first.get(m.leaflets[i].rosette); return lots; };
function jarFade(m, as, thin, old, set = 0) {
  const M = m.matrix; if (set && as === 5) return; if (!m.lots) m.lots = set ? jarDryLots(m, as) : m.leaflets.map((l, i) => as === 1 ? 1 - l.turn : as === 0 ? (l.f * 0.618034) % 1 + 0.05 * l.turn : as === 4 ? (l.seed * 7.13) % 1 : jarPatch(911 + as, m.full[16 * i + 12], m.full[16 * i + 14], i));
  for (let i = 0; i < m.n; i++) {
    if (!m.there[i] || m.leaflets[i].wild !== undefined) continue; const lot = m.lots[i]; let rust = 0, size = 1, young = 0;
    if (thin > 0) { const e = (1.06 * thin - lot) / 0.10; if (e >= 1) { jarNoLeaf(m, i); continue; } rust = Math.max(0, e); }
    if (old > lot * JAR_RENEWS) { const k = (old / JAR_RENEWS - lot) % 1; if (k < 0.07) rust = Math.max(rust, k / 0.07); else if (k < 0.12) { jarNoLeaf(m, i); continue; } else if (k < 0.32) { size = 0.2 + 0.8 * jarRise(0.12, 0.26, k); young = 1 - jarRise(0.16, 0.32, k); } }
    if (size < 1) for (let c = 0; c < 11; c++) M[16 * i + c] *= size; if (rust > 0.02) m.fresh[i] = -1 - rust; else if (young > 0) m.fresh[i] = young; else if (m.fresh[i] < -0.5) m.fresh[i] = 0;
  }
}
