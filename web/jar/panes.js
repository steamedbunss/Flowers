// The tanks' flat glass, in three.js (T): an aquarium under a sheet of glass, and a terrarium in a black frame that opens at the front (their
// shapes: web/jar/vessels.js). Round glass is in web/jar/glass.js, which puts this in its place when the plants stand in a tank.
// Flat glass mirrors the room as one even picture, and hardly bends what is behind it. What gives it away are its edges: the cut ones are deep
// green, as light runs along inside the pane and comes out there; where two panes meet, there is a seam of clear silicone. The panes of the glass houses
// and of the many-sided vessel (web/jar/cases.js) are framed all round. They have more than four corners, or lean: each is given as its corners, poly.

// The panes as numbers, in the tank's own frame (its front toward +z): at: the middle, size: [wide, high, thick], out: which way is outward (x, y, z), part: 'tank', or what moves: 'door' or 'sheet';
// ends (of the front and back ones, the ends themselves are seen from the side): what is at its left, right, lower and upper end, seen from outside: 1 a seam, 0 a free, cut edge, -1 nothing to be seen (the frame hides it)
function jarPanes(S) {
  if (S.EAVES || S.FACES) return jarCasePanes(S);
  const t = JAR_WALL_THICK, X = S.RX, Z = S.RZ, all = [], add = (part, at, size, out, ends) => all.push({ part, at, size, out, ends }), sides = (y0, y1, ends, front = true) => {
    const y = (y0 + y1) / 2, h = y1 - y0; add('tank', [0, y, -Z - t / 2], [2 * (X + t), h, t], [0, 0, -1], ends);
    for (const s of [1, -1]) add('tank', [s * (X + t / 2), y, 0], [2 * Z, h, t], [s, 0, 0], ends); if (front) add('tank', [0, y, Z + t / 2], [2 * (X + t), h, t], [0, 0, 1], ends);
  };
  if (S.LIP) {
    const D = JAR_DOOR; sides(S.FLOOR, S.TOP - 0.02, [1, 1, -1, -1], false); add('tank', [0, (S.FLOOR + S.LIP) / 2, Z + t / 2], [2 * (X + t), S.LIP - S.FLOOR, t], [0, 0, 1], [1, 1, -1, -1]);
    add('door', [0, (D.low + D.high) / 2, Z + t / 2], [2 * (X + t) - 0.008, D.high - D.low, t], [0, 0, 1], [0, 0, 0, 0]);
    add('tank', [0, S.TOP - 0.005, 0.5 * D.mesh], [2 * X, 0.010, 2 * Z - D.mesh], [0, 1, 0], [-1, -1, -1, -1]);
  } else {
    sides(0.006, S.TOP, [1, 1, 1, 0]); add('sheet', [0, S.TOP + 0.006, 0], [2 * (X + t) - 0.02, 0.012, 2 * (Z + t) - 0.02], [0, 1, 0], [0, 0, 0, 0]);
  }
  return all;
}
const JAR_DOOR = { low: 0.678, high: 1.600, mesh: 0.20, wide: 1.72 };   // the door reaches from low to high; mesh: how deep the strip of mesh at the back of the tank's top is; wide: how far it opens (radians)
const JAR_PUSHED = 0.485;   // how much of its own depth the aquarium's cover is pushed away

