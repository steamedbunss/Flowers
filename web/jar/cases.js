// The two glass houses, a Wardian case and a small greenhouse, and the many-sided vessel of glass and brass (their shapes: web/jar/vessels.js): their panes and what holds these. How the glass looks, and how it opens, is in
// web/jar/panes.js, which asks here for all of these. Every edge of a pane lies under a strip of wood, steel or brass, so none of them shows.
const JAR_THIN = 0.014;   // their glass is thinner than the tanks' (between 3 and 4 mm)
const JAR_SKIRT = { case: 0.070, greenhouse: 0.006 };   // how far the foot of a glass house reaches beyond its glass
// Their panes: {part: 'tank', or what moves: 'sash', out: which way is outward, poly: the corners of the inside, in order as seen from outside}
function jarCasePanes(S) {
  if (S.FACES) return S.FACES.faces.filter(f => !f.open && f.out[1] > -0.9).map(({ out, at }) => ({ part: 'tank', out, poly: at }));
  const X = S.RX, Z = S.RZ, E = S.EAVES, R = S.TOP, low = S.FLOOR, { x, from, to } = JAR_VESSELS[S.kind].sash, l = Math.hypot(Z, R - E), all = [], add = (part, out, ...poly) => all.push({ part, out, poly });
  const slope = (part, s, x0, x1, k0, k1) => { const at = (px, k) => [px, R - (R - E) * k, s * Z * k], [a, b] = s > 0 ? [x0, x1] : [x1, x0]; add(part, [0, Z / l, s * (R - E) / l], at(a, k1), at(b, k1), at(b, k0), at(a, k0)); };
  add('tank', [0, 0, 1], [-X, low, Z], [X, low, Z], [X, E, Z], [-X, E, Z]); add('tank', [0, 0, -1], [X, low, -Z], [-X, low, -Z], [-X, E, -Z], [X, E, -Z]);
  add('tank', [1, 0, 0], [X, low, Z], [X, low, -Z], [X, E, -Z], [X, R, 0], [X, E, Z]); add('tank', [-1, 0, 0], [-X, low, -Z], [-X, low, Z], [-X, E, Z], [-X, R, 0], [-X, E, -Z]);
  slope('tank', -1, -X, X, 0, 1); slope('sash', 1, -x, x, from, to);
  if (x < X) { slope('tank', 1, -X, -x, 0, 1); slope('tank', 1, x, X, 0, 1); } if (from > 0) slope('tank', 1, -x, x, 0, from); if (to < 1) slope('tank', 1, -x, x, to, 1);
  return all;
}
// A pane cut into upright strips, D of them and one more at each corner: {u, v: along it, to the right and up as seen from outside, cuts: [[a, low, high]]: from low to high at the distance a from its first corner, at(a, b, c): that place, c outside of its inside}
function jarStrips({ poly, out }, D) {
  const { cross, dot, add, unit } = jarV, u = Math.abs(out[1]) > 0.99 ? [1, 0, 0] : unit([out[2], 0, -out[0]]), v = cross(out, u), o = poly[0], flat = poly.map(p => { const d = add(p, o, -1); return [dot(d, u), dot(d, v)]; }), as = flat.map(q => q[0]), lo = Math.min(...as), hi = Math.max(...as);
  const cuts = [...new Set([...as, ...Array.from({ length: D + 1 }, (_, i) => lo + (hi - lo) * i / D)].map(a => +a.toFixed(5)))].sort((a, b) => a - b).map(a => { let low = Infinity, high = -Infinity;
    flat.forEach(([a0, b0], i) => { const [a1, b1] = flat[(i + 1) % flat.length], most = Math.max(a0, a1), least = Math.min(a0, a1); if (a < least - 1e-4 || a > most + 1e-4) return; for (const b of most - least < 1e-5 ? [b0, b1] : [b0 + (b1 - b0) * Math.min(1, Math.max(0, (a - a0) / (a1 - a0)))]) { low = Math.min(low, b); high = Math.max(high, b); } });
    return [a, low, high]; }).filter(c => c[2] >= c[1]);
  return { u, v, cuts, at: (a, b, c = 0) => [0, 1, 2].map(i => o[i] + u[i] * a + v[i] * b + out[i] * c) };
}
// Where the sash hangs, in the house's frame: its upper edge
const jarSashAt = S => { const { from } = JAR_VESSELS[S.kind].sash; return [0, S.TOP - (S.TOP - S.EAVES) * from, S.RZ * from]; };

