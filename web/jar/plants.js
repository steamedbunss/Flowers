// The Jar's shape inside, what is planted where, its roots and its mold. The plants themselves are in web/jar/fern.js,
// nerve.js, fig.js, tears.js and mosses.js, the open bowl's in jade.js, rosettes.js, tears.js, pearls.js and cactus.js (what they share: grow.js). Only numbers, no drawing, so checks/check_jar.py
// can run it in node. What they stand in, the jar or another container: web/jar/vessels.js. Lengths are the jar's own: it is 1.52 wide, which stands for 40 cm; the room (web/jar/room.js) shows it
// at JAR_SIZE. y = 0 is the table's top, the jar stands at x = z = 0; before it is turned, the window is toward -z.
const JAR_SIZE = 0.62;
const JAR_SHAPE = { ...makeJarVessel('jar'), PEBBLES: 0.20, MIDDLE: 0.445, soil: () => 0.445, first: null, ground: null };   // the glass (web/jar/vessels.js), and from PEBBLES on what is this jar's own: makeJarShape
JAR_SHAPE.first = JAR_SHAPE;
// The ground, another for every seed: how high the pebbles are heaped (PEBBLES: the mesh lies on them, the soil
// on that), how deep the soil is over them, which way it slopes and how steeply, its hills and hollows, and what is mixed into it.
//   ground: {hills, slope, mix: {bark, perlite, crumbs: how much of each, 1 for a usual jar; tone: 0 black peat .. 1 brown loam},
//   stones: {kind: which colours (web/jar/ground.js), size}, coal: how thick a layer of charcoal lies under the soil (0: none), turned: where the scan of the soil begins,
//   mixed: 0..1, how much shaking the jar has stirred all that up}
// Gives a shape like JAR_SHAPE; past.soil: how much higher the soil lies since it was shaken (web/jar/spin.js); first: the same jar as it was planted
function makeJarShape(Rng, seed, past = JAR_NO_PAST, kind = 'jar') {   // kind: of JAR_VESSELS
  const { rnd, ran, pick } = jarRandom(Rng, seed, 0x2f81b3), S = makeJarVessel(kind), { R } = S, dry = S.SET === 1, pebbles = dry ? ran(0.112, 0.155) : ran(0.130, 0.265), coal = rnd() < 0.35 ? ran(0.018, 0.040) : 0, deep = dry ? ran(0.275, 0.335) : ran(0.185, 0.330), middle = Math.min(dry ? 0.465 : S.LIP ? 0.480 : S.EAVES ? 0.470 : 0.565, pebbles + coal + deep);   // (a bowl is shallower)
  const steep = ran(0.02, dry ? 0.09 : 0.17) / R, way = -Math.PI / 2 + ran(-1.1, 1.1), up = [steep * Math.cos(way) * (R / S.RX), steep * Math.sin(way) * (R / S.RZ)];   // (mostly higher at the back, as jars are planted to be looked at)
  const hills = Array.from({ length: pick([1, 2, 2, 3, 3, 4]) }, () => { const a = rnd() * 6.28318, d = 0.62 * R * Math.sqrt(rnd()), wide = ran(0.17, 0.36); return { x: d * Math.cos(a) * (S.RX / R), z: d * Math.sin(a) * (S.RZ / R), wide, high: (rnd() < 0.68 ? ran(0.35, 1) : -ran(0.2, 0.6)) * (dry ? 0.22 : S.EAVES ? 0.20 : 0.30) * wide }; });
  const [p1, p2] = [ran(0, 6.28), ran(0, 6.28)], mean = hills.reduce((s, h) => s + h.high * h.wide * h.wide / (R * R), 0), least = pebbles + coal + 0.075, brim = S.BRIM - 0.028, sill = S.LIP ? z => S.LIP - 0.030 + 0.45 * Math.max(0, 0.6 * S.RZ - z) : null;   // (sill: at a tank's front the soil stays under the vents)
  const soil = (x, z) => {
    let y = middle - mean + up[0] * x + up[1] * z + 0.011 * Math.sin(5.1 * x + p1) * Math.cos(4.3 * z + p2) + 0.006 * Math.sin(11 * x - 7 * z + p1);
    for (const h of hills) y += h.high * Math.exp(-((x - h.x) ** 2 + (z - h.z) ** 2) / (h.wide * h.wide));
    if (sill) { const b = sill(z); if (y > b - 0.05) y = b - 0.05 * Math.exp((b - 0.05 - y) / 0.05); }
    if (y > brim - 0.05) y = brim - 0.05 * Math.exp((brim - 0.05 - y) / 0.05);   // (and stays below the rim of a bowl)
    return y > least + 0.04 ? y : least + 0.04 * Math.exp((y - least - 0.04) / 0.04);   // (it always covers what lies under it)
  };
  const mix = { bark: ran(0.15, 1.9), perlite: rnd() < 0.18 ? 0.05 : ran(0.3, 2.0), crumbs: ran(0.5, 1.25), tone: rnd() }, stones = { kind: Math.floor(rnd() * 5), size: ran(0.80, 1.45) };
  let mound = null; if (dry) {   // a gritty mix, which dries quickly; and near the rim, at the front to one side, a small mound for what is to hang over it
    Object.assign(mix, { bark: 0.35 * mix.bark, perlite: ran(1.1, 2.3), tone: 0.55 + 0.45 * mix.tone, grit: ran(0.6, 1.2) }); const a = Math.PI / 2 + (rnd() < 0.5 ? -1 : 1) * ran(0.40, 1.05), d = 0.80 * R; mound = S.FACES ? { a: Math.PI / 2 + 0.14 * Math.cos(a), x: 0.60 * Math.cos(Math.PI / 2 + 0.14 * Math.cos(a)), z: 0.58, wide: 0.17, high: ran(0.050, 0.070) } : {   // (before the open face)
      a, x: d * Math.cos(a), z: d * Math.sin(a), wide: 0.19, high: ran(0.055, 0.080) }; hills.push(mound);
  }
  const first = { ...S, PEBBLES: pebbles, MIDDLE: middle, soil, ground: { seed, hills, slope: [...up], mix, stones, coal, turned: [rnd(), rnd(), rnd() * 6.28318], mixed: past.mixed, ...(mound ? { mound } : {}) } }; first.first = first; if (!past.soil) return first;
  const moved = jarField(past.soil), low = pebbles + 0.012; return { ...first, first, soil: S.RIM ? (x, z) => Math.min(brim + 0.012, Math.max(low, soil(x, z) + moved(x, z))) : (x, z) => Math.max(low, soil(x, z) + moved(x, z)) };
}
const layJarGround = (Rng, seed, past, kind) => Object.assign(JAR_SHAPE, makeJarShape(Rng, seed, past, kind));   // (the jar that is seen)
// The six plants, their roots, and what only trouble brings (web/jar/care.js): baby's tears and creeping fig beyond
// their place, and mold. In the open bowl (SET 1) six others have the same places in every list: a jade plant (0), echeverias (1), zebra
// plants (2), stonecrop (3), string of pearls (4) and pincushion cacti (5); so all that counts by them (care.js, spin.js, words.js) keeps two rows of numbers.
const JAR_PLANTS = ['fern', 'nerve', 'spike', 'tears', 'fig', 'cushion', 'roots', 'more tears', 'more fig', 'more fern', 'mold'];   // (the fern's only if the jar has grown wild: web/jar/wild.js)
const JAR_MOLD = JAR_PLANTS.indexOf('mold'), JAR_CARED = [0, 1, 2, 3, 4, 5, null, 3, 4, 0, null];   // whose health each of them shares

