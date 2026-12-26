// What the Jar's plants share: their own random numbers, a little geometry, where a leaf is put, and the tubes of their
// stems. Each plant (web/jar/fern.js, nerve.js, fig.js, tears.js, mosses.js) is a model:
//   n, leaflets: for each leaf {turn: when it browns or is cut among its plant's (0 first), seed: a number of its own,
//     tone: 0..1 from its old to its young colour, kind: which look of several}
//   pose(g, limp, cut): puts all in place for a jar grown to g, hanging by limp and with cut of it cut off (each 0..1);
//     gives how many leaves are there. It fills in: matrix (for each leaf: along it, across it, its upper face, its foot),
//     at (its middle), there, fresh (how new it is, 0..1) and stem (a mesh, or null)
//   shade: how much light reaches each leaf past the others (web/jar/plants.js)
// Only numbers, no drawing, so checks/check_jar.py can run it in node. Lengths are the jar's own: 1 is about 27 cm.
function jarRandom(Rng, seed, salt) {
  const rng = new Rng((seed ^ salt) >>> 0), rnd = () => rng.random();
  return { rnd, ran: (a, b) => a + (b - a) * rng.random(), pick: list => list[Math.floor(rng.random() * list.length)] };
}
const jarRise = (from, to, x) => { const k = Math.min(1, Math.max(0, (x - from) / (to - from))); return k * k * (3 - 2 * k); };
const jarV = {
  add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  unit: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  mix: (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k],
};

function makeJarLeaves(leaflets, stem = null) {
  const n = leaflets.length;
  return { n, leaflets, stem, matrix: new Float32Array(16 * n), at: new Float32Array(3 * n), there: new Uint8Array(n), fresh: new Float32Array(n), shade: new Float32Array(n).fill(1) };
}
// Leaf i of m: its foot at p, along x (a unit vector), its upper face as near to up as that allows.
function jarPutLeaf(m, i, p, x, up, long, wide, fresh = 0) {
  const d = up[0] * x[0] + up[1] * x[1] + up[2] * x[2]; let zx = up[0] - d * x[0], zy = up[1] - d * x[1], zz = up[2] - d * x[2]; const l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
  const j = 16 * i, M = m.matrix;
  M[j] = x[0] * long; M[j + 1] = x[1] * long; M[j + 2] = x[2] * long; M[j + 3] = 0;
  M[j + 4] = (zy * x[2] - zz * x[1]) * wide; M[j + 5] = (zz * x[0] - zx * x[2]) * wide; M[j + 6] = (zx * x[1] - zy * x[0]) * wide; M[j + 7] = 0;
  M[j + 8] = zx * long; M[j + 9] = zy * long; M[j + 10] = zz * long; M[j + 11] = 0;
  M[j + 12] = p[0]; M[j + 13] = p[1]; M[j + 14] = p[2]; M[j + 15] = 1;
  for (let c = 0; c < 3; c++) m.at[3 * i + c] = p[c] + x[c] * long * 0.5;
  m.there[i] = 1; m.fresh[i] = fresh;
}
function jarNoLeaf(m, i) { m.matrix.fill(0, 16 * i, 16 * i + 15); m.matrix[16 * i + 15] = 1; m.there[i] = 0; }
// The way x turned so that a leaf this long, held at p, stays gap clear of the glass and the soil: it leans away from
// the glass, and lies down on the soil.
function jarClear(shape, p, x, long, gap = 0.016) {
  if (shape.BOX) return jarClearBox(shape, p, x, long, gap);
  let u = x; const d = Math.hypot(p[0], p[2]) || 1, high = p[1] > shape.SHOULDER - 0.09 ? 0 : 0.7;
  for (let k = 0; k < 14; k++) {
    const q = jarV.add(p, u, long), low = (shape.soil(q[0], q[2]) + gap - p[1]) / long;
    if (Math.hypot(q[0], q[2]) > shape.inner(q[1]) - gap) u = jarV.unit([u[0] - 0.22 * p[0] / d, u[1] + 0.22 * high, u[2] - 0.22 * p[2] / d]);
    else if (u[1] < low - 0.02) { const y = Math.min(0.96, low), h = Math.sqrt(1 - y * y) / (Math.hypot(u[0], u[2]) || 1); u = [u[0] * h, y, u[2] * h]; }
    else break;
  }
  return u;
}
function jarClearBox(shape, p, x, long, gap) {   // (the same at flat glass: away from whichever pane it would meet; the glass houses' are thin)
  if (shape.EAVES) gap += 0.010;
  let u = x; const high = p[1] > (shape.EAVES || shape.ROOF) - 0.10 ? 0 : 0.7;
  for (let k = 0; k < 14; k++) {
    const q = jarV.add(p, u, long), low = (shape.soil(q[0], q[2]) + gap - p[1]) / long;
    if (shape.past(q[0], q[1], q[2], gap)) { const [a, b] = shape.out(q[0], q[2], q[1]); u = jarV.unit([u[0] - 0.22 * a, u[1] + 0.22 * high, u[2] - 0.22 * b]); }
    else if (u[1] < low - 0.02) { const y = Math.min(0.96, low), h = Math.sqrt(1 - y * y) / (Math.hypot(u[0], u[2]) || 1); u = [u[0] * h, y, u[2] * h]; }
    else if (q[1] > shape.ROOF) u = jarV.unit([u[0], u[1] - 0.25, u[2]]);
    else break;
  }
  return u;
}
function jarInside(shape, p, gap) {  // p, moved back inside the glass if it is not gap clear of it
  if (shape.BOX) return shape.hold(p[1] > shape.ROOF ? [p[0], shape.ROOF, p[2]] : p, gap);
  const y = Math.min(p[1], shape.ROOF), d = Math.hypot(p[0], p[2]), lim = shape.inner(y) - gap;
  return d > lim ? [p[0] * lim / d, y, p[2] * lim / d] : y < p[1] ? [p[0], y, p[2]] : p;
}

