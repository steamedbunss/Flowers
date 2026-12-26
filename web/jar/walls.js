// The rest of the Jar's room, in three.js (T): the side walls, the wall behind the viewer with a door in it, the ceiling, a sideboard, a shelf of books, some
// pictures and the lamp whose light it has in the evening. Only the free camera (View, Drag 360) ever turns that way, so all of it is on a layer of its own, which the camera
// looks at only then (room.js). It throws no shadows and the stored light doesn't see it: what the jar gets from there is worked out without it (web/jar/light.js).
const JAR_HALL = { x: 5.2, z: 6.6, y: 4.15 }, JAR_HALL_LAYER = 7;   // how far the walls are from the middle, to the sides and behind the viewer, and how high the ceiling is: a room of about 4.5 by 3.5 m, 2.5 m high

// A print for the wall: a plant in ink on pale paper, drawn by lot.
function jarPrint(T, seed) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), rng = new Rng(seed), W = c.width = 256, H = c.height = 340, ink = ['#3f5a3c', '#5c6b34', '#2f4f4a', '#6b5a34'][seed % 4];
  g.fillStyle = '#efe8d8'; g.fillRect(0, 0, W, H); g.strokeStyle = g.fillStyle = ink; g.lineCap = 'round';
  const leaf = (x, y, a, long, wide) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(long * 0.45, -wide, long, 0); g.quadraticCurveTo(long * 0.45, wide, 0, 0); g.globalAlpha = rng.uniform(0.62, 0.92); g.fill(); g.restore(); };
  const stems = 1 + seed % 3, bend = i => (i - (stems - 1) / 2) * 0.34;
  for (let i = 0; i < stems; i++) {
    let x = W / 2, y = H - 46, a = -Math.PI / 2 + bend(i); const n = 13 - 2 * stems;
    for (let k = 0; k < n; k++) {
      const nx = x + Math.cos(a) * 17, ny = y + Math.sin(a) * 17; g.lineWidth = 2.6 - k * 0.13; g.globalAlpha = 0.9; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      x = nx; y = ny; a += bend(i) * 0.10 + rng.uniform(-0.05, 0.05);
      if (k > 1) for (const s of [-1, 1]) leaf(x, y, a + s * rng.uniform(0.7, 1.0), (44 - 2.2 * k) * rng.uniform(0.85, 1.1), 7.5);
    }
    leaf(x, y, a, 26, 6);
  }
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4; return map;
}

