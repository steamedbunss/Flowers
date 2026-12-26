// The Jar's lemon button fern (Nephrolepis cordifolia 'Duffii'), leaflet by leaflet: what each frond is like
// (makeJarFern) and where all its leaflets and stems are when it has grown so far and hangs so much (its pose).
// Only numbers, no drawing (that is web/jar/leaves.js), so checks/check_jar.py can run it in node.
//
// After photographs: long, narrow, arching fronds from one crown; a thin, scaly stem; round, lopsided leaflets,
// held by a lower corner, left and right in turn, in a shallow V; the oldest a cool green, the tips yellow-green. A
// new frond comes up rolled in, and unrolls from its base to its tip while its leaflets open.
const JAR_FERN = { REACH: 0.34, STEPS: 76, SIDES: 6 };   // REACH: how much of the jar's growing (0..1) one frond takes; STEPS, SIDES: of its stem

// shape: JAR_SHAPE; crown: where it grows from, on the soil; past: what shaking the jar did (web/jar/grow.js). beyond: not the fern but the new crowns its runners make, [{at, born}], in
// years (web/jar/wild.js): their fronds are longer, up against the glass, and each has its time: it turns brown, falls, and another comes up in its place
function makeJarFern(Rng, seed, shape, crown, past = JAR_NO_PAST, beyond = null) {
  const H = jarHistory(Rng, seed, shape, past, 0), main = jarRandom(Rng, seed, (beyond ? 0x51c7e3 : 0x3f29ab17) ^ H.salt), clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x;
  const ease = (a, b, x) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };
  const { STEPS, SIDES, REACH } = JAR_FERN, fronds = [], leaflets = [], whole = beyond ? 11 * beyond.length : Math.round(main.ran(30, 38)), rolled = beyond ? 0 : 3 + Math.floor(main.rnd() * 2);
  const full = main.ran(0.88, 1.06) * shape.FITS;   // some ferns are larger
  const grow = ({ rnd, ran }, slot, crown, S) => {   // S: the jar with the soil it began on
    const f = fronds.length, f_ = slot, leaflets = [];
    const young = Math.min(1, f_ / whole), late = f_ >= whole, az = f_ * 2.39996 + ran(-0.35, 0.35), away = 0.008 + 0.034 * (1 - young) * rnd();
    const L = full * ran(0.46, 0.68) * (1 - 0.18 * young) * (rnd() < 0.15 ? 0.7 : 1);
    const frond = { az, L, S, base: [crown[0] + away * Math.cos(az), crown[1] - 0.006, crown[2] + away * Math.sin(az)],
                    pitch: late ? ran(1.35, 1.52) : ran(0.92, 1.18) + 0.38 * young, bend: ran(1.15, 1.95) * (1 - 0.42 * young), sway: ran(-0.42, 0.42), roll: ran(-0.35, 0.35), twist: ran(-0.5, 0.5),
                    born: late ? ran(0.40, 0.62) : 0.015 + 0.56 * young, most: late ? ran(0.34, 0.72) : 1, young: late ? 1 : young, wave: ran(0, 6.28), first: 0, count: 0 };
    // Its leaflets: small at the foot, largest a third of the way up, small again at the tip; side by side they just touch.
    const widest = 0.037 * full * ran(0.88, 1.1) * (0.75 + 0.25 * L / (0.6 * full)), bare = ran(0.09, 0.15);
    const size = t => widest * (0.42 + 0.58 * ease(bare, bare + 0.26, t)) * (1 - 0.62 * ease(0.52, 1.0, t)) ;
    let s = rnd() < 0.5 ? 1 : -1;
    for (let t = bare; t < 0.985;) {
      const own = size(t) * ran(0.90, 1.08);
      leaflets.push({ f, t, s, size: own, rise: ran(0.10, 0.42), sweep: ran(0.02, 0.24), tilt: ran(-0.26, 0.26), long: ran(0.94, 1.16), seed: rnd(), turn: Math.min(0.985, 0.22 * rnd() + 0.78 * (1 - t)),
                      tone: clamp01(0.10 + 0.42 * young * young + 0.72 * Math.pow(t, 2.6) + ran(-0.10, 0.10)) });
      s = -s; t += 0.47 * own * 0.96 / L;   // (half a leaflet on: the next is on the other side)
    }
    leaflets.push({ f, t: 0.995, s: 0, size: size(1) * 0.95, rise: 0.05, sweep: 1.5, tilt: 0, long: 1.15, seed: rnd(), turn: 0.05 * rnd(), tone: 0.95 });   // (the one at the end)
    return [frond, leaflets];
  };
  if (beyond) for (let slot = 0; slot < whole; slot++) {
    const k = slot % beyond.length, { at, born } = beyond[k], since = H.events.length, [frond, all] = grow(main, slot, at, H.soil(since)); Object.assign(frond, { born: born + main.ran(0, 0.12) + 1.3 * Math.floor(slot / beyond.length) / 11, life: main.ran(2.2, 3.4), L: frond.L * 1.15, unit: H.unit(slot, H.stand(1 + k, at[0], at[2], since, since), since, 0), first: leaflets.length, count: all.length });
    for (const l of all) { l.f = slot; l.unit = frond.unit; leaflets.push(l); } fronds.push(frond);
  }
  else for (let slot = 0; slot < whole + rolled; slot++) {   // (a frond's lots are drawn even if it has broken off, so that the others stay as they are)
    const own = grow(main, slot, crown, H.soil(0));
    for (const [since, lost] of H.lives(slot)) {
      const clump = H.stand(0, crown[0], crown[2], 0, since), [frond, all] = since ? grow(H.chance(since, slot), slot, H.clumps[clump].at, H.soil(since)) : own; frond.unit = H.unit(slot, clump, since, lost); frond.first = leaflets.length; frond.count = all.length;
      for (const l of all) { l.f = fronds.length; l.unit = frond.unit; leaflets.push(l); } fronds.push(frond);
    }
  }
  const n = leaflets.length, rings = STEPS + 1, matrix = new Float32Array(16 * n), at = new Float32Array(3 * n), there = new Uint8Array(n), fresh = new Float32Array(n);
  const stem = { position: new Float32Array(3 * fronds.length * rings * SIDES), normal: new Float32Array(3 * fronds.length * rings * SIDES), look: new Float32Array(2 * fronds.length * rings * SIDES), index: new Uint32Array(6 * fronds.length * STEPS * SIDES), around: SIDES, tubes: fronds.map((_, f) => [f * rings, rings]) };
  { let k = 0; for (let f = 0; f < fronds.length; f++) for (let i = 0; i < STEPS; i++) for (let j = 0; j < SIDES; j++) {
    const a = (f * rings + i) * SIDES + j, b = (f * rings + i) * SIDES + (j + 1) % SIDES; stem.index.set([a, a + SIDES, b, b, a + SIDES, b + SIDES], k); k += 6; } }

  // Everything's place when the jar has grown to g (0..1), it hangs by limp (0..1) and cut (0..1) of it is cut off, its tips
  // first. matrix: for each leaflet, columns along it (outward), across it (toward the frond's tip), its upper face, and its foot.
  const P = new Float64Array(3 * rings), U = new Float64Array(3 * rings), N = new Float64Array(3 * rings), roll = new Float64Array(rings);
  function pose(all, limp = 0, cut = 0, G = H.clock(all)) {
    let shown = 0;
    fronds.forEach((o, f) => {
      const g = jarOwn(H.units[o.unit], G), shape = o.S, turn = o.life ? Math.max(0, Math.floor((g - o.born) / o.life)) : 0, now = g - o.born - turn * (o.life || 0), k = o.life ? now < o.life - 0.03 ? ease(0, 1, now / 0.6) : 0 : o.most * ease(0, 1, (g - o.born) / REACH), old = o.life ? ease(o.life - 0.9, o.life, now) : 0, front = 1.10 * k, long = o.L * (0.26 + 0.74 * Math.pow(k, 0.8)), ds = long / STEPS;
      const bend = o.bend * (0.30 + 0.70 * k) + 1.25 * limp, pitch = o.pitch + 0.22 * (1 - k) - 0.45 * limp - 0.55 * old;
      let x = o.base[0], y = o.base[1], z = o.base[2], coil = 0, end = 0;
      for (let i = 0; i < o.count; i++) { const l = leaflets[o.first + i]; if (l.turn >= cut) end = Math.max(end, l.t); }
      if (cut <= 0) end = 1;
      for (let i = 0; i <= STEPS; i++) {
        const t = i / STEPS, rolledIn = ease(front - 0.05, front + 0.09, t);
        roll[i] = rolledIn; coil += rolledIn * ds / Math.min(0.020, 0.0042 + 0.14 * (1 - t) * long);   // (a spiral, tighter and tighter toward its tip)
        const a = pitch - bend * Math.pow(t, 1.35) + 0.035 * Math.sin(9 * t + o.wave) + coil, h = o.az + 2.4 * turn + o.sway * t * t, ca = Math.cos(a), sa = Math.sin(a), ch = Math.cos(h), sh = Math.sin(h), j = 3 * i;
        P[j] = x; P[j + 1] = y; P[j + 2] = z; N[j] = -ch * sa; N[j + 1] = ca; N[j + 2] = -sh * sa;
        x += ch * ca * ds; y += sa * ds; z += sh * ca * ds;
        if (y > shape.ROOF) y = shape.ROOF;   // (under a low lid it bends over)
        if (shape.BOX) { const q = shape.hold([x, y, z], 0.050); [x, y, z] = q; } else { const lim = shape.inner(y) - 0.050, d = Math.hypot(x, z); if (d > lim) { x *= lim / d; z *= lim / d; } }
        if (t > 0.08) y = Math.max(y, shape.soil(x, z) + 0.022);
      }
      for (let i = 0; i <= STEPS; i++) {   // (the way it goes, and its upper side square to that)
        const a = 3 * Math.max(0, i - 1), b = 3 * Math.min(STEPS, i + 1), j = 3 * i; let ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], l = Math.hypot(ux, uy, uz) || 1;
        ux /= l; uy /= l; uz /= l; const d = N[j] * ux + N[j + 1] * uy + N[j + 2] * uz; let nx = N[j] - d * ux, ny = N[j + 1] - d * uy, nz = N[j + 2] - d * uz; l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        const t = i / STEPS, r = (o.roll + o.twist * t) * k, c = Math.cos(r), s = Math.sin(r), vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;   // (v = n x u: to its right, seen from above)
        U[j] = ux; U[j + 1] = uy; U[j + 2] = uz; N[j] = nx * c - vx * s; N[j + 1] = ny * c - vy * s; N[j + 2] = nz * c - vz * s;
      }
      for (let i = 0; i <= STEPS; i++) {
        const j = 3 * i, t = i / STEPS, nx = N[j], ny = N[j + 1], nz = N[j + 2], ux = U[j], uy = U[j + 1], uz = U[j + 2], vx = nz * uy - ny * uz, vy = nx * uz - nz * ux, vz = ny * ux - nx * uy;
        const thick = k <= 0 || t > end + 0.02 ? 0 : (0.0027 - 0.0019 * t) * (0.55 + 0.45 * k) * (1 + 1.5 * roll[i] * (1 - 0.5 * t)) * (1 + 0.8 * Math.exp(-t * 40));
        for (let q = 0; q < SIDES; q++) {
          const b = q / SIDES * 6.28318, c = Math.cos(b), s = Math.sin(b), w = (f * rings + i) * SIDES + q, mx = nx * c + vx * s, my = ny * c + vy * s, mz = nz * c + vz * s;
          stem.position[3 * w] = P[j] + mx * thick; stem.position[3 * w + 1] = P[j + 1] + my * thick; stem.position[3 * w + 2] = P[j + 2] + mz * thick;
          stem.normal[3 * w] = mx; stem.normal[3 * w + 1] = my; stem.normal[3 * w + 2] = mz; stem.look[2 * w] = t; stem.look[2 * w + 1] = Math.max(o.young * 0.6, roll[i]);
        }
      }
      for (let i = o.first; i < o.first + o.count; i++) {
        const l = leaflets[i], where = l.t * STEPS, a = Math.min(STEPS - 1, Math.floor(where)), q = where - a, m = 16 * i, open = 1 - (roll[a] + (roll[a + 1] - roll[a]) * q);
        const dies = o.life ? now - o.life + 0.60 - 0.30 * l.turn : 0; there[i] = k > 0 && l.turn >= cut && dies < 0.26 ? 1 : 0; shown += there[i]; if (o.life) fresh[i] = dies > 0 ? -1 - ease(0, 0.2, dies) : 0;
        if (!there[i]) { matrix.fill(0, m, m + 16); matrix[m + 15] = 1; continue; }
        const mixed = A => { const x = A[3 * a] + (A[3 * a + 3] - A[3 * a]) * q, y = A[3 * a + 1] + (A[3 * a + 4] - A[3 * a + 1]) * q, z = A[3 * a + 2] + (A[3 * a + 5] - A[3 * a + 2]) * q; return [x, y, z]; };
        const p = mixed(P), u = mixed(U), n0 = mixed(N), v = [n0[2] * u[1] - n0[1] * u[2], n0[0] * u[2] - n0[2] * u[0], n0[1] * u[0] - n0[0] * u[1]];   // (v = u x n: positive s)
        const up = l.rise * (1 - 1.5 * limp) - 1.15 * limp + 1.05 * (1 - open) * (l.s ? 1 : 0.2), cu = Math.cos(up), su = Math.sin(up), side = l.s ? 1 : 0;
        const ox = l.s * v[0] * cu + n0[0] * su + u[0] * l.sweep, oy = l.s * v[1] * cu + n0[1] * su + u[1] * l.sweep, oz = l.s * v[2] * cu + n0[2] * su + u[2] * l.sweep, ol = Math.hypot(ox, oy, oz) || 1, X = [ox / ol, oy / ol, oz / ol];
        // across it: along the stem (for the last one, to its right), tilted a little round its own axis
        const y0 = side ? u : v, d = y0[0] * X[0] + y0[1] * X[1] + y0[2] * X[2]; let Y = [y0[0] - d * X[0], y0[1] - d * X[1], y0[2] - d * X[2]]; const yl = Math.hypot(...Y) || 1; Y = Y.map(c => c / yl);
        const e = side ? l.s : -1, Z = [e * (X[1] * Y[2] - X[2] * Y[1]), e * (X[2] * Y[0] - X[0] * Y[2]), e * (X[0] * Y[1] - X[1] * Y[0])], ct = Math.cos(l.tilt), st = Math.sin(l.tilt);
        const size = l.size * (0.55 + 0.45 * k) * (0.36 + 0.64 * open * open);
        for (let c = 0; c < 3; c++) { matrix[m + c] = X[c] * size * l.long; matrix[m + 4 + c] = (Y[c] * ct + Z[c] * st) * size; matrix[m + 8 + c] = (Z[c] * ct - Y[c] * st) * size; matrix[m + 12 + c] = p[c]; at[3 * i + c] = p[c] + X[c] * size * 0.5; }
        matrix[m + 3] = matrix[m + 7] = matrix[m + 11] = 0; matrix[m + 15] = 1;
      }
    });
    return shown;
  }
  const made = H.of({ n, fronds, leaflets, matrix, at, there, stem, pose, tubeUnit: fronds.map(o => o.unit), area: 0.78, fresh, shade: new Float32Array(n).fill(1) });   // shade: how much light reaches each leaflet past the others (plants.js)
  if (beyond) made.clock = g => [g]; return made;
}
