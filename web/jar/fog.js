// The water on the jar's glass, in three.js (T): fog, drops that grow in it, and big ones that run down and wipe a
// trail clear; and the mister's spray. How much there is comes from the jar's air (makeJarAir, web/jar/climate.js).

// One picture of many drops, repeated round the jar: red and green, which way a drop's surface leans; blue, how thick
// the fog is when that drop appears (full: no drop there); alpha, the fog's own unevenness.
function jarDropPicture(T, W) {
  const H = W / 2, data = new Uint8Array(4 * W * H), rng = new Rng(505), k = W / 1024;
  const wrap = (v, n) => ((v % n) + n) % n;
  const lattice = [[8, 4, 0.5], [16, 8, 0.27], [40, 20, 0.15], [96, 48, 0.08]].map(([nx, ny, amount]) => ({ nx, ny, amount, v: Float32Array.from({ length: nx * ny }, () => rng.random()) }));
  const ease = f => f * f * (3 - 2 * f);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let sum = 0;
    for (const { nx, ny, amount, v } of lattice) {
      const u = x / W * nx, w = y / H * ny, i = Math.floor(u), j = Math.floor(w), a = ease(u - i), b = ease(w - j), i1 = (i + 1) % nx, j1 = (j + 1) % ny;
      sum += amount * ((v[j * nx + i] * (1 - a) + v[j * nx + i1] * a) * (1 - b) + (v[j1 * nx + i] * (1 - a) + v[j1 * nx + i1] * a) * b);
    }
    const p = 4 * (y * W + x); data[p] = data[p + 1] = 128; data[p + 2] = 255; data[p + 3] = Math.round(255 * clamp((sum - 0.5) * 1.7 + 0.5));
  }
  // big drops first; a small one only where there is room
  for (const [count, r0, r1, from, to] of [[150, 8, 15, 0.50, 0.95], [900, 3.6, 7, 0.26, 0.74], [5200, 1.5, 3.2, 0.09, 0.58]]) for (let n = 0; n < count; n++) {
    const cx = rng.uniform(0, W), cy = rng.uniform(0, H), size = rng.random(), r = (r0 + (r1 - r0) * size * size) * k, tall = rng.uniform(1.0, 1.22), order = Math.round(255 * rng.uniform(from, to));
    const reach = Math.ceil(r * tall) + 1, free = [[0, 0], [r, 0], [-r, 0], [0, r * tall], [0, -r * tall]].every(([dx, dy]) => data[4 * (Math.floor(wrap(cy + dy, H)) * W + Math.floor(wrap(cx + dx, W))) + 2] === 255);
    if (!free) continue;
    for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) {
      const px = Math.floor(cx) + dx, py = Math.floor(cy) + dy, u = (px + 0.5 - cx) / r, v = (py + 0.5 - cy) / (r * tall), d = u * u + v * v;
      if (d > 1) continue;
      const p = 4 * (wrap(py, H) * W + wrap(px, W));
      data[p] = Math.round(127.5 + 127 * u); data[p + 1] = Math.round(127.5 + 127 * v); data[p + 2] = order;
    }
  }
  const map = new T.DataTexture(data, W, H, T.RGBAFormat);
  map.wrapS = map.wrapT = T.RepeatWrapping; map.magFilter = T.LinearFilter; map.minFilter = T.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4; map.needsUpdate = true;
  return map;
}