// Stems, as tubes in one mesh. counts: how many points each has at most.
function makeJarTubes(counts, SIDES = 5) {
  const first = []; let all = 0, faces = 0;
  for (const c of counts) { first.push(all); all += c; faces += c - 1; }
  const mesh = { position: new Float32Array(3 * all * SIDES), normal: new Float32Array(3 * all * SIDES), look: new Float32Array(2 * all * SIDES), index: new Uint32Array(6 * faces * SIDES) };
  let k = 0;
  counts.forEach((c, t) => { for (let i = 0; i < c - 1; i++) for (let j = 0; j < SIDES; j++) { const a = (first[t] + i) * SIDES + j, b = (first[t] + i) * SIDES + (j + 1) % SIDES; mesh.index.set([a, a + SIDES, b, b, a + SIDES, b + SIDES], k); k += 6; } });
  // Tube t through points (a list of [x, y, z]), as thick as thick(i); look(i): [0 at its foot .. 1 at its tip, how young]. What it has no points for vanishes.
  function lay(t, points, thick, look) {
    const m = points.length; let w = null;
    for (let i = 0; i < counts[t]; i++) {
      const q = Math.min(i, Math.max(0, m - 1)), p = m ? points[q] : [0, 0.5, 0], gone = i >= m || m < 2, at = (first[t] + i) * SIDES;
      const u = m > 1 ? jarV.unit(jarV.add(points[Math.min(m - 1, q + 1)], points[Math.max(0, q - 1)], -1)) : [0, 1, 0];
      if (!w) w = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      w = jarV.unit(jarV.add(w, u, -jarV.dot(w, u))); const v = jarV.cross(u, w), r = gone ? 0 : thick(q), l = gone ? [1, 0] : look(q);
      for (let j = 0; j < SIDES; j++) {
        const a = j / SIDES * 6.28318, c = Math.cos(a), s = Math.sin(a), o = 3 * (at + j);
        for (let d = 0; d < 3; d++) { const n = w[d] * c + v[d] * s; mesh.normal[o + d] = n; mesh.position[o + d] = p[d] + n * r; }
        mesh.look[2 * (at + j)] = l[0]; mesh.look[2 * (at + j) + 1] = l[1];
      }
    }
  }
  mesh.around = SIDES; mesh.tubes = counts.map((c, t) => [first[t], c]);   // (which rings of corners are whose)
  return { mesh, lay };
}
// The first part of a path (points, and how far along it each is), up to length l, its last point in between.
function jarAlong(points, far, l) {
  if (l <= 0) return [];
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) { if (far[i] < l) out.push(points[i]); else { out.push(jarV.mix(points[i - 1], points[i], (l - far[i - 1]) / Math.max(1e-6, far[i] - far[i - 1]))); break; } }
  return out;
}
const jarFar = points => { const far = [0]; for (let i = 1; i < points.length; i++) far.push(far[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1], points[i][2] - points[i - 1][2])); return far; };