// What stands where, another for every seed: how many of each plant, their sizes, places and colours. As a gardener would,
// it puts the tall ones behind and leaves each some room.
function jarPlacer(rnd, placed, shape) {   // placed: [x, z, radius] of those that have their place
  return (r, like, near = 0.985) => {   // the best of many tries: clear of the others (r: how much room it needs), and where it likes to be
    let best = null, most = -Infinity;
    for (let k = 0; k < 70; k++) {
      const a = rnd() * (shape.BOX ? 1 : 6.28318), b = rnd(), d = (shape.R * near - r) * Math.sqrt(b), x = shape.BOX ? (2 * a - 1) * (shape.RX * near - r) : d * Math.cos(a), z = shape.BOX ? (2 * b - 1) * (shape.RZ * near - r) : d * Math.sin(a), room = Math.min(0.03, ...placed.map(([px, pz, pr]) => Math.hypot(x - px, z - pz) - r - pr)), score = 12 * room + like(x, z) + 0.12 * rnd();
      if (score > most) { most = score; best = [x, z]; }
    }
    placed.push([...best, r]); return best;
  };
}
function makeJarPlan(Rng, seed, shape) {
  if (shape.SET === 1) return makeJarDryPlan(Rng, seed, shape);
  const { rnd, ran, pick } = jarRandom(Rng, seed, 0), { soil } = shape, placed = [], at = (x, z) => [x, soil(x, z), z], place = jarPlacer(rnd, placed, shape), long = shape.RX > 1.5 * shape.RZ, small = shape.FITS < 1;   // (long: in a long tank the fern stands to one side of the middle; small: in a small one there is room for fewer)
  const fern = place(0.17, long ? (x, z) => -1.6 * Math.abs(z + 0.14) - 0.9 * Math.abs(Math.abs(x) - 0.36) : (x, z) => -1.6 * Math.abs(z + 0.22) - 0.7 * Math.max(0, Math.abs(x) - 0.25));
  const nerves = Array.from({ length: pick(small ? [1, 1, 2] : [1, 1, 2, 2, 3]) }, (_, k) => ({ size: (k ? 0.72 : 1) * ran(0.82, 1.12), kind: 0 })), veins = [0, 1, 2].sort(() => rnd() - 0.5);
  nerves.forEach((o, k) => { o.kind = veins[k]; o.at = at(...place(0.19 * o.size, (x, z) => 0.7 * z)); });
  const spikes = Array.from({ length: pick(small ? [1, 1, 1, 2] : [1, 1, 2]) }, (_, k) => ({ size: (k ? 0.70 : 1) * ran(0.82, 1.10) })), scales = pick([0, 0, 1, 2]);
  for (const o of spikes) { o.kind = scales; o.at = at(...place(0.17 * o.size, (x, z) => 0.35 * z)); }
  const fig = { kind: rnd() < 0.3 ? 1 : 0 }; { const [x, z] = place(0.05, (px, pz) => 1.6 * Math.hypot(px, pz) - 1.2 * Math.max(0, pz + 0.15)); fig.start = at(x, z); fig.middle = Math.atan2(z, x) + ran(-0.35, 0.35); }
  if (Math.sin(fig.middle) > -0.35) fig.middle = -Math.PI / 2 + ran(-0.6, 0.6);   // (it climbs the back, or it would hide the others)
  if (shape.BOX) fig.middle = -Math.PI / 2 + Math.max(-0.45, Math.min(0.45, 0.5 * fig.start[0] / shape.RX)) * shape.RX / shape.ARC + ran(-0.1, 0.1);
  const domes = Array.from({ length: Math.round(ran(3.5, 8.4) * (small ? 0.7 : 1)) }, (_, k) => ({ r: ran(0.055, 0.105) * (k < 2 ? 1.45 : 1), flat: ran(0.62, 0.86) }));
  for (const o of domes) { const [x, z] = place(o.r * 0.86, (px, pz) => 0.5 * pz + 0.25 * Math.hypot(px, pz) - (rnd() < 0.5 ? 0.35 * Math.min(1, ...placed.slice(-1).map(([a, b]) => Math.hypot(px - a, pz - b))) : 0)); o.at = [x, soil(x, z) - 0.012, z]; }
  const from = Array.from({ length: pick(long ? [2, 3, 3, 4] : [1, 2, 2, 3]) }, () => place(0.03, () => 0)), tears = { from, reach: (long ? 1.15 : 1) * ran(0.62, 1.02) / Math.sqrt(from.length), kind: rnd() < 0.2 ? 1 : 0 };
  tears.taken = [[...fern, 0.045], ...nerves.map(o => [o.at[0], o.at[2], 0.045]), ...spikes.map(o => [o.at[0], o.at[2], 0.10 * o.size]), ...domes.map(o => [o.at[0], o.at[2], o.r * 0.95])];
  return { fern: at(...fern), nerves, spikes, fig, domes, tears };
}
// The same for the open bowl, in the same lists: fern: where the jade plant stands (jade: its size and colouring), nerves: the echeverias, spikes: the zebra plants, fig: the string of pearls, domes: the cacti, tears: the stonecrop
function makeJarDryPlan(Rng, seed, shape) {
  const { rnd, ran, pick } = jarRandom(Rng, seed, 0), { soil } = shape, { mound } = shape.ground, placed = [[mound.x, mound.z, 0.12]], at = (x, z) => [x, soil(x, z), z], place = jarPlacer(rnd, placed, shape), side = mound.x > 0 ? -1 : 1, less = shape.FACES ? 0.86 : 1;   // (less: the many-sided one is narrower than the bowl)
  const jade = { size: less * ran(0.88, 1.16), kind: rnd() < 0.28 ? 1 : 0 }, fern = place(0.17 * jade.size, (x, z) => -1.5 * Math.abs(z + 0.24) - 0.9 * Math.max(0, Math.abs(x - 0.16 * side) - 0.14)); placed[1][2] = 0.12;   // (little can stand under it)
  const looks = [0, 1, 2].sort(() => rnd() - 0.5), nerves = Array.from({ length: pick(shape.FACES ? [1, 1, 2] : [1, 2, 2, 3]) }, (_, k) => ({ size: less * (k ? 0.76 : 1) * ran(0.84, 1.14), kind: looks[k] }));
  for (const o of nerves) o.at = at(...place(0.168 * o.size, (x, z) => 0.55 * z - 0.35 * Math.hypot(x, z)));
  const spikes = Array.from({ length: pick([1, 1, 2]) }, (_, k) => ({ size: less * (k ? 0.78 : 1) * ran(0.84, 1.12), kind: 0 })); for (const o of spikes) o.at = at(...place(0.125 * o.size, (x, z) => 0.10 * z));
  const spines = [0, 1, 2].sort(() => rnd() - 0.5), domes = []; for (let k = 0, many = pick(shape.FACES ? [1, 2, 2, 3] : [2, 3, 3, 4]); k < many; k++) {
    const kind = spines[rnd() < 0.7 ? 0 : 1], r = (kind === 2 ? ran(0.050, 0.066) : ran(0.072, 0.118)), heads = kind === 2 ? pick([3, 4, 5]) : 1, [x, z] = place(heads > 1 ? r * 2.1 : r * 1.08, (px, pz) => 0.30 * pz), a0 = rnd() * 6.28;   // (the one with golden spines stands in groups)
    for (let h = 0; h < heads; h++) { const a = a0 + h * 6.28318 / Math.max(1, heads - 1), d = h ? r * ran(1.62, 1.86) : 0, q = r * (h ? ran(0.72, 1.0) : 1); domes.push({ r: q, flat: kind === 2 ? ran(1.7, 2.3) : ran(1.05, 1.42), kind, at: [x + d * Math.cos(a), 0, z + d * Math.sin(a)] }); }
  }
  for (const o of domes) { const d = Math.hypot(o.at[0], o.at[2]), most = shape.R - 0.03 - o.r; if (d > most) { o.at[0] *= most / d; o.at[2] *= most / d; } o.at[1] = soil(o.at[0], o.at[2]) - 0.012; }
  const from = Array.from({ length: pick([1, 2, 2, 3]) }, () => place(0.05, () => 0)), tears = { from, reach: ran(0.52, 0.86) / Math.sqrt(from.length), kind: rnd() < 0.35 ? 1 : 0 };
  const plan = { fern: at(...fern), jade, nerves, spikes, fig: { kind: 0, at: [mound.x, soil(mound.x, mound.z), mound.z], start: [mound.x, soil(mound.x, mound.z), mound.z], middle: mound.a }, domes, tears }; tears.taken = jarDryTaken(plan, { fern, nerves: nerves.map(o => [o.at[0], o.at[2], o.size]), spikes: spikes.map(o => [o.at[0], o.at[2], o.size]), domes }); return plan;
}
const jarDryTaken = (plan, now) => [[...now.fern, 0.055], ...now.nerves.map(([x, z, s]) => [x, z, 0.125 * s]), ...now.spikes.map(([x, z, s]) => [x, z, 0.085 * s]), ...now.domes.map(o => [o.at[0], o.at[2], o.r + 0.020]), [plan.fig.start[0], plan.fig.start[2], 0.105]];   // what stonecrop leaves out: circles, [x, z, radius]