const JAR_PANE_V = `attribute vec2 aAt, aBig; attribute vec4 aEnds; attribute float aCut; varying vec3 vP, vN; varying vec2 vAt, vBig; varying vec4 vEnds; varying float vCut;   // aAt: where on its pane, in the jar's lengths, aBig: how large that is, aEnds: what its ends are (jarPanes); aCut: 1: it is the cut edge itself
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normal; vAt = aAt; vBig = aBig; vEnds = aEnds; vCut = aCut; gl_Position = projectionMatrix * viewMatrix * w; }`;
const JAR_PANE_F = W => `
varying vec3 vP, vN; varying vec2 vAt, vBig; varying vec4 vEnds; varying float vCut; uniform float uInside;
${JAR_LIGHT(W)}
${JAR_AROUND}
${JAR_AROUND_SEEN}
${JAR_MIRROR}
const float N = ${JAR_GLASS_LOOK.ior.toFixed(3)}, THICK = ${JAR_WALL_THICK.toFixed(3)};
float mirrors(float c, float n){ float g = sqrt(max(n * n - 1. + c * c, 0.)), a = (g - c) / (g + c), b = (c * (g + c) - 1.) / (c * (g - c) + 1.); return .5 * a * a * (1. + b * b); }
vec3 greened(float far){ return pow(vec3(${JAR_GLASS_LOOK.tint.join(', ')}), vec3(far / ${JAR_GLASS_LOOK.reach.toFixed(2)})); }
void main(){
  vec3 v = normalize(cameraPosition - vP), n = normalize(vN); if (dot(n, v) < 0.) n = -n;
  float c = clamp(dot(n, v), 0., 1.), f = mirrors(c, N), share; vec3 light_;
  vec3 soft = (uSkyCol * .46 + uRoomUp * .46 + uFrontCol * .4 + (uLampCol + uDeskCol) * .13) * .3183;   // (what light there is about, for what scatters it)
  if (vCut > .5) {   // a cut edge: what has run along inside the pane comes out here
    vec3 d = refract(-v, n, 1. / N), far = normalize(vec3(d.x, d.y * .35, d.z)); float ground_ = .92 + .08 * sin(vAt.x * 310.) * sin(vAt.x * 97.);
    light_ = (room_(vP, far, 4.) * .34 + soft * .42) * greened(2.6) * ground_ * (1. - f) + mirrored(vP, reflect(-v, n)) * f; share = .94;
  } else {
    vec3 m = normalize(n + .0012 * vec3(sin(vAt.y * 9. + vAt.x * 3.), sin(vAt.x * 8. + 1.), sin(vAt.x * 11. - vAt.y * 5.)));   // (float glass: all but even)
    float both = uInside > .5 ? f * .45 : 2. * f / (1. + f), calm = mix(.55, 1., smoothstep(.12, .45, both));
    light_ = mirrored(vP, reflect(-v, m)) * both * calm; share = both;
    vec4 to = vec4(vAt.x, vBig.x - vAt.x, vAt.y, vBig.y - vAt.y), w = fwidth(vAt).xxyy + 1e-4;
    vec4 seam = step(.5, vEnds) * smoothstep(THICK + w, THICK - w, to), cut = step(-.5, vEnds) * step(vEnds, vec4(.5)) * smoothstep(.0045 + w, .0045 - w, to);
    float s = max(max(seam.x, seam.y), seam.z), k = max(max(cut.x, cut.y), max(cut.z, cut.w));
    if (uInside < .5 && s > 0.) {   // the seam: the end of the other pane behind this one, green, in clear silicone, which is a little milky
      vec4 q = clamp(to / THICK, 0., 1.); float at = seam.z > max(seam.x, seam.y) ? q.z : seam.x > seam.y ? q.x : q.y, line = smoothstep(.16, .0, abs(at - .88)) + .6 * smoothstep(.14, .0, abs(at - .10));
      vec3 through = room_(vP, normalize(-v + n * .35), 3.); light_ = mix(light_, (soft * .34 + through * .16) * greened(2.) * (1. - .55 * line), s * .85); share = mix(share, .62 + .26 * line, s);
    }
    if (uInside < .5 && k > 0.) { light_ = mix(light_, (room_(vP, normalize(vec3(-v.x, .25, -v.z)), 3.) * .30 + soft * .40) * greened(1.8), k * .75); share = mix(share, .72, k); }   // (just before a cut edge, it shows in the pane)
  }
  light_ = max(light_, 0.);
#ifdef TONE_MAPPING
  light_ = linearToOutputTexel(vec4(toneMapping(light_ / max(share, .001)), 1.)).rgb * share;
#endif
  gl_FragColor = vec4(light_, share);
}`;
// The colour two of its panes give to what is seen through them
const JAR_PANE_TINT_F = `
varying vec3 vP, vN;
void main(){ float c = abs(dot(normalize(vN), normalize(cameraPosition - vP))), far = 2. * ${JAR_WALL_THICK.toFixed(3)} / sqrt(1. - (1. - c * c) / ${(JAR_GLASS_LOOK.ior ** 2).toFixed(4)});
  gl_FragColor = vec4(pow(vec3(${JAR_GLASS_LOOK.tint.join(', ')}), vec3(far / (1.1 * ${JAR_GLASS_LOOK.reach.toFixed(2)}))), 1.); }`;

