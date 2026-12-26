// The shapes of the Jar's leaves, in three.js (T), and the pictures of their veins (web/jar/leaves.js draws with them). A
// leaf's foot is at the origin; it is 1 long (x), its upper face is up (z). aEdge: 0 in its middle, 1 at its rim, -1 on its stalk. aOn: how far along
// it and across it a place is (0..1 each), to find the light that is stored for it.

const jarInk = (g, S) => { const d = g.getImageData(0, 0, S, S).data, a = new Float32Array(S * S); for (let i = 0; i < a.length; i++) a[i] = d[4 * i] / 255; return a; };
const jarWipe = (g, S) => { g.globalAlpha = 1; g.filter = 'none'; g.fillStyle = '#000'; g.fillRect(0, 0, S, S); };
function jarBlotches(g, S, rng) {   // soft patches of three sizes, 0..1
  jarWipe(g, S);
  for (const [count, r, a] of [[60, 0.16, 0.10], [260, 0.06, 0.10], [2600, 0.010, 0.16]]) for (let i = 0; i < count; i++) {
    const x = rng.uniform(0, S), y = rng.uniform(0, S), q = r * S * rng.uniform(0.6, 1.3), s = g.createRadialGradient(x, y, 0, x, y, q), w = rng.random() < 0.55 ? 255 : 0;
    s.addColorStop(0, `rgba(${w},${w},${w},${a})`); s.addColorStop(1, `rgba(${w},${w},${w},0)`); g.fillStyle = s; g.fillRect(x - q, y - q, 2 * q, 2 * q);
  }
  const all = jarInk(g, S); let lo = 1, hi = 0; for (const x of all) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
  return all.map(x => (x - lo) / Math.max(hi - lo, 0.01));
}
const jarPicture = (T, data, S) => { const t = new T.DataTexture(data, S, S); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t; };
// The cells of an uneven grid of n by n dots (dots: x and y of each, 0..1), over S by S points: for each, how much further the second nearest dot is than the
// nearest. Small: there a vein runs. wave: how far each point is moved first (to the right and up), so that the grid isn't straight. It goes round a million points, so it is written to be quick, and rests after every few rows (a yield: jarSlowly, web/jar/main.js).
function* jarCells(S, n, dots, wave = null) {
  const out = new Float32Array(S * S), px = new Float32Array((n + 2) * (n + 2)), py = new Float32Array(px.length), W = n + 2;
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const d = 2 * (((j - 1 + n) % n) * n + (i - 1 + n) % n); px[j * W + i] = i - 1 + dots[d]; py[j * W + i] = j - 1 + dots[d + 1]; }   // (with one more all round, from the other side)
  for (let y = 0, k = 0; y < S; y++) { if (y % 32 === 31) yield; for (let x = 0; x < S; x++, k++) {
    const w = wave ? wave[k] : 0, u = ((x / S + w + 1) % 1) * n, v = ((y / S - w + 1) % 1) * n, c = Math.floor(v) * W + Math.floor(u); let a = 81, b = 81;
    for (let r = c; r < c + 3 * W; r += W) for (let q = r; q < r + 3; q++) { const dx = px[q] - u, dy = py[q] - v, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    out[k] = Math.sqrt(b) - Math.sqrt(a);
  } }
  return out;
}
function jarSoft(a, S, r) {   // a blur, r points to each side: sideways and then down
  const w = 1 / (2 * r + 1);
  for (const down of [0, 1]) {
    const b = new Float32Array(a.length), step = down ? S : 1, next = down ? 1 : S;
    for (let v = 0; v < S; v++) {
      const from = v * next, last = from + (S - 1) * step, first_ = a[from], last_ = a[last]; let sum = first_ * (r + 1); for (let k = 1; k <= r; k++) sum += a[from + Math.min(S - 1, k) * step];
      for (let u = 0, i = from; u < S; u++, i += step) { b[i] = sum * w; sum += (u + r + 1 < S ? a[i + (r + 1) * step] : last_) - (u >= r ? a[i - r * step] : first_); }
    }
    a = b;
  }
  return a;
}
// Two pictures of a leaf: its map (red: the veins; green: blotches; blue: a second pattern; alpha: how high it bulges between them) and its relief, from
// high(vein near by, veins further round, blotch, second pattern), with how dull it is there in its alpha.
function* jarBake(T, S, vein, second, blotch, high, dull) {
  const near = jarSoft(vein, S, Math.max(1, Math.round(S / 170))), wide = jarSoft(near, S, Math.round(S / 60)), map = new Uint8ClampedArray(4 * S * S), bump = new Uint8ClampedArray(4 * S * S), h = new Float32Array(S * S), k = S / 512 * 2.6;   // (clamped: rounded, 0 to 255)
  for (let i = 0; i < h.length; i++) h[i] = high(near[i], wide[i], blotch[i], second[i]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x, dx = h[y * S + Math.min(S - 1, x + 1)] - h[y * S + Math.max(0, x - 1)], dy = h[Math.min(S - 1, y + 1) * S + x] - h[Math.max(0, y - 1) * S + x], l = Math.sqrt((dx * dx + dy * dy) * k * k + 1), o = 4 * i;
    map[o] = 255 * Math.min(1, near[i] * 1.5); map[o + 1] = 255 * blotch[i]; map[o + 2] = 255 * second[i]; map[o + 3] = 255 * clamp(1 - 1.6 * wide[i]);
    bump[o] = 127.5 - 127.5 * dx * k / l; bump[o + 1] = 127.5 - 127.5 * dy * k / l; bump[o + 2] = 127.5 + 127.5 / l; bump[o + 3] = 255 * clamp(dull + 0.22 * near[i] + 0.16 * (blotch[i] - 0.5));
  }
  return [map, bump].map(data => jarPicture(T, new Uint8Array(data.buffer), S));
}
function jarSolid(T, at, index, more) {  // a geometry with its normals; more: {name: [numbers, how many each]}
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(at, 3));
  for (const [name, [list, size]] of Object.entries(more)) g.setAttribute(name, new T.Float32BufferAttribute(list, size));
  g.setIndex(index); g.computeVertexNormals(); return g;
}