// The same after the jar has been shaken: where everything stands now, and the broken pieces that may take root. Gives {plan: for whoever builds the plants, now: {fern: [x, z],
// nerves, spikes: [[x, z, size]], domes: [{at, r, flat}]}}
function jarPlanNow(plan, shape, past) {
  const { events } = past, late = [0, 1, 2, 3, 4, 5].map(() => []), y = (x, z) => shape.soil(x, z); events.forEach((e, k) => e.pieces.forEach(([i, x, z, size], q) => late[i].push({ at: [x, y(x, z), z], size, id: 1000 + jarHash(e.salt, i, q) % 1000000, since: k + 1 })));
  const nerves = [...plan.nerves.map((o, id) => ({ ...o, id, since: 0 })), ...late[1].map(o => ({ ...o, kind: plan.nerves[o.id % plan.nerves.length].kind }))], spikes = [...plan.spikes.map((o, id) => ({ ...o, id, since: 0 })), ...late[2].map(o => ({ ...o, kind: plan.spikes[0].kind }))];
  const domes = [...plan.domes.map((o, id) => ({ ...o, id, since: 0 })), ...late[5].map(o => ({ ...o, at: [o.at[0], o.at[1] - 0.012, o.at[2]], r: 0.075 * o.size, flat: 0.62 + 0.2 * o.size }))];
  const stands = (as, o, id, since, gap = 0.10) => { const p = jarSlid(shape, as, { id, gap }, o.at[0], o.at[2], events, since, events.length); return [p.x, p.z]; };
  const now = { fern: stands(0, { at: plan.fern }, 0, 0), nerves: nerves.map(o => [...stands(1, o, o.id, o.since), o.size]), spikes: spikes.map(o => [...stands(2, o, o.id, o.since), o.size]), domes: domes.map(o => { const [x, z] = stands(5, o, o.id, o.since, jarDomeGap(o)); return { at: [x, y(x, z) - 0.012, z], r: o.r, flat: o.flat }; }) };
  const takenNow = plan.jade ? jarDryTaken(plan, now) : [[...now.fern, 0.045], ...now.nerves.map(([x, z]) => [x, z, 0.045]), ...now.spikes.map(([x, z, s]) => [x, z, 0.10 * s]), ...now.domes.map(o => [o.at[0], o.at[2], o.r * 0.95])];
  return { plan: { ...plan, nerves, spikes, domes, fig: { ...plan.fig, late: late[4] }, tears: { ...plan.tears, late: late[3], takenNow } }, now };
}

