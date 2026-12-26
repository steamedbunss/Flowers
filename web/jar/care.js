// How the Jar's plants grow and are doing, by the hour, at the pace of real ones: some fill their place within a year,
// others take three. How fast depends on the light, the CO2 in the air, the warmth and their health. Each shows one kind of
// trouble before the others do: the nerve plant flops when the soil is dry or the jar is cold, spike moss scorches in direct
// sun, the fern's tips brown in dry air, baby's tears spreads over its neighbours, creeping fig climbs up to the lid, and
// mold comes when the jar stays too wet. Put right, they grow back; a plant left in trouble uses up its reserves and dies.
// Only numbers, no drawing, so checks/check_jar.py can run it in node. The growth goes by the sources in README.md, Jar
// Garden (for cushion moss, and for how long each lives on without water or light, there was none: those are estimates).
// The open bowl has six others, which like it dry (set 1; the damp jar's are set 0): thick leaves hold water for weeks, so thirst shows late,
// as wrinkles, and too much water kills sooner than too little: in soaked soil their roots rot, and the leaves turn yellow and glassy. (For the bowl's six, too: how long each fills its place goes by the
// sources; how long it lives on without water, in soaked soil or in the dark, was not to be found: those are estimates.)
//   for each plant (in JAR_PLANTS' order, web/jar/plants.js), 0..1:
//     grown  how much of its place it fills      vigor  its reserves (0: it dies)      dead  0 or 1
//     limp   how far it hangs         burnt  the share of its leaves that are brown       cut  the share cut off, growing back      had  how grown it was before it broke (0: it is whole)
//   for the jar, 0..1:
//     wet    how foggy the glass was over the last day      light  how light it was over the last days      mold, yellow (leaves, from too much water)
//     tears, fig   how far those two (in the bowl: stonecrop and the string of pearls) have outgrown their place        hurt  whether leaves are browning now
//   set  which six they are
// Left untrimmed, the plants go on: the damp jar's until the glass stops them, the bowl's over its rim and the table. For each plant:
//     wild   for how many years of good growing it has gone on beyond its place (web/jar/wild.js and wild_dry.js draw that; the jade plant: how much larger it gets, web/jar/jade.js)      thin  the share of its leaves it has lost in the others' shade      gone  how far a dead one has rotted away
//   snip  the share of all that which the scissors have cut off so far, while they are at it
// How much light the plants take from one another, and how long one lives in their shade, was not to be found: those are estimates.
function makeJarCare() {
  const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x, STEP = 0.1, DAY = 24, MONTH = 30.4 * DAY;
  const FERN = 0, NERVE = 1, SPIKE = 2, TEARS = 3, FIG = 4, CUSHION = 5, ALL = [FERN, NERVE, SPIKE, TEARS, FIG, CUSHION];
  const NAMES = ['The fern', 'The nerve plant', 'Spike moss', 'Baby\u2019s tears', 'Creeping fig', 'Cushion moss'];
  const THIRSTY = [26, 36, 26, 30, 18, 24];         // % water in the soil below which it begins to hang; 14 lower it hangs as far as it goes:
  const LIMP = [0.55, 1, 0.5, 0.8, 0.5, 0.8];
  const COLD = 17.3;                                // °C: colder than this the nerve plant hangs too
  const SUN = [0.5, 0.6, 1, 0.65, 0.25, 0.8];       // how easily direct sun scorches it
  const SUN_OK = 0.28, HEAT_OK = 30, AIR_OK = 0.64, SOAKED = 84;   // more direct sun, °C, or water in the soil than this harms; so does air drier than this
  const START = [0.42, 0.42, 0.38, 0.34, 0.30, 0.48];   // how grown the young plants are when they are planted
  const MONTHS = [36, 22, 11, 8, 12, 36];           // and how long each then takes to fill its place, with everything on Auto
  const USUAL = 0.44;                               // what a day on Auto gives them, of the best light, air and warmth
  const LEAF = [0.20, 0.20, 0.15, 0.25, 0.12, 0.08];   // each one's share of all the leaf in a full jar
  const DRY_DAYS = [16, 14, 20, 12, 30, 120], WET_DAYS = [40, 25, 40, 25, 30, 90], DARK_DAYS = 75, BURNT_DAYS = 10, MOLD_DAYS = 45, TORN_DAYS = 21;   // how long the reserves last: hanging dry, in soaked soil, in the dark, with no green leaf, under mold, torn out on dry soil
  const DARK = 0.09;                                // less light than this, over the days, is too little to live on
  const BACK = 4;                                   // so many times as quickly a plant with roots replaces what broke off it (an estimate)
  const YEAR = 365 * DAY, FERN_FROM = 0.80, THINS = 110, SHADED = 260, ROTS = 300;   // from where the fern sends out runners, or the jade plant gets larger than its place; and in days: how quickly each loses its leaves in the shade, how long it lives with hardly any left, how long a dead one takes to rot away
  const MUCH = 0.75, SOME = 0.4;   // more than Auto ever lets grow: of what outgrew its place, and of the fern's new crowns, in years
  const TOO_BIG = 0.6;                              // Auto trims from here on (and it is told as trouble a little later)
  // The numbers of either set, by the same names. SPAN: so much lower than THIRSTY it hangs as far as it goes; FLAGS, PERKS: hours until it hangs, and until it has picked itself up again; GROWS: % water below which it stands still; SPILLS: days until the two that spread have outgrown their place;
  // NEED: which share of the light each needs to keep all its leaves; SHADE: how much of it the string (or the fig), the fern (the jade plant) and the mat take from it when they are at their largest
  const SETS = [{ NAMES, THIRSTY, LIMP, SUN, SUN_OK, HEAT_OK, SOAKED, START, MONTHS, USUAL, LEAF, DRY_DAYS, WET_DAYS, DARK_DAYS, SPAN: 14, FLAGS: 4, PERKS: 1.2, ROT: 10, GROWS: 30, ROOTS_FROM: 24, SPILLS: [75, 100], NEED: [0.45, 0.42, 0.40, 0.38, 0.30, 0.45], SHADE: [[0.40, 0, 0], [0.55, 0.45, 0.55], [0.55, 0.40, 0.75], [0.65, 0.45, 0], [0, 0.10, 0], [0.55, 0.40, 0.95]] }, {
    NAMES: ['The jade plant', 'The echeveria', 'The zebra plant', 'Stonecrop', 'String of pearls', 'The cactus'],
    THIRSTY: [8, 7, 7, 6.5, 9, 3], LIMP: [0.8, 0.9, 0.6, 0.8, 1, 0.4], SUN: [0.4, 0.35, 1, 0.25, 0.9, 0.2], SUN_OK: 0.5, HEAT_OK: 35, SOAKED: 46,
    START: [0.52, 0.42, 0.42, 0.34, 0.30, 0.52], MONTHS: [40, 24, 30, 12, 9, 60], USUAL: 0.50, LEAF: [0.30, 0.18, 0.14, 0.18, 0.14, 0.06],
    DRY_DAYS: [110, 90, 120, 100, 45, 300], WET_DAYS: [25, 18, 22, 24, 12, 20], DARK_DAYS: 110, SPAN: 6, FLAGS: 72, PERKS: 36, ROT: 14, GROWS: 6, ROOTS_FROM: 6, SPILLS: [110, 110],
    NEED: [0.50, 0.60, 0.32, 0.35, 0.30, 0.50], SHADE: [[0, 0, 0], [0.20, 0.30, 0.80], [0.20, 0.30, 0.55], [0.25, 0.30, 0], [0, 0.10, 0.10], [0.20, 0.25, 0.60]] }], of = c => SETS[c.set || 0];
  const zeros = () => ALL.map(() => 0), NONE = zeros(), LEANS = 0.15, LIES = 0.55;   // (from here on a plant stands crooked, and lies on its side)
  const fresh = (set = 0) => ({ set, grown: SETS[set].START.slice(), vigor: ALL.map(() => 1), dead: zeros(), limp: zeros(), burnt: zeros(), cut: zeros(), had: zeros(), wet: 0.2, light: 0.4, mold: 0, yellow: 0, tears: 0, fig: 0, hurt: 0, wild: zeros(), thin: zeros(), gone: zeros(), snip: 0 });
  const most = a => a.reduce((k, v, i) => v > a[k] ? i : k, 0);
  // No two plants are equally quick: how quick each of this jar's is, 0.75 to 1.25.
  const speeds = seed => ALL.map(i => { let x = Math.imul((seed ^ (0x9e3779b9 * (i + 1))) >>> 0, 0x85ebca6b); x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35); return 0.75 + 0.5 * ((x ^ (x >>> 16)) >>> 0) / 4294967296; });
  // How full the jar is. For the air: how much living leaf there is, and how much dead (0..1).
  const fullOf = c => ALL.reduce((sum, i) => sum + of(c).LEAF[i] * c.grown[i], 0);
  const rise = (a, b, x) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); }, beyond = (c, i, years) => (i ? rise(0, years, c.wild[i]) : rise(SOME, SOME + years, c.wild[i])) * (1 - c.dead[i]);   // (0 .. 1: how far it has come with that)
  const leafOf = c => ALL.reduce((sum, i) => sum + of(c).LEAF[i] * c.grown[i] * (1 - c.dead[i]) * (1 - c.burnt[i]) * (1 - c.cut[i]) * (1 - c.thin[i]), 0) + 0.12 * beyond(c, FERN, 2.5) + 0.12 * beyond(c, TEARS, 1.5) * (1 - c.thin[TEARS]) + 0.40 * beyond(c, FIG, 2.2);
  const rotOf = c => ALL.reduce((sum, i) => sum + of(c).LEAF[i] * c.grown[i] * Math.min(1, c.dead[i] * (1 - c.gone[i]) + c.burnt[i] * (1 - c.dead[i]) + 0.3 * c.cut[i]), 0) + 0.05 * (beyond(c, FERN, 2.5) + beyond(c, TEARS, 1.5) + beyond(c, FIG, 2.2));   // (beyond their place, old shoots die all the time)
  // Whether the plants are to be built with room to go on growing (web/jar/wild.js), or (still) needn't be
  const wilds = c => (c.wild[TEARS] > 0 || c.wild[FIG] > 0 || c.wild[FERN] > SOME - 0.05 || c.tears > 0.85 || c.fig > 0.85), tame = c => !c.wild.some(w => w > 0) && c.tears < 0.3 && c.fig < 0.3;
  const beyondOf = c => [Math.max(0, c.wild[FERN] - SOME), 0, 0, c.wild[TEARS], c.wild[FIG], 0];   // for how many years each has gone on beyond its place, as it is drawn
  // How much of the room above the soil the plants fill, 0..1 (after what was measured of the drawn ones: checks/check_jar.py): kept tidy, about half of it. In the open bowl, of all the room
  // they ever take up, on the table, too: kept tidy, less than half
  const filled = c => c.set ? clamp01(0.40 * Math.pow(ALL.reduce((sum, i) => sum + of(c).LEAF[i] * c.grown[i] * (1 - c.gone[i]), 0), 0.6) + 0.03 * c.tears + 0.03 * c.fig + 0.55 * (0.55 * rise(0.3, 2.3, c.wild[FIG]) + 0.35 * rise(0.3, 2.3, c.wild[TEARS]) + 0.1 * beyond(c, FERN, 2.5))) : clamp01(0.52 * Math.pow(ALL.reduce((sum, i) => sum + of(c).LEAF[i] * c.grown[i] * (1 - c.gone[i]), 0), 0.6) + 0.07 * c.tears + 0.07 * c.fig + 0.34 * (0.5 * beyond(c, FIG, 2) + 0.3 * beyond(c, TEARS, 1.5) + 0.2 * beyond(c, FERN, 2.5)));
  // How much of the light the others leave each plant: fig on the glass, the mat of baby's tears, the fern above. Nothing is taken while those are no larger than Auto lets them grow.
  const crowded = c => (c.tears > MUCH || c.fig > MUCH || c.wild[FERN] > SOME);
  function shares(c) {
    if (!crowded(c)) return ALL.map(() => 1);
    const F = 0.22 * rise(MUCH, 1, c.fig) + 0.63 * beyond(c, FIG, 2.2), M = (0.45 * rise(MUCH, 1, c.tears) + 0.55 * beyond(c, TEARS, 1.5)) * (1 - c.thin[TEARS]), C = 0.8 * beyond(c, FERN, 2.5), left = (f, l, m) => (1 - f * F) * (1 - l * C) * (1 - m * M);
    return of(c).SHADE.map(k => left(...k));
  }

  // What browns a plant's leaves now, as shares an hour: {sun, heat, air (dry), soil (bone dry)}.
  function harm(i, { soil, humid, air, direct }, set = 0) {
    const { SUN, SUN_OK, HEAT_OK } = SETS[set]; if (set) return { sun: 0.08 * SUN[i] * clamp01((direct - SUN_OK) / 0.45), heat: 0.05 * clamp01((air - HEAT_OK) / 4), air: 0, soil: i === CUSHION ? 0 : 0.0004 * clamp01((1.5 - soil) / 1.5) };
    return { sun: 0.12 * SUN[i] * clamp01((direct - SUN_OK) / 0.45), heat: 0.05 * clamp01((air - HEAT_OK) / 3),
             air: i === FERN ? 0.008 * clamp01((AIR_OK - humid) / 0.1) : 0, soil: i === CUSHION ? 0 : 0.006 * clamp01((10 - soil) / 6) };
  }
  const sum = h => h.sun + h.heat + h.air + h.soil;
  const litBy = ({ direct, soft, lamp = 0 }) => direct + 0.8 * (soft + lamp);   // how much light the leaves get
  const tooDark = (c, now, day) => (day ? litBy(now) : c.light) < DARK;   // too little to grow by. day: whether it is bright outside; if not, the light of the last days tells

  // On by h hours. now: {soil: %, humid: 0..1, air: °C, direct, soft: the light coming in, lamp: the lamp's, fog, lid: 0..1, co2: ppm, spores: 0..1
  // and larvae: how many (web/jar/guests.js), speeds; what turning the jar did (web/jar/spin.js), 0..1: lean and loose of each plant, litter and upset for the jar}
  function step(c, h, now) { for (let left = h; left > 1e-9; left -= STEP) one(c, Math.min(left, STEP), now); }
  function one(c, h, now) {
    const { soil, air, fog, lid, co2 = 500, spores = 0.5, larvae = 0, speeds: quick, lean = NONE, loose = NONE, litter = 0, upset = 0 } = now, lit = litBy(now), { THIRSTY, LIMP, SOAKED, START, MONTHS, USUAL, DRY_DAYS, WET_DAYS, DARK_DAYS, SPAN, FLAGS, PERKS, ROT, ROOTS_FROM, SPILLS, NEED } = of(c), damp = !c.set;
    const gains = lit / (lit + 0.35) * Math.min(1.6, Math.max(0, co2 - 50) / (co2 + 250) / 0.6) * clamp01((air - 12) / 9) * (1 - 0.4 * clamp01((larvae - 30) / 40)) / USUAL;   // (many larvae eat at the roots)
    c.hurt = 0; c.light += (lit - c.light) * (1 - Math.exp(-h / 72));
    const dark = clamp01((DARK - c.light) / 0.05), share = shares(c), dims = k => k < 1 && lit > 0 ? k * (lit + 0.35) / (lit * k + 0.35) : 1;
    for (const i of ALL) {
      if (c.dead[i]) { if (c.burnt[i] > 0.9) c.gone[i] = Math.min(1, c.gone[i] + h / (ROTS * DAY)); c.limp[i] += (1 - c.limp[i]) * (1 - Math.exp(-h / 40)); c.burnt[i] += (1 - c.burnt[i]) * (1 - Math.exp(-h / 60)); continue; }
      let want = LIMP[i] * clamp01((THIRSTY[i] - soil) / SPAN);
      if (damp && i === NERVE) want = Math.max(want, 0.7 * clamp01((COLD - air) / 0.9));
      if (i !== CUSHION) want = Math.max(want, 0.75 * clamp01((loose[i] - 0.35) / 0.5));   // (torn roots drink less; moss has none)
      c.limp[i] += (want - c.limp[i]) * (1 - Math.exp(-h / (want > c.limp[i] ? FLAGS : PERKS)));   // (it hangs slowly and picks itself up quickly)
      { const need = NEED[i] / (quick ? quick[i] : 1), to = share[i] < 1 ? clamp01((need - share[i]) / (0.8 * need)) : 0; if (to > 0 || c.thin[i] > 0) { c.thin[i] += (to - c.thin[i]) * (1 - Math.exp(-h / ((to > c.thin[i] ? THINS : 0.5 * THINS) * DAY))); if (to === 0 && c.thin[i] < 0.004) c.thin[i] = 0; } }   // (a quick one keeps up better)
      const by = sum(harm(i, now, c.set || 0));
      if (by > 0) c.burnt[i] = Math.min(1, c.burnt[i] + by * h); else c.burnt[i] = Math.max(0, c.burnt[i] - h / (50 * DAY));   // new leaves take the brown ones' place
      c.cut[i] = Math.max(0, c.cut[i] - h / (35 * DAY)); c.hurt = Math.max(c.hurt, by);
      const back = c.had[i] > c.grown[i] ? BACK : 1; if (back === 1) c.had[i] = 0;
      c.grown[i] = Math.min(1, c.grown[i] + back * (1 - START[i]) * (quick ? quick[i] : 1) * gains * dims(share[i]) * thrives(c, i, soil) * (1 - 0.8 * loose[i]) * (1 - 0.5 * upset) * Math.min(1, (1.02 - c.grown[i]) / 0.10) * h / (MONTHS[i] * MONTH));
      // its reserves: what uses them up, a day; with nothing wrong they come back
      const uses = clamp01((THIRSTY[i] - soil) / SPAN) / DRY_DAYS[i] + c.yellow / WET_DAYS[i] + dark / DARK_DAYS + Math.max(0, 2 * c.burnt[i] - 1) / BURNT_DAYS + Math.max(0, 2 * c.mold - 1) / MOLD_DAYS + (i !== CUSHION ? Math.max(0, 2 * loose[i] - 1) * (1 - 0.6 * clamp01((soil - ROOTS_FROM) / 10)) / TORN_DAYS : 0) + clamp01((c.thin[i] - 0.85) / 0.15) / SHADED;   // (torn out, it takes root where it lies, if the soil is moist: web/jar/spin.js)
      c.vigor[i] = Math.min(1, c.vigor[i] + (uses > 0.002 ? -uses : 1 / 20) * h / DAY);
      if (c.vigor[i] <= 0) { c.vigor[i] = 0; c.dead[i] = 1; }
    }
    c.wet += (Math.min(1, fog) - c.wet) * (1 - Math.exp(-h / 20));
    const drive = 1.6 * clamp01((c.wet - 0.42) / 0.2) + clamp01((soil - SOAKED) / ROT);
    // Mold: from the spores that are always there, slowly at first; on dead leaves, and where leaves on the glass hold the damp, faster
    if (drive > 0 && lid < 0.5) c.mold = Math.min(1, c.mold + drive * (0.5 + spores) * (0.8 + rotOf(c) + 1.5 * litter + 0.3 * c.fig) * (c.mold + 0.05) * (1.1 - c.mold) * 0.55 * h / DAY);
    else c.mold = Math.max(0, c.mold - h / ((lid > 0.5 ? 3 : 14) * DAY));
    const soaked = clamp01((soil - SOAKED) / ROT); c.yellow += (soaked - c.yellow) * (1 - Math.exp(-h / ((soaked > c.yellow ? 5 : 8) * DAY)));
    if (c.grown[TEARS] > 0.9 && !c.dead[TEARS]) c.tears = Math.min(1, c.tears + gains * thrives(c, TEARS, soil) * h / (SPILLS[0] * DAY));
    if (c.grown[FIG] > 0.9 && !c.dead[FIG]) c.fig = Math.min(1, c.fig + gains * thrives(c, FIG, soil) * h / (SPILLS[1] * DAY));
    for (const [i, on] of [[FERN, c.grown[FERN] > FERN_FROM], [TEARS, c.tears >= 1], [FIG, c.fig >= 1]]) if (on && !c.dead[i]) c.wild[i] += (quick ? quick[i] : 1) * gains * dims(share[i]) * thrives(c, i, soil) * h / YEAR;
  }
  const thrives = (c, i, soil) => soil < of(c).GROWS || c.dead[i] ? 0 : (1 - c.limp[i]) * (1 - c.burnt[i]);
  // Trimming, from its share p to q (0..1): first the brown leaves come off, and what outgrew its place goes back. A dead
  // plant is taken out, and at the end a young one stands in its place.
  function trim(c, p = 0, q = 1) {
    const off = x => clamp01(2 * x), clean = x => clamp01(2 * x - 1), rest = (f, a, b) => f(a) >= 1 ? 0 : (1 - f(b)) / (1 - f(a));
    for (const i of ALL) { c.cut[i] = Math.max(c.cut[i], Math.min(0.9, 1.3 * c.burnt[i] * off(q))); c.burnt[i] *= rest(clean, p, q); }
    const k = rest(x => x, p, q); c.tears *= k; c.fig *= k;
    c.snip = q >= 1 ? 0 : q; if (q >= 1) c.wild = zeros();
    if (q >= 1) for (const i of ALL) if (c.dead[i]) { c.dead[i] = c.limp[i] = c.burnt[i] = c.cut[i] = c.had[i] = c.thin[i] = c.gone[i] = 0; c.grown[i] = of(c).START[i]; c.vigor[i] = 1; }
  }
  const canTrim = c => c.tears > 0.08 || c.fig > 0.08 || c.wild[FERN] > 0.25 || Math.max(...c.burnt, ...c.dead) > 0.08;
  const autoTrim = c => c.tears > TOO_BIG || c.fig > TOO_BIG || Math.max(...c.dead) > 0 || (c.hurt === 0 && Math.max(...c.burnt) > 0.2);   // (brown leaves once nothing browns more of them)

  // What is the matter with plant i, or (no i) with the whole jar, the worst first: [what, which plant or null]; null: all is
  // well. In GOOD it is on the mend. says puts it in a few words for the panel: [text, whether it is trouble];
  // web/jar/words.js in more.
  const GOOD = ['up', 'drying', 'new', 'rooting', 'crooked', 'over', 'wild', 'gone', 'shaded'];
  function state(c, now, i = null) {
    const all = i === null, living = a => a.map((x, k) => c.dead[k] ? 0 : x), limp = all ? most(living(c.limp)) : i, burnt = all ? most(living(c.burnt)) : i, h = harm(burnt, now, c.set || 0), { THIRSTY } = of(c), big = [c.tears, c.fig].map(x => x > TOO_BIG + 0.05);
    const lies = k => c.dead[k] && c.gone[k] < 0.25, over = c.wild[TEARS] > 0.25 || c.wild[FIG] > 0.25, shaded = all ? most(living(c.thin)) : i;   // (lies: dead, and still to be seen)
    if (all ? ALL.some(lies) : c.dead[i]) return !all && !lies(i) ? ['gone', i] : ['dead', all ? ALL.find(lies) : i];
    if (c.light < DARK && Math.min(...c.vigor) < 0.93) return ['dark', i];
    const { lean = NONE, loose = NONE, litter = 0 } = now, tipped = all ? most(lean) : i, torn = all ? most(loose) : i;
    if (lean[tipped] > LIES) return ['fallen', tipped];
    if (all && litter > 0.02) return ['litter', null];
    if (c.limp[limp] > 0.15) return [now.soil < THIRSTY[limp] ? 'dry' : !c.set && now.air < COLD && limp === NERVE ? 'cold' : loose[limp] > 0.3 ? 'rooting' : 'up', limp];
    if (all && c.mold > 0.1) return [now.lid > 0.5 ? 'drying' : 'mold', null];
    if (c.burnt[burnt] > 0.1 && sum(h) > 0) return [['sun', 'heat', 'air', 'soil'].reduce((a, b) => h[b] > h[a] ? b : a), burnt];
    if (c.yellow > 0.25 && (all || c.set || i === NERVE || i === TEARS)) return ['yellow', i];
    if (c.thin[shaded] > 0.3 && !c.dead[shaded] && (!all || c.vigor[shaded] < 0.9)) return ['shaded', shaded];
    if (over && all) return ['over', null];
    if (over && c.wild[i] > 0.25) return ['wild', i];
    if (all && big[0] && big[1]) return ['both', null];
    if (big[0] && (all || i === TEARS)) return ['tears', TEARS];
    if (big[1] && (all || i === FIG)) return ['fig', FIG];
    if (c.burnt[burnt] > 0.1) return ['brown', burnt];
    if (lean[tipped] > LEANS) return ['crooked', tipped];
    if (loose[torn] > 0.3 && !c.dead[torn]) return ['rooting', torn];
    const cut = all ? most(c.cut) : i;
    return c.cut[cut] > 0.1 ? ['new', cut] : null;
  }
  function says(c, now) {
    const it = state(c, now);
    if (!it) return null;
    const [what, i] = it, name = i === null ? '' : of(c).NAMES[i];
    if (c.set) { const own = { dry: `${name} wrinkles: the soil is dry`, up: `${name} is filling up again`, both: 'Stonecrop and the pearls need a trim', tears: 'Stonecrop is taking over: trim it', fig: 'The pearls hang long: trim them', soil: `${name} is shriveling: the soil is dry`,
                               yellow: 'Yellow, soft leaves: too much water', fallen: `${name} has come loose`, crooked: `${name} leans and grows on`, gone: `${name} has withered away` }[what]; if (own) return [own, !GOOD.includes(what)]; }
    return [{ dead: `${name} has died`, dark: 'Too dark: they live on their reserves', dry: `${name} droops: the soil is dry`, cold: `${name} droops: too cold`, up: `${name} is picking up again`, mold: 'White mold: too wet, open the lid', drying: 'The mold is drying up',
              sun: `${name} is scorched: too much sun`, heat: `${name} is scorched: too hot`, air: `${name}\u2019s tips are brown: dry air`, soil: `${name} is browning: the soil is dry`,
              yellow: 'Yellow leaves: too much water', both: 'Baby\u2019s tears and the fig need a trim', tears: 'Baby\u2019s tears is taking over: trim it', fig: 'Creeping fig is up at the lid: trim it',
              fallen: i === FIG ? 'Creeping fig hangs off the glass' : `${name} has come loose`, crooked: i === FIG ? 'Creeping fig hangs a little' : `${name} leans and grows on`, litter: 'Broken leaves lie on the soil', over: 'Overgrown', wild: 'Growing on without a trim', gone: `${name} has rotted away`, shaded: `${name} fades in the shade`, rooting: `${name} is taking root again`,
              brown: 'Brown leaves: trim them off, or wait', new: 'New leaves are coming' }[what], !GOOD.includes(what)];
  }
  return { SETS, of, ALL, NAMES, THIRSTY, SOAKED, TOO_BIG, START, MONTHS, DARK, fresh, speeds, fullOf, leafOf, rotOf, wilds, tame, beyondOf, filled, harm, tooDark, step, trim, canTrim, autoTrim, GOOD, state, says };
}
if (typeof module !== 'undefined') Object.assign(module.exports, { makeJarCare });