// What shaking the jar did to one of the plants, for whoever builds it: which of its parts stand there since the beginning, which broke off, and what grew in their
// place, where. past: {events (web/jar/spin.js), young: how often of each plant}, as the jar is to be built now; as: which of the six
//   A part is a unit: {id, clump: which of the clumps it is part of, since: after how many events it began, lost: at which one it broke off (0: it stands), frozen: how grown it was then}
//   A clump is a place where a plant grows, {at: on the soil, id, since: after how many events it stood just there, gap: how near to the glass it can slide}: what came later moves it (web/jar/tumble.js)
const JAR_NO_PAST = { events: [], young: [0, 0, 0, 0, 0, 0], soil: null, mixed: 0 };
function jarHistory(Rng, seed, shape, past, as) {
  const { events } = past, clumps = [], units = [], known = new Map(); const losses = events.map((e, k) => e.lost[as] > 0 && e.lies[as] > 0.02 ? k + 1 : 0).filter(Boolean), last = !losses.length ? Infinity : losses[Math.max(0, losses.length - 2)];   // (last: what broke off then, or later, still lies there)
  const it = {
    events, clumps, units, last, salt: Math.imul(past.young[as], 0x5bd1e995),   // (salt: a young plant in a dead one's place is another one)
    soil: since => since ? shape : shape.first,   // (what stood there before the soil moved was shaped by the soil of then)
    chance: (k, id) => jarRandom(Rng, seed, jarHash(events[k - 1].salt, as, id)),   // its own lots for what grew after the k-th event
    clock: g => jarClocks(events, as, g),
    where(id, x, z, from, to, gap = 0.10) { return jarSlid(shape, as, { id, gap }, x, z, events, from, to); },
    // clump id, that began at x, z after `from` events, as it stands after k: which of clumps. sunk: how far below the soil its middle is
    stand(id, x, z, from, k, gap = 0.10, sunk = 0) {
      const key = id + '/' + k; if (known.has(key)) return known.get(key);
      const p = it.where(id, x, z, from, k, gap); clumps.push({ at: [p.x, it.soil(k).soil(p.x, p.z) - sunk, p.z], id, since: k, gap }); known.set(key, clumps.length - 1); return clumps.length - 1;
    },
    // Part id, that began after `from` events: [[since, lost], ...]; the last one stands there now, those before it lie about
    lives(id, from = 0) { const out = []; let since = from; for (let k = from + 1; k <= events.length; k++) if (jarChance(k > 1 ? events[k - 2].salt : 0, as, id) < events[k - 1].lost[as]) { if (k >= last) out.push([since, k]); since = k; } out.push([since, 0]); return out; },
    unit(id, clump, since, lost) { units.push({ id, clump, since, lost, frozen: lost ? jarClocks(events.slice(0, lost - 1), as, events[lost - 1].was[as])[since] : 0 }); return units.length - 1; },
    of(m) { Object.assign(m, { clumps, units, built: events.length, clock: it.clock }); return m; },
  };
  return it;
}
const jarTornSalt = (past, as) => past.events.reduce((s, e) => e.lost[as] > 0.02 ? e.salt : s, Math.imul(past.young[as], 0x5bd1e995));   // changes whenever some of that plant was torn off, or it was planted anew
const jarOwn = (u, G) => u.lost ? u.frozen : G[Math.min(u.since, G.length - 1)];   // how grown a part is, by the clocks G
