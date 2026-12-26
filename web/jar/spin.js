// What turning the jar does to what is in it, and what stays of it. Everything inside wants to stay as it is: when the jar starts, stops or whirls,
// the glass goes round and the soil, the stems and the leaves are pulled sideways. How hard is worked out for the real jar (40 cm
// wide), in shares of their weight: turned slowly, a few hundredths; flicked, once or twice their weight. What holds less than that comes loose. Plants lean, slide or
// tip over, parts of them break off, and the soil flows, downhill and wherever it is pulled, as sand does in a tray. Shaken gently to and fro instead (shake), its heaps run flat again and
// the plants stay where they are. Nothing goes back to where it was: once the jar
// stands still, all of it has landed (land), and the plants are built anew from there (web/jar/plants.js). They take root where they lie, their tips turn up toward
// the light, what broke off is grown anew at the new place, and some of the broken pieces become plants. Only numbers, no drawing, so checks/check_jar.py can run
// it in node. The pull is physics; which pieces root, and that a stem's tip turns up while its older part stays bent, goes by the sources in README.md; how much each
// can take was not to be found: those are estimates (README, Jar Garden).
//   for each plant (in JAR_PLANTS' order), 0..1, since it last landed:   out, round   how far it leans away from the middle, and the way the jar turns when its angle grows (-1..1)
//     fell   the share of its parts that broke off       and always:   loose  how much of its roots' hold is gone
//     litter how much of it lies on the soil, broken off      old  how brown that is      young  how often a young one took its place
//   for the jar:   dirt  on the glass      upset  how much the plants were shaken lately (it slows their growth)      mixed  how much of the ground's layers is stirred up (all 0..1)
//     soil   how much higher the soil lies than when it was planted, on N x N places over the jar (null: nowhere), sunk  the share by which that has settled since
//     slid   the same, for what moved since it last landed      times  changes whenever the plants are to be built anew
//     events  one for each time it was shaken and landed: {salt, lean and go: [out, round] of each plant: how far it was tipped, and how far it slid, bent: how far its tips have turned
//             up since, lost: the share that broke off, lies: how much of that still lies on the soil (0..1), was, now: how grown it was before and after, pieces: those that may take root: [plant, x, z, size],
//             snip: how far the fig hung off the glass when what hung was cut off (0: it wasn't)}
// What the plants' own files need of it, too: numbers that seem drawn by lot but are always the same for the same things; how the clocks of the parts go; and
// the soil's grid as a smooth function.
const jarHash = (...a) => { let h = 0x2545f491; for (const v of a) { h = Math.imul(h ^ (v | 0), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16; } return h >>> 0; }, jarChance = (...a) => jarHash(...a) / 4294967296;
// How far on its way each part of plant i is when the plant is grown to g: [those that stand there since the beginning, those grown since the first time it was shaken, the second ...].
// What the shaking left stays as grown as it was and goes on from there; what is new begins at nothing.
function jarClocks(events, i, g) {
  const out = Array(events.length + 1), clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x; let t = g;
  for (let k = events.length; k > 0; k--) { const was = events[k - 1].was[i], now = events[k - 1].now[i]; out[k] = clamp01((t - now) / Math.max(0.05, 1 - now)); if (was !== now) t = t <= now ? t * was / now : was + (t - now) * (1 - was) / (1 - now); }
  out[0] = t; return out;
}
// The share of plant i that has broken off since it last landed: a mat also tears where it is pushed together, and stems let go of the glass.
function jarBroken(s, i) { const l = Math.min(1, Math.hypot(s.out[i], s.round[i])), k = Math.min(1, Math.max(0, (l - 0.25) / 0.75)); return 1 - (1 - s.fell[i]) * (1 - (i === 3 ? 0.35 * l : i === 4 ? 0.6 * k * k * (3 - 2 * k) : 0)); }
const JAR_GRID = 33, JAR_GRID_R = 0.76;   // the soil is known at so many places each way, over the whole jar
function jarField(values) {   // values: a number for each place (row by row) -> what it comes to at any x, z (the shader does the same: web/jar/ground.js)
  const A = jarFilled(values), N = JAR_GRID, w = 2 * JAR_GRID_R / (N - 1), at = i => i < 0 ? 0 : i > N - 1 ? N - 1 : i;
  return (x, z) => {
    const u = (x + JAR_GRID_R) / w, v = (z + JAR_GRID_R) / w, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, a1 = 1 - a, b1 = 1 - b; let sum = 0;
    const p0 = a1 * a1 * a1 / 6, p1 = (4 - 6 * a * a + 3 * a * a * a) / 6, p2 = (4 - 6 * a1 * a1 + 3 * a1 * a1 * a1) / 6, p3 = a * a * a / 6, i0 = at(i - 1), i1 = at(i), i2 = at(i + 1), i3 = at(i + 2);
    for (let m = 0; m < 4; m++) { const row = at(j + m - 1) * N, q = m === 0 ? b1 * b1 * b1 / 6 : m === 1 ? (4 - 6 * b * b + 3 * b * b * b) / 6 : m === 2 ? (4 - 6 * b1 * b1 + 3 * b1 * b1 * b1) / 6 : b * b * b / 6; sum += q * (p0 * A[row + i0] + p1 * A[row + i1] + p2 * A[row + i2] + p3 * A[row + i3]); }
    return sum;
  };
}
const jarOutsideGrid = (() => {   // for the places beyond the glass: the nearest one inside
  const N = JAR_GRID, w = 2 * JAR_GRID_R / (N - 1), near = new Uint16Array(N * N), inside = i => Math.hypot((i % N) * w - JAR_GRID_R, Math.floor(i / N) * w - JAR_GRID_R) <= JAR_GRID_R - 0.2 * w;
  for (let i = 0; i < N * N; i++) { let best = i; if (!inside(i)) { const x = i % N, z = Math.floor(i / N), c = (N - 1) / 2, d = Math.hypot(x - c, z - c); for (let k = 1; k > 0; k -= 0.01) { const j = Math.round(c + (z - c) * k) * N + Math.round(c + (x - c) * k); if (inside(j)) { best = j; break; } } } near[i] = best; }
  return near;
})();
const jarFilled = values => Float32Array.from(jarOutsideGrid, i => values[i]);

function makeJarSpin() {
  const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x, ALL = [0, 1, 2, 3, 4, 5], DAY = 24, zeros = () => ALL.map(() => 0), ease = (a, b, x) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };
  const TEARS = 3, FIG = 4, CUSHION = 5;
  const G = 9.81, METRE = 0.267, TWO_PI = 2 * Math.PI, R = 0.76, RIM = R * METRE;   // m/s², one of the jar's lengths in metres, and how far from the middle its glass is
  const HOLD = [1.10, 1.00, 1.10, 2.00, 2.20, 0.80];   // the pull (in weights) each stands, well rooted: baby's tears and the fig hold on in many places, moss has no roots
  const SNAP = [2.0, 1.7, 1.9, 2.6, 2.4, 3.2];         // and at which its leaves break off
  const SOIL = 1.15, REST = 0.85;                      // at which moist soil slides (dry soil sooner); how steep it may lie when the jar stands still
  const LEANS = 0.15, LIES = 0.55, PROPPED = 0.42;     // it stands crooked from here on; it lies on its side; so far it still leans once it was pressed back in
  const ROOTS = [0.5, 0.8, 0.9, 1, 0.9, 1];            // how quickly each takes root where it lies: a fern only at its crown, the others all along their stems
  const BENDS = [6, 3, 3, 4, 1e9, 30];                 // days until its tips have mostly turned up again (a fig torn off the glass doesn't take hold of it again)
  const LOOSE = 0.95, SPREADS = 4, THICK = 0.045, BUMPS = 0.010;   // shaken to and fro, the same soil gives way at this; how quickly it runs; how quickly its heaps spread out, as a thick liquid does (the jar's lengths², a second); and what stays uneven: small bumps, by its clods
  const MOST = 30, PIECES = [0, 4, 3, 4, 2, 8];        // how many shakes are told apart; and how many pieces of each plant may take root in all
  // The numbers of either set of plants (web/jar/plants.js), by the same names; ROOTS_FROM: % water in the soil from which they take root. The open bowl's: the string of pearls hangs over its rim and only tears, the cacti only roll over; leaves of
  // echeverias and of stonecrop, dropped on dry soil, take root (that is how both are raised)
  const SETS = [{ HOLD, SNAP, ROOTS, BENDS, PIECES, ROOTS_FROM: 24 }, { HOLD: [1.20, 1.05, 1.10, 2.0, 99, 1.25], SNAP: [1.9, 1.8, 2.7, 2.2, 1.9, 99], ROOTS: [0.6, 0.9, 0.7, 1, 0.9, 0.5], BENDS: [12, 14, 20, 5, 1e9, 60], PIECES: [0, 5, 0, 4, 0, 0], ROOTS_FROM: 6 }], of = s => SETS[s.set || 0];
  const N = JAR_GRID, W = 2 * R / (N - 1), WHERE = Array.from({ length: N * N }, (_, i) => [(i % N) * W - R, Math.floor(i / N) * W - R]), IN = WHERE.map(([x, z]) => Math.hypot(x, z) <= R - 0.2 * W);
  const fresh = (set = 0) => ({ set, out: zeros(), round: zeros(), loose: zeros(), fell: zeros(), litter: zeros(), old: zeros(), young: zeros(), dirt: 0, upset: 0, mixed: 0, sunk: 0, times: 0, run: 0, soil: null, slid: null, events: [] });
  const most = a => Math.max(...a), to3 = x => Math.round(x * 1000) / 1000;
  const hash = jarHash, chance = jarChance, brokenOf = jarBroken, clocks = jarClocks;
  // How far plant i leans now, 0..1: since it last landed, and what is left of the times before.
  const leanOf = (s, i) => { let a = s.out[i], b = s.round[i]; for (const e of s.events) { const k = 1 - e.bent[i]; a += e.lean[0][i] * k; b += e.lean[1][i] * k; } return Math.min(1, Math.hypot(a, b)); };

  // How the jar turns: from its angle in every frame, its speed w (rad/s) and how quickly that changes, a (rad/s²), without the pointer's jitter.
  const still = turn => ({ turn, one: 0, w: 0, a: 0 }), SOFT = 0.045;
  function feel(m, turn, dt) {
    if (dt <= 0) return m;
    const k = 1 - Math.exp(-dt / SOFT), raw = (turn - m.turn) / dt, was = m.w; m.turn = turn;
    m.one += (raw - m.one) * k; m.w += (m.one - m.w) * k; m.a = (m.w - was) / dt;
    return m;
  }
  const pull = (m, r) => Math.hypot(m.w * m.w * r, m.a * r) / G;   // r metres from the middle, in weights
  const holdOf = (s, grown, i) => of(s).HOLD[i] * (1 - 0.6 * s.loose[i]) * (0.6 + 0.4 * grown[i]);

  // Shaken to and fro by hand, as one levels a tray: a few centimetres left and right, not quite three times a second. At the ends of its way everything in it is pulled about as hard as it
  // weighs, now to one side, now to the other. That is too little to tear a plant, and it leaves none leaning; but where the soil slopes, it gives way downhill each time.
  // k: how hard by now (0..1); at: how far in its to and fro (radians); way: which way that is, seen from the jar.
  const SHAKE = { far: 0.039, rate: TWO_PI * 2.75 }, STRONG = SHAKE.far * SHAKE.rate ** 2 / G, quiet = () => ({ k: 0, at: 0, way: [1, 0] });   // metres, radians a second; STRONG: in weights
  function shake(q, dt, on, turn) {
    q.k = clamp01(q.k + (on ? dt / 0.5 : -dt / 0.35)); q.at = q.k ? q.at + SHAKE.rate * dt : 0; q.way = [Math.cos(turn), Math.sin(turn)]; return q;
  }
  const shakenBy = q => SHAKE.far / METRE * q.k * Math.sin(q.at);   // how far aside the jar is now, in its own lengths

  // The soil, for dt seconds of turning like m, and of shaking (q, or null): from every place where slope and pull together are more than it can hold, some of it flows on to the next. Where
  // roots hold it, less does; and it goes in clods, not evenly. ground: {high: how high it lay there when it was planted, low: where the pebbles begin, held: how much
  // roots hold it there, 0..1}, or null: all flat. Gives how much moved.
  const flat = { high: WHERE.map(() => 0.445), low: 0.2, held: null }, clods = { salt: null, k: null };
  function flow(s, dt, m, ground, soil, seed, q = null) {
    const { high, low, held } = ground || flat, salt = hash(seed, s.events.length, 77); if (clods.salt !== salt) { clods.salt = salt; const at = (i, j) => chance(salt, i, j), soft = k => k * k * (3 - 2 * k); clods.k = WHERE.map(([x, z]) => { let sum = 0; for (const [f, q] of [[4.2, 0.65], [9, 0.35]]) { const u = (x + R) * f, v = (z + R) * f, i = Math.floor(u), j = Math.floor(v), a = soft(u - i), b = soft(v - j); sum += q * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b); } return 0.15 + 1.9 * sum * sum * 1.6; }); }
    const S = s.soil, k0 = 1 - s.sunk; s.slid ||= WHERE.map(() => 0); const D = s.slid, wet = 0.7 + 0.3 * clamp01((soil - 15) / 25), c = METRE / G, shook = !!q && q.k > 0; let moved = 0;
    for (let left = dt; left > 1e-6; left -= 1 / 60) {
      const h = Math.min(1 / 60, left), H = D.map((d, i) => high[i] + (S ? S[i] * k0 : 0) + d), P = c * m.w * m.w, Q = c * m.a, grip = shook ? LOOSE * wet : Math.hypot(P, Q) * R > 0.3 ? SOIL * wet : REST * (0.8 + 0.2 * wet), aside = shook ? STRONG * q.k * Math.sin(q.at - SHAKE.rate * (left - h / 2)) : 0, ax = shook ? aside * q.way[0] : 0, az = shook ? aside * q.way[1] : 0;
      for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
        const n = j * N + i; if (!IN[n]) continue;
        const [x, z] = WHERE[n], here = H[n], deep = here - low - 0.015; if (deep <= 0) continue;
        const side = (one, by) => { const up = IN[n + one] ? by - (H[n + one] - here) / W : 0, down = IN[n - one] ? -by - (H[n - one] - here) / W : 0; return up > down ? Math.max(0, up) : -Math.max(0, down); };
        const gx = side(1, P * x - Q * z + ax), gz = side(N, P * z + Q * x + az), over = Math.hypot(gx, gz) - grip; if (over <= 0) continue;
        const go = Math.min(3.0 * Math.min(over, 4) * Math.min(deep, 0.10) * h * (shook ? SPREADS : clods.k[n]) * (held ? 1 - held[n] : 1), (shook ? 18 * h : 0.12) * over * W, 0.2 * deep), a = Math.abs(gx) / (Math.abs(gx) + Math.abs(gz));
        D[n] -= go; D[n + (gx > 0 ? 1 : -1)] += go * a; D[n + (gz > 0 ? N : -N)] += go * (1 - a); moved += shook ? 0.05 * go : go;   // (shaken, most of it only runs to and fro, near the top)
      }
      if (shook) for (let k = 0, by = THICK * q.k * h / 3 / (W * W); k < 3; k++) for (let n = 0; n < N * N - N; n++) if (IN[n]) for (const o of [n + 1, n + N]) if (IN[o]) {
        const d = high[n] - high[o] + (S ? (S[n] - S[o]) * k0 : 0) + D[n] - D[o] - BUMPS * (clods.k[n] - clods.k[o]), from = d > 0 ? n : o, go = Math.min(by * Math.abs(d) * (held ? 1 - 0.3 * (held[n] + held[o]) : 1), 0.2 * Math.max(0, high[from] + (S ? S[from] * k0 : 0) + D[from] - low - 0.015));
        D[from] -= go; D[n + o - from] += go; moved += 0.12 * go;
      }
    }
    s.mixed = clamp01(s.mixed + moved * 0.010 * (1 - s.mixed)); if (moved > 0) for (const i of ALL) if (s.litter[i] > 0) clear(s, i, Math.exp(-0.02 * moved));   // (what lay on it is worked into it)
    return moved;
  }
  const soilNow = s => !s.soil && !s.slid ? null : WHERE.map((_, i) => (s.soil ? s.soil[i] * (1 - s.sunk) : 0) + (s.slid ? s.slid[i] : 0));   // how much higher it lies than when it was planted, or null
  const heapOf = s => { const a = soilNow(s); return a ? clamp01(a.reduce((sum, x) => sum + Math.abs(x), 0) / a.length / 0.035) : 0; };   // 0..1: how much of it lies elsewhere

  // dt seconds of turning like m, and of shaking to and fro (q, or null). now: {far: how far from the middle each plant stands (the jar's lengths), grown, dead, soil: %, ground (as for flow), seed}. Gives how hard the
  // rim was pulled, and whether anything gave way.
  function whirl(s, dt, m, { far, grown, dead, soil, ground = null, seed = 1 }, q = null) {
    const rim = pull(m, RIM), shook = !!q && q.k > 0; let gave = false;
    if (shook) {   // (the plants ride along with the soil; it only loosens their finest roots a little)
      const A = STRONG * q.k * Math.abs(Math.sin(q.at)); for (const i of ALL) s.loose[i] = clamp01(s.loose[i] + 0.06 * Math.min(1, Math.max(0, A / holdOf(s, grown, i) - 1)) * dt);
      s.upset = clamp01(s.upset + 0.06 * q.k * dt); s.run = Math.max(s.run, 0.6);
    }
    if (rim < 0.3) { if (s.run > 0) { s.run -= dt; flow(s, dt, m, ground, soil, seed, q); } return { rim, gave }; }   // (run: for how long the soil may still slide down)
    for (const i of ALL) {
      const r = Math.max(0.05, far[i]) * METRE, A = pull(m, r), H = holdOf(s, grown, i), over = Math.min(3, A / H - 1);
      if (over > 0) {
        const by = 1.3 * over * dt, way = [m.w * m.w, -m.a], size = Math.hypot(...way) || 1; gave = true;
        s.out[i] = Math.max(-1, Math.min(1, s.out[i] + by * way[0] / size)); s.round[i] = Math.max(-1, Math.min(1, s.round[i] + by * way[1] / size));
        s.loose[i] = clamp01(s.loose[i] + 1.0 * over * dt);
      }
      const snap = Math.min(3, A / of(s).SNAP[i] - 1); if (snap > 0 && !dead[i]) { s.fell[i] = Math.min(0.45, s.fell[i] + 0.9 * snap * dt); s.old[i] *= 0.98; gave = true; }
    }
    const slides = SOIL * (0.7 + 0.3 * clamp01((soil - 15) / 25)), more = Math.min(3, rim / slides - 1);
    if (more > 0) { s.dirt = clamp01(s.dirt + 0.7 * more * dt * (1.1 - s.dirt)); s.run = 1.2; gave = true; }
    if (more > 0 || s.run > 0) flow(s, dt, m, ground, soil, seed, q);
    if (rim > 0.8) s.upset = clamp01(s.upset + 0.5 * (rim - 0.8) * dt);
    return { rim, gave };
  }

  // Only the share k of the broken leaves of plant i that lay on the soil still does.
  const clear = (s, i, k) => { s.litter[i] = s.litter[i] * k < 0.01 ? 0 : s.litter[i] * k; for (const e of s.events) e.lies[i] = s.litter[i] ? e.lies[i] * k : 0; };

  // The jar stands still: where everything lies now is its place from here on. c: the plants (makeJarCare); what broke off, they have to grow anew.
  const unsettled = s => ALL.some(i => Math.hypot(s.out[i], s.round[i]) > 0.02 || s.fell[i] > 0.004) || !!s.slid && s.slid.some(x => Math.abs(x) > 0.002);
  function sinks(s) { const now = soilNow(s); s.soil = now && now.some(x => Math.abs(x) > 0.002) ? now.map(x => Math.round(x * 2000) / 2000) : null; s.sunk = s.run = 0; s.slid = null; s.out = zeros(); s.round = zeros(); s.times++; }   // (the soil has come to rest)
  function land(s, c) {
    if (!unsettled(s)) { s.slid = null; return false; }
    if (s.events.length && ALL.every(i => Math.hypot(s.out[i], s.round[i]) < 0.02 && brokenOf(s, i) < 0.03)) { sinks(s); s.fell = zeros(); return true; }   // (only the soil has moved)
    const n = s.events.length + 1, way = [s.out.map(to3), s.round.map(to3)], salt = hash(n, ...way.flat().map(x => x * 1000), ...s.fell.map(x => x * 1e4)), e = { salt, lean: way, go: way.map(a => a.slice()), bent: zeros(), lost: zeros(), lies: zeros(), was: c.grown.map(to3), now: c.grown.map(to3), pieces: [], snip: 0 };
    for (const i of ALL) {
      const lost = brokenOf(s, i); s.fell[i] = 0; if (lost < 0.03) continue;
      e.lost[i] = to3(lost); e.lies[i] = 1; e.now[i] = to3(Math.max(0.04, Math.min(0.80, c.grown[i] * (1 - 0.85 * lost)))); c.had[i] = Math.max(c.had[i], c.grown[i]); s.old[i] *= s.litter[i] / (s.litter[i] + lost); s.litter[i] = Math.min(0.9, s.litter[i] + lost); if (i === TEARS) c.tears *= 1 - lost; if (i === FIG) c.fig *= 1 - lost; if (c.wild) c.wild[i] *= 1 - lost;
      const room = of(s).PIECES[i] - s.events.reduce((sum, o) => sum + o.pieces.filter(p => p[0] === i).length, 0), many = c.dead[i] ? 0 : Math.min(room, Math.round((i === CUSHION ? 9 : 5) * lost + 0.8 * chance(salt, i, 3) - 0.3));
      for (let k = 0; k < many; k++) { const a = 6.28318 * chance(salt, i, k, 1), d = (R - 0.10) * Math.sqrt(1 - 0.8 * chance(salt, i, k, 2)); e.pieces.push([i, to3(d * Math.cos(a)), to3(d * Math.sin(a)), to3(0.45 + 0.35 * chance(salt, i, k, 4))]); }
    }
    for (const i of ALL) c.grown[i] = e.lost[i] ? e.now[i] : c.grown[i];
    sinks(s); s.events.push(e);
    if (s.events.length > MOST) {   // (the two oldest become one)
      const [a, b] = s.events, sum = k => [0, 1].map(q => a[k][q].map((x, i) => Math.max(-1, Math.min(1, x + b[k][q][i])))); s.events.splice(0, 2, { salt: b.salt, lean: sum('lean'), go: sum('go'), bent: b.bent.slice(), lost: a.lost.map((x, i) => 1 - (1 - x) * (1 - b.lost[i])), lies: a.lies.map((x, i) => Math.max(x, b.lies[i])), was: a.was.slice(), now: a.now.map((x, i) => x * b.now[i] / Math.max(0.01, b.was[i])), pieces: [...a.pieces, ...b.pieces], snip: Math.max(a.snip, b.snip) });
    }
    return true;
  }
  // A young plant takes the place of plant i, which has died: where that one lay, but it stands upright and nothing of it is broken.
  function renew(s, i) {
    s.young[i]++; s.times++; s.loose[i] = Math.min(s.loose[i], 0.3); s.litter[i] = s.old[i] = 0;
    for (const e of s.events) { e.lean[0][i] = e.lean[1][i] = e.lost[i] = e.lies[i] = 0; e.was[i] = e.now[i] = 1; e.pieces = e.pieces.filter(p => p[0] !== i); if (i === FIG) e.snip = 0; }
  }

  // h hours of the calendar: roots take hold where the plant lies, the tips of its stems turn up toward the light, what broke off browns and rots, drops wash the glass, the soil settles a
  // little. c: the plants (makeJarCare)
  function settle(s, h, c, { soil, fog = 0 }) {
    const { ROOTS, BENDS, ROOTS_FROM } = of(s), good = clamp01((soil - ROOTS_FROM) / 10);
    for (const i of ALL) {
      if (s.loose[i] > 0 && !c.dead[i]) s.loose[i] = Math.max(0, s.loose[i] - good * ROOTS[i] * h / (28 * DAY));
      if (s.litter[i] > 0) { s.old[i] += (1 - s.old[i]) * (1 - Math.exp(-h / (9 * DAY))); clear(s, i, Math.max(0, 1 - h * 0.2 / (45 * DAY) / s.litter[i])); } else s.old[i] = 0;
    }
    for (const e of s.events) for (const i of ALL) if (e.bent[i] < 1 && !c.dead[i]) e.bent[i] += (1 - e.bent[i]) * (1 - Math.exp(-h / (BENDS[i] * DAY)));
    s.upset *= Math.exp(-h / (2.5 * DAY)); s.dirt *= Math.exp(-h * clamp01(fog) / (12 * DAY)); if (s.soil) s.sunk += (0.15 - s.sunk) * (1 - Math.exp(-h / (60 * DAY)));
  }
  // Tidied up, from its share p to q (0..1): what lies on its side is propped up a little and pressed in where it is, the broken leaves are picked up and the glass is wiped. The soil stays as it lies.
  function tidy(s, c, p = 0, q = 1) {
    const k = p >= 1 ? 0 : (1 - q) / (1 - p);
    if (q >= 1 && s.events.length && leanOf(s, FIG) > LEANS) { const e = s.events[s.events.length - 1]; e.snip = Math.max(e.snip, to3(leanOf(s, FIG))); for (const o of s.events) o.lean[0][FIG] = o.lean[1][FIG] = 0; s.times++; }   // (what hangs off the glass is cut off)
    for (const i of ALL) {
      const l = leanOf(s, i); if (i !== FIG && l > PROPPED) { const f = (PROPPED + (l - PROPPED) * k) / l; for (const e of s.events) for (const a of e.lean) a[i] *= f; }
      if (s.loose[i] > 0.35) s.loose[i] = 0.35 + (s.loose[i] - 0.35) * k;
      clear(s, i, k); if (q >= 1) s.old[i] = 0;
    }
    s.dirt *= k;
  }
  const untidy = (s, lean, litter, dirt) => ALL.some(i => leanOf(s, i) > (i === FIG ? LEANS + 0.05 : lean)) || most(s.litter) > litter || most(s.fell) > litter || s.dirt > dirt;
  const canTidy = s => untidy(s, PROPPED + 0.03, 0.02, 0.12), autoTidy = s => untidy(s, LIES, 0.04, 0.3);
  // How uneven the soil lies, whatever it was like when it was planted: how far it is from its middle height, on average, in cm
  function rough(s, ground) {
    const { high } = ground || flat, now = soilNow(s), at = i => high[i] + (now ? now[i] : 0); let n = 0, sum = 0, off = 0; for (let i = 0; i < N * N; i++) if (IN[i]) { n++; sum += at(i); }
    for (let i = 0; i < N * N; i++) if (IN[i]) off += Math.abs(at(i) - sum / n); return off / n * METRE * 100;
  }
  const litterOf = s => s.litter.reduce((a, b, i) => a + b + s.fell[i], 0) / 6;   // for the air and the mold: dead leaf on the soil
  const rooted = (s, c) => s.events.reduce((sum, e, k) => sum + e.pieces.filter(([i]) => !c.dead[i] && clocks(s.events, i, c.grown[i])[k + 1] > 0.06).length, 0);   // how many of the broken pieces have grown on

  // How stems swing while it turns: a spring that is pulled outward and round, and rings a little when the jar stands still again.
  const rest = () => ({ out: 0, round: 0, vo: 0, vr: 0, x: 0, z: 0, vx: 0, vz: 0 }), STIFF = 330, DAMP = 9;
  function swing(q, dt, m, by = null) {   // by: how it is shaken
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 0.008) {
      const h = Math.min(0.008, left); q.vo += (STIFF * (m.w * m.w - q.out) - DAMP * q.vo) * h; q.out += q.vo * h; q.vr += (STIFF * (-m.a - q.round) - DAMP * q.vr) * h; q.round += q.vr * h;
      const a = by ? STRONG * G / METRE * by.k * Math.sin(by.at - SHAKE.rate * (left - h)) : 0, [ax, az] = by ? by.way : [0, 0]; q.vx += (STIFF * (a * ax - q.x) - DAMP * q.vx) * h; q.x += q.vx * h; q.vz += (STIFF * (a * az - q.z) - DAMP * q.vz) * h; q.z += q.vz * h;
    }
    return q;
  }

  // For keeping it: as short as it can be; and back, whatever isn't as expected left out.
  const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz', two = x => { const v = Math.max(0, Math.min(1295, Math.round(x * 2000) + 648)); return DIGITS[Math.floor(v / 36)] + DIGITS[v % 36]; };
  function pack(s) {
    const o = { events: s.events.map(e => [e.salt, ...['lean', 'go'].flatMap(k => e[k].map(a => a.map(to3))), ...['bent', 'lost', 'was', 'now'].map(k => e[k].map(to3)), e.pieces, to3(e.snip), e.lies.map(to3)]) };
    for (const [k, v] of Object.entries(s)) if (k === 'soil' || k === 'slid') o[k] = v && v.map(two).join(''); else if (k !== 'events' && k !== 'run') o[k] = Array.isArray(v) ? v.map(x => Math.round(x * 1e5) / 1e5) : Math.round(v * 1e5) / 1e5;
    return o;
  }
  function unpack(o, set = 0) {   // set: which plants they are
    const s = fresh(set); if (!o || typeof o !== 'object') return s;
    const six = (a, low, high) => Array.isArray(a) && a.length === 6 && a.every(Number.isFinite) ? a.map(x => Math.max(low, Math.min(high, x))) : null;
    for (const k of ['out', 'round', 'loose', 'fell', 'litter', 'old', 'young']) s[k] = six(o[k], k === 'out' || k === 'round' ? -1 : 0, k === 'young' ? 1e6 : 1) || s[k];
    for (const k of ['dirt', 'upset', 'mixed', 'sunk']) if (Number.isFinite(o[k])) s[k] = clamp01(o[k]);
    for (const k of ['soil', 'slid']) if (typeof o[k] === 'string' && o[k].length === 2 * N * N && /^[0-9a-z]+$/.test(o[k])) s[k] = WHERE.map((_, i) => (36 * DIGITS.indexOf(o[k][2 * i]) + DIGITS.indexOf(o[k][2 * i + 1]) - 648) / 2000);
    const read = a => {
      if (!Array.isArray(a) || (a.length !== 11 && a.length !== 12) || !Number.isFinite(a[0]) || !Number.isFinite(a[10]) || !Array.isArray(a[9])) return null;
      const v = a.slice(1, 9).map((x, k) => six(x, k < 4 ? -1 : 0, 1)), ok = p => Array.isArray(p) && p.length === 4 && p.every(Number.isFinite) && ALL.includes(p[0]) && Math.hypot(p[1], p[2]) < R; if (v.includes(null)) return null;
      return { salt: a[0] >>> 0, lean: [v[0], v[1]], go: [v[2], v[3]], bent: v[4], lost: v[5], was: v[6], now: v[7], pieces: a[9].filter(ok).slice(0, 24), snip: clamp01(a[10]), lies: six(a[11], 0, 1) || v[5].map((x, i) => x > 0 && s.litter[i] > 0 ? 1 : 0) };
    };
    const events = Array.isArray(o.events) ? o.events.slice(-MOST).map(read) : []; s.events = events.includes(null) ? [] : events; s.times = 1; return s;
  }
  return { ALL, HOLD, SNAP, LEANS, LIES, N, R, WHERE, fresh, leanOf, brokenOf, still, feel, pull, holdOf, quiet, shake, shakenBy, whirl, soilNow, heapOf, unsettled, rough, land, clocks, renew, settle, tidy, canTidy, autoTidy, litterOf, rooted, rest, swing, pack, unpack };
}
if (typeof module !== 'undefined') Object.assign(module.exports, { makeJarSpin, jarClocks, jarBroken, jarField });