function makeJarWalls(T, { plaster, wood, shade, plank, view, floor, back }) {   // plaster: the walls' unevenness; wood: a picture of planed wood; shade: one of soft shade; plank: a board (room.js); view: what is seen through the window; floor, back: how high the floor lies, and where the window's wall is
  const group = new T.Group(), { x: X, z: Z, y: Y } = JAR_HALL, high = Y - floor, deep = Z - back, rng = new Rng(8), pose = new T.Object3D();
  const put = (geometry, material, x = 0, y = 0, z = 0, turn = 0) => { const m = new T.Mesh(geometry, material); m.position.set(x, y, z); m.rotation.y = turn; m.receiveShadow = true; group.add(m); return m; };
  const paint = (color, roughness = 0.6, o) => new T.MeshStandardMaterial({ color, roughness, ...o });

  // Walls and ceiling. In the corners less light comes together: they are a little darker there (painted in, point by point).
  const wall = paint('#ffffff', 0.95, { map: plaster, vertexColors: true }), top = paint('#ffffff', 0.95, { map: plaster, vertexColors: true });
  function sheet(w, h, material, dark) {   // dark: [left, right, bottom, top]: how much darker its edges are
    const g = new T.PlaneGeometry(w, h, 28, 20), p = g.attributes.position, uv = g.attributes.uv, c = new Float32Array(3 * p.count);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), far = [w / 2 + x, w / 2 - x, h / 2 + y, h / 2 - y], k = far.reduce((s, d, e) => s * (1 - dark[e] * Math.exp(-d / 0.55)), 1); uv.setXY(i, x, y); c.fill(k, 3 * i, 3 * i + 3);
    }
    g.setAttribute('color', new T.BufferAttribute(c, 3)); return new T.Mesh(g, material);
  }
  const stand = (m, x, y, z, rx, ry) => { m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.receiveShadow = true; group.add(m); return m; }, midY = (Y + floor) / 2, midZ = (Z + back) / 2;
  stand(sheet(deep, high, wall, [0.34, 0.34, 0.30, 0.26]), -X, midY, midZ, 0, Math.PI / 2); stand(sheet(deep, high, wall, [0.34, 0.34, 0.30, 0.26]), X, midY, midZ, 0, -Math.PI / 2);
  stand(sheet(2 * X, high, wall, [0.34, 0.34, 0.30, 0.26]), 0, midY, Z, 0, Math.PI); stand(sheet(2 * X, deep, top, [0.26, 0.26, 0.26, 0.26]), 0, Y, midZ, Math.PI / 2, 0);

  // The same dark where the floor and the window's wall meet them; under the furniture the floor is darker, too.
  const fade = (() => { const c = document.createElement('canvas'), g = c.getContext('2d'), s = g.createLinearGradient(0, 0, 0, 64); c.width = 4; c.height = 64; for (const [at, a] of [[0, 0.46], [0.2, 0.27], [0.5, 0.10], [1, 0]]) s.addColorStop(at, `rgba(0,0,0,${a})`); g.fillStyle = s; g.fillRect(0, 0, 4, 64); return new T.CanvasTexture(c); })();
  const dim = new T.MeshBasicMaterial({ map: fade, transparent: true, depthWrite: false, side: T.DoubleSide });
  const strip = (long, wide, x, y, z, turn, lies = true) => { const g = new T.PlaneGeometry(long, wide); g.translate(0, -wide / 2, 0); if (lies) g.rotateX(-Math.PI / 2); else g.rotateZ(Math.PI / 2); const m = new T.Mesh(g, dim); m.position.set(x, y, z); m.rotation.y = turn; group.add(m); };   // (darkest along its near edge)
  strip(deep, 1.3, -X, floor + 0.006, midZ, Math.PI / 2); strip(deep, 1.3, X, floor + 0.006, midZ, -Math.PI / 2); strip(2 * X, 1.3, 0, floor + 0.006, Z, Math.PI); strip(2 * X, 1.3, 0, floor + 0.006, back, 0);
  strip(high, 1.2, -X, midY, back + 0.004, 0, false); { const g = new T.PlaneGeometry(high, 1.2); g.translate(0, -0.6, 0); g.rotateZ(-Math.PI / 2); const m = new T.Mesh(g, dim); m.position.set(X, midY, back + 0.004); group.add(m); }

  // Everything made of boxes in one go: {colour, size, place}
  const boxes = [], box = (color, w, h, d, x, y, z, turn = 0, lean = 0) => boxes.push([color, w, h, d, x, y, z, turn, lean]);
  const WHITE = '#e9e4d8', DOOR = '#ddd6c6', foot = floor + 0.1;
  box(WHITE, 0.04, 0.2, deep, -X + 0.02, foot, midZ); box(WHITE, 0.04, 0.2, deep, X - 0.02, foot, midZ);
  // The door, right of the middle for someone who looks at it, with two sunk panels; its frame; a switch beside it
  const D = { x: -2.5, w: 1.95, h: 4.7 }, left = D.x - D.w / 2, right = D.x + D.w / 2;
  box(WHITE, left + X - 0.15, 0.2, 0.04, (left - 0.15 - X) / 2, foot, Z - 0.02); box(WHITE, X - right - 0.15, 0.2, 0.04, (right + 0.15 + X) / 2, foot, Z - 0.02);
  box(DOOR, D.w, D.h, 0.03, D.x, floor + D.h / 2, Z - 0.012); for (const s of [-1, 1]) box(WHITE, 0.15, D.h + 0.15, 0.09, D.x + s * (D.w / 2 + 0.075), floor + (D.h + 0.15) / 2, Z - 0.045);
  box(WHITE, D.w + 0.30, 0.15, 0.09, D.x, floor + D.h + 0.075, Z - 0.045);
  for (const x of [left + 0.14, right - 0.14]) box(DOOR, 0.26, D.h - 0.02, 0.05, x, floor + D.h / 2, Z - 0.035);
  for (const [y, h] of [[0.16, 0.30], [2.05, 0.26], [D.h - 0.14, 0.26]]) box(DOOR, D.w - 0.5, h, 0.05, D.x, floor + y, Z - 0.035);
  box('#f4f1e8', 0.19, 0.19, 0.03, right + 0.48, floor + 2.5, Z - 0.015); box('#fbf9f2', 0.10, 0.12, 0.03, right + 0.48, floor + 2.5, Z - 0.03);
  const brass = paint('#b98d4c', 0.30, { metalness: 0.5 }), HX = left + 0.17;   // (its handle)
  { const r = put(new T.CylinderGeometry(0.058, 0.058, 0.024, 28), brass, HX, floor + 2.42, Z - 0.07); r.rotation.x = Math.PI / 2; const n = put(new T.CylinderGeometry(0.022, 0.022, 0.12, 16), brass, HX, floor + 2.42, Z - 0.13); n.rotation.x = Math.PI / 2; const h = put(new T.CapsuleGeometry(0.024, 0.24, 6, 14), brass, HX + 0.12, floor + 2.42, Z - 0.18); h.rotation.z = Math.PI / 2; }

  // A sideboard against the same wall, on short legs: two doors, a few books and a bowl on it
  const oak = new T.MeshStandardMaterial({ map: wood, roughness: 0.66 }), B = { x: 2.15, w: 3.5, h: 1.45, d: 0.92 }, BZ = Z - B.d / 2 - 0.03, low = floor + 0.32;
  put(plank(B.w, B.d, 0.07, 3), oak, B.x, low + B.h - 0.035, BZ); put(plank(B.w - 0.06, B.d - 0.04, 0.06, 1), oak, B.x, low + 0.03, BZ);
  for (const s of [-1, 1]) { const m = put(plank(B.h - 0.13, B.d - 0.03, 0.06, 4 + s), oak, B.x + s * (B.w / 2 - 0.05), low + B.h / 2, BZ); m.rotation.z = Math.PI / 2; const f = put(plank(B.w / 2 - 0.09, B.h - 0.17, 0.05, 6 + s), oak, B.x + s * (B.w / 4 - 0.02), low + B.h / 2, BZ - B.d / 2 + 0.05); f.rotation.x = Math.PI / 2; }
  for (const s of [-1, 1]) { const k = put(new T.SphereGeometry(0.030, 18, 12), brass, B.x + s * 0.13, low + B.h / 2 + 0.1, BZ - B.d / 2 - 0.005); k.scale.z = 0.7; for (const t of [-1, 1]) put(new T.CylinderGeometry(0.045, 0.030, 0.33, 16), oak, B.x + s * (B.w / 2 - 0.18), floor + 0.165, BZ + t * (B.d / 2 - 0.14)); }
  { const m = new T.Mesh(new T.PlaneGeometry(B.w + 1.6, B.d + 1.5), new T.MeshBasicMaterial({ map: shade, transparent: true, opacity: 0.8, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(B.x, floor + 0.008, BZ - 0.1); group.add(m); }
  const COVERS = ['#7d3b32', '#2f4a57', '#c2b28f', '#4d5b3b', '#a9743d', '#232b38', '#8f8a7c', '#5b2f45', '#d2c7ad', '#3f6660'], cover = () => COVERS[Math.floor(rng.uniform(0, COVERS.length))];
  let y = low + B.h; for (const [w, d, h] of [[0.66, 0.50, 0.085], [0.60, 0.44, 0.06], [0.52, 0.40, 0.07]]) { const turn = rng.uniform(-0.12, 0.12), x = B.x - 0.95; box(cover(), w, h, d, x, y + h / 2, BZ, turn); box('#ece4d0', w - 0.03, h - 0.022, d + 0.004, x - 0.010, y + h / 2, BZ - 0.012, turn); y += h; }   // (a stack: covers, and their pages)
  const clay = paint('#a8674a', 0.85, { side: T.DoubleSide }), P2 = (a, b) => new T.Vector2(a, b); put(new T.LatheGeometry([P2(0, 0.012), P2(0.10, 0.012), P2(0.12, 0.03), P2(0.21, 0.13), P2(0.265, 0.25), P2(0.25, 0.25), P2(0.20, 0.14), P2(0.11, 0.045), P2(0, 0.035)], 56), clay, B.x + 0.85, low + B.h, BZ);

  // Two boards with books on the wall to the right of the window
  const RX = X - 0.24;
  for (const [i, sy] of [1.35, 2.35].entries()) {
    const m = put(plank(2.7, 0.46, 0.055, 2 + 3 * i), oak, RX, sy, 2.6); m.rotation.y = Math.PI / 2;
    for (let z = 2.6 - 1.25 + i * 0.35, end = 2.6 + (i ? 1.2 : 0.65); z < end;) { const w = rng.uniform(0.045, 0.12), h = rng.uniform(0.46, 0.68), d = rng.uniform(0.32, 0.40), last = z + w >= end, c = cover(); box(c, d, h, w * 0.94, X - 0.03 - d / 2, sy + 0.028 + h / 2, z + w / 2 + (last ? 0.05 : 0), 0, last ? -0.16 : 0); z += w; }
  }

  // Pictures in thin frames: three over the sideboard, a large one on the left wall
  function print(seed, w, h, x, y_, z, turn) {
    const nx = Math.sin(turn), nz = Math.cos(turn), at = off => [x + nx * off, y_, z + nz * off], t = 0.05;
    for (const s of [-1, 1]) { box('#2a2420', t, h + 2 * t, 0.05, x + s * (w + t) / 2 * nz + nx * 0.025, y_, z - s * (w + t) / 2 * nx + nz * 0.025, turn); box('#2a2420', w, t, 0.05, x + nx * 0.025, y_ + s * (h + t) / 2, z + nz * 0.025, turn); }
    put(new T.PlaneGeometry(w, h), paint('#ffffff', 0.55, { map: jarPrint(T, seed) }), ...at(0.022), turn);
  }
  for (const [i, s] of [5, 10, 3].entries()) print(s, 0.72, 0.96, B.x - 1.08 + 1.08 * i, 1.62, Z, Math.PI);
  print(6, 1.35, 1.8, -X, 1.30, 3.1, Math.PI / 2);

  const many = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), paint('#ffffff', 0.62), boxes.length), tint = new T.Color(); many.receiveShadow = true; many.frustumCulled = false;
  boxes.forEach(([c, w, h, d, x, y_, z, turn, lean], i) => { pose.position.set(x, y_, z); pose.rotation.set(lean, turn, 0); pose.scale.set(w, h, d); pose.updateMatrix(); many.setMatrixAt(i, pose.matrix); many.setColorAt(i, tint.set(c)); }); group.add(many);

  // The lamp whose warm light the room has in the evening (room.js): a globe of milky glass on a cord
  const milk = paint('#f6efe2', 0.35, { emissive: '#ffd3a0', emissiveIntensity: 0 }), LAMP = [-1.9, 2.6, 1.5], cord = paint('#2b2623', 0.8);
  put(new T.SphereGeometry(0.21, 40, 28), milk, ...LAMP); put(new T.CylinderGeometry(0.055, 0.065, 0.10, 24), brass, LAMP[0], LAMP[1] + 0.235, LAMP[2]); put(new T.CylinderGeometry(0.009, 0.009, Y - LAMP[1] - 0.27, 8), cord, LAMP[0], (Y + LAMP[1] + 0.27) / 2, LAMP[2]); put(new T.CylinderGeometry(0.13, 0.13, 0.05, 32), brass, LAMP[0], Y - 0.025, LAMP[2]);

  // Seen from the side, the view outside goes on farther than it has to from in front
  { const m = new T.Mesh(new T.PlaneGeometry(240, 90), view.material); m.position.copy(view.position); m.position.z -= 0.03; group.add(m); }

  // The sun's shadow is only worked out for the middle of the room. Beyond that three.js takes everything to be in the sun; here it is in the wall's shade.
  const chunk = T.ShaderChunk.shadowmap_pars_fragment.replaceAll('float shadow = 1.0;', 'float shadow = 0.0;');
  group.traverse(o => { o.layers.set(JAR_HALL_LAYER); const m = o.material; if (m && m.isMeshStandardMaterial) { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <shadowmap_pars_fragment>', chunk); }; m.customProgramCacheKey = () => 'jar hall'; } }); group.name = 'jar hall';
  return {
    group,
    theme(light) { wall.color.set(light ? '#efece2' : '#5c685f'); top.color.set(light ? '#fbfaf5' : '#a9aaa0'); },
    glow(k, room) { milk.emissiveIntensity = 1.5 * k; top.emissive.copy(top.color).multiply(room.color).multiplyScalar(0.10 * room.intensity); },   // k: how bright that lamp is, 0..1; room: the light all round (what the walls throw back up to the ceiling)
  };
}