const JAR_FOG_V = `attribute float aSoil, aWay; varying float vAbove; varying vec3 vP, vN, vL; varying vec2 vU;
   // aWay: how far up the glass it is, along it
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vL = vec3(position.x, aWay, position.z); vAbove = position.y - aSoil; vU = uv; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
const JAR_FOG_F = W => `
varying float vAbove; varying vec3 vP, vN, vL; varying vec2 vU; uniform sampler2D uDrops; uniform float uFog, uT, uFlat;   // uFlat: 1: it lies flat (the aquarium's cover): nothing runs down there
${JAR_LIGHT(W)}${JAR_AROUND}
float hash1(float x){ return fract(sin(x * 127.1 + 3.7) * 43758.5453); }
void main(){
  float above = vAbove;   // over the soil there
  if (above < 0. || uFog < .004) discard;
  vec3 v = normalize(cameraPosition - vP), n = normalize(vN);
  if (dot(n, v) < 0.) n = -n;
  vec2 uv = uFlat > .5 ? vec2(vL.x * .628, vL.z * 1.25) : vec2(vU.x * 3., vL.y * 1.25);
  vec4 one = texture2D(uDrops, uv); float big = texture2D(uDrops, uv * vec2(1. / 3., .31) + .37).a;
  // thicker higher up and toward the window, where the glass is colder
  float thick = uFog * (.30 + 1.15 * big + .3 * (one.a - .5)) * mix(.72, 1.18, smoothstep(.45, 1.5, uFlat > .5 ? 1.2 : vL.y)) * mix(1.12, .84, vP.z * ${(0.65 / JAR_SIZE).toFixed(3)} + .5) * smoothstep(0., .10, above);
  // heavy fog runs: here and there a big drop slides down and leaves its trail clear for a while
  float X = vU.x * 56., id = floor(X), h = hash1(id), g = hash1(id + 71.), way = fract(uT / (10. + 15. * g) + g * 7.);
  float on = (1. - uFlat) * step(h, (uFog - .34) * 1.1) * smoothstep(1., .86, way), head = 1.52 - 1.2 * (way + .016 * sin(way * 57.));
  vec2 q = vec2((fract(X) - .5 + .17 * sin(vL.y * 17. + id * 2.)) * .0853, vL.y - head);
  float trail = on * smoothstep(.0125, .006, abs(q.x)) * smoothstep(-.004, .012, q.y) * smoothstep(.95, .2, q.y);
  q /= vec2(.0125, .0185);
  float ball = on * smoothstep(1.05, .82, length(q)) * smoothstep(0., .05, above);
  thick *= 1. - .88 * trail;
  float veil = .78 * (1. - exp(-3.1 * max(thick - .03, 0.)));
  float drop = smoothstep(0., .045, min(thick * 1.05, .97) - one.b); vec2 lean = one.rg * 2. - 1.;
  if (ball > drop) { drop = ball; lean = q * .92; }
  drop *= .92;
  // fog scatters what light there is, the sun's stripes too; a drop is a small lens: the window upside down in it
  vec3 mist = uSkyCol * .46 + uRoomUp * .46 + uFrontCol * .4 + (uLampCol + uDeskCol) * .13;
  if (uSunCol.x > .01) mist += uSunCol * sunAt(vP) * .16;
  mist *= .3183;
  vec3 col = mist;
  if (drop > .01) {
    vec3 across = uFlat > .5 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), n)), up = cross(n, across), N = normalize(n * .72 + across * lean.x + up * lean.y);
    vec3 lens = around(vP, refract(-v, N, .75)) * (1. - .3 * dot(lean, lean)) + around(vP, reflect(-v, N)) * .16 + mist * (.34 + .42 * smoothstep(.1, -.75, lean.y));   // (lighter below: the sky, upside down)
    col = (mist * veil * (1. - drop) + lens * drop) / max(veil * (1. - drop) + drop, .001);
  }
  float cover = veil * (1. - drop) + drop;
  gl_FragColor = vec4(col, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * cover, cover);
}`;

// The spray: from the nozzle through the jar's mouth in two puffs; the droplets slow, spread and sink.
const JAR_PUFFS = [0.95, 1.45];   // seconds of a misting. (Where the nozzle is then: jarReach, web/jar/vessels.js. All of the spray is in the jar's own lengths)
// From the watering can (uPour: how high the soil lies there; 0: it is a spray) the water falls in one thin stream, and some of it splashes up again.
// uFrom, uWay: the nozzle and where it points; uBox: a tank's glass, to the sides and to the front and back (z 1: the spray comes in at the front), uTurned: how far it is turned (its cosine and sine); uForm: the container's shoulder, neck, mouth and rim, uCurve: how it draws in between
const JAR_SPRAY_V = W => `
attribute vec4 seed; uniform float uClock, uPs, uFloorY, uPour; uniform vec3 uFrom, uWay, uBox; uniform vec2 uTurned; uniform vec4 uForm; uniform vec2 uCurve; varying float vA; varying vec3 vCol;
${JAR_LIGHT(W)}
void main(){
  if (uPour > 0.) {   // (36.7: how quickly things fall, in the jar's own lengths; the water leaves the spout the way uWay looks)
    float s = uClock - ${JAR_PUFFS[0].toFixed(2)} - ${(JAR_PUFFS[1] - JAR_PUFFS[0] + 0.45).toFixed(2)} * seed.w, fall = sqrt(2. * (uFrom.y - uPour) / 36.7), along = 1.1 / max(length(uWay.xz), .001), a = seed.x * 6.2832, hop = seed.z < .16 ? .05 + .09 * seed.y : 0., t = s - (hop > 0. ? fall : 0.);
    if (t <= 0. || t > (hop > 0. ? hop : fall)) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; }
    vec3 go = vec3(uWay.x * along, 0., uWay.z * along), p = uFrom + go * fall;
    p = hop > 0. ? vec3(p.x, uPour + .01, p.z) + vec3(cos(a) * (.3 + .9 * seed.y), 18.35 * hop, sin(a) * (.3 + .9 * seed.y)) * t - vec3(0., 18.35 * t * t, 0.) : uFrom + go * t - vec3(0., 18.35 * t * t, 0.) + vec3(cos(a), 0., sin(a)) * .0016 * (1. + 2.2 * t / fall);
    vA = hop > 0. ? .55 : .24; vCol = (uSkyCol * .5 + uRoomUp * .5 + uFrontCol * .4 + (uLampCol + uDeskCol) * .16) * .3183 * (.55 + 1.1 * pow(fract(seed.y * 7.), 3.));
    vec4 m = viewMatrix * vec4(p * ${JAR_SIZE.toFixed(3)}, 1.); gl_Position = projectionMatrix * m; gl_PointSize = max(uPs * ${JAR_SIZE.toFixed(3)} * (hop > 0. ? .005 + .005 * seed.y : .0125) / -m.z, 1.); return;
  }
  float t = uClock - (seed.w < .5 ? ${JAR_PUFFS[0].toFixed(2)} : ${JAR_PUFFS[1].toFixed(2)}) - .22 * fract(seed.w * 37.);
  if (t <= 0. || t > 1.9) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; }
  vec3 from = uFrom, way = normalize(uWay);
  float a = seed.x * 6.2832, r = sqrt(seed.y) * .30; vec3 across = normalize(cross(way, vec3(0., 0., 1.))), over = uBox.z > .5 ? cross(across, way) : vec3(0., 0., 1.);
  vec3 dir = way + (across * cos(a) + over * sin(a)) * r;
  vec3 p = from + dir * (.35 + 1.15 * seed.z) * (1. - exp(-4.2 * t)) + vec3(.03 * sin(9. * t + a), -.17 * t * t, .03 * cos(7. * t + a));
  float lim = uForm.z - .04 + (${JAR_SHAPE.R.toFixed(2)} - uForm.z) * pow(max(1. - pow(clamp((p.y - uForm.x) / (uForm.y - uForm.x), 0., 1.), uCurve.x), 0.), uCurve.y), d = length(p.xz);
  if (uBox.x > 0.) {
    vec2 q = vec2(p.x * uTurned.x - p.z * uTurned.y, p.x * uTurned.y + p.z * uTurned.x), most = uBox.xy - .02;
    if (p.y < uForm.w) { q.x = clamp(q.x, -most.x, most.x); q.y = clamp(q.y, -most.y, uBox.z > .5 ? 9. : most.y); }
    p.xz = vec2(q.x * uTurned.x + q.y * uTurned.y, q.y * uTurned.x - q.x * uTurned.y);
  } else if (p.y < uForm.w && d > lim) p.xz *= lim / d;   // (inside the glass)
  vA = smoothstep(0., .04, t) * (1. - smoothstep(.5, 1.9, t)) * (p.y < uFloorY ? 0. : 1.);
  vCol = (uSkyCol * .5 + uRoomUp * .5 + uFrontCol * .4 + (uLampCol + uDeskCol) * .16) * .3183 * 1.5;
  vec4 m = viewMatrix * vec4(p * ${JAR_SIZE.toFixed(3)}, 1.); gl_Position = projectionMatrix * m; gl_PointSize = max(uPs * ${JAR_SIZE.toFixed(3)} * (.008 + .013 * fract(seed.z * 13.)) / -m.z, 1.);
}`;
const JAR_SPRAY_F = `varying float vA; varying vec3 vCol;
void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1. || vA < .01) discard;
  gl_FragColor = vec4(vCol, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.a = vA * .85 * (1. - d * d); }`;

const JAR_COVERED = 0.70;   // and how much of it there is on the underside of the aquarium's cover: one still sees in from above
const JAR_AIRED = 0.45;   // how much of the fog a door with vents under it keeps: the air that rises from them clears it (that it does is known; how much is our estimate)
const jarFogKept = kind => ({ sheet: JAR_COVERED, door: JAR_AIRED })[JAR_VESSELS[kind].lid] || 1;
function makeJarFog(T, light, detail) {
  const own = { uFlat: { value: 0 }, uFog: { value: 0 }, uT: { value: 0 }, uDrops: { value: jarDropPicture(T, detail.drops) } }, sheets = [], doors = [], ownDoor = { ...own, uFog: { value: 0 }, uFlat: { value: 0 } }; let kept = 1;   // (doors: the same on a tank's door, or the aquarium's cover, which they move with; kept: how much of the fog that has)
  for (const [side, order] of [[T.BackSide, 5.5], [T.FrontSide, 5.8]]) {   // the far side, then the near one, before the near glass
    const m = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ uniforms: { ...light, ...own }, vertexShader: JAR_FOG_V, fragmentShader: JAR_FOG_F(JAR_WINDOW), side, transparent: true, depthWrite: false, forceSinglePass: true,
      blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendEquation: T.AddEquation }));
    m.renderOrder = order; sheets.push(m); const d = new T.Mesh(m.geometry, m.material.clone()); d.material.uniforms = { ...light, ...ownDoor }; d.renderOrder = order; d.visible = false; doors.push(d);
  }
  const rng = new Rng(9), n = detail.spray, seeds = Float32Array.from({ length: 4 * n }, () => rng.random()), g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(3 * n), 3)); g.setAttribute('seed', new T.BufferAttribute(seeds, 4));
  const puff = { uClock: { value: 0 }, uPs: { value: 1 }, uFloorY: { value: 0.42 }, uPour: { value: 0 }, uFrom: { value: new T.Vector3() }, uForm: { value: new T.Vector4() }, uCurve: { value: new T.Vector2() }, uWay: { value: new T.Vector3(-0.60, -0.62, -0.03) }, uBox: { value: new T.Vector3() }, uTurned: { value: new T.Vector2(1, 0) } }; let wall = null, door = null, reach = null;
  const spray = new T.Points(g, new T.ShaderMaterial({ uniforms: { ...light, ...puff }, vertexShader: JAR_SPRAY_V(JAR_WINDOW), fragmentShader: JAR_SPRAY_F, transparent: true, depthWrite: false }));
  spray.frustumCulled = false; spray.renderOrder = 5.7;
  const bare = geometry => { const p = geometry.attributes.position; geometry.setAttribute('aSoil', new T.BufferAttribute(new Float32Array(p.count), 1)); if (!geometry.attributes.aWay) geometry.setAttribute('aWay', new T.BufferAttribute(Float32Array.from({ length: p.count }, (_, i) => p.getY(i)), 1)); };
  return { sheets, doors, spray, drops: own.uDrops.value, get now() { return own.uFog.value; },
    on(geometry, other = null) { const S = JAR_SHAPE; wall = geometry; door = other; bare(wall); if (door) bare(door); for (const m of sheets) m.geometry = wall; for (const m of doors) if (door) m.geometry = door; { const { lid } = JAR_VESSELS[S.kind]; ownDoor.uFlat.value = lid === 'sheet' ? 1 : 0; kept = jarFogKept(S.kind); } { reach = jarReach(S.kind); puff.uFrom.value.set(...reach.nozzle); puff.uWay.value.set(...(reach.way || [-0.60, -0.62, -0.03])); puff.uBox.value.set(S.BOX ? S.RX : 0, S.RZ, reach.front ? 1 : 0); puff.uTurned.value.set(1, 0); puff.uPour.value = reach.pours ? S.MIDDLE : 0; } puff.uForm.value.set(S.SHOULDER, S.NECK, S.MOUTH, S.TOP); puff.uCurve.value.set(...(JAR_VESSELS[S.kind].curve || [1, 1])); },   // wall: the shape of the glass's inside, door: that of a tank's door, or null (another container: ground has to follow)
    ground(soil) { for (const g of JAR_SHAPE.FLAT ? [wall, door] : []) if (g) { const p = g.attributes.position, to = g.attributes.aSoil, [x, y, z] = g.userData.from; for (let i = 0; i < p.count; i++) to.setX(i, soil(p.getX(i) + x, p.getZ(i) + z) - y); to.needsUpdate = true; }
      if (!JAR_SHAPE.FLAT) this.round(soil); puff.uFloorY.value = JAR_SHAPE.MIDDLE - 0.03; if (puff.uPour.value) puff.uPour.value = JAR_SHAPE.MIDDLE; },   // new soil (web/jar/plants.js)
    round(soil) { const p = wall.attributes.position, soilAt = wall.attributes.aSoil; for (let i = 0; i < p.count; i++) { const d = Math.hypot(p.getX(i), p.getZ(i)) || 1; soilAt.setX(i, soil(p.getX(i) / d * JAR_SHAPE.R, p.getZ(i) / d * JAR_SHAPE.R)); } soilAt.needsUpdate = true; },
    turned(turn) { if (!JAR_SHAPE.FLAT) return; const c = Math.cos(turn), s = Math.sin(turn), at = ([x, y, z]) => [x * c + z * s, y, z * c - x * s]; puff.uTurned.value.set(c, s); if (reach.turns) { puff.uFrom.value.set(...at(reach.nozzle)); puff.uWay.value.set(...at(reach.way)); } else puff.uFrom.value.set(...jarReach(JAR_SHAPE.kind, turn).nozzle); },   // (a tank's door turns with it, and the mister goes where that is)
    update(fog, t, clock, size) {   // clock: seconds into a misting (null: none); size: the screen's height at one unit away
    own.uFog.value = fog; ownDoor.uFog.value = fog * kept; own.uT.value = t % 5000;
    for (const m of sheets) m.visible = fog > 0.004; for (const m of doors) m.visible = !!door && fog * kept > 0.004;
    spray.visible = clock !== null; puff.uClock.value = clock || 0; puff.uPs.value = size;
  } };
}