// What holds the panes: put into still and into moving (which turns about jarSashAt). Gives what was made, and stay(k): the thin brass or steel bar that keeps the sash open, moved for how far it is
function makeJarCaseFrame(T, S, still, moving, layer, known) {   // known: the materials, made once and kept
  const solids = [], { add, unit, cross, mix } = jarV, lots = new Map(), look = name => known[name] ??= ({
    wood: () => new T.MeshStandardMaterial({ map: jarWood(T, '#5b3219', '#1c0c05', 41), roughness: 0.62 }), brass: () => new T.MeshStandardMaterial({ color: '#b98d4c', roughness: 0.30, metalness: 0.5 }), old: () => new T.MeshStandardMaterial({ color: '#a47c42', roughness: 0.38, metalness: 0.5 }),
    white: () => new T.MeshStandardMaterial({ color: '#e6e7e1', roughness: 0.48, metalness: 0.02 }), steel: () => new T.MeshStandardMaterial({ color: '#b9bec2', roughness: 0.30, metalness: 0.7 }), dark: () => new T.MeshStandardMaterial({ color: '#0b0a09', roughness: 0.9 }) })[name]();
  const put = (to, name, g) => { const key = to === still ? 's' + name : 'm' + name; if (!lots.has(key)) lots.set(key, { to, name, all: [] }); lots.get(key).all.push(g.index ? g.toNonIndexed() : g); if (g.index) g.dispose(); };
  // A bar from a to b, wide across and high along up; its picture runs along it
  let nth = 0; const bar = (to, name, a, b, wide, high, up) => {
    const d = add(b, a, -1), long = Math.hypot(...d), x = unit(d), z = unit(cross(x, up)), y = cross(z, x), m = mix(a, b, 0.5), g = new T.BoxGeometry(long, high, wide), uv = g.attributes.uv, P = g.attributes.position, N = g.attributes.normal, k = nth++ * 0.371;
    for (let i = 0; i < uv.count; i++) if (Math.abs(N.getX(i)) > 0.5) uv.setXY(i, k + P.getY(i) * 0.4, k + P.getZ(i) * 1.6); else uv.setXY(i, k + P.getX(i) * 0.62, k + (P.getY(i) + P.getZ(i)) * 1.6);
    g.applyMatrix4(new T.Matrix4().makeBasis(new T.Vector3(...x), new T.Vector3(...y), new T.Vector3(...z)).setPosition(...m)); put(to, name, g);
  };
  const turned = (to, name, at, profile, sides = 28) => put(to, name, new T.LatheGeometry(profile.map(p => new T.Vector2(...p)), sides).translate(...at)), ball = (to, name, at, r) => put(to, name, new T.SphereGeometry(r, 16, 12).translate(...at));
  let rod = null, pin = null, hold = null;
  if (S.FACES) {   // every edge a strip of brass, soldered at the corners
    const { corners, side } = S.FACES, out = p => { const m = add(p, [0, S.TOP / 2, 0], -1); return add(p, unit(m), 0.008); }, all = corners.map(out);
    corners.forEach((a, i) => corners.forEach((b, j) => { if (j <= i || Math.abs(Math.hypot(...add(a, b, -1)) - side) > 0.01) return;
      const p = all[i], q = all[j], d = add(q, p, -1), long = Math.hypot(...d), g = new T.CylinderGeometry(0.0125, 0.0125, long, 10, 1, true); g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...mix(p, q, 0.5)), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...unit(d))), new T.Vector3(1, 1, 1))); put(still, 'old', g); }));
    for (const p of all) ball(still, 'old', p, 0.0165);
  } else {
    const V = JAR_VESSELS[S.kind], wood = S.kind === 'case', main = wood ? 'wood' : 'white', t = JAR_THIN, X = S.RX + t / 2, Z = S.RZ + t / 2, E = S.EAVES, R = S.TOP, l = Math.hypot(S.RZ, R - E), n = s => [0, S.RZ / l, s * (R - E) / l], P = wood ? 0.038 : 0.024, Y = [0, 1, 0], B = wood ? 0.030 : 0.020;
    const on = (x, k, s = 1) => add([x, R - (R - E) * k, s * S.RZ * k], n(s), t / 2), foot = wood ? 0.092 : 0.050, ring = (y0, y1, off, deep) => { const y = (y0 + y1) / 2, h = y1 - y0, a = X + off, b = Z + off; for (const s of [1, -1]) { bar(still, main, [-a, y, s * (b - deep / 2)], [a, y, s * (b - deep / 2)], deep, h, Y); bar(still, main, [s * (a - deep / 2), y, -b + deep], [s * (a - deep / 2), y, b - deep], deep, h, Y); } };
    if (wood) {   // a tray with a moulding, as a piece of furniture
      ring(0, 0.026, 0.070, 0.060); ring(0.026, 0.074, 0.054, 0.060); ring(0.074, foot, 0.036, 0.046); bar(still, 'dark', [-X, 0.036, 0], [X, 0.036, 0], 2 * Z, 0.068, Y);
    } else { ring(0, foot, 0.012, 0.022); bar(still, 'dark', [-X, 0.022, 0], [X, 0.022, 0], 2 * Z, 0.040, Y); }
    for (const x of [1, -1]) for (const z of [1, -1]) bar(still, main, [x * X, foot, z * Z], [x * X, E + 0.4 * P, z * Z], P, P, [0, 0, 1]);
    for (const s of [1, -1]) { bar(still, main, [-X, E, s * Z], [X, E, s * Z], P, P, n(s)); bar(still, main, [s * X, E, -Z], [s * X, E, Z], 0.72 * B, 0.72 * B, Y); for (const z of [1, -1]) bar(still, main, on(s * X, 1, z), on(s * X, 0, z), B, P * 0.9, n(z)); }
    bar(still, main, [-X - (wood ? 0.012 : 0), R + 0.4 * P, 0], [X + (wood ? 0.012 : 0), R + 0.4 * P, 0], P, P * 1.1, Y);
    const thin = wood ? 0.018 : 0.0125, { x: SX, from, to, wide } = V.sash, hang = jarSashAt(S), here = p => add(p, hang, -1);
    if (wood) {
      bar(still, main, on(0, 0, -1), on(0, 1, -1), thin, thin * 1.4, n(-1)); for (const s of [1, -1]) turned(still, 'brass', [s * (X - 0.012), R + 0.030, 0], [[0, 0], [0.022, 0], [0.024, 0.006], [0.011, 0.014], [0.009, 0.026], [0.020, 0.036], [0.026, 0.050], [0.022, 0.064], [0.010, 0.074], [0.005, 0.086], [0, 0.098]]);
      for (const x of [1, -1]) for (const z of [1, -1]) turned(still, 'brass', [x * X, foot - 0.002, z * Z], [[0, 0], [0.034, 0], [0.034, 0.010], [0.027, 0.014], [0.027, 0.018]], 4);
    } else {   // more bars: small panes; and a low crest along the ridge
      const xs = [-2, -1, 0, 1, 2].map(i => i * SX).filter(x => Math.abs(x) < X - 0.05), mid = E - 0.215;
      for (const x of xs) { for (const s of [1, -1]) bar(still, main, [x, foot, s * Z], [x, E, s * Z], thin, thin, [0, 0, s]); bar(still, main, on(x, 0, -1), on(x, 1, -1), thin, thin, n(-1)); if (Math.abs(x) >= SX - 0.01) bar(still, main, on(x, 0), on(x, 1), thin, thin, n(1)); else { bar(still, main, on(x, to), on(x, 1), thin, thin, n(1)); } }
      for (const s of [1, -1]) { bar(still, main, [-X, mid, s * Z], [X, mid, s * Z], thin, thin, [0, 0, s]); bar(still, main, [s * X, mid, -Z], [s * X, mid, Z], thin, thin, [s, 0, 0]); bar(still, main, [s * X, foot, 0], [s * X, R, 0], thin, thin, [s, 0, 0]); }
      bar(still, main, on(-SX, to), on(SX, to), thin, thin, n(1)); bar(still, main, on(-SX, from), on(SX, from), thin, thin, n(1));
      for (let i = 0; i <= 22; i++) ball(still, main, [(i / 11 - 1) * (X - 0.02), R + 0.034, 0], i % 11 ? 0.0085 : 0.015);
    }
    // the sash: its own four bars and one down its middle, two hinges, a knob, and its stay at the right
    const gap = wood ? B * 0.95 : 0.007, lift = wood ? 0.006 : 0.008, q = (x, k) => here(add(on(x, k), n(1), lift)), w = SX - gap, k0 = from + (wood ? 0.045 : 0.03), k1 = to - (wood ? 0.012 : 0.015), sb = wood ? 0.026 : 0.0145; const N = n(1);
    for (const x of [1, -1]) bar(moving, main, q(x * w, k0), q(x * w, k1), sb, sb, N); bar(moving, main, q(-w, k0), q(w, k0), sb, sb, N); bar(moving, main, q(-w, k1), q(w, k1), sb * 1.15, sb, N); bar(moving, main, q(0, k0), q(0, k1), thin, thin, N);
    const metal = wood ? 'brass' : 'steel'; for (const x of [1, -1]) { const g = new T.CylinderGeometry(0.0085, 0.0085, 0.075, 14).rotateZ(Math.PI / 2).translate(...add(q(x * w * 0.62, k0 - 0.03), N, 0.018)); put(moving, metal, g); }
    { const g = new T.LatheGeometry([[0, 0], [0.017, 0], [0.015, 0.005], [0.008, 0.012], [0.008, 0.020], [0.018, 0.028], [0.020, 0.036], [0.015, 0.045], [0, 0.047]].map(p => new T.Vector2(...p)), 24); g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...N))).setPosition(...add(q(wood ? 0 : 0, k1 - (wood ? 0.0 : 0.01)), N, sb / 2))); put(moving, metal, g); }
    // (the stay: fixed to the sash near its lower corner, it slides over a pin on the frame, so near the hinge that it lies along the bar when shut)
    hold = q(w - sb * 0.2, k1 - 0.06); pin = add(on(SX - 0.002, from + (to - from) * 0.20), N, wood ? 0.012 : 0.010); ball(still, metal, pin, 0.010);
    const long = Math.hypot(...add(add(hang, [0, hold[1] * Math.cos(wide) + hold[2] * Math.sin(wide), hold[2] * Math.cos(wide) - hold[1] * Math.sin(wide)]), [0, pin[1], pin[2]], -1)) + 0.006; rod = new T.Mesh(new T.CylinderGeometry(0.0045, 0.0045, long, 10).translate(0, long / 2, 0), look(metal)); rod.castShadow = rod.receiveShadow = true; rod.layers.enable(layer); rod.name = 'jar frame'; still.add(rod); solids.push(rod);
  }
  for (const { to, name, all } of lots.values()) {   // one mesh for all that is of one kind
    const n = all.reduce((s, g) => s + g.attributes.position.count, 0), g = new T.BufferGeometry(); for (const [k, size] of [['position', 3], ['normal', 3], ['uv', 2]]) { const A = new Float32Array(size * n); let i = 0; for (const o of all) { A.set(o.attributes[k].array, i); i += o.attributes[k].array.length; } g.setAttribute(k, new T.BufferAttribute(A, size)); }
    for (const o of all) o.dispose(); const m = new T.Mesh(g, look(name)); m.castShadow = m.receiveShadow = true; m.layers.enable(layer); m.name = 'jar frame'; to.add(m); solids.push(m);
  }
  const from_ = new T.Vector3(), way = new T.Vector3(), up = new T.Vector3(0, 1, 0);
  return { solids, stay(angle) {
    if (!rod) return; const at = jarSashAt(S), c = Math.cos(angle), s = Math.sin(angle), [, y, z] = hold; from_.set(hold[0], at[1] + y * c + z * s, at[2] + z * c - y * s); rod.position.copy(from_); rod.quaternion.setFromUnitVectors(up, way.set(pin[0], pin[1], pin[2]).sub(from_).normalize());
  } };
}
if (typeof module !== 'undefined') module.exports = { jarCasePanes, jarStrips, JAR_THIN, JAR_SKIRT };