// The fern. One leaflet's outline, its foot at the origin: 1 long (x), about 1 across (y; + is toward the frond's tip). It hangs
// by its lower corner, so its upper half is the fuller one. k goes round it, 0 to 1.
const JAR_LEAFLET = [[0.02, -0.03], [0.20, -0.21], [0.46, -0.37], [0.74, -0.38], [0.94, -0.20], [1.00, 0.06], [0.90, 0.32], [0.68, 0.48], [0.42, 0.51], [0.17, 0.42], [0.03, 0.22]];
function jarLeafletRim(k, notched = true) {
  const n = JAR_LEAFLET.length, x = ((k % 1) + 1) % 1 * n, i = Math.floor(x), u = x - i, p = j => JAR_LEAFLET[(i + j + n) % n], [a, b, c, d] = [p(-1), p(0), p(1), p(2)];
  const at = [0, 1].map(m => 0.5 * (2 * b[m] + (c[m] - a[m]) * u + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * u * u + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * u * u * u));   // (a smooth curve through them)
  const r = notched ? 1 + 0.030 * Math.min(1, Math.max(0, 6 * Math.min(k - 0.10, 0.92 - k))) * (Math.abs(Math.sin(Math.PI * 12 * k)) - 0.6) : 1;   // (shallow notches along its outer rim)
  return [at[0] * r, at[1] * r];
}
function jarLeafletShape(T, around, rings) {
  const at = [0, 0, 0], uv = [0, 0.5], edge = [0], index = [], from = 0.03, to = 0.97;
  for (let j = 1; j <= rings; j++) for (let i = 0; i <= around; i++) {
    const r = Math.pow(j / rings, 0.8), [x, y] = jarLeafletRim(from + (to - from) * i / around), px = x * r, py = y * r;
    at.push(px, py, 0.13 * Math.sin(2.6 * r) - 0.05 * r - 0.012 * r * Math.sin(i * 2.1)); uv.push(px * 0.94 + 0.02, (py * 0.94) + 0.47); edge.push(r);
  }
  for (let i = 0; i < around; i++) index.push(0, 1 + i, 2 + i);
  for (let j = 0; j < rings - 1; j++) for (let i = 0; i < around; i++) { const a = 1 + j * (around + 1) + i, b = a + around + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
  uv[0] = 0.02; uv[1] = 0.47;
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(at, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('aEdge', new T.Float32BufferAttribute(edge, 1));
  g.setAttribute('aOn', new T.Float32BufferAttribute(edge.flatMap((_, i) => [at[3 * i], 0.5 + 0.95 * at[3 * i + 1]]), 2));
  g.setIndex(index); g.computeVertexNormals();
  return g;
}
// Its picture: the veins, which fork again and again on their way to the rim (free, as ferns' are); blotches; and at each
// vein's end the dot of lime it leaves. And the same as a relief: the veins lie in shallow grooves.
function* jarLeafletPicture(T, size) {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), S = c.width = c.height = size, rng = new Rng(5), at = (x, y) => [(x * 0.94 + 0.02) * S, (y * 0.94 + 0.47) * S], ends = 32;
  const read = () => jarInk(g, S), clear = () => jarWipe(g, S);
  clear(); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = 'round';
  const tips = [];
  for (let e = 0; e < ends; e++) {
    const own = 0.05 + 0.88 * (e + 0.5) / ends + rng.uniform(-0.006, 0.006), group = m => 0.05 + 0.88 * (Math.floor(e / m) * m + m / 2) / ends, stop = rng.uniform(0.86, 0.92);
    let was = null;
    for (let i = 0; i <= 40; i++) {
      const r = stop * i / 40, mix = (a, b, k) => a + (b - a) * smooth01(0, 1, clamp(k)), k = mix(mix(mix(group(8), group(4), (r - 0.10) / 0.18), group(2), (r - 0.32) / 0.18), own, (r - 0.54) / 0.18), [x, y] = jarLeafletRim(k, false), p = at(x * r, y * r);
      if (was) { g.lineWidth = S * (0.0085 - 0.0055 * r); g.beginPath(); g.moveTo(...was); g.lineTo(...p); g.stroke(); }
      was = p;
    }
    if (rng.random() < 0.86) tips.push([...was, rng.uniform(0.0050, 0.0088) * S]);
  }
  const vein = read();
  clear(); g.fillStyle = '#fff'; for (const [x, y, r] of tips) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  const lime = read();
  yield; const patch = jarBlotches(g, S, rng); yield;
  return yield* jarBake(T, S, vein, lime, patch, (near, wide, blotch, lime_) => -0.95 * near - 1.25 * wide + 0.55 * blotch + 0.8 * lime_, 0.40);
}

// The nerve plant's and the fig's: a blade, folded a little along its middle vein, on a short stalk.
//   wide(t): half its width, t of the way along it; notch: how far its base reaches back round the stalk (a heart); skew: how much fuller its one side is
const JAR_BLADES = {
  nerve: { wide: t => 0.305 * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, t * 0.985 + 0.012), 0.80)), 0.74), notch: 0.03, skew: 0.03, fold: 0.10, arch: 0.13, stalk: 0.17, pairs: 7, net: 0.060 },
  fig: { wide: t => 0.400 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t * 0.96 + 0.035, 0.62))), 0.62), notch: 0.15, skew: 0.13, fold: 0.07, arch: 0.08, stalk: 0.14, pairs: 4, net: 0.055 },
};
const jarBladeAt = (B, t, s) => { const h = Math.max(0, B.wide(t)), y = s * h * (1 + B.skew * Math.sign(s)); return [t - B.notch * s * s * Math.pow(1 - t, 4), y]; };
const JAR_BLADE_UV = (x, y) => [x * 0.80 + 0.17, y * 0.80 + 0.5];
function jarBladeShape(T, B, along, across, sunk = null) {   // sunk(u, v): how deep the veins lie there, of its picture
  const at = [], uv = [], edge = [], on = [], index = [], row = 2 * across + 1;
  for (let i = 0; i <= along; i++) for (let j = -across; j <= across; j++) {
    const t = 0.5 - 0.5 * Math.cos(Math.PI * Math.pow(i / along, 0.95)), s = j / across, [x, y] = jarBladeAt(B, t, s), a = Math.abs(s);
    at.push(x, y, B.fold * Math.pow(a, 0.8) * 0.45 - B.arch * x * x - 0.06 * a * a * a + 0.012 * Math.sin(9 * t + 2 * Math.sign(s)) * a * a + (sunk ? 0.030 * sunk(...JAR_BLADE_UV(x, y)) : 0)); uv.push(...JAR_BLADE_UV(x, y)); edge.push(Math.max(a, Math.pow(t, 9))); on.push(t, 0.5 + 0.5 * s);
  }
  for (let i = 0; i < along; i++) for (let j = 0; j < row - 1; j++) { const a = i * row + j, b = a + row; index.push(a, b, a + 1, a + 1, b, b + 1); }
  const SIDES = 5, f = (along + 1) * row; for (const [x, r, z] of [[0.05, 0.015, -0.012], [-0.07, 0.013, -0.012 - 0.12 * B.stalk], [-B.stalk, 0.013, -0.012 - 0.55 * B.stalk]]) for (let k = 0; k < SIDES; k++) { const a = k * TAU / SIDES; at.push(x, r * Math.cos(a), r * Math.sin(a) + z); uv.push(...JAR_BLADE_UV(0.1, 0)); edge.push(-1); on.push(0.03, 0.5); }
  for (let q = 0; q < 2; q++) for (let k = 0; k < SIDES; k++) { const a = f + q * SIDES + k, b = f + q * SIDES + (k + 1) % SIDES; index.push(a, a + SIDES, b, b, a + SIDES, b + SIDES); }
  return jarSolid(T, at, index, { uv: [uv, 2], aEdge: [edge, 1], aOn: [on, 2] });
}
function* jarBladePicture(T, B, S, seed, relief) {  // its middle vein, the side veins that arch toward the tip and join up, and the net between them (the second pattern)
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), rng = new Rng(seed), at = (x, y) => JAR_BLADE_UV(x, y).map(v => v * S); c.width = c.height = S;
  jarWipe(g, S); g.strokeStyle = '#fff'; g.lineCap = 'round';
  const line = (points, w0, w1) => { for (let i = 1; i < points.length; i++) { g.lineWidth = S * (w0 + (w1 - w0) * i / points.length); g.beginPath(); g.moveTo(...at(...points[i - 1])); g.lineTo(...at(...points[i])); g.stroke(); } };
  line(Array.from({ length: 30 }, (_, i) => [-0.02 + 1.0 * i / 29, 0.004 * Math.sin(i * 0.5)]), 0.021, 0.005);
  for (const s of [-1, 1]) {
    let last = null;
    for (let k = 0; k < B.pairs; k++) {
      const t0 = 0.035 + 0.80 * Math.pow((k + (s > 0 ? 0.25 : 0)) / B.pairs, 1.05), reach = 0.17 + 0.13 * (1 - t0) + rng.uniform(-0.02, 0.02), points = [];
      for (let i = 0; i <= 22; i++) { const q = i / 22, t = t0 + reach * (0.55 * q + 0.65 * q * q), y = 0.90 * Math.pow(q, 0.82); if (t > 0.985) break; points.push([jarBladeAt(B, t, s * y)[0], jarBladeAt(B, t, s * y)[1]]); }
      line(points, k ? 0.0095 : 0.0105, 0.0035);
      if (last && points.length > 12) line([last[last.length - 1], jarBladeAt(B, Math.min(0.97, t0 + 0.12), s * 0.93), points[Math.min(points.length - 1, 15)]], 0.0035, 0.003);   // (each joins the next near the rim)
      for (let i = 6; i < points.length - 4; i += 7) { const [x, y] = points[i], l = 0.045 * (1 + rng.random()); line([[x, y], [x + l * 0.8, y - s * l * 0.35], [x + l * 1.4, y - s * l * 0.9]], 0.0035, 0.002); }
      last = points;
    }
  }
  const vein = jarInk(g, S), n = Math.ceil(1 / (B.net * 0.80)), net = yield* jarCells(S, n, Float32Array.from({ length: 2 * n * n }, () => rng.uniform(0.08, 0.92)));   // (the net: where a place is as near to one dot of an uneven grid as to the next)
  for (let i = 0; i < net.length; i++) net[i] = 1 - smooth01(0.02, 0.13, net[i]);
  const patch = jarBlotches(g, S, rng); yield;
  return yield* jarBake(T, S, vein, net, patch, relief, 0.42);
}