// The roots, where they reach the glass: down through the soil, a few into the pebbles. A model without leaves.
function makeJarRoots(Rng, seed, shape) {
  const { rnd, ran } = jarRandom(Rng, seed, 0x33aa91), r = shape.BOX ? shape.ARC : shape.R - 0.004, turn = shape.ROUND, roots = [], on = shape.BOX ? (a, y) => shape.wall(a, y, 0.004) : shape.FACES ? (a, y) => shape.wall(a, y, 0.004) : shape.RIM ? (a, y) => { const q = shape.inner(y) - 0.004; return [q * Math.cos(a), y, q * Math.sin(a)]; } : (a, y) => [r * Math.cos(a), y, r * Math.sin(a)], many = Math.round(ran(26, 40));
  for (let i = 0; i < many; i++) {
    let a = (i + ran(-0.4, 0.4)) * turn / many, y = shape.first.soil(...(shape.FLAT ? shape.wall(a, shape.MIDDLE, 0.004).filter((_, k) => k !== 1) : [r * Math.cos(a), r * Math.sin(a)])) - ran(0.02, 0.06), way = ran(-0.6, 0.6);
    const b = ran(0.06, 0.5), end = shape.PEBBLES + (rnd() < 0.3 ? -0.05 : ran(0.02, 0.12)), path = [];
    while (y > end) {
      path.push(on(a, y)); way = 0.8 * way + ran(-0.5, 0.5); a += 0.014 * way / r; y -= 0.012;
      if (path.length > 2 && rnd() < 0.30) {
        let a2 = a, y2 = y; const w2 = rnd() < 0.5 ? -1 : 1, twig = [];
        for (let k = 0; k < 5; k++) { twig.push(on(a2, y2)); a2 += w2 * ran(0.005, 0.014); y2 -= ran(0.001, 0.009); }
        roots.push({ path: twig, thick: 0.0009, from: Math.min(0.75, b + 0.2), to: Math.min(0.95, b + 0.4) });
      }
    }
    if (path.length > 2) roots.push({ path, thick: 0.0018, from: b, to: Math.min(0.92, b + 0.4) });
  }
  if (shape.soil !== shape.first.soil) for (const o of roots) { const k = o.path.findIndex(([x, y, z]) => y < shape.soil(x, z) - 0.012); o.path = k < 0 || (k && o.thick < 0.001) ? [] : o.path.slice(k); }   // (what lies bare after the soil has moved is torn off)
  const some = roots.filter(o => o.path.length > 2); roots.length = 0; roots.push(...some);
  const tubes = makeJarTubes(roots.map(o => o.path.length), 4), m = makeJarLeaves([], tubes.mesh); let laid = null;
  for (const o of roots) { o.far = jarFar(o.path); o.whole = o.far[o.far.length - 1]; }
  m.pose = g => { if (laid !== null && Math.abs(g - laid) < 0.008) return 0; laid = g; roots.forEach((o, k) => { const way = g > o.from ? jarAlong(o.path, o.far, o.whole * Math.min(1, (g - o.from) / (o.to - o.from))) : []; tubes.lay(k, way, i => o.thick * (1 - 0.6 * i / o.path.length), i => [i / o.path.length, 0]); }); return 0; };
  return m;
}

