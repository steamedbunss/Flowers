// What a jar that was turned too hard looks like: plants tipped over or slid aside, mats torn loose, and leaves lying on the soil (how much of each: web/jar/spin.js).
// A plant's model is first put in place as if nothing had happened (its pose, web/jar/grow.js), then moved by all that happened to each of its parts since that part
// began: the chain. So a stem that lay on its side turns up at its tip and stays bent below, and what grew later stands upright. Only numbers, no drawing, so
// checks/check_jar.py can run it in node.
//   chain: the jar's events, and what is happening now as the last one (jarChain); units, clumps: jarHistory, web/jar/grow.js; mat: 'soil', 'glass' or 'rim', what a plant
//   holds on to in many places; firm: a unit that never breaks off
const JAR_TILT = [1.15, 1.10, 0.90, 0, 0, 1.25], JAR_SLIDE = [0.16, 0.24, 0.26, 0, 0, 0.32];   // how far each of the six tips over (rad), and how far it slides
const JAR_BEND = [[0.03, 0.30], [0.02, 0.15], [0.02, 0.15], null, null, null];   // between which lengths of their stems they turn up again (null: they don't bend)
// The same for the open bowl's six: the jade plant tips over as a whole and turns up at its ends, rosettes and cacti lie as they fell; stonecrop's and the pearls' own ways are worked out like those of mats
const JAR_WAYS = [{ tilt: JAR_TILT, slide: JAR_SLIDE, bend: JAR_BEND }, { tilt: [1.05, 0.95, 1.05, 0, 0, 1.20], slide: [0.14, 0.22, 0.24, 0, 0, 0.30], bend: [[0.08, 0.42], null, null, null, null, null] }];
const jarSaltOf = (chain, k) => k > 0 ? chain[k - 1].salt : 0;   // what the chances of event k (0: the first) go by: known before it is over, so that nothing changes when it is
const jarChain = shaken => [...shaken.events, { salt: 0, lean: [shaken.out, shaken.round], go: [shaken.out, shaken.round], bent: [0, 0, 0, 0, 0, 0], lost: [0, 1, 2, 3, 4, 5].map(i => jarBroken(shaken, i)), snip: 0 }];
const jarWay = (out, round, x, z) => { const d = Math.hypot(x, z), a = d > 0.03 ? x / d : 0.8, b = d > 0.03 ? z / d : 0.6; return [out * a + round * b, out * b - round * a]; };   // which way something at x, z is pulled: away from the middle, and along the turn
// Where a clump that stood at x, z after `from` events stands after `to`, and which way each of them tipped it: ways: [x, z, how far its tips turned up since]
function jarSlid(shape, as, { id, gap }, x, z, chain, from, to) {
  const ways = [], near = Math.min(gap, Math.max(0.01, shape.R - Math.hypot(x, z)));
  for (let k = from; k < to; k++) {
    const e = chain[k], salt = jarSaltOf(chain, k), a = (jarChance(salt, as, id, 5) - 0.5) * 1.2, c = Math.cos(a), s = Math.sin(a), far = JAR_WAYS[shape.SET || 0].slide[as] * (0.5 + jarChance(salt, as, id, 6)), go = jarWay(e.go[0][as], e.go[1][as], x, z), lean = jarWay(e.lean[0][as], e.lean[1][as], x, z);
    ways.push([lean[0] * c - lean[1] * s, lean[0] * s + lean[1] * c, e.bent[as]]);
    if (go[0] || go[1]) { x += (go[0] * c - go[1] * s) * far; z += (go[0] * s + go[1] * c) * far; const d = Math.hypot(x, z), most = shape.R - near; if (d > most) { x *= most / d; z *= most / d; } }
  }
  return { x, z, ways };
}
// The same for a place in a mat on the soil: it is pushed along, more here and less there, and piles up at the glass. own: where it began. Gives [x, z, how much higher]
function jarPushed(shape, chain, k, x, z, own) {
  const e = chain[k], way = jarWay(e.go[0][3], e.go[1][3], x, z); if (!way[0] && !way[1]) return [x, z, 0];
  const p = 6.28318 * jarChance(jarSaltOf(chain, k), 3, 1), a = 0.5 + 0.5 * Math.sin(13 * own[0] + 7 * own[1] + p), qx = x + way[0] * 0.19 * a, qz = z + way[1] * 0.19 * a, d = Math.hypot(qx, qz), most = Math.max(shape.R - 0.022, Math.min(shape.R - 0.016, Math.hypot(x, z)));
  return d > most ? [qx * most / d, qz * most / d, 0.5 * Math.min(0.08, d - most)] : [qx, qz, 0];
}
// How high a leaf of such a mat then stands over the soil (h), how much of that is because it was piled up, and how much of the mat round it is left (0..1): it was piled up by so much
// more (up), while the share lost of it broke off. What is left sinks: there is less to stand on
function jarPiled([h, piled, left], up, lost) { const k = 1 - 0.75 * lost, still = left * (1 - lost), now = Math.min(0.035 * still, piled * k + up * still); return [Math.max(0, h - piled) * k + now, now, still]; }
// Whether a patch of a mat (or of moss) breaks off: 0..1, about evenly spread, much the same for neighbours. It does if it is less than the share that broke off
function jarPatch(salt, x, z, id) {
  const at = (i, j) => jarChance(salt, i, j, 9), soft = k => k * k * (3 - 2 * k), u = x / 0.085 + 50, v = z / 0.085 + 50, i = Math.floor(u), j = Math.floor(v), a = soft(u - i), b = soft(v - j), n = (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  const k = Math.min(1, Math.max(0, (0.86 * n + 0.14 * jarChance(salt, id, 3) - 0.13) / 0.74)); return k * k * (3 - 2 * k);
}
const jarSnipped = l => { const y = Math.min(1, 0.2 / l); return l < 0.2 ? 9 : 0.10 + 0.70 * (0.5 - Math.sin(Math.asin(1 - 2 * y) / 3)); };   // how high up a climbing stem still held on when it hung off the glass by l: what was above has been cut off

// How high the soil lies now, looked up in a table: it is asked for some hundred thousand times. shift: see jarTumble
const JAR_TABLES = new WeakMap();
function jarSoilNow(shape, shift) {
  const known = JAR_TABLES.get(shift || shape.soil); if (known) return known;
  const N = 72, E = 0.8, k = N / (2 * E), n = N + 1, A = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / k - E, z = j / k - E; A[j * n + i] = shape.soil(x, z) + (shift ? shift(x, z) : 0); }
  const soil = (x, z) => { const u = Math.max(0, Math.min(N - 0.001, (x + E) * k)), v = Math.max(0, Math.min(N - 0.001, (z + E) * k)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = j * n + i; return (A[o] * (1 - a) + A[o + 1] * a) * (1 - b) + (A[o + n] * (1 - a) + A[o + n + 1] * a) * b; };
  JAR_TABLES.set(shift || shape.soil, soil); return soil;
}

// How high the soil lies now, or the moss on it (makeJarCushion's model, as it was last posed): a function of x, z
function jarGroundNow(shape, moss, shift) {
  const soil = jarSoilNow(shape, shift), hills = moss.domes.filter(D => !moss.left || moss.left[D.stand] > JAR_BARE).map(D => { const go = moss.moved && moss.moved[D.stand]; return [...(go ? go.to : D.at), D.r, D.flat]; });
  return (x, z) => { let y = soil(x, z); for (const [a, b, c, r, flat] of hills) { const q = 1 - ((x - a) * (x - a) + (z - c) * (z - c)) / (r * r); if (q > 0) y = Math.max(y, b + flat * r * Math.sqrt(q) + 0.012); } return y; };
}
const JAR_BARE = 0.35;   // a cushion of moss with fewer of its shoots left than this has fallen apart

// Before it is posed anew: as it was before it was moved.
function jarUpright(m) {
  if (m.upright) { m.stem.position.set(m.upright[0]); m.stem.normal.set(m.upright[1]); m.upright = null; }
  if (m.fallen) { for (const i of m.fallen) m.fresh[i] = 0; m.fallen = null; }
  m.moved = m.left = null;
}
const JAR_TURNS = 16;   // so many steps along a stem
// How a clump goes: {to, turned: whether it tips at all, turn(vector, how far from its foot), place(point)}. ways: jarSlid
function jarGoes(as, at, to, up, ways, set = 0) {   // set: of the shape's plants
  const bend = JAR_WAYS[set].bend[as], steps = bend ? JAR_TURNS : 0, wide = bend ? bend[1] / steps : 1, turns = [], sums = []; let tipped = false, sum = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let q = 0; q <= steps; q++) {
    const s = q * wide; let a = 0, b = 0; for (const [x, z, bent] of ways) { const k = JAR_WAYS[set].tilt[as] * (1 - bent * (bend ? jarRise(bend[0], bend[1], s) : 0.6)); a += x * k; b += z * k; }
    let l = Math.hypot(a, b); if (l > 1.35) { a *= 1.35 / l; b *= 1.35 / l; l = 1.35; } if (l > 0.006) tipped = true;
    const x = l > 1e-6 ? b / l : 0, z = l > 1e-6 ? -a / l : 1, c = Math.cos(l), n = Math.sin(l), k = 1 - c, R = [c + x * x * k, -z * n, x * z * k, z * n, c, -x * n, x * z * k, x * n, c + z * z * k];   // (round the level axis x, 0, z)
    if (q) sum = sum.map((v, i) => v + (R[i] + turns[q - 1][i]) * wide / 2); turns.push(R); sums.push(sum);
  }
  const by = (A, B, f, [x, y, z]) => { const g = 1 - f; return [(A[0] * g + B[0] * f) * x + (A[1] * g + B[1] * f) * y + (A[2] * g + B[2] * f) * z, (A[3] * g + B[3] * f) * x + (A[4] * g + B[4] * f) * y + (A[5] * g + B[5] * f) * z, (A[6] * g + B[6] * f) * x + (A[7] * g + B[7] * f) * y + (A[8] * g + B[8] * f) * z]; };
  const turn = (v, r = 0) => { const q = Math.min(steps, r / wide), i = Math.min(Math.max(0, steps - 1), Math.floor(q)); return by(turns[i], turns[Math.min(steps, i + 1)], steps ? q - i : 0, v); };
  return { to, tipped, turn, turns, place(p) {
    const v = [p[0] - at[0], p[1] - at[1], p[2] - at[2]]; if (!tipped) return [p[0] + to[0] - at[0], p[1] + up, p[2] + to[2] - at[2]];
    const r = Math.hypot(v[0], v[1], v[2]) || 1e-9, over = steps ? Math.max(0, r - steps * wide) : 0; let w;
    if (!steps) w = by(turns[0], turns[0], 0, v); else { const q = Math.min(steps, r / wide), i = Math.min(steps - 1, Math.floor(q)), u = [v[0] / r, v[1] / r, v[2] / r]; w = by(sums[i], sums[i + 1], q - i, u); if (over > 0) { const e = by(turns[steps], turns[steps], 0, u); for (let c = 0; c < 3; c++) w[c] += e[c] * over; } }
    return [w[0] + to[0], w[1] + at[1] + up, w[2] + to[2]];
  } };
}
// After it is posed. how: {chain, old: how brown that is, shift(x, z): how much higher the soil lies than
// when the plants were built, or null}; top(x, z): how high the soil lies now, with what grows on it. Then m.left: the share of each clump's parts that are still on it
function jarTumble(shape, m, as, how, top) {
  const { chain, old = 0, shift = null } = how, { units, clumps, leaflets } = m, { unit, cross, dot } = jarV, M = m.matrix, built = m.built, tiny = units === leaflets;
  const soil = jarSoilNow(shape, shift), now = { inner: shape.inner, soil }, was = jarSoilNow(shape, null), before = since => (since ? shape : shape.first).soil;   // (now: the jar's shape with its soil as it lies)
  const lift = p => { const q = jarInside(shape, p, 0.012), y = soil(q[0], q[2]) + 0.005; return q[1] < y ? [q[0], y, q[2]] : q; }, unitOf = i => tiny ? i : leaflets[i].unit;

  // What has broken off since it was built
  const down = new Uint8Array(units.length); let any = false;
  for (let u = 0; u < units.length; u++) if (units[u].lost) { down[u] = 1 + units[u].lost; any = true; }   // (1 + the number of the event)
  for (let k = built; k < chain.length; k++) { const lost = chain[k].lost[as], salt = jarSaltOf(chain, k); if (lost > 0) for (let u = 0; u < units.length; u++) if (!down[u] && !units[u].firm && (tiny ? jarPatch(salt, units[u].c[0], units[u].c[1], units[u].id) : jarChance(salt, as, units[u].id)) < lost) { down[u] = 2 + k; any = true; } }

  if (!tiny || m.domes) { const all = new Float32Array(clumps.length), left = new Float32Array(clumps.length); units.forEach((o, u) => { all[o.clump]++; if (!down[u]) left[o.clump]++; }); m.left = left.map((x, k) => all[k] ? x / all[k] : 1); }

  // How each clump goes; or, of a mat, how each part goes
  const soils = shape.soil !== shape.first.soil;
  const goes = m.mat ? null : clumps.map(C => { const { x, z, ways } = jarSlid(shape, as, C, C.at[0], C.at[2], chain, C.since, chain.length), up = soil(x, z) - before(C.since)(C.at[0], C.at[2]); const g = jarGoes(as, C.at, [x, C.at[1] + up, z], up, ways, shape.SET || 0); return { ...g, foot: C.at, moves: g.tipped || !!shift || x !== C.at[0] || z !== C.at[2] || (!C.since && soils) }; });
  const moves = m.mat ? !!shift || chain.some((e, k) => (1 - e.bent[as]) * Math.hypot(e.lean[0][as], e.lean[1][as]) > 0.004 || (m.mat !== 'soil' ? e.snip > 0 : k >= built && (e.go[0][3] || e.go[1][3] || e.lost[3]))) || (m.mat !== 'soil' && soils) : goes.some(g => g.moves);
  const lying = as === 3 ? chain.map((e, k) => { const l = Math.min(1, Math.hypot(e.lean[0][3], e.lean[1][3])) * (1 - e.bent[3]); return l > 0.01 ? [k, l, 6.28318 * jarChance(jarSaltOf(chain, k), 3, 2)] : null; }).filter(Boolean) : [];
  const onSoil = (p, u) => {   // a mat on the soil: it creases, and is pushed together at the glass
    if (u.hangs) return onRim(p, u); const own = u.c; let x = p[0], z = p[2], bend = 0, rise = 0; const h = Math.max(0, p[1] - was(x, z) - 0.004); let high = [h, Math.min(h, u.piled || 0), u.left ?? 1];
    for (let k = built; k < chain.length; k++) { const q = jarPushed(shape, chain, k, x, z, own); x = q[0]; z = q[1]; if (q[2] || chain[k].lost[3]) high = jarPiled(high, q[2], chain[k].lost[3]); } const more = high[0] - h;
    for (const [k, l, a] of lying) if (k >= u.since) { const b = Math.sin(17 * own[0] - 11 * own[1] + a); bend += 0.9 * l * b; rise += l * 0.045 * Math.max(0, b) * high[2]; }
    const dy = soil(x, z) - was(p[0], p[2]) + rise + more, f = bend ? jarRound(unit([Math.sin(9 * own[0]), 0, Math.cos(9 * own[1])]), Math.max(-1.2, Math.min(1.2, bend))) : null;
    return { turned: !!f, turn: f, place: v => [v[0] + x - p[0], v[1] + dy, v[2] + z - p[2]] };
  };
  const hangs = m.mat === 'glass' ? Array.from({ length: chain.length + 1 }, (_, since) => { let a = 0, b = 0, top_ = 9; for (let k = since; k < chain.length; k++) { const e = chain[k]; a += e.lean[0][4] * (1 - e.bent[4]); b += e.lean[1][4] * (1 - e.bent[4]); if (e.snip) top_ = Math.min(top_, jarSnipped(e.snip)); } return [Math.min(1, Math.hypot(a, b)), Math.max(-1, Math.min(1, b)), top_]; }) : null;
  const onGlass = (p, u) => {   // one that climbs: its top comes off the glass and hangs into the jar
    const [L, round, end] = hangs[Math.min(u.since, chain.length)], was = before(u.since)(p[0], p[2]), h = Math.max(0, p[1] - was), k = L * jarRise(0.10, 0.80, h), d = Math.hypot(p[0], p[2]) || 1, low = h < 0.10 ? soil(p[0], p[2]) - was : 0, way = [p[2] / d, -p[0] / d];
    return { cut: h > end, turned: k > 0.01, turn: k > 0.01 ? jarRound([way[0], 0, way[1]], -0.9 * k) : null, place: v => [v[0] - p[0] / d * 0.20 * k + way[0] * 0.10 * round * k, v[1] + low - 0.38 * k * h, v[2] - p[2] / d * 0.20 * k + way[1] * 0.10 * round * k] };
  };
  const onRim = (p, u) => {   // one that hangs over the rim: what lies on the soil goes up and down with it, less and less toward the rim; the rest stays
    const k = 1 - jarRise(shape.R - 0.16, shape.R - 0.03, Math.hypot(p[0], p[2])), by = k > 0 ? k * (soil(p[0], p[2]) - before(u.since)(p[0], p[2])) : 0; return { moves: by !== 0, free: true, place: v => [v[0], v[1] + by, v[2]] };
  };
  const goFor = (p, u) => m.mat === 'soil' ? onSoil(p, u) : m.mat === 'glass' ? onGlass(p, u) : m.mat === 'rim' ? onRim(p, u) : goes[u.clump];
  if (moves) for (let i = 0; i < m.n; i++) {
    if (!m.there[i]) continue; const u = unitOf(i); if (down[u]) continue;
    const j = 16 * i, foot = [M[j + 12], M[j + 13], M[j + 14]], go = goFor(foot, units[u]); if (go.moves === false) continue; if (go.cut) { jarNoLeaf(m, i); continue; } if (go.free) { const p = go.place(foot); m.at[3 * i + 1] += p[1] - foot[1]; M[j + 13] = p[1]; continue; }
    const p = lift(go.place(foot)), long = Math.hypot(M[j], M[j + 1], M[j + 2]) || 1e-6, tipped = go.tipped || go.turned;
    if (!tipped) { const x0 = [M[j] / long, M[j + 1] / long, M[j + 2] / long], x = jarClear(now, p, x0, long, 0.008); if (x === x0) { for (let c = 0; c < 3; c++) { m.at[3 * i + c] += p[c] - foot[c]; M[j + 12 + c] = p[c]; } continue; } }
    const r = go.foot ? Math.hypot(foot[0] - go.foot[0], foot[1] - go.foot[1], foot[2] - go.foot[2]) : 0, turn = tipped ? v => go.turn(v, r) : v => v, x = jarClear(now, p, unit(turn([M[j] / long, M[j + 1] / long, M[j + 2] / long])), long, 0.012);
    const wide = Math.hypot(M[j + 4], M[j + 5], M[j + 6]), z0 = [M[j + 8], M[j + 9], M[j + 10]], side = dot(cross(z0, [M[j], M[j + 1], M[j + 2]]), [M[j + 4], M[j + 5], M[j + 6]]) < 0 ? -1 : 1; jarPutLeaf(m, i, p, x, turn(z0), long, wide * side, m.fresh ? m.fresh[i] : 0);
  }
  if (m.stem && (moves || any)) {
    const P = m.stem.position, N = m.stem.normal, { around, tubes } = m.stem; m.upright = [P.slice(), N.slice()];
    tubes.forEach(([from, many], t) => {
      const u = m.tubeUnit[t], a = 3 * from * around, b = a + 3 * many * around, gone = to => { for (let v = to; v < b; v += 3) { P[v] = P[to > a ? to - 3 * around : a]; P[v + 1] = P[to > a ? to - 3 * around + 1 : a + 1]; P[v + 2] = P[to > a ? to - 3 * around + 2 : a + 2]; } };
      if (down[u]) { gone(a); return; } if (!moves) return;
      for (let v = a; v < b; v += 3) {
        const p = [P[v], P[v + 1], P[v + 2]], go = goFor(p, units[u]); if (go.free) { P[v + 1] = go.place(p)[1]; continue; } if (go.moves === false) return; if (go.cut) { gone(a + 3 * around * Math.floor((v - a) / (3 * around))); return; } const q = lift(go.place(p)); P[v] = q[0]; P[v + 1] = q[1]; P[v + 2] = q[2];
        if (go.tipped || go.turned) { const w = go.turn([N[v], N[v + 1], N[v + 2]], go.foot ? Math.hypot(p[0] - go.foot[0], p[1] - go.foot[1], p[2] - go.foot[2]) : 0); N[v] = w[0]; N[v + 1] = w[1]; N[v + 2] = w[2]; }
      }
    });
  }
  m.moved = goes;
  if (any) {   // what broke off: flat on the soil, most of it at the glass
    m.fallen = [];
    for (let i = 0; i < m.n; i++) {
      const u = unitOf(i), l = leaflets[i]; if (!down[u] || !m.there[i]) continue; const { lies } = chain[down[u] - 2]; if (lies && (l.seed * 57.1) % 1 >= lies[as]) { jarNoLeaf(m, i); continue; }
      const j = 16 * i, h = (l.seed * 91.7) % 1, a = ((l.seed * 47.3) % 1) * 6.28318, s = ((l.seed * 13.1) % 1) * 6.28318, long = Math.hypot(M[j], M[j + 1], M[j + 2]), wide = Math.hypot(M[j + 4], M[j + 5], M[j + 6]), d = (shape.R - 0.03) * Math.sqrt(1 - 0.75 * h * h), x = d * Math.cos(a), z = d * Math.sin(a);
      const p = [x, top(x, z) + 0.006 + 0.008 * ((l.seed * 7.7) % 1), z], v = jarClear(now, p, [Math.cos(s), 0.06, Math.sin(s)], long, 0.006);
      jarPutLeaf(m, i, p, v, [0.4 * Math.sin(5 * s), 1, 0.4 * Math.cos(7 * s)], long, wide, -1 - old); m.fallen.push(i);
    }
  }
}
// A turn by so much round this axis
function jarRound([x, y, z], angle) {
  const c = Math.cos(angle), s = Math.sin(angle), k = 1 - c;
  return v => [v[0] * (c + x * x * k) + v[1] * (x * y * k - z * s) + v[2] * (x * z * k + y * s), v[0] * (y * x * k + z * s) + v[1] * (c + y * y * k) + v[2] * (y * z * k - x * s), v[0] * (z * x * k - y * s) + v[1] * (z * y * k + x * s) + v[2] * (c + z * z * k)];
}
