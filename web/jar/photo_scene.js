// What the Jar's Photo (web/jar/photo.js) is taken of: the room and the jar as they are at that moment, once more, in the
// plain surfaces a path tracer knows. It follows the light itself, so what the page has stored or works out roughly (what the glass
// bends and mirrors, the shade between leaves, the light that comes back from the table) is left to it. The leaves are
// bent and coloured here as the graphics card does it in web/jar/leaves.js, the ground as in web/jar/ground.js.
// A leaf also lets light through, spread to all sides and yellower: how much of it, by how much it throws back, is its transmission here (thin); jarPhotoShoot teaches the path tracer what that is to mean.

const JAR_CLEAR = T => ({ color: 0xffffff, transmission: 1, thickness: 1, ior: JAR_GLASS_LOOK.ior, roughness: 0, attenuationColor: new T.Color(...JAR_GLASS_LOOK.tint), attenuationDistance: JAR_GLASS_LOOK.reach * JAR_SIZE });   // the glass, for a photo
function makeJarPhotoScene(T, room, detail) {   // detail: {sky: the light picture's width, glass: how finely the glass is turned, leaf: how finely the leaves are cut (as in main.js)}
  const scene = new T.Scene(), made = [], vessel = room.vessel, seen = new T.Matrix4(), step = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
  const keep = o => { made.push(o); return o; };
  const put = (geometry, material, matrix) => { const m = new T.Mesh(geometry, material); m.matrixAutoUpdate = false; m.matrix.copy(matrix); scene.add(m); return m; };
  const solid = (n, index, lists) => {   // a geometry of n corners; lists: {name: [Float32Array, how many each]}
    const g = keep(new T.BufferGeometry()); for (const [name, [list, size]] of Object.entries(lists)) g.setAttribute(name, new T.BufferAttribute(list, size));
    if (lists.normal) {   // (the path tracer takes the side from which a triangle's corners go round to the left for its front: they must agree with the way it faces, also in a mirrored leaf)
      const P = lists.position[0], N = lists.normal[0];
      for (let i = 0; i < index.length; i += 3) {
        const a = 3 * index[i], b = 3 * index[i + 1], c = 3 * index[i + 2], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
        if ((uy * vz - uz * vy) * (N[a] + N[b] + N[c]) + (uz * vx - ux * vz) * (N[a + 1] + N[b + 1] + N[c + 1]) + (ux * vy - uy * vx) * (N[a + 2] + N[b + 2] + N[c + 2]) < 0) { const k = index[i + 1]; index[i + 1] = index[i + 2]; index[i + 2] = k; }
      }
    }
    g.setIndex(new T.BufferAttribute(index, 1)); return g;
  };
  const physical = o => keep(new T.MeshPhysicalMaterial({ side: T.DoubleSide, ...o }));

  const grey = c => c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15, fract = x => x - Math.floor(x), thin = [0.95, 0.95, 0.43, 0.54, 0.65, 0.59], waxy = [0.45, 0.50, 0.50, 0.38, 0.45, 0.60];
  const tableau = (data, S, o) => { const t = keep(new T.DataTexture(data, S, S, T.RGBAFormat, data instanceof Float32Array ? T.FloatType : T.UnsignedByteType)); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; Object.assign(t, o); t.needsUpdate = true; return t; };

  // A picture for a large leaf: its veins and blotches in their colours, for its plant's middle green. (as: which plant; kind: which kind of it; plain: brown ones, whose veins hardly show)
  const pictures = new Map();
  function leafPicture(as, kind, plain, mid, U) {
    const key = [as, kind, plain].join(); if (pictures.has(key)) return pictures.get(key);
    const { data, width: S } = U.uMap.value.image, out = new Float32Array(4 * S * S), white = U.uLines.value[Math.min(kind, 2)].toArray(), pink = as === 1 && kind > 0 ? 1 : 0, B = as === 1 ? JAR_BLADES.nerve : JAR_BLADES.fig, { mix } = jarV;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const o = 4 * (j * S + i), vein = data[o] / 255, blotch = data[o + 1] / 255, second = data[o + 2] / 255, high = data[o + 3] / 255, x = ((i + 0.5) / S - 0.17) / 0.8, y = ((j + 0.5) / S - 0.5) / 0.8, edge = as && x > 0 && x < 1 ? Math.min(1, Math.abs(y) / Math.max(0.01, B.wide(x))) : 0.8; let c;
      if (plain) c = mid.map(m => m * (0.55 + 0.9 * blotch) * (1 - 0.35 * vein));
      else if (as === 0) c = mix(mid.map(m => m * (0.80 + 0.40 * blotch) * (1 - 0.06 * vein)), [0.72, 0.74, 0.70], 0.70 * second);
      else if (as === 1) {
        const big = step(0.10, 0.62, vein), on = clamp(big + step(0.30, 1, second) * (0.46 - 0.30 * step(0.5, 1, edge)) * (1 + pink) * (0.55 + 0.55 * blotch)), whiter = Math.max(big, 0.8 * pink);
        c = mix(mid.map(m => m * (0.66 + 0.52 * blotch) * (1.14 - 0.30 * high)), white.map((w, k) => w * ([0.66, 0.74, 0.57][k] * (1 - whiter) + whiter) * (0.84 + 0.26 * blotch)), 0.92 * on);
      } else {
        c = mid.map(m => m * (0.78 + 0.44 * blotch)); c = mix(c, c.map((m, k) => m * 1.45 + [0.020, 0.028, 0.006][k]), 0.60 * vein + 0.28 * second);
        if (kind) c = mix(c, [0.74, 0.72, 0.47], step(0.66, 0.74, edge + (blotch - 0.5) * 0.6 + 0.16 * Math.sin((i + 0.5) / S * 19 + 15)) * (0.85 + 0.15 * blotch));
      }
      for (let k = 0; k < 3; k++) out[o + k] = Math.min(0.9, c[k]); out[o + 3] = 1;
    }
    const t = tableau(out, S); pictures.set(key, t); return t;
  }

  function leaves(mesh) {
    const U = mesh.material.uniforms, as = mesh.material.defines.JAR_KIND, tall = JAR_TALL.includes(as), look = vessel.greens.looks.find(l => l.leaf === mesh.material), own_ = mesh.geometry.attributes, M = mesh.instanceMatrix.array, tint = own_.aTint.array, looks = own_.aLook.array, fresh = own_.aFresh.array;
    const g = keep(JAR_GREENS[as].shape(T, detail.leaf, look.pictures)), P = g.attributes.position.array, N = g.attributes.normal.array, uv = tall ? g.attributes.uv.array : null, edge = tall ? g.attributes.aEdge.array : null, paint = tall ? null : g.attributes.aPaint.array, index = g.index.array, n = P.length / 3;
    const { y: limp, z: burnt } = U.uHow.value, ill = U.uYellow.value, ills = U.uYellows.value, brown = U.uBrown.value.toArray(), dry = U.uDry.value.toArray(), stalk = U.uStalk.value.toArray(), young = tall ? null : U.uYoung.value.toArray(), { mix, unit } = jarV;
    const rustOf = i => { const b = burnt * 1.25 - 0.8 * Math.min(looks[4 * i], 0.9); return fresh[i] < -0.5 ? Math.max(b, -1 - fresh[i]) : b; };   // (as brownAt, web/jar/leaves.js)
    const lists = new Map(), mid = [0, 0, 0]; let there = 0;
    for (let i = 0; i < mesh.count; i++) {
      if (!M[16 * i] && !M[16 * i + 1] && !M[16 * i + 2]) continue;
      const kind = tall ? Math.round(looks[4 * i + 3]) : 0, key = kind + (tall && rustOf(i) > 0.25 ? 10 : 0);
      if (!lists.has(key)) lists.set(key, []); lists.get(key).push(i); for (let c = 0; c < 3; c++) mid[c] += tint[4 * i + c]; there++;
    }
    for (let c = 0; c < 3; c++) mid[c] /= there || 1;
    for (const [key, list] of lists) {
      const all = list.length * n, at = new Float32Array(3 * all), up = new Float32Array(3 * all), along = new Float32Array(4 * all), colour = new Float32Array(4 * all).fill(1), where = new Float32Array(2 * all), corners = new Uint32Array(list.length * index.length), plain = key >= 10, kind = key % 10; let v = 0, w = 0;
      for (const i of list) {
        const o = 16 * i, X = unit([M[o], M[o + 1], M[o + 2]]), Y = unit([M[o + 4], M[o + 5], M[o + 6]]), Z = unit([M[o + 8], M[o + 9], M[o + 10]]), turn = looks[4 * i], own = looks[4 * i + 1], new_ = Math.max(0, fresh[i]), T0 = [tint[4 * i], tint[4 * i + 1], tint[4 * i + 2]];
        const rust = rustOf(i), crisp = step(0.05, 0.5, rust) + 0.6 * limp, yellow = 0.85 * ill * ills * step(0, 0.45, 1.15 * ill - 0.75 * turn);
        for (let c = 0; c < index.length; c++) corners[w++] = v + index[c];
        for (let j = 0; j < n; j++, v++) {
          let x = P[3 * j], y = P[3 * j + 1], z = P[3 * j + 2], a = N[3 * j], b = N[3 * j + 1], q = N[3 * j + 2]; const e = tall ? Math.max(edge[j], 0) : Math.max(paint[2 * j], 0), foot = tall ? edge[j] < 0 : paint[2 * j] < 0, some = tall ? 0 : fract(own * 37 + paint[2 * j + 1] * 13.7);
          const browned = tall ? step(0, 0.24, rust - (1 - e) * 0.42 * (1 - burnt)) : step(0, 0.22, rust - (1 - e) * 0.30 * (1 - burnt));
          if (tall && !foot) {   // (which way it faces once it is bent: from two places beside)
            const l = Math.hypot(q, a) || 1, s = [q / l * 0.02, 0, -a / l * 0.02], t = [b * s[2], q * s[0] - a * s[2], -b * s[0]], p = jarBent(as, own, new_, crisp, x, y, z), p1 = jarBent(as, own, new_, crisp, x + s[0], y, z + s[2]), p2 = jarBent(as, own, new_, crisp, x + t[0], y + t[1], z + t[2]);
            [a, b, q] = unit(jarV.cross(p1.map((k, c) => k - p[c]), p2.map((k, c) => k - p[c]))); [x, y, z] = p;
          } else if (as === 3) { z -= (0.10 * own + 0.22 * limp + 0.25 * browned) * e * e * 1.2 * y * y * 2; b += (0.2 * own + 0.5 * limp) * y * 2.4; }
          for (let c = 0; c < 3; c++) { at[3 * v + c] = M[o + c] * x + M[o + 4 + c] * y + M[o + 8 + c] * z + M[o + 12 + c]; along[4 * v + c] = X[c]; } along[4 * v + 3] = 1;
          up.set(unit([0, 1, 2].map(c => X[c] * a + Y[c] * b + Z[c] * q)), 3 * v); if (tall) { where[2 * v] = uv[2 * j]; where[2 * v + 1] = uv[2 * j + 1]; }
          let c = T0;   // its colour, as in JAR_LEAF_F and JAR_TINY_V
          if (as === 1) c = c.map(k => k * (1 + 0.30 * new_)); else if (as === 4) c = mix(c, [0.26, 0.17, 0.075], 0.42 * step(0.25, 1, new_));
          else if (as === 2) c = mix(c.map(k => k * 0.72), mix(c, young, 0.55 * looks[4 * i + 2]).map(k => k * 1.16), e).map(k => k * (0.86 + 0.28 * some)); else if (as === 3) c = c.map(k => k * (0.90 + 0.16 * e));
          else if (as === 5) {
            const hue = clamp(looks[4 * i + 2] + (some - 0.5) * 0.24), half = mix([0.085, 0.165, 0.042], [0.150, 0.235, 0.080], hue), top = mix([0.190, 0.300, 0.090], [0.400, 0.480, 0.270], hue);
            c = (e < 0.45 ? mix([0.050, 0.078, 0.022], half, e / 0.45) : mix(half, top, (e - 0.45) / 0.55)).map(k => k * (0.74 + 0.32 * fract(some * 7.3)));
          }
          if (!tall) c = mix(c, young, 0.55 * new_ * step(0, 0.7, e)); if (foot) c = stalk;
          c = mix(c, dry[0] > 0 ? dry : [1.05, 1, 0.72].map(k => k * grey(c)), limp * (dry[0] > 0 ? 0.6 : 0.35));
          c = mix(c, [0.50, 0.45, 0.10].map(k => k * (0.30 + 3.0 * grey(c))), yellow);
          c = mix(c, brown.map(k => k * (0.75 + 0.5 * fract(own * 37))), 0.94 * browned);
          for (let k = 0; k < 3; k++) colour[4 * v + k] = tall ? Math.min(plain ? 9 : 1.7, c[k] / mid[k]) : Math.min(0.9, c[k]);
        }
      }
      const lists_ = { position: [at, 3], normal: [up, 3], tangent: [along, 4], color: [colour, 4], uv: [where, 2] };
      put(solid(all, corners, lists_), physical({ vertexColors: true, roughness: waxy[as], transmission: burnt > 0.7 ? 0 : thin[as], ior: 1.4, ...(tall ? { map: leafPicture(as, kind, plain, mid, U), normalMap: U.uBump.value, normalScale: new T.Vector2(0.6, 0.6) } : {}) }), mesh.matrixWorld);
    }
  }
  // The same shape in one colour, or in the colour of each corner: colour(i, how high it is now). where(i): its place in a picture
  // The open bowl's thick leaves, their colours at their corners (jarFatPaint): so the zebra plant's, with its bands, are cut much finer here
  function fat(mesh) {
    const U = mesh.material.uniforms, as = mesh.material.defines.JAR_KIND, own_ = mesh.geometry.attributes, M = mesh.instanceMatrix.array, tint = own_.aTint.array, looks = own_.aLook.array, fresh = own_.aFresh.array, { mix, unit } = jarV;
    const g = keep(as === 12 ? jarFatShape(T, JAR_FAT_LEAVES[12], 110, 18) : JAR_FATS[as - 10].shape(T, detail.leaf)), P = g.attributes.position.array, N = g.attributes.normal.array, on = g.attributes.aOn.array, index = g.index.array, n = P.length / 3;
    const { y: limp, z: burnt } = U.uHow.value, ill = U.uYellow.value, ills = U.uYellows.value, brown = U.uBrown.value.toArray(), list = [], bends = JAR_FAT_LEAVES[as];
    for (let i = 0; i < mesh.count; i++) if (M[16 * i] || M[16 * i + 1] || M[16 * i + 2]) list.push(i);
    const all = list.length * n, at = new Float32Array(3 * all), up = new Float32Array(3 * all), colour = new Float32Array(4 * all).fill(1), corners = new Uint32Array(list.length * index.length); let v = 0, w = 0;
    for (const i of list) {
      const o = 16 * i, turn = looks[4 * i], own = looks[4 * i + 1], kind = Math.round(looks[4 * i + 3]), b = burnt * 1.25 - 0.8 * Math.min(turn, 0.9), rust = fresh[i] < -0.5 ? Math.max(b, -1 - fresh[i]) : b, dead = step(0.05, 0.5, rust), thin_ = jarFatThin(limp, dead), shrunk = Math.max(limp, dead), yellow = 0.85 * ill * ills * step(0, 0.45, 1.15 * ill - 0.75 * turn);
      const ways = [0, 4, 8].map(k => unit([M[o + k], M[o + k + 1], M[o + k + 2]])), T0 = [tint[4 * i], tint[4 * i + 1], tint[4 * i + 2]];
      for (let c = 0; c < index.length; c++) corners[w++] = v + index[c];
      for (let j = 0; j < n; j++, v++) {
        let x = P[3 * j], y = P[3 * j + 1], z = P[3 * j + 2]; const p0 = [x, y, z], O = [on[4 * j], on[4 * j + 1], on[4 * j + 2], on[4 * j + 3]], q = [N[3 * j], N[3 * j + 1], N[3 * j + 2]], spine = as === 15 && O[1] > 1.5, e = clamp(O[1]), h = 0.5 + 0.25 * Math.sin(P[3 * j] * 9 + own * 40) + 0.25 * Math.sin(P[3 * j + 1] * 31 + own * 90 + O[2] * 20);
        if (as === 13 && O[1] >= 0) { y *= 1 - 0.2 * shrunk; z *= 1 - 0.2 * shrunk; }
        else if (as === 14) { const k = 1 - (1 - (0.80 - 0.14 * dead)) * shrunk * clamp((x - 0.1) / 0.3); y *= k; z *= k; x *= 1 - 0.08 * shrunk; }
        else if (as === 15 && O[1] === 2) { const stout = O[2] > 0.8, k = (kind > 1 ? 0.92 : kind ? (stout ? 0.55 : 1.32) : stout ? 1.10 : 0.92) * (0.92 + 0.16 * fract(own * 57 + O[2] * 9)); x = JAR_SPINES_AT + (x - JAR_SPINES_AT) * k; y *= k; z *= k; }
        if (bends) { const A = (fract(own * 137.31) - 0.4) * bends.arch + limp * 0.18, B = (fract(own * 211.73) - 0.5) * bends.aside, z_ = q[2] / thin_; q[0] -= 2 * x * (A * z_ + B * q[1]); q[2] = z_; [x, y, z] = jarFatBent(as, own, limp, thin_, x, y, z); }
        for (let c = 0; c < 3; c++) at[3 * v + c] = M[o + c] * x + M[o + 4 + c] * y + M[o + 8 + c] * z + M[o + 12 + c];
        up.set(unit([0, 1, 2].map(c => ways[0][c] * q[0] + ways[1][c] * q[1] + ways[2][c] * q[2])), 3 * v);
        let c = jarFatPaint(as, kind, T0, own, O, N[3 * j + 2], p0, h); const plain = spine ? 0.25 : 1;
        c = mix(c, [1.05, 1, 0.72].map(k => 0.88 * k * grey(c)), 0.35 * limp * plain); c = mix(c, [0.48, 0.414, 0.08].map(k => k * (0.30 + 3.0 * grey(c))), yellow * plain);
        c = mix(c, brown.map(k => k * (0.50 + h)), 0.94 * plain * step(0, 0.24, rust - (1 - Math.max(e, O[0] ** 2)) * 0.30 * (1 - burnt))); for (let k = 0; k < 3; k++) colour[4 * v + k] = clamp(c[k], 0, 0.9);
      }
    }
    put(solid(all, corners, { position: [at, 3], normal: [up, 3], color: [colour, 4] }), physical({ vertexColors: true, roughness: [0.36, 0.58, 0.46, 0.62, 0.32, 0.55][as - 10], ior: 1.4 }), mesh.matrixWorld);
  }
  function copy(mesh, colour, look, where = null, along = null) {
    const g = mesh.geometry, n = g.attributes.position.count, out = new Float32Array(4 * n).fill(1), at = g.attributes.position.array.slice(), up = g.attributes.aUp, { shift } = vessel.earth, uv = new Float32Array(2 * n), way = new Float32Array(4 * n).fill(1);
    if (up && shift) for (let i = 0; i < n; i++) at[3 * i + 1] += up.getX(i) * shift(at[3 * i], at[3 * i + 2]);
    const from = g.attributes.aMix, mixed = vessel.earth.uniforms.uMixed.value; if (from) for (let i = 0; i < n; i++) if (from.getX(i) > mixed) at[3 * i] = at[3 * i + 1] = at[3 * i + 2] = 0;   // (stones and clods that aren't there yet)
    for (let i = 0; i < n; i++) { out.set(colour(i, at), 4 * i); if (where) uv.set(where(i, at), 2 * i); if (along) way.set(along(i, at), 4 * i); }
    const c = solid(n, new Uint32Array(g.index.array), { position: [at, 3], normal: [g.attributes.normal.array.slice(), 3], color: [out, 4], uv: [uv, 2], ...(along ? { tangent: [way, 4] } : {}) }); if (up && shift) c.computeVertexNormals();
    put(c, physical({ vertexColors: true, ...look }), mesh.matrixWorld);
  }
  function stems(mesh) {
    const along = mesh.geometry.attributes.aAlong, U = mesh.material.uniforms, S = U.uStem.value.map(s => s.toArray()), scaly = U.uScaly.value, brown = U.uBrown.value.toArray().map(x => x * 0.5), burnt = U.uHow.value.z;
    copy(mesh, i => {
      const t = along.getX(i), new_ = along.getY(i), h = fract(Math.abs(Math.sin(i * 12.9898) * 43758.5453)); let c = jarV.mix(S[0], jarV.mix(S[1], S[2], step(0.25, 0.95, t)), step(0, 0.2, t));
      c = jarV.mix(c, S[3], 0.7 * new_).map(x => x * (0.82 + 0.36 * h)); if (h > 0.62 + 0.31 * t) c = jarV.mix(c, S[4], scaly * 0.7); return burnt > 0.1 ? jarV.mix(c, brown, step(0.1, 0.8, burnt) * step(1 - burnt, 1, t)) : c;
    }, { roughness: 0.6 });
  }
  function dew(mesh) {   // each drop a small lens
    const g = mesh.geometry, size = g.attributes.aSize, P = g.attributes.position, water = mesh.material.uniforms.uDew.value, n = P.count, at = [], up = [], corners = [], p = new T.Vector3(), turn = new T.Matrix3();
    for (let i = 0; i < mesh.count; i++) {
      const k = step(size.getX(i), size.getX(i) + 0.12, water); mesh.getMatrixAt(i, seen); if (k < 0.05 || !seen.elements[0] && !seen.elements[1] && !seen.elements[2]) continue; const f = at.length / 3; turn.getNormalMatrix(seen);
      for (let j = 0; j < n; j++) { p.fromBufferAttribute(P, j).multiplyScalar(k).applyMatrix4(seen); at.push(p.x, p.y, p.z); p.fromBufferAttribute(g.attributes.normal, j).applyMatrix3(turn).normalize(); up.push(p.x, p.y, p.z); } for (const c of g.index.array) corners.push(f + c);
    }
    if (at.length) put(solid(at.length / 3, new Uint32Array(corners), { position: [new Float32Array(at), 3], normal: [new Float32Array(up), 3] }), physical({ roughness: 0, transmission: 1, thickness: 1, ior: 1.33, side: T.FrontSide }), mesh.matrixWorld);
  }

  // The ground: the scan's colours as this soil has them, darker where it is not open; and its relief.
  function soil(mesh, side) {
    const U = vessel.earth.uniforms, tone = U.uTone.value, wet = U.uWet.value, S = JAR_SHAPE, N = 1024, lin = Float32Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2)), draw = im => { const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = N; g.drawImage(im, 0, 0, N, N); return g.getImageData(0, 0, N, N).data; };
    const a = draw(U.uScan.value.image), m = draw(U.uMore.value.image), low = [0.72, 0.64, 0.58], high = [1.26, 1.05, 0.86], kept = 0.35 + 0.39 * tone, k = [0, 1, 2].map(c => (low[c] + (high[c] - low[c]) * tone) * (1 - 0.38 * wet)), out = new Uint8Array(4 * N * N), mean = [0, 0, 0];
    for (let i = 0; i < N * N; i++) { const c = [lin[a[4 * i]], lin[a[4 * i + 1]], lin[a[4 * i + 2]]], l = grey(c), open = Math.min(1.25 * m[4 * i] / 255, 1) * (side ? 1 - 0.72 * step(0.78, 0.50, m[4 * i + 2] / 255) : 1); for (let q = 0; q < 3; q++) { const x = (l + (c[q] - l) * kept) * k[q] * (0.3 + 0.7 * open); mean[q] += x / (N * N); out[4 * i + q] = 255 * Math.pow(Math.min(1, x), 1 / 2.2); } out[4 * i + 3] = 255; }
    const like = (c, much) => [0, 1, 2].map(q => 1 + (c[q] / mean[q] - 1) * much), { x: c, y: s, z: ox, w: oy } = U.uLie.value, moss = U.uMoss.value.image.data, coal = U.uCoal.value, torn = U.uMixed.value, uv = mesh.geometry.attributes.uv, cell = (x, R) => Math.max(0, Math.min(63, Math.floor((x / R + 1) * 32)));
    const over = (x, z) => moss[cell(z, S.FLAT ? S.RZ : S.R) * 64 + cell(x, S.FLAT ? S.RX : S.R)] / 255, look = { map: tableau(out, N, { colorSpace: T.SRGBColorSpace }), normalMap: U.uRelief.value, roughness: 0.85 };
    const edge = i => { const a = uv.getX(i) * 2 * Math.PI; return coal * (1 + torn * 0.8 * (Math.sin(3 * a + 1) * 0.5 + Math.sin(7 * a + 2.6) * 0.3 + Math.sin(16 * a) * 0.2)); }, soft = 0.012 + 0.03 * torn;   // (the charcoal's: ground.js)
    if (side) copy(mesh, (i, at) => like([0.022, 0.021, 0.022], coal > 0 ? step(edge(i) + soft, edge(i) - soft, at[3 * i + 1] - S.PEBBLES) * (1 - 0.3 * torn) : 0), { ...look, normalScale: new T.Vector2(0.7, 0.7) }, i => [uv.getX(i), uv.getY(i)], (i, at) => { if (S.BOX) { const x = at[3 * i] / S.RX, z = at[3 * i + 2] / S.RZ; return Math.abs(x) > Math.abs(z) ? [0, 0, Math.sign(x), -1] : [-Math.sign(z), 0, 0, -1]; } const d = Math.hypot(at[3 * i], at[3 * i + 2]) || 1; return [-at[3 * i + 2] / d, 0, at[3 * i] / d, -1]; });
    else copy(mesh, (i, at) => like([0.045, 0.090, 0.022], 0.92 * over(at[3 * i], at[3 * i + 2])), look, (i, at) => { const x = at[3 * i], z = at[3 * i + 2]; return [(c * x - s * z) / JAR_SCAN + ox, (s * x + c * z) / JAR_SCAN + oy]; }, () => [c, 0, -s, 1]);
  }
  const chance = (x, y, z) => fract(Math.sin(x * 12.99 + y * 78.23 + z * 37.72) * 43758.5);
  const cloud = (x, y, z) => { const i = [x, y, z].map(Math.floor), [a, b, c] = [x, y, z].map((v, k) => { const f = v - i[k]; return f * f * (3 - 2 * f); }), h = (p, q, r) => chance(i[0] + p, i[1] + q, i[2] + r), m = (p, q, k) => p + (q - p) * k; return m(m(m(h(0, 0, 0), h(1, 0, 0), a), m(h(0, 1, 0), h(1, 1, 0), a), b), m(m(h(0, 0, 1), h(1, 0, 1), a), m(h(0, 1, 1), h(1, 1, 1), a), b), c); };
  function pieces(mesh, stones) {   // pebbles; or bark, perlite and crumbs
    const C = mesh.geometry.attributes.color, wet = vessel.earth.uniforms.uWet.value;
    copy(mesh, (i, at) => { const x = at[3 * i], y = at[3 * i + 1], z = at[3 * i + 2], k = stones ? (0.62 + 0.50 * cloud(x * 95, y * 95, z * 95) + 0.30 * cloud(x * 330 + 5, y * 330 + 5, z * 330 + 5)) * (1 - 0.32 * wet) : 0.98; return [C.getX(i) * k, C.getY(i) * k, C.getZ(i) * k]; }, { roughness: stones ? 0.72 - 0.38 * wet : 0.8 });
  }
  function many(mesh) {   // an instanced mesh of plain things: pebbles, slats, gnats
    const g = mesh.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color, n = P.length / 3, index = g.index ? g.index.array : Uint32Array.from({ length: n }, (_, i) => i), all = n * mesh.count, at = new Float32Array(3 * all), up = new Float32Array(3 * all), colour = new Float32Array(4 * all).fill(1), corners = new Uint32Array(index.length * mesh.count), p = new T.Vector3(), turn = new T.Matrix3(), own = new T.Color(1, 1, 1);
    for (let i = 0, v = 0, w = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, seen); turn.getNormalMatrix(seen); if (mesh.instanceColor) mesh.getColorAt(i, own);
      for (let c = 0; c < index.length; c++) corners[w++] = v + index[c];
      for (let j = 0; j < n; j++, v++) { p.fromArray(P, 3 * j).applyMatrix4(seen).toArray(at, 3 * v); p.fromArray(N, 3 * j).applyMatrix3(turn).normalize().toArray(up, 3 * v); for (let k = 0; k < 3; k++) colour[4 * v + k] = own.toArray()[k] * (C ? C.getComponent(j, k) : 1); }
    }
    const m = keep(mesh.material.clone()); m.vertexColors = true; m.side = T.DoubleSide; m.emissiveIntensity = 0; put(solid(all, corners, { position: [at, 3], normal: [up, 3], color: [colour, 4] }), m, mesh.matrixWorld);
  }
  function mold(threads) {   // each piece of a thread a thin flat strip, turned to the camera
    const { position, base, look } = threads.geometry.attributes, by = threads.geometry.index, grown = threads.material.uniforms.uGrown.value, at = [], colour = [], corners = [], W = 0.0009, eye = threads.worldToLocal(room.camera.position.clone()).toArray(), { add, unit, cross } = jarV;
    const where = i => { const open = jarRise(look.getX(i), look.getX(i) + 0.15, grown); return open > 0 ? [0, 1, 2].map(c => base.getComponent(i, c) + (position.getComponent(i, c) - base.getComponent(i, c)) * open) : null; };
    for (let k = 0; k < by.count; k += 2) {
      const a = where(by.getX(k)), b = where(by.getX(k + 1)); if (!a || !b) continue;
      const f = at.length / 3, side = unit(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [eye[0] - a[0], eye[1] - a[1], eye[2] - a[2]]));
      for (const [p, w] of [[a, -W], [a, W], [b, W], [b, -W]]) { at.push(...add(p, side, w)); colour.push(0.78, 0.80, 0.76, 1); } corners.push(f, f + 1, f + 2, f, f + 2, f + 3);
    }
    if (!at.length) return;
    const g = solid(at.length / 3, new Uint32Array(corners), { position: [new Float32Array(at), 3], color: [new Float32Array(colour), 4] }); g.computeVertexNormals(); put(g, physical({ vertexColors: true, roughness: 1, side: T.DoubleSide }), threads.matrixWorld);
  }

  // The glass is one solid piece: up its outside, over the lip and down its inside. Its thickness is not quite even, as in any jar.
  // Flat glass: each pane a slab of its own, a hair apart from the next. Its inside is a face of its own, with the water on it, down to the soil
  function panes(fog, drops) {
    const S = JAR_SHAPE, look = JAR_CLEAR(T), dry = physical(look), damp = fog > 0.02 ? physical({ ...look, ...wet(fog, drops) }) : dry, aired = damp !== dry ? physical({ ...look, ...wet(fog * jarFogKept(S.kind), drops) }) : dry, { high } = vessel.earth, ONCE = TAU * 0.76, D = 24, HAIR = 0.0012;
    // (one of many corners, whose edges lie under the frame: web/jar/cases.js)
    function framed({ part, poly, out }, nth) {
      const { add, mix, cross, unit } = jarV, n = poly.length, mid = [0, 1, 2].map(i => poly.reduce((s, p) => s + p[i], 0) / n), own = poly.map(p => mix(p, mid, HAIR / Math.hypot(...add(p, mid, -1)))), { v, cuts, at } = jarStrips({ poly: own, out }, D), back = out.map(x => -x), t = JAR_THIN, still = part === 'tank', from = still ? [0, 0, 0] : vessel.flat.from, lists = { rest: [[], [], [], []], wet: [[], [], [], []] };
      const low = Math.min(...own.map(p => p[1])), least = Math.min(...cuts.map(c => c[1])), uv = (a, b) => [-3 * (nth * 0.37 + a) / ONCE, 1.25 * (low + b - least)], soilAt = ([a, b0, b1]) => { let b = b0; for (let k = 0; k < 5; k++) { const p = at(a, b); b = Math.max(b0, Math.min(b1, b + (high(p[0], p[2]) - p[1]) / Math.max(0.3, v[1]))); } return b; };
      const quad = (to, corners, n, uvs = [[0, 0], [1, 0], [1, 1], [0, 1]]) => { const [P, N, U, I] = lists[to], k = P.length / 3; corners.forEach((p, i) => { P.push(...add(p, from, -1)); N.push(...n); U.push(...uvs[i]); }); for (const [i, j, l] of [[0, 1, 2], [0, 2, 3]]) if (Math.hypot(...cross(add(corners[j], corners[i], -1), add(corners[l], corners[i], -1))) > 1e-8) I.push(k + i, k + j, k + l); };
      own.forEach((p, i) => { const q = own[(i + 1) % n]; quad('rest', [p, q, add(q, out, t), add(p, out, t)], unit(cross(add(q, p, -1), out))); });
      for (let i = 0; i < cuts.length - 1; i++) {
        const [a, l0, h0] = cuts[i], [b, l1, h1] = cuts[i + 1], y0 = soilAt(cuts[i]), y1 = soilAt(cuts[i + 1]); quad('rest', [at(a, l0, t), at(b, l1, t), at(b, h1, t), at(a, h0, t)], out);
        if (y0 > l0 || y1 > l1) quad('rest', [at(b, l1), at(a, l0), at(a, y0), at(b, y1)], back); if (y0 < h0 || y1 < h1) quad('wet', [at(b, y1), at(a, y0), at(a, h0), at(b, h1)], back, [uv(b, y1), uv(a, y0), uv(a, h0), uv(b, h1)]);
      }
      for (const [which, [P, N, U, I]] of Object.entries(lists)) if (I.length) { const g = keep(new T.BufferGeometry()); for (const [name, list, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2]]) g.setAttribute(name, new T.Float32BufferAttribute(list, n)); g.setIndex(I); put(g, which === 'rest' ? dry : still ? damp : aired, (still ? vessel.flat.group : vessel.flat.moves).matrixWorld); }
    }
    const all = jarPanes(S); all.forEach((pane, nth) => { if (pane.poly) framed(pane, nth); });
    for (const { part, at, size, out } of all.filter(p => !p.poly)) {
      const from = part === 'tank' ? [0, 0, 0] : vessel.flat.from, matrix = (part === 'tank' ? vessel.flat.group : vessel.flat.moves).matrixWorld, [w, h, d] = size.map(v => v - 2 * HAIR), flat = out[1] !== 0, u = flat ? [1, 0, 0] : [out[2], 0, -out[0]], v = flat ? [0, 0, -1] : [0, 1, 0], t = flat ? h : d, tall = flat ? d : h;   // (u, v: along it, to the right and up as seen from outside)
      const spot = (a, b, c) => [0, 1, 2].map(i => at[i] - from[i] + u[i] * a + v[i] * b + out[i] * c), lists = { rest: [[], [], [], []], wet: [[], [], [], []] };
      const quad = (to, corners, n, uvs = [[0, 0], [1, 0], [1, 1], [0, 1]]) => { const [P, N, U, I] = lists[to], k = P.length / 3; corners.forEach((p, i) => { P.push(...p); N.push(...n); U.push(...uvs[i]); }); I.push(k, k + 1, k + 2, k, k + 2, k + 3); }, back = out.map(x => -x), L = u.map(x => -x), low = v.map(x => -x), a = w / 2, b = tall / 2, c = t / 2;
      quad('rest', [spot(-a, -b, c), spot(a, -b, c), spot(a, b, c), spot(-a, b, c)], out); quad('rest', [spot(a, -b, c), spot(a, -b, -c), spot(a, b, -c), spot(a, b, c)], u); quad('rest', [spot(-a, -b, -c), spot(-a, -b, c), spot(-a, b, c), spot(-a, b, -c)], L);
      quad('rest', [spot(-a, b, c), spot(a, b, c), spot(a, b, -c), spot(-a, b, -c)], v); quad('rest', [spot(-a, -b, -c), spot(a, -b, -c), spot(a, -b, c), spot(-a, -b, c)], low);
      if (flat) quad(part === 'sheet' ? 'wet' : 'rest', [spot(a, -b, -c), spot(-a, -b, -c), spot(-a, b, -c), spot(a, b, -c)], back, [[a, b], [-a, b], [-a, -b], [a, -b]].map(([x, z]) => [0.628 * x, 1.25 * z]));
      else {
        const start = S.share(at[0] + out[0] * S.RX * 0.5, at[2] + out[2] * S.RZ * 0.5) * 4 * (S.RX + S.RZ) / ONCE, soilAt = x => Math.max(-b, Math.min(b, high(...[0, 2].map(i => { const most = i ? S.RZ : S.RX; return Math.max(-most, Math.min(most, at[i] + u[i] * x)); })) - at[1])), uv = (x, y) => [3 * (start - x / ONCE), 1.25 * (at[1] + y)];
        for (let i = 0; i < D; i++) {
          const x0 = -a + w * i / D, x1 = -a + w * (i + 1) / D, y0 = soilAt(x0), y1 = soilAt(x1);
          if (y0 > -b || y1 > -b) quad('rest', [spot(x1, -b, -c), spot(x0, -b, -c), spot(x0, y0, -c), spot(x1, y1, -c)], back); if (y0 < b || y1 < b) quad('wet', [spot(x1, y1, -c), spot(x0, y0, -c), spot(x0, b, -c), spot(x1, b, -c)], back, [uv(x1, y1), uv(x0, y0), uv(x0, b), uv(x1, b)]);
        }
      }
      for (const [which, [P, N, U, I]] of Object.entries(lists)) if (I.length) { const g = keep(new T.BufferGeometry()); for (const [name, list, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2]]) g.setAttribute(name, new T.Float32BufferAttribute(list, n)); g.setIndex(I); put(g, which === 'rest' ? dry : part === 'tank' ? damp : aired, matrix); }
    }
  }
  function glass(matrix, fog, drops) {
    if (JAR_SHAPE.FLAT) return panes(fog, drops);
    const S = JAR_SHAPE, thick = JAR_WALL_THICK, out = [], within = [], P2 = (x, y) => new T.Vector2(Math.max(x, 0), y);
    const foot = S.inner(S.FLOOR); out.push(P2(0, 0.012), P2(foot - 0.22, 0.010), P2(foot - 0.14, 0.003), P2(foot - 0.10, 0.004));
    if (S.RIM) for (const [r, y] of jarBowlAt(S, thick)) out.push(P2(r, y)); else for (let i = 0; i <= 90; i++) { const y = S.FLOOR - 0.045 + (S.TOP - S.FLOOR + 0.045) * i / 90; out.push(P2(S.inner(Math.max(S.FLOOR, y + 0.035 * Math.max(0, 1 - y / 0.15))) + thick, y)); }
    for (let i = 0; i <= 12; i++) { const a = -0.5 * Math.PI + 1.5 * Math.PI * i / 12; out.push(P2(S.MOUTH + thick + 0.012 + 0.026 * Math.cos(a), S.TOP + 0.012 + 0.022 * Math.sin(a))); }
    const lip = out[out.length - 1]; within.push(lip.clone(), P2(S.MOUTH + 0.002, S.TOP - 0.01));
    if (S.RIM) { for (const [r, y] of jarBowlAt(S, 0).reverse()) if (y < S.TOP - 0.02) within.push(P2(r, y)); within.push(P2(foot - 0.03, S.FLOOR)); } else for (let i = 90; i >= 0; i--) { const y = S.FLOOR + (S.TOP - 0.02 - S.FLOOR) * i / 90; within.push(P2(S.inner(y) - (i ? 0 : 0.03), y)); }
    within.push(P2(0, S.FLOOR - 0.004));
    const uneven = (g, much) => {
      const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = Math.hypot(x, z); if (d < 0.3) continue; const a = Math.atan2(z, x), by = much * (Math.sin(3 * a + 2.1 * y) + 0.7 * Math.sin(5 * a - 7 * y + 1) + 0.35 * Math.sin(11 * y + 2 * a)); p.setX(i, x * (1 + by / d)); p.setZ(i, z * (1 + by / d)); }
      p.needsUpdate = true; g.computeVertexNormals(); const N = g.attributes.normal.array, row = p.count / (detail.glass + 1), last = 3 * (p.count - row);   // (where it closes, both edges face the same way: or a seam would show)
      for (let i = 0; i < 3 * row; i++) N[i] = N[last + i] = (N[i] + N[last + i]) / 2; return g;
    };
    const look = JAR_CLEAR(T);
    put(keep(uneven(new T.LatheGeometry(out, detail.glass), 0.0011)), physical(look), matrix);
    const inside = keep(uneven(new T.LatheGeometry(within, detail.glass), 0.0011)), uv = inside.attributes.uv, p = inside.attributes.position; for (let i = 0; i < p.count; i++) uv.setXY(i, uv.getX(i) * 3, p.getY(i) * 1.25);
    if (fog <= 0.02) { put(inside, physical(look), matrix); return; }
    const above = [], below = [], I = inside.index.array, { high } = vessel.earth, dry = keep(inside.clone()), r = S.R - 0.02;   // (there is water only where the glass is free, above the soil)
    for (let i = 0; i < I.length; i += 3) { const x = p.getX(I[i]), z = p.getZ(I[i]), d = Math.hypot(x, z) || 1; (p.getY(I[i]) > high(x / d * r, z / d * r) ? above : below).push(I[i], I[i + 1], I[i + 2]); }
    inside.setIndex(above); dry.setIndex(below); put(inside, physical({ ...look, ...wet(fog, drops) }), matrix); if (below.length) put(dry, physical(look), matrix);
  }
  function wet(fog, picture) {   // the water on its inside: each drop a small lens, the fog between them rough
    const { data, width: W, height: H } = picture.image, lean = new Uint8Array(4 * W * H), rough = new Uint8Array(4 * W * H);
    for (let i = 0; i < W * H; i++) {
      const own = data[4 * i + 3] / 255, thick = fog * (0.95 + 0.3 * (own - 0.5)), drop = Math.min(thick * 1.05, 0.97) > data[4 * i + 2] / 255, x = drop ? 0.75 * (data[4 * i] / 127.5 - 1) : 0, y = drop ? 0.75 * (data[4 * i + 1] / 127.5 - 1) : 0;
      lean.set([127.5 + 127.5 * x, 127.5 + 127.5 * y, 127.5 + 127.5 * Math.sqrt(Math.max(0, 1 - x * x - y * y)), 255], 4 * i); rough.set([0, drop ? 0 : 255 * Math.min(1, 1.25 * (1 - Math.exp(-3.1 * Math.max(thick - 0.03, 0)))), 0, 255], 4 * i);
    }
    const [normalMap, roughnessMap] = [lean, rough].map(d => { const t = keep(new T.DataTexture(d, W, H)); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; });
    return { normalMap, roughnessMap, roughness: 0.2 };
  }

  room.scene.updateMatrixWorld(true);
  room.scene.traverseVisible(o => {
    if (o.name === 'jar mold') { mold(o); return; } if (o.isPoints) return;
    if (!o.isMesh || o.layers.isEnabled(JAR_HALL_LAYER)) return;   // (the rest of the room is behind the light: jarSurroundings, web/jar/photo.js)
    const m = o.material, A = o.geometry.attributes;
    if (m.isShaderMaterial) {
      if (o.name === 'jar dew') dew(o); else if (o.name === 'jar heart') copy(o, () => JAR_SHAPE.SET ? m.uniforms.uHeart.value.toArray() : [0.04, 0.065, 0.02], { roughness: 1 }); else if (o.name === 'jar top' || o.name === 'jar side') soil(o, o.name === 'jar side'); else if (o.name === 'jar bits' || o.name === 'jar stones') pieces(o, o.name === 'jar stones');
      else if (o.isInstancedMesh && A.aTint) (m.defines.JAR_KIND >= 10 ? fat : leaves)(o); else if (m.uniforms.uStem) stems(o); return;
    }
    if (m.isMeshBasicMaterial) return;   // (painted shade)
    if (o.isInstancedMesh) { if (o.count) many(o); return; }
    const c = keep(m.clone()); c.side = T.DoubleSide; if (!m.userData.shines) c.emissiveIntensity = 0; if (c.opacity >= 1 && !c.alphaMap) c.transparent = false; put(room.roams && o.userData.within || o.geometry, c, o.matrixWorld);
  });
  if (vessel.whole.visible) { glass(vessel.group.matrixWorld, vessel.fog, vessel.drops); const lid = vessel.glassLid; if (lid) put(lid.geometry, physical(JAR_CLEAR(T)), lid.matrixWorld); }
  return { scene, dispose() { for (const o of made) o.dispose(); } };
}