// Mold: fine white threads on whatever stays wettest. Most creep outward over the ground as a web, the others stand up in it as fuzz, a few
// millimeters high. ground: how high the soil or the moss is there.
const makeJarMold = (...how) => jarAtOnce(growJarMold(...how));
function* growJarMold(Rng, seed, shape, ground, few) {
  const { rnd, ran } = jarRandom(Rng, seed, 0x4d2f07), PTS = 9, spots = 11, each = Math.round(420 * few), n = spots * each * PTS, position = new Float32Array(3 * n), base = new Float32Array(3 * n), face = new Float32Array(3 * n), look = new Float32Array(2 * n), lines = new Uint32Array(2 * spots * each * (PTS - 1)); let i = 0, at = 0;
  for (let k = 0; k < spots; k++) {
    yield; const a = k * 2.39996 + ran(-0.4, 0.4), d = 0.12 + 0.54 * Math.sqrt((k + 0.5) / spots), cx = d * Math.cos(a) * (shape.BOX ? shape.RX / 0.76 : shape.FACES ? shape.R / 0.76 : 1), cz = d * Math.sin(a) * (shape.BOX ? shape.RZ / 0.76 : shape.FACES ? shape.R / 0.76 : 1), r = ran(0.05, 0.10), late = 0.06 * k;
    for (let t = 0; t < each; t++) {
      const creeps = t < 0.55 * each, b = rnd() * 6.28318, q = r * (creeps ? 0.55 : 0.9) * Math.sqrt(rnd()), x = cx + q * Math.cos(b), z = cz + q * Math.sin(b), born = Math.min(0.84, late + 0.15 + 0.12 * q / r);
      let way = creeps ? b + ran(-0.9, 0.9) : rnd() * 6.28318, px = x, pz = z, up = 0.004; const long = creeps ? r * ran(0.5, 1.3) : 0.5 * r * ran(0.3, 1) * (1.15 - q / r), B = jarInside(shape, [x, ground(x, z) + 0.003, z], 0.02), bow = ran(0.006, 0.016);
      for (let j = 0; j < PTS; j++, i++) {
        const h = j / (PTS - 1), step = long / (PTS - 1); if (j) { way += ran(-0.55, 0.55); px += step * Math.cos(way) * (creeps ? 1 : 0.55 * h + 0.2); pz += step * Math.sin(way) * (creeps ? 1 : 0.55 * h + 0.2); up = creeps ? 0.004 + bow * Math.sin(Math.PI * h) + 0.002 * rnd() : up + step * (1 - 0.6 * h); }
        const p = jarInside(shape, [px, ground(px, pz) + up, pz], 0.014); p[1] = Math.max(p[1], shape.soil(p[0], p[2]) + 0.003); position.set(p, 3 * i); base.set(B, 3 * i); face.set([0, 1, 0], 3 * i); look.set([born, h], 2 * i);
        if (j) { lines[at++] = i - 1; lines[at++] = i; }
      }
    }
  }
  return { n, position, base, face, look, lines, spot(k, g) {   // where point k is when the mold has grown to g, or null (the shader does the same: JAR_MOLD_V, web/jar/glass.js)
    const open = jarRise(look[2 * k], look[2 * k] + 0.15, g); return open > 0 ? [0, 1, 2].map(c => base[3 * k + c] + (position[3 * k + c] - base[3 * k + c]) * open) : null;
  } };
}

