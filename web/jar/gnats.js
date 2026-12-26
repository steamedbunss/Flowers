// The Jar's fungus gnats (how many: web/jar/guests.js), in three.js (T). Real ones are about 3 mm long: dark, with long legs
// and two smoky wings laid over their back. They mostly sit, on the glass, the soil or a leaf, walk a little, and now and
// then fly a short, wavering way to another place; when the lid is ajar, some leave. They live in the jar's own frame and lengths.
function makeJarGnats(T) {
  const MOST = 30, LONG = 0.0125, group = new T.Group(), { ran, rnd } = (() => { const r = () => Math.random(); return { rnd: r, ran: (a, b) => a + (b - a) * r() }; })();
  // One gnat, along x (its head forward), its back up y: body, legs and wings.
  const at = [], shade = [], index = [], V = jarV;
  const ball = (c, r, tone) => { const n = at.length / 3, R = 7, K = 5; for (let j = 0; j <= K; j++) for (let i = 0; i < R; i++) { const u = Math.PI * j / K, a = TAU * i / R; at.push(c[0] - r[0] * Math.cos(u), c[1] + r[1] * Math.sin(u) * Math.cos(a), c[2] + r[2] * Math.sin(u) * Math.sin(a)); shade.push(tone); }
    for (let j = 0; j < K; j++) for (let i = 0; i < R; i++) { const a = n + j * R + i, b = n + j * R + (i + 1) % R; index.push(a, b, a + R, b, b + R, a + R); } };
  ball([-0.16, 0.15, 0], [0.36, 0.075, 0.075], 0.8); ball([0.20, 0.20, 0], [0.15, 0.13, 0.11], 0.45); ball([0.36, 0.15, 0], [0.075, 0.075, 0.08], 0.3);
  const thin = (a, b, w) => { const n = at.length / 3, d = V.unit(V.add(b, a, -1)), s = V.unit(V.cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), u = V.cross(d, s); for (const p of [a, b]) for (let k = 0; k < 3; k++) { at.push(...V.add(V.add(p, s, w * Math.cos(k * TAU / 3)), u, w * Math.sin(k * TAU / 3))); shade.push(0.55); } for (let k = 0; k < 3; k++) { const m = (k + 1) % 3; index.push(n + k, n + m, n + 3 + k, n + m, n + 3 + m, n + 3 + k); } };
  for (const side of [-1, 1]) for (const [x, reach, back] of [[0.27, 0.26, 0.26], [0.19, 0.30, -0.02], [0.12, 0.32, -0.34]]) { const knee = [x + back * 0.45, 0.24, side * reach * 0.62], foot = [x + back, 0, side * reach]; thin([x, 0.13, side * 0.05], knee, 0.011); thin(knee, foot, 0.009); }
  for (const side of [-1, 1]) thin([0.41, 0.19, side * 0.03], [0.62, 0.27, side * 0.12], 0.009);   // (its feelers)
  const body = new T.BufferGeometry(); body.setAttribute('position', new T.Float32BufferAttribute(at, 3)); body.setAttribute('color', new T.Float32BufferAttribute(shade.flatMap(t => [0.075 * t, 0.058 * t, 0.046 * t]), 3)); body.setIndex(index); body.computeVertexNormals();
  const wing = new T.BufferGeometry(), edge = [[0.20, 0], [0.02, 0.10], [-0.30, 0.15], [-0.52, 0.10], [-0.58, 0.02], [-0.46, -0.05], [-0.15, -0.05]];
  { const p = [], ix = []; for (const side of [-1, 1]) { const n = p.length / 3; for (const [x, z] of edge) p.push(x, 0.275 + 0.03 * side * (x < 0 ? 1 : 0), side * (0.045 + z)); for (let k = 1; k < edge.length - 1; k++) ix.push(n, n + k, n + k + 1); }
    wing.setAttribute('position', new T.Float32BufferAttribute(p, 3)); wing.setIndex(ix); wing.computeVertexNormals(); }
  const bodies = new T.InstancedMesh(body, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }), MOST);
  const wings = new T.InstancedMesh(wing, new T.MeshStandardMaterial({ color: '#6d6a66', roughness: 0.3, transparent: true, opacity: 0.42, side: T.DoubleSide, depthWrite: false }), MOST);
  for (const m of [bodies, wings]) { m.frustumCulled = false; m.castShadow = false; m.visible = false; group.add(m); }
  wings.renderOrder = 3;

  const S = JAR_SHAPE, flies = [], M = new T.Matrix4(), size = new T.Vector3();
  const place = (p, up, turn) => { const side = V.unit(V.cross(up, Math.abs(up[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), ahead = V.cross(side, up), c = Math.cos(turn), s = Math.sin(turn); return { p, up, x: V.unit(V.add([ahead[0] * c, ahead[1] * c, ahead[2] * c], side, s)) }; };
  // Somewhere to sit: on the glass (rather on the window's side: they go for the light), on the soil, or on a leaf.
  function perch(spot) {
    const k = rnd();
    if (k < 0.55 && S.BOX) { const [x, z, nx, nz] = S.along(rnd() < 0.6 ? ran(0, S.RX / (2 * (S.RX + S.RZ))) : rnd(), 0.002); return place([x, ran(S.MIDDLE + 0.12, S.CLIMB), z], [-nx, 0, -nz], ran(-0.9, 0.9)); }
    if (k < 0.55 && S.FACES) { const [nx, nz] = S.FACES.ways[Math.floor(5 * rnd())], y = ran(S.MIDDLE + 0.04, S.FACES.LOW), t = ran(-0.25, 0.25), r = S.FACES.lower(y) - 0.002; return place([nx * r - nz * t, y, nz * r + nx * t], [-nx * 0.894, 0.447, -nz * 0.894], ran(-0.9, 0.9)); }
    if (k < 0.55) { const y = S.RIM ? ran(0.52, 0.60) : ran(0.62, S.CLIMB), a = rnd() < 0.6 ? -Math.PI / 2 + ran(-1.3, 1.3) : ran(0, TAU), r = S.inner(y) - 0.002, slope = (S.inner(y + 0.02) - S.inner(y - 0.02)) / 0.04; return place([r * Math.cos(a), y, r * Math.sin(a)], V.unit([-Math.cos(a), slope, -Math.sin(a)]), ran(-0.9, 0.9)); }
    if (k > 0.8 && spot) for (let j = 0; j < 12; j++) { const p = spot(); if (p) return place([p[0], p[1] + 0.004, p[2]], [0, 1, 0], ran(0, TAU)); }
    const a = ran(0, TAU), r = 0.68 * Math.sqrt(rnd()), x = r * Math.cos(a) * (S.FACES ? S.R : S.RX) / 0.76, z = r * Math.sin(a) * (S.FACES ? S.R : S.RZ) / 0.76; return place([x, S.soil(x, z) + 0.003, z], [0, 1, 0], ran(0, TAU));
  }
  function leave(f, to) { const far = Math.hypot(to.p[0] - f.on.p[0], to.p[1] - f.on.p[1], to.p[2] - f.on.p[2]); f.way = { from: f.on, to, by: [ran(-0.16, 0.16), ran(0.06, 0.26), ran(-0.16, 0.16)], t: 0, takes: 0.35 + far / ran(0.55, 0.9), beat: ran(0, 9) }; }
  // Every frame. many: how many there are; lid: 0..1, how far it is open; spot: gives some leaf's place; calm: they keep still.
  function update(many, dt, lid, spot, calm) {
    many = Math.min(MOST, many);
    while (flies.length < many) { const on = perch(spot); flies.push({ on, way: null, rest: ran(0.5, 9), scale: 0, big: ran(0.85, 1.15) }); }
    let left = many; bodies.visible = wings.visible = flies.length > 0; if (!flies.length) return;
    flies.forEach((f, i) => {
      const stays = i < left; f.scale = Math.max(0, Math.min(1, f.scale + (stays ? dt : -dt) / 0.6));
      if (!calm) {
        if (f.way) {
          f.way.t += dt / f.way.takes;
          if (f.way.t >= 1) { f.on = f.way.to; f.rest = ran(1.5, 14); f.way = null; if (f.out) { f.out = false; f.scale = 0; f.on = perch(spot); } }
        } else if ((f.rest -= dt) <= 0) {
          if (lid > 0.8 && rnd() < 0.12) { f.out = true; leave(f, place([ran(0.1, 0.3), 2.15, ran(-0.5, 0.1)], [0, 1, 0], 0)); }
          else if (rnd() < 0.45) { const s = ran(0.010, 0.035), p = V.add(f.on.p, f.on.x, s), q = !S.past(p[0], p[1], p[2], 0.001) || (f.on.up[1] < 0.9 && !S.BOX); if (q) f.way = { from: f.on, to: { ...f.on, p, x: V.unit(V.add(f.on.x, V.cross(f.on.up, f.on.x), ran(-0.7, 0.7))) }, walk: true, t: 0, takes: s / 0.022 }; else f.rest = 1; }
          else leave(f, perch(spot));
        }
      }
      let { p, up, x } = f.on, spread = 1;
      if (f.way) {
        const w = f.way, t = Math.min(1, w.t), e = w.walk ? t : t * t * (3 - 2 * t); p = V.mix(w.from.p, w.to.p, e); x = V.unit(V.add(V.mix(w.from.x, w.to.x, e), [1e-4, 0, 0]));
        if (!w.walk) {
          const arc = Math.sin(Math.PI * t), shake = 0.012 * arc, q = 14 * t * w.takes + w.beat;
          p = V.add(V.add(p, w.by, arc), [Math.sin(q), Math.sin(1.7 * q + 1), Math.cos(1.3 * q)], shake);
          const inside = p[1] < S.TOP ? jarInside(S, p, 0.004) : p; p = [inside[0], Math.max(p[1], S.soil(inside[0], inside[2]) + 0.004), inside[2]];
          up = V.unit(V.mix(V.mix(w.from.up, w.to.up, e), [0, 1, 0], arc)); x = V.unit(V.add(V.add(w.to.p, w.from.p, -1), [1e-4, 0, 0])); spread = 2.4;
        }
      }
      const y = up, z = V.unit(V.cross(x, y)), ahead = V.cross(y, z), k = LONG * f.big * f.scale;
      M.set(ahead[0], y[0], z[0], p[0], ahead[1], y[1], z[1], p[1], ahead[2], y[2], z[2], p[2], 0, 0, 0, 1); M.scale(size.setScalar(Math.max(k, 1e-6))); bodies.setMatrixAt(i, M);
      M.scale(size.set(1, 1, spread)); wings.setMatrixAt(i, M); f.now = p;
    });
    while (flies.length > left && flies[flies.length - 1].scale <= 0) flies.pop();
    for (const m of [bodies, wings]) { m.count = flies.length; m.instanceMatrix.needsUpdate = true; }
  }
  // One of them to point at: where the first that sits still is, or null.
  const spot = () => { const f = flies.find(o => o.scale > 0.5 && (!o.way || o.way.walk)) || flies.find(o => o.scale > 0.5); return f && f.now ? f.now : null; };
  const all = () => flies.filter(o => o.scale > 0.5 && o.now).map(o => o.now);
  return { group, update, spot, all };
}
