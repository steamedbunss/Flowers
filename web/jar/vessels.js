// What the plants can stand in: round glass containers with a lid, an open bowl, two tanks of flat glass, two glass houses with a pitched roof, and a many-sided one of glass and brass. Only numbers, no drawing, so checks/check_jar.py can run it in node.
// Those with a lid all have the same straight foot, as wide as the jar's, up to well above the soil: the ground, what turning and shaking do to it, and where
// things are planted (web/jar/plants.js, ground.js, spin.js) are the same in each. Above that each has its own shoulder, neck, mouth and lid.
// Lengths are the jar's own (JAR_SIZE, web/jar/plants.js).
//   shoulder, neck: between these heights the glass draws in; curve: how (a first number: how late it begins; a second one under 1 meets the neck at an edge, over 1 runs into it smoothly)
//   mouth: how wide it is open; top: its rim; lid: 'cork' or 'glass'; aside: which way the lid is moved when it is opened, [x, z] (the lamp stands at the left, the mister comes from the right)
const JAR_VESSELS = {
  jar: { name: 'Jar', shoulder: 1.24, neck: 1.60, mouth: 0.47, top: 1.74, curve: [2.1, 0.62], lid: 'cork', aside: [-1, 0] },
  bottle: { name: 'Bottle', shoulder: 0.78, neck: 1.74, mouth: 0.17, top: 2.02, curve: [2.7, 1.75], lid: 'cork', aside: [-1, 0] },
  tall: { name: 'Tall', shoulder: 1.52, neck: 1.74, mouth: 0.55, top: 1.86, curve: [2.2, 0.70], lid: 'glass', aside: [-0.2, -0.98] },
  low: { name: 'Low', shoulder: 0.98, neck: 1.14, mouth: 0.56, top: 1.25, curve: [2.1, 0.62], lid: 'cork', aside: [-1, 0] },
  bowl: { name: 'Bowl', shoulder: 0.52, neck: 0.62, mouth: 0.774, top: 0.62, lid: null, foot: 0.45, wide: 0.40, set: 1 },
  aquarium: { name: 'Aquarium', box: [0.957, 0.487], floor: 0.022, top: 1.216, lid: 'sheet', climb: 1.06, arc: 0.76, gap: 4 },
  tank: { name: 'Tank', box: [0.548, 0.548], floor: 0.060, top: 1.660, lid: 'door', climb: 1.50, arc: 0.50, lip: 0.615, fits: 0.88, vent: 0.16 },
  case: { name: 'Wardian', box: [0.690, 0.496], floor: 0.075, eaves: 1.010, top: 1.420, lid: 'sash', climb: 0.97, arc: 0.62, gap: 1.5, sash: { x: 0.690, from: 0, to: 1, wide: 1.42 }, reach: { nozzle: [0.26, 1.36, 0.80], way: [-0.44, -0.66, -0.62], lean: 0.80, over: [0.05, 0.98, 0.52] } },
  greenhouse: { name: 'Greenhouse', box: [0.856, 0.418], floor: 0.050, eaves: 0.965, top: 1.331, lid: 'vent', climb: 0.925, arc: 0.70, gap: 12, sash: { x: 0.428, from: 0.05, to: 0.72, wide: 1.36 }, reach: { nozzle: [0.20, 1.48, 0.42], way: [-0.42, -0.74, -0.54], lean: 0.62, over: [0.04, 0.98, 0.32] } },
  geometric: { name: 'Geometric', faces: 0.62, lid: null, set: 1 },
};
// The tanks: box: how far their glass is from the middle, to the sides and to the front and back; floor: how high their bottom lies.
//   aquarium: a 10-gallon fish tank, 51 x 27 x 32 cm, under a sheet of glass, which is pushed back to open it. Its cover lies loosely on: gap: how much more damp air gets out all round it than past the jar's cork (an estimate: it then wants water every month or two)
//   tank: a terrarium that opens at the front, 30 x 30 x 45 cm, in a black frame. lip: how high its low front pane reaches; over that are a strip of vents and the door. vent: how far open the vents always are, against the jar's mouth (an estimate: so the
//   glass stays mostly clear, the air inside is a little under 90 % damp, as keepers of such tanks report, and it wants water once a month); fits: how large its fern grows, against the jar's
// Two glass houses, their ridge from side to side: eaves: where their roof begins; top: the ridge. sash: what opens in the front half of the roof: x: how far to both sides it reaches, from .. to: from the ridge (0) to the eaves (1), wide: how far it swings up (radians)
//   case: a Wardian case, 36 x 26 x 37 cm, on a wooden tray: the whole front of its roof lifts. It is closed, but not sealed (gap)
//   greenhouse: one for the windowsill, 45 x 22 x 35 cm: many small panes, set loosely in a white frame (gap: an estimate, as are the others), and a vent in its roof
// geometric: twelve faces of glass, each with five equal sides (this long: faces), held by strips of brass. It stands on one of them; the one at the front, above the soil, is left open. As in the bowl, the room's air is in it
// climb: how high creeping fig goes; arc: how far along the glass one radian is (jarBoxOf)
// The bowl has no lid. From its foot (that wide inside) it rounds up to its full width at the height `wide`, a little below the soil's surface; from the shoulder on it opens a little toward its rim. Air dries there
// quickly, so other plants live in it: set: which of the two sets of six, 0 those that like it damp, 1 those that like it dry (web/jar/plants.js, care.js).
const jarSetOf = kind => JAR_VESSELS[kind].set || 0;
const jarVesselOf = kind => Object.prototype.hasOwnProperty.call(JAR_VESSELS, kind) ? kind : 'jar';   // (whatever was stored)
const JAR_PLUG = 0.08, JAR_LID_TOP = { cork: 0.16, glass: 0.39, sheet: 0.06, door: 0.05, sash: 0.05, vent: 0.04 };   // how deep a lid sits in the mouth, and how far it stands out of it