// The nerve plant's leaf, finer: red: its large veins; green: patches; blue: the net of fine ones; alpha: how high it bulges between them. Its veins lie in grooves (sunk).
function* jarNervePicture(T, S) {
  const B = JAR_BLADES.nerve, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), rng = new Rng(12), at = (x, y) => JAR_BLADE_UV(x, y).map(v => v * S); c.width = c.height = S;
  jarWipe(g, S); g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
  const line = (points, w0, w1) => { for (let i = 1; i < points.length; i++) { g.lineWidth = S * (w0 + (w1 - w0) * i / points.length); g.beginPath(); g.moveTo(...at(...points[i - 1])); g.lineTo(...at(...points[i])); g.stroke(); } };
  line(Array.from({ length: 40 }, (_, i) => [-0.02 + 1.0 * i / 39, 0.004 * Math.sin(i * 0.4)]), 0.0165, 0.004);
  for (const s of [-1, 1]) {
    let last = null;
    for (let k = 0; k < 8; k++) {
      const t0 = 0.030 + 0.80 * Math.pow((k + (s > 0 ? 0.22 : 0)) / 8, 1.05) + rng.uniform(-0.008, 0.008), reach = 0.17 + 0.13 * (1 - t0) + rng.uniform(-0.02, 0.02), points = [], shake = rng.uniform(0, 6);
      for (let i = 0; i <= 34; i++) { const q = i / 34, t = t0 + reach * (0.55 * q + 0.65 * q * q) + 0.004 * Math.sin(9 * q + shake), y = 0.93 * Math.pow(q, 0.82); if (t > 0.985) break; points.push(jarBladeAt(B, t, s * y)); }
      line(points, 0.0085, 0.0022);
      if (last && points.length > 16) line([last[last.length - 1], jarBladeAt(B, Math.min(0.97, t0 + 0.11), s * 0.91), points[Math.min(points.length - 1, 22)]], 0.0026, 0.0022);
      for (let i = 5; i < points.length - 5; i += 5) for (const w of [1, -1]) { if (rng.random() < 0.25) continue; const [x, y] = points[i], l = 0.030 * (1 + rng.random()) * (1 - 0.4 * i / 34); line([[x, y], [x + w * l * 0.55 + 0.012, y - w * s * l * 0.55], [x + w * l * 0.8 + 0.02, y - w * s * l * 1.15]], 0.0032, 0.0012); }
      last = points;
    }
  }
  yield; const vein = jarInk(g, S), patch = jarBlotches(g, S, rng); yield;
  const wave = new Float32Array(S * S), sines = (a, b = 0) => { const at = f => Float32Array.from({ length: S }, (_, i) => f(a * i / S + b)); return [at(Math.sin), at(Math.cos)]; };
  { const [s1, c1] = sines(17), [s2, c2] = sines(5), [s3, c3] = sines(31, 2), [s4, c4] = sines(11); for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) wave[i] = 0.010 * (s1[x] * c2[y] + c1[x] * s2[y]) + 0.007 * (s3[y] * c4[x] - c3[y] * s4[x]); }   // (sin(17 x + 5 y), sin(31 y + 2 - 11 x))
  yield; const cells = function* (size, wide) {   // as in jarBladePicture: where a place is as near to one dot as to the next runs a vein; how far from it: how high it bulges
    const n = Math.ceil(1 / size), high = yield* jarCells(S, n, Float32Array.from({ length: 2 * n * n }, () => rng.uniform(0.06, 0.94)), wave), net = new Float32Array(S * S);
    for (let i = 0; i < net.length; i++) { net[i] = 1 - smooth01(wide * 0.35, wide, high[i]); high[i] = smooth01(0, 0.55, high[i]); }
    return [net, high];
  };
  const [net1, high1] = yield* cells(0.047, 0.16); yield; const [net2, high2] = yield* cells(0.020, 0.22); yield;
  const near = jarSoft(vein, S, Math.round(S / 512)), wide = jarSoft(near, S, Math.round(S / 55)), broad = jarSoft(wide, S, Math.round(S / 40)), h = new Float32Array(S * S), map = new Uint8ClampedArray(4 * S * S), bump = new Uint8ClampedArray(4 * S * S), k = S / 512 * 2.1;
  const grit = new Float32Array(S * S); for (let i = 0, seed = 7; i < grit.length; i++) { seed = (seed * 16807) % 2147483647; grit[i] = seed / 2147483647; } yield; const fine = jarSoft(grit, S, 1); yield;
  for (let i = 0; i < h.length; i++) h[i] = 0.50 * high1[i] + 0.16 * high2[i] - 0.55 * near[i] - 2.6 * wide[i] - 1.4 * broad[i] + 0.18 * patch[i] + 0.22 * (fine[i] - 0.5);
  for (let y = 0; y < S; y++) { if (y % 64 === 0) yield; for (let x = 0; x < S; x++) {
    const i = y * S + x, dx = h[y * S + Math.min(S - 1, x + 1)] - h[y * S + Math.max(0, x - 1)], dy = h[Math.min(S - 1, y + 1) * S + x] - h[Math.max(0, y - 1) * S + x], l = Math.sqrt((dx * dx + dy * dy) * k * k + 1), o = 4 * i;
    map[o] = 255 * Math.min(1, near[i] * 1.35); map[o + 1] = 255 * clamp(patch[i] + 0.35 * (fine[i] - 0.5)); map[o + 2] = 255 * Math.min(1, net1[i] + 0.35 * net2[i]); map[o + 3] = 255 * clamp(0.75 * high1[i] + 0.25 * high2[i] - 1.5 * wide[i]);
    bump[o] = 127.5 - 127.5 * dx * k / l; bump[o + 1] = 127.5 - 127.5 * dy * k / l; bump[o + 2] = 127.5 + 127.5 / l; bump[o + 3] = 255 * clamp(0.42 + 0.30 * grit[i] * 0.5 + 0.22 * near[i] + 0.10 * (patch[i] - 0.5));
  } }
  const made = [map, bump].map(data => jarPicture(T, new Uint8Array(data.buffer), S)); made.sunk = (u, v) => { const x = Math.min(S - 1, Math.max(0, Math.floor(u * S))), y = Math.min(S - 1, Math.max(0, Math.floor(v * S))); return -2.2 * wide[y * S + x] - 3 * broad[y * S + x]; };
  return made;
}