// Gives {group, inside, door: what moves with the door, set(S), move(k, turn), body, hit, grip, fog}: see below
function makeJarFlat(T, light, seen, shadeLayer) {
  const group = new T.Group(), moves = new T.Group(); group.add(moves); group.visible = false; let S = null, away = 0, was = 0, faced = 0;
  const glass = (side, inside) => new T.ShaderMaterial({ uniforms: { ...light, ...seen, uInside: { value: inside } }, vertexShader: JAR_PANE_V, fragmentShader: JAR_PANE_F(JAR_WINDOW), side, transparent: true, depthWrite: false, forceSinglePass: true,
    blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendEquation: T.AddEquation });
  const tint = new T.ShaderMaterial({ vertexShader: JAR_PANE_V, fragmentShader: JAR_PANE_TINT_F, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, blendEquation: T.AddEquation });
  // For what stands and for what moves: the outside of the panes, its far half first, the inside of the far ones, and their colour
  const looks = [['out', glass(T.BackSide, 0), 4], ['in', glass(T.BackSide, 1), 5], ['out', glass(T.FrontSide, 0), 7], ['out', tint, 0]];
  const [still, moving] = [group, moves].map(to => looks.map(([which, material, order]) => { const m = new T.Mesh(new T.BufferGeometry(), material); m.renderOrder = order; m.userData.which = which; m.name = 'jar pane'; to.add(m); return m; }));
  const black = new T.MeshStandardMaterial({ color: '#15171a', roughness: 0.46, metalness: 0.04 }), dark = new T.MeshStandardMaterial({ color: '#050606', roughness: 0.9 }), steel = new T.MeshStandardMaterial({ color: '#b9bec2', roughness: 0.30, metalness: 0.7 }), solids = [];
  const net = (() => {   // the strip of fine mesh
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 32; g.fillStyle = '#fff'; g.fillRect(0, 0, 32, 9); g.fillRect(0, 0, 9, 32); const map = new T.CanvasTexture(c); map.wrapS = map.wrapT = T.RepeatWrapping; map.generateMipmaps = true; map.minFilter = T.LinearMipmapLinearFilter; map.anisotropy = 4;
    return new T.MeshStandardMaterial({ color: '#1b1d20', roughness: 0.6, metalness: 0.3, alphaMap: map, transparent: true, side: T.DoubleSide, depthWrite: false });
  })();

  // The panes' faces: their outside ('out', with the cut edges) or their inside ('in'), as one mesh; from: where the group it is in has its middle
  function faces(list, which, from) {
    const P = [], N = [], A = [], B = [], E = [], C = [], I = [], quad = (at, u, v, n, wide, high, ends, cut) => {   // (u, v: along it, to the right and up as seen from outside)
      const k = P.length / 3; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { P.push(...[0, 1, 2].map(i => at[i] + u[i] * (a - 0.5) * wide + v[i] * (b - 0.5) * high - from[i])); N.push(...n); A.push(a * wide, b * high); B.push(wide, high); E.push(...ends); C.push(cut); } I.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    for (const { poly, out } of list) if (poly) {   // (framed: nothing of its edges is to be seen)
      const { u, v } = jarStrips({ poly, out }, 1), k = P.length / 3; for (const p of poly) { const d = jarV.add(p, poly[0], -1); P.push(...jarV.add(jarV.add(p, out, which === 'in' ? 0 : JAR_THIN), from, -1)); N.push(...out); A.push(jarV.dot(d, u), jarV.dot(d, v)); B.push(9, 9); E.push(-1, -1, -1, -1); C.push(0); } for (let i = 1; i < poly.length - 1; i++) I.push(k, k + i, k + i + 1);
    }
    for (const { at, size: [w, h, d], out, ends } of list.filter(p => !p.poly)) {
      if (out[1]) {   // one that lies flat
        const [thick, deep] = [h, d]; if (which === 'in') { quad([at[0], at[1] - thick / 2, at[2]], [1, 0, 0], [0, 0, -1], [0, 1, 0], w, deep, ends, 0); continue; }
        quad([at[0], at[1] + thick / 2, at[2]], [1, 0, 0], [0, 0, -1], [0, 1, 0], w, deep, ends, 0);
        if (ends[0] === 0) for (const s of [1, -1]) { quad([at[0], at[1], at[2] + s * deep / 2], [s, 0, 0], [0, 1, 0], [0, 0, s], w, thick, ends, 1); quad([at[0] + s * w / 2, at[1], at[2]], [0, 0, -s], [0, 1, 0], [s, 0, 0], deep, thick, ends, 1); } continue;
      }
      const u = [out[2], 0, -out[0]], face = which === 'in' ? -d / 2 : d / 2, less = which === 'in' && out[2] ? 2 * JAR_WALL_THICK : 0, mid = [at[0] + out[0] * face, at[1], at[2] + out[2] * face]; quad(mid, u, [0, 1, 0], out, w - less, h, ends, 0); if (which === 'in') continue;
      if (ends[3] === 0) quad([at[0], at[1] + h / 2, at[2]], u, [-out[0], 0, -out[2]], [0, 1, 0], w, d, ends, 1);
      if (ends[2] === 0) quad([at[0], at[1] - h / 2, at[2]], u, out, [0, -1, 0], w, d, ends, 1);
      if (ends[0] === 0 || (ends[0] === 1 && out[2])) for (const s of [1, -1]) quad([at[0] + s * u[0] * w / 2, at[1], at[2] + s * u[2] * w / 2], [-s * out[0], 0, -s * out[2]], [0, 1, 0], [s * u[0], 0, s * u[2]], d, h, ends, 1);
    }
    const g = new T.BufferGeometry(); for (const [name, list, n] of [['position', P, 3], ['normal', N, 3], ['aAt', A, 2], ['aBig', B, 2], ['aEnds', E, 4], ['aCut', C, 1]]) g.setAttribute(name, new T.Float32BufferAttribute(list, n)); g.setIndex(I); return g;
  }
  // The inside of the glass for the fog on it: once round, as the drops' picture wants it (its x: how far round, 1 for as far as once round the jar)
  function fogOn(list, from) {
    const P = [], N = [], U = [], I = [], W = [], ONCE = TAU * 0.76, D = 24; list.forEach(({ poly, out }, nth) => {   // (W: how far up its pane it is: the drops run that way)
      if (!poly) return; const { cuts, at } = jarStrips({ poly, out }, 14), low = Math.min(...poly.map(p => p[1])), least = Math.min(...cuts.map(c => c[1]));
      cuts.forEach(([a, b0, b1], i) => { const k = P.length / 3; for (const b of [b0, b1]) { P.push(...jarV.add(at(a, b, -0.001), from, -1)); N.push(...out); U.push((nth * 0.37 + a) / ONCE, 0); W.push(low + b - least); } if (i < cuts.length - 1) I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); });
    });
    for (const { at, size: [w, h, d], out } of list.filter(p => !p.poly)) if (out[1]) { for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { P.push(at[0] + a * S.RX - from[0], at[1] - h / 2 - 0.001 - from[1], at[2] + b * S.RZ - from[2]); N.push(...out); U.push(0, 0); } I.push(0, 1, 2, 0, 2, 3); } else {
      const u = [out[2], 0, -out[0]], wide = out[2] ? Math.min(w, 2 * S.RX) : w, begin = P.length / 3, start = S.share(at[0] + out[0] * S.RX * 0.5, at[2] + out[2] * S.RZ * 0.5) * 4 * (S.RX + S.RZ) / ONCE;
      for (let i = 0; i <= D; i++) for (const b of [0, 1]) { const a = (i / D - 0.5) * wide; P.push(at[0] - out[0] * (d / 2 + 0.001) + u[0] * a - from[0], at[1] + (b - 0.5) * h - from[1], at[2] - out[2] * (d / 2 + 0.001) + u[2] * a - from[2]); N.push(...out); U.push(start - a / ONCE, b); if (i < D && !b) { const k = begin + 2 * i; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
    }
    const g = new T.BufferGeometry(); for (const [name, list, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2]]) g.setAttribute(name, new T.Float32BufferAttribute(list, n)); if (W.length) g.setAttribute('aWay', new T.Float32BufferAttribute(W, 1)); g.setIndex(I); g.userData.from = from; return g;
  }

  const box = (to, material, size, at, shade = true) => { const m = new T.Mesh(new T.BoxGeometry(...size), material); m.position.set(...at); m.castShadow = m.receiveShadow = true; if (shade) m.layers.enable(shadeLayer); m.name = 'jar frame'; to.add(m); solids.push(m); return m; };
  function frame() {   // the black frame, its strip of vents, what the door hangs on, and its catch
    const X = S.RX + JAR_WALL_THICK, Z = S.RZ + JAR_WALL_THICK, t = 0.030, ring = (y0, y1, out, deep) => { const h = y1 - y0, y = (y0 + y1) / 2; for (const s of [1, -1]) { box(group, black, [2 * (X + out), h, deep], [0, y, s * (Z + out - deep / 2)]); box(group, black, [deep, h, 2 * (Z + out) - 2 * deep], [s * (X + out - deep / 2), y, 0]); } };
    ring(0, 0.085, 0.012, t); ring(0.085, 0.092, 0.006, 0.020); ring(1.604, S.TOP + 0.050, 0.012, t); ring(1.655, 1.675, -0.018, 0.030);
    const low = S.LIP - 0.002, high = JAR_DOOR.low - 0.006, y = (low + high) / 2, n = 46, wide = 2 * X - 0.05; box(group, dark, [2 * X, high - low, 0.012], [0, y, Z - 0.012]); for (const v of [low + 0.005, high - 0.005]) box(group, black, [2 * X + 0.012, 0.012, 0.030], [0, v, Z - 0.006]);
    { const ribs = new T.InstancedMesh(new T.BoxGeometry(0.0095, high - low, 0.016), black, n + 1), M = new T.Matrix4(); for (let i = 0; i <= n; i++) ribs.setMatrixAt(i, M.makeTranslation((i / n - 0.5) * wide, y, Z + 0.001)); ribs.castShadow = ribs.receiveShadow = true; ribs.name = 'jar frame'; group.add(ribs); solids.push(ribs); }
    const mesh_ = new T.Mesh(new T.PlaneGeometry(2 * S.RX, JAR_DOOR.mesh), net); mesh_.rotation.x = -Math.PI / 2; mesh_.position.set(0, S.TOP - 0.004, -S.RZ + JAR_DOOR.mesh / 2); mesh_.renderOrder = 6; mesh_.name = 'jar frame'; { const uv = mesh_.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 90, uv.getY(i) * 90 * JAR_DOOR.mesh / (2 * S.RX)); } group.add(mesh_); solids.push(mesh_);
    box(group, black, [2 * S.RX, 0.014, 0.018], [0, S.TOP - 0.005, -S.RZ + JAR_DOOR.mesh]);
    // (from here on it moves with the door: its middle is the hinge)
    for (const h of [JAR_DOOR.low + 0.10, JAR_DOOR.high - 0.10]) { box(moves, black, [0.060, 0.075, 0.034], [0.024, h, -0.010], false); const pin = new T.Mesh(new T.CylinderGeometry(0.010, 0.010, 0.085, 16), steel); pin.position.set(-0.004, h, 0.004); pin.castShadow = true; pin.name = 'jar frame'; moves.add(pin); solids.push(pin); }
    box(moves, black, [0.070, 0.050, 0.030], [2 * X - 0.055, JAR_DOOR.low + 0.055, 0.004], false); box(moves, steel, [0.012, 0.030, 0.012], [2 * X - 0.055, JAR_DOOR.low + 0.055, 0.024], false);
  }
  function knob() {   // the aquarium: the mat it stands on; its cover's grip, and four small feet that hold the cover
    const X = S.RX + JAR_WALL_THICK, Z = S.RZ + JAR_WALL_THICK; box(group, dark, [2 * X, 0.006, 2 * Z], [0, 0.003, 0], false);
    const g = new T.Mesh(new T.LatheGeometry([[0, 0], [0.020, 0], [0.018, 0.006], [0.011, 0.014], [0.011, 0.022], [0.024, 0.030], [0.027, 0.040], [0.022, 0.050], [0, 0.053]].map(p => new T.Vector2(...p)), 32), steel); g.position.set(0, 0.012, Z - 0.11); g.castShadow = true; g.name = 'jar frame'; moves.add(g); solids.push(g);
  }
  let frame_ = null; const known = {}, from = () => S.FACES ? [0, 0, 0] : S.EAVES ? jarSashAt(S) : S.LIP ? [-(S.RX + JAR_WALL_THICK) + 0.004, 0, S.RZ + JAR_WALL_THICK] : [0, S.TOP, 0];

  // The same for those of web/jar/cases.js: what set gives. Its shape for the pointer is its own, with what lies open closed
  function cased(panes, at) {
    const P = [], I = [], face = poly => { const k = P.length / 3; for (const p of poly) P.push(...p); for (let i = 1; i < poly.length - 1; i++) I.push(k, k + i, k + i + 1); }, moved = panes.filter(p => p.part !== 'tank'); if (S.FACES) for (const f of S.FACES.faces) face(f.at); else for (const p of panes) face(p.poly.map(([x, y, z]) => [x, y <= S.FLOOR + 1e-6 ? 0 : y, z]));
    const hit = new T.BufferGeometry(); hit.setAttribute('position', new T.Float32BufferAttribute(P, 3)); hit.setIndex(I); hit.computeVertexNormals(); const fog = [fogOn(panes.filter(p => p.part === 'tank'), [0, 0, 0]), moved.length ? fogOn(moved, at) : null];
    if (S.FACES) return { fog, hit, grip: new T.PlaneGeometry(1e-6, 1e-6), whole: null };
    const { x, from: k0, to: k1 } = JAR_VESSELS[S.kind].sash, l = Math.hypot(S.RZ, S.TOP - S.EAVES), long = l * (k1 - k0), lean = Math.atan2(S.TOP - S.EAVES, S.RZ), plate = (w, h, d, a) => new T.BoxGeometry(w, h, d).translate(0, 0.02, a).rotateX(lean); return { fog, hit, grip: plate(0.24, 0.12, 0.16, long - 0.05), whole: plate(2 * x, 0.06, long, long / 2) };
  }

  return {
    group, moves, get from() { return from(); },   // (from: the place in the tank's frame that what moves is fixed to)
    set(shape) {   // the tank it is now, or null: round glass. Gives {fog: [what stands, what moves (or null)], grip: where a click opens it, whole: the same once it is open, hit: the tank}; the old geometry is thrown away
      for (const m of solids.splice(0)) { m.removeFromParent(); m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); } for (const m of [...still, ...moving]) { m.geometry.dispose(); m.geometry = new T.BufferGeometry(); m.visible = false; } frame_ = null;
      S = shape; group.visible = !!S; away = was = 0; if (!S) return null;
      const panes = jarPanes(S), at = from(); [[still, panes.filter(p => p.part === 'tank'), [0, 0, 0]], [moving, panes.filter(p => p.part !== 'tank'), at]].forEach(([to, list, at]) => to.forEach(m => { m.geometry = faces(list, m.userData.which, at); m.visible = true; }));
      moves.position.set(...at); moves.rotation.set(0, 0, 0); if (S.EAVES || S.FACES) { frame_ = makeJarCaseFrame(T, S, group, moves, shadeLayer, known); solids.push(...frame_.solids); frame_.stay(0); return cased(panes, at); } if (S.LIP) frame(); else knob();
      const X = S.RX + JAR_WALL_THICK, Z = S.RZ + JAR_WALL_THICK, D = JAR_DOOR, block = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z), door = panes.find(p => p.part !== 'tank');
      return { fog: [fogOn(panes.filter(p => p.part === 'tank' && !p.out[1]), [0, 0, 0]), fogOn([door], at)], hit: block(2 * X + 0.01, S.TOP, 2 * Z + 0.01, 0, S.TOP / 2, 0),
               grip: S.LIP ? block(0.17, 0.15, 0.12, 2 * X - 0.06, D.low + 0.055, 0.01) : block(0.22, 0.12, 0.20, 0, 0.04, Z - 0.11), whole: S.LIP ? block(2 * X, D.high - D.low, 0.05, X, (D.low + D.high) / 2, 0) : block(2 * X, 0.05, 2 * Z, 0, 0.02, 0) };
    },
    move(k, turn) {   // k: 0 shut .. 1 open. The door swings out; the sash in a glass house's roof swings up; the cover is lifted a little and pushed over one of the long sides, the one away from whoever stands before the table (so it stays clear of the lamp, however the tank is turned then)
      if (S.FACES) return; if (S.EAVES) { const a = JAR_VESSELS[S.kind].sash.wide * smooth01(0, 1, k); moves.rotation.x = -a; frame_.stay(a); return; }
      if (S.LIP) { moves.rotation.y = -JAR_DOOR.wide * smooth01(0, 1, k); return; }
      if ((k > 0 && was <= 0) || Math.abs(turn - faced) > 0.6) away = Math.cos(turn) < 0 ? 1 : -1; was = k; faced = turn;   // (at once turned elsewhere: another tank was put there)
      moves.position.set(0, S.TOP + 0.025 * (smooth01(0, 0.15, k) - smooth01(0.88, 1, k)), away * 2 * S.RZ * JAR_PUSHED * smooth01(0.12, 0.9, k));
    },
  };
}
if (typeof module !== 'undefined') module.exports = { jarPanes, JAR_DOOR };