// Its shape: R, FLOOR .. TOP, inner(y): how far from the middle the glass is at this height. CLIMB: how high creeping fig goes on it; ROOF: how high there is room under the lid; HIGH: its height with the lid on, or with its plants
// SET: which plants; RIM (only without a lid): how far out and how high its rim reaches
// Where the glass is, for whoever grows or draws something at it:
//   wall(a, y, off): the place on it at the angle a, off inside of it; out(x, z): which way is outward there; past(x, y, z, gap): whether that is beyond the glass, or nearer to it than gap; hold(p, gap): p, moved back inside if so
//   angle(x, z): the angle of that place; share(x, z): how far round it is, 0..1, from +x on, or from a tank's back left corner, along(q, off): the place that far round, [x, z] and [x, z] of the way outward. RX, RZ: how far it reaches to the sides, and to the front and back; ARC: how far along the glass one radian is; ROUND: the angle once round
//   BOX: whether it has four upright walls of flat glass; LIP, FITS: a tank's (above); EAVES: where the roof begins, if it has one (0: none); deep(y): how far it reaches to the front and back at this height
//   FLAT: whether it is made of flat glass at all; FACES: the many-sided one's shape (jarFacesOf), or null; BRIM: how high the soil may reach at most in what is open
function makeJarVessel(kind = 'jar') {
  const V = JAR_VESSELS[kind], R = 0.76, FLOOR = 0.05, { shoulder: SHOULDER, neck: NECK, mouth: MOUTH, top: TOP } = V;
  if (V.box) return jarBoxOf(kind, V); if (V.faces) return jarFacesOf(kind, V);
  if (!V.lid) {
    const inner = y => y > TOP ? MOUTH + Math.min(0.30, 0.9 * (y - TOP)) : y > SHOULDER ? R + (MOUTH - R) * ((y - SHOULDER) / (TOP - SHOULDER)) ** 2 : y >= V.wide ? R : V.foot + (R - V.foot) * Math.sqrt(1 - (1 - Math.max(0, y - FLOOR) / (V.wide - FLOOR)) ** 2);   // (above its rim there is all the room its plants want)
    return { kind, R, FLOOR, SHOULDER, NECK, MOUTH, TOP, inner, ...jarRoundOf(R, inner), CLIMB: TOP, ROOF: 1.9, HIGH: 1.08, SET: V.set, BRIM: TOP, RIM: { out: MOUTH + 0.020, top: TOP + 0.010 } };
  }
  const [late, edge] = V.curve;
  function inner(y) {
    if (y < FLOOR + 0.09) { const k = Math.min(1, (FLOOR + 0.09 - y) / 0.09); return R - 0.09 * (1 - Math.sqrt(1 - k * k)); }
    if (y <= SHOULDER) return R;
    if (y >= NECK) return MOUTH;
    return MOUTH + (R - MOUTH) * Math.pow(1 - Math.pow((y - SHOULDER) / (NECK - SHOULDER), late), edge);
  }
  return { kind, R, FLOOR, SHOULDER, NECK, MOUTH, TOP, inner, ...jarRoundOf(R, inner), CLIMB: SHOULDER + (NECK - SHOULDER) / 2, ROOF: TOP - JAR_PLUG - 0.03, HIGH: TOP + JAR_LID_TOP[V.lid], SET: V.set || 0, BRIM: Infinity, RIM: null };   // (the same names as above: the page's one shape, JAR_SHAPE, takes one after the other)
}
const jarRoundOf = (R, inner) => ({
  BOX: false, FLAT: false, FACES: null, EAVES: 0, deep: () => R, RX: R, RZ: R, ARC: R, ROUND: 6.28318, LIP: 0, FITS: 1,
  wall: (a, y, off) => { const r = inner(y) - off; return [r * Math.cos(a), y, r * Math.sin(a)]; },
  out: (x, z) => { const d = Math.hypot(x, z) || 1; return [x / d, z / d]; },
  past: (x, y, z, gap) => Math.hypot(x, z) > inner(y) - gap,
  hold: (p, gap) => { const d = Math.hypot(p[0], p[2]), lim = inner(p[1]) - gap; return d > lim ? [p[0] * lim / d, p[1], p[2] * lim / d] : p; },
  angle: (x, z) => Math.atan2(z, x), share: (x, z) => ((Math.atan2(z, x) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI),
  along: (q, off) => { const a = q * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), r = R - off; return [r * c, r * s, c, s]; },
});
// Flat glass: once round over the back, the right side, the front and the left one. An angle counts from the middle of the back (-90 degrees, as at round glass)
function jarBoxOf(kind, V) {
  const [X, Z] = V.box, R = Math.max(X, Z), ARC = V.arc, WAY = 4 * (X + Z), TOP = V.top, HALF = Math.PI / 2, between = (x, m) => x > m ? m : x < -m ? -m : x, E = V.eaves || 0, steep = E ? (TOP - E) / Z : 0, LONG = Math.hypot(1, steep);   // (steep: how far the roof rises for each step toward the middle; LONG: how much longer it is than that step)
  const deep = y => E && y > E ? Math.max(0, (TOP - y) / steep) : Z;
  function along(q, off, y = 0) {
    let s = (q - Math.floor(q)) * WAY - X; const D = E && y > E ? Math.max(0, deep(y) - off * LONG / steep) : Z - off, at = (x, z, nx, nz) => [between(x, X - off), between(z, D), nx, nz];
    if (s < X) return at(s, -Z, 0, -1); s -= X; if (s < 2 * Z) return at(X, s - Z, 1, 0); s -= 2 * Z; if (s < 2 * X) return at(X - s, Z, 0, 1); return at(-X, Z - s + 2 * X, -1, 0);
  }
  const over = (y, z, gap) => (y - TOP + steep * Math.abs(z)) / LONG + gap;   // how far this is through the roof, or nearer to it than gap
  const share = (x, z) => { const ax = X - Math.abs(x), az = Z - Math.abs(z); return (az < ax ? z < 0 ? X + x : 3 * X + 2 * Z - x : x > 0 ? 2 * X + Z + z : 4 * X + 3 * Z - z) / WAY; };
  return {
    kind, R, FLOOR: V.floor, SHOULDER: TOP, NECK: TOP + 0.001, MOUTH: X, TOP, inner: () => X, BOX: true, FLAT: true, FACES: null, EAVES: E, deep, RX: X, RZ: Z, ARC, ROUND: WAY / ARC, LIP: V.lip || 0, FITS: V.fits || 1,
    wall: (a, y, off) => { const [x, z] = along(((a + HALF) * ARC + X) / WAY, off, y); return [x, y, z]; },
    out: (x, z, y = 0) => { const a = Math.exp((Math.abs(x) - X) / 0.02), b = Math.exp((Math.abs(z) - deep(y)) / 0.02), d = Math.hypot(a, b) || 1; return [Math.sign(x) * a / d, Math.sign(z) * b / d]; },   // (turning from one wall to the next in the corner)
    past: (x, y, z, gap) => Math.abs(x) > X - gap || Math.abs(z) > Z - gap || (E > 0 && over(y, z, gap) > 0),
    hold: (p, gap) => {   // (under the roof: straight in from the pane; at the ridge, down)
      let [x, y, z] = p; if (Math.abs(x) <= X - gap && Math.abs(z) <= Z - gap && !(E && over(y, z, gap) > 0)) return p; x = between(x, X - gap); z = between(z, Z - gap); if (!E) return [x, y, z];
      const by = over(y, z, gap); if (by > 0) { const s = z < 0 ? -1 : 1; y -= by / LONG; z -= s * by * steep / LONG; if (z * s < 0) { z = 0; y = TOP - gap * LONG; } } return [x, y, z];
    },
    share, along, angle: (x, z) => (share(x, z) * WAY - X) / ARC - HALF, CLIMB: V.climb, ROOF: E ? TOP - 0.09 : TOP - 0.03, HIGH: TOP + JAR_LID_TOP[V.lid], SET: V.set || 0, BRIM: Infinity, RIM: null,
  };
}
// Twelve faces of five equal sides (a regular dodecahedron), standing on one of them, a corner of that to the front. Up to LOW, a little more than a third of its height, it is cut across as a five-sided figure
// that gets wider; five more faces lean in from there on: rim(y): how far from the middle the faces are at this height, the lower and the upper ones. far(c, s, y): how far out the glass is that way (c, s: toward x and z); over(x, y, z, gap): how far that is through the glass, or nearer to it than gap; ways: which way the lower faces look; corners: its 20 corners;
// faces: {out: which way is outward, at: its corners, in order as seen from outside, open: nothing is there}. gate: the open face's lowest corner and the two beside it: over them hangs the string of pearls
function jarFacesOf(kind, V) {
  const A = V.faces, FIFTH = 2 * Math.PI / 5, HIGH = 2.2270 * A, LOW = 0.8507 * A, UP = 1.3764 * A, NEAR = 0.6882 * A, WIDE = 1.3764 * A, SMALL = 0.8507 * A, FLAT = 0.89443, TILT = 0.44721, SIN = Math.sin, COS = Math.cos;
  const lower = y => NEAR + 0.5 * y, upper = y => NEAR + 0.5 * (HIGH - y), inner = y => Math.max(0.02, Math.min(lower(y), upper(y))), turn = (k, half) => (k + (half ? 0.5 : 0)) * FIFTH;   // (angles count from the front, +z, toward +x)
  const ways = Array.from({ length: 5 }, (_, k) => [[SIN(turn(k, 1)), COS(turn(k, 1)), lower, -TILT], [SIN(turn(k, 0)), COS(turn(k, 0)), upper, TILT]]).flat(), at = (r, k, half, y) => [r * SIN(turn(k, half)), y, r * COS(turn(k, half))];
  const far = (c, s, y) => { let d = 9; for (const [x, z, rim] of ways) { const k = c * x + s * z; if (k > 0.05) d = Math.min(d, rim(y) / k); } return Math.max(0.02, d); }, over = (x, y, z, gap) => { let most = -9; for (const [a, b, rim] of ways) most = Math.max(most, (a * x + b * z - rim(y)) * FLAT + gap); return Math.max(most, y - HIGH + gap); };
  const faces = [{ out: [0, -1, 0], at: [0, 1, 2, 3, 4].map(k => at(SMALL, -k, 0, 0)) }, { out: [0, 1, 0], at: [0, 1, 2, 3, 4].map(k => at(SMALL, k, 1, HIGH)) }];
  for (let k = 0; k < 5; k++) {
    faces.push({ out: [FLAT * SIN(turn(k, 1)), -TILT, FLAT * COS(turn(k, 1))], at: [at(SMALL, k, 0, 0), at(SMALL, k + 1, 0, 0), at(WIDE, k + 1, 0, LOW), at(WIDE, k, 1, UP), at(WIDE, k, 0, LOW)] });
    faces.push({ out: [FLAT * SIN(turn(k, 0)), TILT, FLAT * COS(turn(k, 0))], at: [at(WIDE, k, 0, LOW), at(WIDE, k, 1, UP), at(SMALL, k, 1, HIGH), at(SMALL, k - 1, 1, HIGH), at(WIDE, k - 1, 1, UP)], ...(k ? {} : { open: true }) });
  }
  const R = lower(0.445), wall = (a, y, off) => { const c = COS(a), s = SIN(a), d = far(c, s, y) - off; return [d * c, y, d * s]; };
  return {
    kind, R, FLOOR: 0.020, SHOULDER: HIGH / 2, NECK: HIGH / 2 + 0.001, MOUTH: R, TOP: HIGH, inner, ...jarRoundOf(R, inner), FLAT: true, RX: 1.3 * R, RZ: 1.3 * R, deep: () => 1.3 * R, wall, past: (x, y, z, gap) => over(x, y, z, gap) > 0,
    FACES: { side: A, LOW, UP, lower, upper, far, over, ways: ways.filter(w => w[3] < 0).map(([x, z]) => [x, z]), faces, corners: [0, 1, 2, 3, 4].flatMap(k => [at(SMALL, k, 0, 0), at(WIDE, k, 0, LOW), at(WIDE, k, 1, UP), at(SMALL, k, 1, HIGH)]), gate: [at(WIDE, 0, 0, LOW), at(WIDE, 0, 1, UP), at(WIDE, -1, 1, UP)] },
    CLIMB: HIGH / 2, ROOF: HIGH - 0.05, HIGH, SET: V.set, BRIM: LOW, RIM: { out: WIDE, top: LOW },
  };
}
// bare: it has no lid: the room's own air blows over its plants (makeJarAir).
// How much air there is over the soil, and how wide the mouth is, against the jar's (1): a small one's air changes quickly, a narrow mouth lets little out. For makeJarAir (web/jar/climate.js)
const jarRoominess = (() => {
  const kept = {}, air = S => { let sum = 0; for (let y = 0.45; y < S.TOP; y += 0.01) sum += S.inner(y) ** 2 * 0.01; return sum; };
  // (a tank: half its top, or its door; and its vents, or how loosely its cover lies on)
  // (a glass house: its box, and the roof over it; what opens in that)
  const house = kind => { const S = makeJarVessel(kind), J = makeJarVessel('jar'), { gap, sash } = JAR_VESSELS[kind]; return { size: (4 * S.RX * S.RZ * (S.EAVES - 0.45) + 2 * S.RX * S.RZ * (S.TOP - S.EAVES)) / Math.PI / air(J), mouth: 2 * sash.x * S.RZ * (sash.to - sash.from) / Math.PI / J.MOUTH ** 2, gap }; };
  const tank = kind => { const S = makeJarVessel(kind), J = makeJarVessel('jar'), { lid, vent, gap } = JAR_VESSELS[kind]; return { size: 4 * S.RX * S.RZ * (S.TOP - 0.45) / Math.PI / air(J), mouth: (lid === 'door' ? 2 * S.RX * (S.TOP - S.LIP) : 2 * S.RX * S.RZ) / Math.PI / J.MOUTH ** 2, ...(vent ? { vent } : {}), ...(gap ? { gap } : {}) }; };
  return kind => kept[kind] ??= JAR_VESSELS[kind].eaves ? house(kind) : JAR_VESSELS[kind].box ? tank(kind) : !JAR_VESSELS[kind].lid ? { size: 1, mouth: 1, bare: true } : (() => { const S = makeJarVessel(kind), J = makeJarVessel('jar'); return { size: air(S) / air(J), mouth: (S.MOUTH / J.MOUTH) ** 2 }; })();
})();
// Where the mister sprays from: from the right, down into the mouth, past the lid; and how far the scissors may open and reach in it (1: as in the jar)
// The open bowl is watered from a can instead: its spout comes over the rim and pours on the soil.
// Into a tank they come another way (over: where the scissors are held before they go in, lean: how far they lean to the front then; turns: these places turn with it, as its door does). Over the aquarium its cover is pushed back: there they come down before the middle. The tank's door: way: where the spray goes (x, y, z), yaw: how the mister is turned for that; front: they come in from there
function jarReach(kind, turn = 0) {   // turn: how far a tank is turned. The aquarium is open where its cover was pushed away from: the half on the visitor's side
  if (JAR_VESSELS[kind].lid === 'sheet') { const c = Math.cos(turn), k = 0.487 / 2 * (c < 0 ? -1 : 1), x = k * Math.sin(turn), z = k * c; return { nozzle: [x + 0.20 + 0.26 * Math.abs(c), 1.50, z], slim: 0.9, shift: [x, z] }; }
  if (JAR_VESSELS[kind].reach) { const { nozzle, way, lean, over } = JAR_VESSELS[kind].reach; return { nozzle, way, yaw: -Math.atan2(-way[2], -way[0]), slim: 0.7, front: true, turns: true, lean, over }; }
  if (JAR_VESSELS[kind].faces) return { nozzle: [0.13, 0.90, 0.60], way: [-0.34, 0, -0.94], yaw: -Math.atan2(0.94, 0.34), slim: 0.8, pours: true, front: true, turns: true, lean: 1.02, over: [0.06, 0.86, 0.78] };
  if (JAR_VESSELS[kind].box) return { nozzle: [0.30, 1.20, 0.86], way: [-0.55, -0.44, -0.70], yaw: -0.905, slim: 0.8, front: true, turns: true, lean: 1.02, over: [0.06, 0.86, 0.78] };
  if (!JAR_VESSELS[kind].lid) return { nozzle: [0.40, 0.90, 0.26], way: [-1, 0, 0], slim: 1, pours: true };
  const { MOUTH, TOP } = makeJarVessel(kind), slim = Math.min(1, MOUTH / 0.47), far = 0.25 + 0.335 * slim;
  return { nozzle: [0.21 * slim + 0.695 * far, TOP + 0.719 * far, 0.05 * slim], slim };
}
if (typeof module !== 'undefined') Object.assign(module.exports, { jarSetOf, JAR_VESSELS, JAR_PLUG, JAR_LID_TOP, jarVesselOf, makeJarVessel, jarRoominess, jarReach });