// The tiny ones have no picture but aPaint: how near its tip a place is (0..1; -1: its stalk), and how open it lies.
function jarTearShape(T, around) {  // nearly round, a little lopsided and plump, its rim turned down, on a thin stalk that goes down into the mat
  const at = [0.46, 0, 0.040], paint = [0, 1], index = [], RINGS = [[0.62, 0.036], [1, -0.020]];
  for (const [ring, z] of RINGS) for (let i = 0; i <= around; i++) { const a = Math.PI * (2 * i / around - 1), notch = Math.exp(-((Math.abs(a) - Math.PI) ** 2) * 6), r = 0.5 * ring * (1 - 0.16 * notch * ring) * (1 + 0.05 * Math.sin(a)); at.push(0.5 + r * Math.cos(a) - 0.04 * (1 - ring), r * 0.98 * Math.sin(a), z + 0.022 * ring * Math.cos(2 * a)); paint.push(ring, 1); }
  for (let i = 0; i < around; i++) { const a = 1 + i, b = a + around + 1; index.push(0, a, a + 1, a, b, a + 1, a + 1, b, b + 1); }
  const f = at.length / 3; for (const [x, y, z] of [[0.09, 0.022, 0], [0.09, -0.022, 0], [-0.10, 0.018, -0.55], [-0.10, -0.018, -0.55]]) { at.push(x, y, z); paint.push(-1, z < 0 ? 0.45 : 0.8); }
  index.push(f, f + 2, f + 1, f + 1, f + 2, f + 3);
  return jarSolid(T, at, index, { aPaint: [paint, 2] });
}
function jarSpikeShape(T, pairs) {  // a piece of a branch: larger scales to both sides, small ones along its top, a thin stem
  const at = [], paint = [], index = [], put = (x, y, z, a, b) => { at.push(x, y, z); paint.push(a, b); return at.length / 3 - 1; };
  for (let k = 0; k < pairs; k++) for (const s of [-1, 1]) {
    const x = (k + (s > 0 ? 0.15 : 0.55)) / pairs, w = 0.98 / pairs, taper = 1 - 0.42 * Math.pow(x, 4), own = 0.9 + 0.1 * Math.sin(k * 5 + s), y = 0.5 * taper * own, z = 0.018 * Math.sin(k * 3.1 + s);
    const a = put(x - 0.10 * w, s * 0.02, 0.006, 0, 0.75), b = put(x + 0.10 * w, s * y * 0.52, 0.030 + z, 0.45, 1), c = put(x + 1.02 * w, s * y * 0.50, 0.014 + z, 0.55, 1), d = put(x + 1.05 * w, s * y, -0.012 + z, 1, 1), e = put(x + 0.75 * w, s * 0.03, 0.016, 0.1, 0.8);
    index.push(...(s > 0 ? [a, e, b, e, c, b, b, c, d] : [a, b, e, e, b, c, b, d, c]));
    const p = put(x, s * 0.015, 0.030, 0.15, 0.9), q = put(x + 0.55 * w, s * 0.135, 0.048, 0.5, 1), r = put(x + 1.45 * w, s * 0.10, 0.046, 0.95, 1), t = put(x + 0.75 * w, s * 0.005, 0.056, 0.4, 1); index.push(...(s > 0 ? [p, t, q, t, r, q] : [p, q, t, t, q, r]));
  }
  const f = at.length / 3; for (const x of [0, 1]) for (let k = 0; k < 3; k++) put(x, 0.030 * Math.cos(k * 2.0944), 0.018 * Math.sin(k * 2.0944) - 0.004, 0.2, 0.6);
  for (let k = 0; k < 3; k++) { const a = f + k, b = f + (k + 1) % 3; index.push(a, a + 3, b, b, a + 3, b + 3); }
  return jarSolid(T, at, index, { aPaint: [paint, 2] });
}
function jarTuftShape(T, leaves) {  // a shoot of narrow leaves round the x axis, the inner ones upright, the outer ones leaning out. aPaint: how near its tip a place on a leaf is, and how far out that leaf stands
  const at = [], up = [], paint = [], index = [], { unit } = jarV;
  for (let i = 0; i < leaves; i++) {
    const e = (i + 0.5) / leaves, a = i * 2.39996, long = (1.02 - 0.22 * e) * (0.94 + 0.12 * Math.sin(i * 7.3)), c = Math.cos(a), s = Math.sin(a), f = at.length / 3, wide = 20 / Math.max(leaves, 12); let x = 0.30 * (1 - e) - 0.10, r = 0, turn = 0.10 + 1.05 * e * e + 0.25 * e;
    for (const [h, w] of [[0, 0.050], [0.38, 0.072], [0.74, 0.042], [1, 0]]) {
      if (h) { const go = long * (h === 1 ? 0.26 : h === 0.38 ? 0.38 : 0.36); turn += 0.16; x += go * Math.cos(turn); r += go * Math.sin(turn); }
      const n = unit([Math.sin(turn) + 0.6, -Math.cos(turn) * c, -Math.cos(turn) * s]);
      for (const g of w ? [-1, 1] : [0]) { at.push(x, r * c - g * w * wide * long * s, r * s + g * w * wide * long * c); up.push(...unit([n[0], n[1] - 0.35 * g * s, n[2] + 0.35 * g * c])); paint.push(h, e); }
    }
    index.push(f, f + 1, f + 2, f + 1, f + 3, f + 2, f + 2, f + 3, f + 4, f + 3, f + 5, f + 4, f + 4, f + 5, f + 6);
  }
  const g = jarSolid(T, at, index, { aPaint: [paint, 2] }); g.setAttribute('normal', new T.Float32BufferAttribute(up, 3)); return g;
}