// Everything that grows in the jar. detail: {tears: baby's tears' leaves per square unit and layer, big: their size, close: how near
// the cushion moss's tufts stand, sprays and mold: 1, or the share of them a phone gets, shoots: the fig's most when it grows wild (web/jar/wild.js)}
const jarAtOnce = steps => { let r; do r = steps.next(); while (!r.done); return r.value; };   // (all the steps of something that is made in steps)
// past: what shaking the jar did to all of it (web/jar/grow.js, jarPast)
const makeJarPlants = (Rng, seed, detail, past, kind, wild) => { const plants = jarAtOnce(growJarPlants(Rng, seed, detail, past, kind, wild)); Object.assign(JAR_SHAPE, plants.shape); return plants; };
const jarPast = (shaken, soil) => ({ events: shaken.events.slice(), young: shaken.young.slice(), mixed: shaken.mixed, times: shaken.times, soil });   // the jar's history as it is now (makeJarSpin). soil: how much higher it lies than when it was planted, or null
const JAR_SHOOTS = 680;   // stonecrop's shoots per square unit
// Where the fern's runners make new crowns: [{at, born: after how many years}]
function jarNewCrowns(Rng, seed, shape, [x0, z0]) {
  const { ran } = jarRandom(Rng, seed, 0x6be2), many = shape.FITS < 0.8 ? 3 : 4, a0 = ran(0, 6.28); return Array.from({ length: many }, (_, k) => { const a = a0 + k * 2.39996, d = ran(0.17, 0.32), [x, , z] = jarInside(shape, [x0 + d * Math.cos(a), shape.soil(x0, z0), z0 + d * Math.sin(a)], 0.09); return { at: [x, shape.soil(x, z), z], born: 0.45 * k }; });
}
function* growJarPlants(Rng, seed, detail, past = JAR_NO_PAST, kind = 'jar', wild = false) {   // wild: with room for all that goes on growing if nobody trims it (web/jar/wild.js)
  const shape = makeJarShape(Rng, seed, past, kind), { soil } = shape, { plan, now } = jarPlanNow(makeJarPlan(Rng, seed, shape.first), shape, past), { domes } = now;
  const ground = (x, z) => domes.reduce((y, { at, r, flat }) => { const q = 1 - ((x - at[0]) ** 2 + (z - at[2]) ** 2) / (r * r); return q > 0 ? Math.max(y, at[1] + flat * r * Math.sqrt(q) + 0.012) : y; }, soil(x, z));   // the soil, or the moss on it
  const dry = shape.SET === 1, tears = { ...plan.tears, ground, many: dry ? JAR_SHOOTS / (detail.big * detail.big) : detail.tears, big: detail.big, shoots: dry, hard: dry ? domes.map(o => [o.at[0], o.at[2], o.r + 0.012]) : [] }, models = []; const many = wild ? detail.shoots || JAR_WILD.SHOOTS : 0; if (dry) tears.runners = Math.round(JAR_WILD_DRY.RUNNERS * many); shape.SPREAD = dry && wild ? JAR_WILD_DRY.TABLE : 0; yield;   // (SPREAD: how far out they lie on the table)
  const [fig, moreFig] = dry ? makeJarPearls(Rng, seed, shape, { ...plan.fig, around: tears.hard }, past, Math.round(JAR_WILD_DRY.STRINGS * many)) : makeJarFig(Rng, seed, shape, plan.fig, past, many);
  for (const make of dry ? [() => makeJarJade(Rng, seed, shape, { at: plan.fern, ...plan.jade }, past), () => makeJarRosettes(Rng, seed, shape, plan.nerves, 1, past), () => makeJarRosettes(Rng, seed, shape, plan.spikes, 2, past), () => growJarTears(Rng, seed, shape, tears, false, past), () => fig,
                             () => makeJarCactus(Rng, seed, shape, plan.domes, past), () => makeJarRoots(Rng, seed, shape), () => growJarTears(Rng, seed, shape, tears, true, past), () => moreFig] : [() => makeJarFern(Rng, seed, shape, plan.fern, past), () => makeJarNerve(Rng, seed, shape, plan.nerves, past), () => makeJarSpike(Rng, seed, shape, plan.spikes, detail.sprays, past), () => growJarTears(Rng, seed, shape, tears, false, past), () => fig,
                      () => makeJarCushion(Rng, seed, shape, plan.domes, detail.close, 0, past), () => makeJarRoots(Rng, seed, shape), () => growJarTears(Rng, seed, shape, tears, true, past), () => moreFig, ...(wild ? [() => makeJarFern(Rng, seed, shape, plan.fern, past, jarNewCrowns(Rng, seed, shape, now.fern))] : [])]) { yield; const m = make(); models.push(m.next ? yield* m : m); }   // (in JAR_PLANTS' order)

  // How much light reaches each leaf past the others: a grid of how much leaf lies in each cell, looked through in five directions.
  const G = 42, GY = 36, X0 = -Math.max(0.8, shape.R + 0.03), Y0 = 0.18, cell = -2 * X0 / G, thick = new Float32Array(G * G * GY), clear = new Float32Array(G * G * GY);
  const cellOf = (x, y, z) => { const i = Math.floor((x - X0) / cell), j = Math.floor((y - Y0) / cell), k = Math.floor((z - X0) / cell); return i < 0 || j < 0 || k < 0 || i >= G || j >= GY || k >= G ? -1 : (j * G + k) * G + i; };
  for (const [kind, m] of models.entries()) {
    yield; m.pose(1); if (past.events.length && JAR_CARED[kind] !== null) jarTumble(shape, m, JAR_CARED[kind], { chain: past.events }, ground); m.full = m.matrix.slice(); if (kind > 5) continue;   // (full: where each leaf is when it is full grown. What outgrows its place isn't there as a rule)
    for (let i = 0; i < m.n; i++) { const c = cellOf(m.at[3 * i], m.at[3 * i + 1], m.at[3 * i + 2]), j = 16 * i, M = m.matrix; if (c >= 0) thick[c] += (m.area || 0.78) * Math.hypot(M[j], M[j + 1], M[j + 2]) * Math.hypot(M[j + 4], M[j + 5], M[j + 6]); }
  }
  yield;
  const block = 0.62 / (cell * cell);
  for (let j = 0; j < GY; j++) for (let k = 0; k < G; k++) for (let i = 0; i < G; i++) {
    if (i + k === 0 && (j & 3) === 3) yield; let sum = 0;
    for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let through = 0;
      for (let s = 1; s < 9; s++) { const a = i + dx * s, b = j + s, c = k + dz * s; if (a < 0 || b >= GY || c < 0 || a >= G || c >= G) break; through += thick[(b * G + c) * G + a]; }
      sum += Math.exp(-block * through);
    }
    clear[(j * G + k) * G + i] = sum / 5;
  }
  yield; for (const m of models) for (let i = 0; i < m.n; i++) { const c = cellOf(m.at[3 * i], m.at[3 * i + 1], m.at[3 * i + 2]); m.shade[i] = c < 0 ? 1 : clear[c]; }
  const open = (x, y, z) => { const c = cellOf(x, y + 0.03, z); return c < 0 ? 1 : clear[c]; };   // (how much light reaches a place past the leaves, about)
  for (const m of models) if (m.built) jarUpright(m);
  yield;
  return { seed, shape, past, plan, now, wild, models, mold: yield* growJarMold(Rng, seed, shape, ground, detail.mold), ground, open };
}
