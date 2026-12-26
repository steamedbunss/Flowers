// The Jar's room, in three.js (T): a long table, a window in the wall behind it, blinds, and the view outside. (Its other walls: web/jar/walls.js.)
// makeJarRoom builds it once; its update() shows a moment: the entrance so far, the light, the weather. 1 unit is
// about 43 cm; the table's top is y = 0, its middle x = z = 0, and the viewer looks toward -z.
const JAR_FOV = 35, JAR_WIDEST = 74;   // how wide the camera sees, in degrees; and at most, where the walls leave it no room to step back
const JAR_WALL = -1.55, JAR_FLOOR = -1.75, JAR_TABLE = { w: 6.2, d: 1.9 }, JAR_WINDOW = { w: 3.4, y0: 0.5, y1: 2.62 };

function jarPlaster(T) {  // soft unevenness for a painted wall
  const c = document.createElement('canvas'), g = c.getContext('2d'), rng = new Rng(3), S = c.width = c.height = 512;
  g.fillStyle = '#f6f6f6'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 1400; i++) {
    const x = rng.uniform(0, S), y = rng.uniform(0, S), r = rng.uniform(4, 34), v = rng.uniform(0, 1) < 0.5 ? 255 : 205;
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
      if (x + dx + r < 0 || x + dx - r > S || y + dy + r < 0 || y + dy - r > S) continue;
      const s = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      s.addColorStop(0, `rgba(${v},${v},${v},.045)`); s.addColorStop(1, `rgba(${v},${v},${v},0)`);
      g.fillStyle = s; g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
    }
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace; map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}
function jarWood(T, base, dark, seed) {  // a picture of planed wood, its grain along x
  const c = document.createElement('canvas'), g = c.getContext('2d'), rng = new Rng(seed), W = c.width = 1024, H = c.height = 512;
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  const waves = Array.from({ length: 4 }, (_, i) => [rng.uniform(5, 14) / (i + 1), (i + 1) * TAU / W, rng.uniform(0, TAU)]);
  const bend = x => waves.reduce((y, [a, k, p]) => y + a * Math.sin(k * x + p), 0);   // (it repeats without a seam)
  g.strokeStyle = dark;
  for (let i = 0; i < 520; i++) {
    const y = rng.uniform(-30, H + 30), from = rng.uniform(-W * 0.4, W), long = rng.uniform(0.2, 1.1) * W;
    g.globalAlpha = rng.uniform(0.03, 0.2); g.lineWidth = rng.uniform(0.5, 2.2);
    g.beginPath();
    for (let x = from; x <= from + long; x += 24) g.lineTo(x, y + bend(x) * (0.6 + 0.4 * Math.sin(y * 0.021)));
    g.stroke();
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace; map.wrapS = map.wrapT = T.MirroredRepeatWrapping; map.anisotropy = 8;
  return map;
}

// The view: sky, sun, clouds, two rows of hills, and the weather, on one picture far behind the window.
const JAR_VIEW = `
varying vec2 vP;
uniform vec3 uTop, uLow, uSunC, uHill; uniform vec2 uSun;
uniform float uSunA, uCloud, uGloom, uRain, uSnow, uMist, uFlash, uStar, uT, uWind;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.; a *= .5; } return s; }
void main(){
  vec2 p = vP + vec2(0., .5); vec3 col = mix(uLow, uTop, smoothstep(-.6, 5.5, p.y));
  col = mix(col, vec3(dot(col, vec3(.3, .5, .2))) * mix(vec3(.62, .66, .72), vec3(.30, .33, .38), uGloom), smoothstep(.0, .45, uGloom));   // under rain clouds: grey and darker
  vec2 s = floor(p * 9.); float tw = hash(s);
  col += uStar * step(.985, tw) * smoothstep(.3, .0, length(fract(p * 9.) - .5)) * (.6 + .4 * sin(uT * 2. + tw * 90.));
  float d = distance(p, uSun);
  col += uSunC * uSunA * (2.4 * smoothstep(.42, .34, d) + .7 * exp(-d * 1.5));
  float c = fbm(vec2(p.x * .32 + uT * (.012 + .07 * uWind), p.y * .75 + 3.));
  float cover = smoothstep(.62 - .52 * uCloud, .80 - .42 * uCloud, c) * (.25 + .75 * uCloud);
  float lum = dot(mix(uLow, uTop, .4), vec3(.3, .5, .2));
  col = mix(col, mix(vec3(lum) * 1.8 + uSunC * uSunA * .12, vec3(lum) * .32, smoothstep(0., .8, uGloom)) * (.8 + .35 * c), cover * .92);
  float far = .75 + .9 * fbm(vec2(p.x * .28 + 4., 1.));
  float near = -.05 + .8 * fbm(vec2(p.x * .5 + 9., 7.)) + .16 * noise(vec2(p.x * 5., 2.)) + .06 * noise(vec2(p.x * 17., 5.));
  col = mix(col, mix(uHill, uLow, .42 + .14 * noise(p * vec2(2.5, 9.))), smoothstep(.03, -.03, p.y - far));
  col = mix(col, mix(uHill, uLow, .08) * (.55 + .6 * noise(p * vec2(9., 7.)) + .25 * smoothstep(-.3, .0, p.y - near)), smoothstep(.03, -.03, p.y - near));
  col *= 1. - .45 * uGloom * smoothstep(.1, -.1, p.y - far);
  col = mix(col, vec3(dot(uLow, vec3(.33))) * 1.1 + .02, uMist * smoothstep(5., -.5, p.y) * .9);
  for (int k = 0; k < 2; k++) {
    float z = 1. + float(k) * .7; vec2 q = vec2(p.x + p.y * (.06 + .35 * uWind), p.y) * vec2(16., 1.5) * z; q.y += uT * (13. - 2. * float(k));
    vec2 id = floor(q); float r = hash(id + float(k) * 31.);
    col += uRain * step(.80, r) * smoothstep(.10, .0, abs(fract(q.x) - .5)) * smoothstep(0., .25, fract(q.y)) * smoothstep(1., .5, fract(q.y)) * (.05 + .22 * lum);
  }
  for (int k = 0; k < 3; k++) {
    float z = 2.4 + float(k) * 1.5; vec2 q = p * z; q.y += uT * (1.7 - .3 * float(k)); q.x += uT * uWind + .35 * sin(uT * .8 + q.y * .7 + float(k));
    vec2 id = floor(q); vec2 at = vec2(hash(id), hash(id + 7.)) * .6 + .2;
    col = mix(col, vec3(lum) * 1.6 + .12, uSnow * step(.35, hash(id + 13.)) * smoothstep(.13, .04, distance(fract(q), at)));
  }
  gl_FragColor = vec4(col + uFlash * vec3(.55, .6, .8), 1.);
  #include <colorspace_fragment>
}`;
// The sky and hills by the hour (blended between): top, near the horizon, the hills.
const JAR_SKY = [[3, '#070b1c', '#131c38', '#05070d'], [5.6, '#33436f', '#c98a72', '#141a1c'], [7.2, '#5f92cf', '#f2cfa6', '#33472f'],
                 [10, '#3f86d6', '#c3e2f5', '#41603a'], [15, '#3f82d0', '#cbe3f0', '#43603a'], [17.4, '#5673b0', '#f6b374', '#33402b'],
                 [18.9, '#2c3163', '#c25f4f', '#14171a'], [21, '#070b1c', '#131c38', '#05070d']];

// The window forms out of sand, like the flowers: grains from one side settle on its frame.
const JAR_SAND_V = `attribute float aSeed; uniform float uK, uSide, uPs; varying float vA;
void main(){
  float e = smoothstep(0., 1., clamp((uK * 1.75 - aSeed * .45 - .3 * (.5 + .29 * position.x * uSide)) / .7, 0., 1.));
  vec3 off = vec3(uSide * (2.2 + 3.4 * fract(aSeed * 7.3)), 1.1 * sin(aSeed * 40.), .4 + 1.5 * fract(aSeed * 3.7));
  vec3 p = position + (1. - e) * off + (1. - e) * e * vec3(.3 * sin(aSeed * 60. + uK * 9.), .5 * cos(aSeed * 50. + uK * 8.), 0.);
  vA = smoothstep(0., .18, e) * (1. - smoothstep(.86, 1., uK));
  vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; gl_PointSize = uPs / -m.z;
}`;
const JAR_SAND_F = `uniform vec3 uC; varying float vA;
void main(){ if (length(gl_PointCoord - .5) > .5 || vA < .01) discard; gl_FragColor = vec4(uC, vA);
  #include <colorspace_fragment>
}`;

function makeJarRoom(T, climate, detail, scans) {   // scans: the soil's pictures (web/jar/ground.js)
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(JAR_FOV, 1, 0.1, 60);
  const mesh = (geometry, material, x = 0, y = 0, z = 0, into = scene) => {
    const m = new T.Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; into.add(m); return m;
  };
  const paint = (color, roughness = 0.6) => new T.MeshStandardMaterial({ color, roughness });
  const W = JAR_WINDOW, mid = (W.y0 + W.y1) / 2, high = W.y1 - W.y0;

  // The wall with the window's opening, and a piece of the same wall that fills it until the window forms.
  const wallShape = new T.Shape([[-14, -4], [14, -4], [14, 9], [-14, 9]].map(p => new T.Vector2(...p)));
  wallShape.holes.push(new T.Path([[-W.w / 2, W.y0], [-W.w / 2, W.y1], [W.w / 2, W.y1], [W.w / 2, W.y0]].map(p => new T.Vector2(...p))));
  const wallPaint = paint('#ffffff', 0.95), coverPaint = paint('#ffffff', 0.95);
  const plaster = jarPlaster(T); plaster.repeat.set(0.3, 0.3);   // (the shapes' uv are their x and y)
  wallPaint.map = plaster; wallPaint.shadowSide = T.DoubleSide; coverPaint.transparent = true;
  const front_ = mesh(new T.ShapeGeometry(wallShape), wallPaint, 0, 0, JAR_WALL);
  const cover = mesh(new T.PlaneGeometry(W.w, high), coverPaint, 0, mid, JAR_WALL);
  cover.castShadow = false; coverPaint.map = plaster;
  { const p = cover.geometry.attributes.position, uv = cover.geometry.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getY(i) + mid); }   // (its paint goes on from the wall's)
  const floorPaint = new T.MeshStandardMaterial({ map: jarWood(T, '#8a6a4c', '#3c2616', 5), roughness: 0.75 });
  floorPaint.map.repeat.set(5, 9);
  const ground = mesh(new T.PlaneGeometry(28, 16), floorPaint, 0, JAR_FLOOR, 5); ground.rotation.x = -Math.PI / 2;
  // (Both go on far beyond the other walls, which are only there for the free camera. For a photo from there, as much of them as lies between those: web/jar/photo_scene.js)
  { const { x: X, z: Z } = JAR_HALL, s = new T.Shape([[-X, -4], [X, -4], [X, 9], [-X, 9]].map(p => new T.Vector2(...p))); s.holes = wallShape.holes; front_.userData.within = new T.ShapeGeometry(s);
    const g = new T.PlaneGeometry(2 * X, Z - JAR_WALL), p = g.attributes.position, uv = g.attributes.uv; g.translate(0, 5 - (Z + JAR_WALL) / 2, 0); for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + 14) / 28, (p.getY(i) + 8) / 16); ground.userData.within = g; }

  // The table: four long planks with rounded edges on a frame with four legs.
  const table = new T.Group(); scene.add(table);
  const woods = [11, 12, 13].map(s => new T.MeshStandardMaterial({ map: jarWood(T, '#b98a5c', '#5a361d', s), roughness: 0.72 }));
  const plank = (long, deep, thick, k) => {
    const r = Math.min(thick, deep) * 0.22, a = deep / 2 - r, b = thick / 2 - r, s = new T.Shape();
    s.moveTo(-a, -b - r); s.lineTo(a, -b - r); s.quadraticCurveTo(a + r, -b - r, a + r, -b); s.lineTo(a + r, b); s.quadraticCurveTo(a + r, b + r, a, b + r);
    s.lineTo(-a, b + r); s.quadraticCurveTo(-a - r, b + r, -a - r, b); s.lineTo(-a - r, -b); s.quadraticCurveTo(-a - r, -b - r, -a, -b - r);
    const g = new T.ExtrudeGeometry(s, { depth: long, bevelEnabled: false, curveSegments: 4 });
    g.translate(0, 0, -long / 2); g.rotateY(Math.PI / 2);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * 0.22 + k * 0.37, (p.getZ(i) + p.getY(i)) * 0.55 + k * 0.29);
    return g;
  };
  const planks = 4, deep = JAR_TABLE.d / planks;
  for (let k = 0; k < planks; k++) mesh(plank(JAR_TABLE.w, deep - 0.008, 0.11, k), woods[k % 3], 0, -0.055, -JAR_TABLE.d / 2 + deep * (k + 0.5), table);
  for (const z of [-0.72, 0.72]) mesh(plank(JAR_TABLE.w - 0.7, 0.07, 0.2, 5), woods[1], 0, -0.21, z, table);
  for (const x of [-1, 1]) for (const z of [-0.72, 0.72]) {
    const leg = mesh(plank(-JAR_FLOOR - 0.11, 0.17, 0.17, 7), woods[2], x * (JAR_TABLE.w / 2 - 0.42), (JAR_FLOOR - 0.11) / 2, z, table);
    leg.rotation.z = Math.PI / 2;
  }

  // Where it stands, the floor is darker: under the whole table a little, round each leg more.
  const shade = (() => {
    const c = document.createElement('canvas'), g = c.getContext('2d'), s = g.createRadialGradient(64, 64, 0, 64, 64, 64); c.width = c.height = 128;
    s.addColorStop(0, 'rgba(0,0,0,1)'); s.addColorStop(0.45, 'rgba(0,0,0,.55)'); s.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = s; g.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  })();
  const darker = (w, d, x, z, opacity) => {
    const m = mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: shade, transparent: true, opacity, depthWrite: false }), x, JAR_FLOOR + 0.004, z, table);
    m.rotation.x = -Math.PI / 2; m.castShadow = m.receiveShadow = false;
  };
  darker(8.8, 4.2, 0, 0, 0.3);
  for (const x of [-1, 1]) for (const z of [-0.72, 0.72]) darker(0.62, 0.5, x * (JAR_TABLE.w / 2 - 0.42), z, 0.75);

  // The window: the wall's thickness, a casing and sill round it, and a cross of bars.
  const frameWork = new T.Group(); scene.add(frameWork);
  const white0 = paint('#efe9dc', 0.55), white = white0.clone(), parts = [];
  const bar = (w, h, d, x, y, z) => { parts.push([w, h, d, x, y, z]); return mesh(new T.BoxGeometry(w, h, d), white, x, y, z, frameWork); };
  mesh(new T.BoxGeometry(28, 0.2, 0.04), white0, 0, JAR_FLOOR + 0.1, JAR_WALL + 0.02);   // (the wall's foot)
  const back = JAR_WALL - 0.13, side = W.w / 2;
  for (const s of [-1, 1]) { bar(0.03, high, 0.28, s * (side + 0.015), mid, back); bar(0.13, high + 0.26, 0.06, s * (side + 0.065), mid, JAR_WALL + 0.03); }
  bar(W.w, 0.03, 0.28, 0, W.y1 + 0.015, back); bar(W.w, 0.03, 0.28, 0, W.y0 - 0.015, back);
  bar(W.w, 0.13, 0.06, 0, W.y1 + 0.065, JAR_WALL + 0.03);
  bar(W.w + 0.44, 0.06, 0.26, 0, W.y0 - 0.03, JAR_WALL + 0.12); bar(W.w + 0.2, 0.11, 0.05, 0, W.y0 - 0.115, JAR_WALL + 0.025);
  for (const s of [-1, 1]) { bar(0.07, high, 0.06, s * (side - 0.035), mid, back - 0.07); bar(W.w, 0.07, 0.06, 0, mid + s * (high / 2 - 0.035), back - 0.07); }
  bar(0.06, high, 0.05, 0, mid, back - 0.07); bar(W.w, 0.045, 0.045, 0, mid + 0.12, back - 0.07);
  const view = new T.Mesh(new T.PlaneGeometry(26, 14), new T.ShaderMaterial({
    uniforms: Object.fromEntries([...['uTop', 'uLow', 'uSunC', 'uHill'].map(k => [k, { value: new T.Color() }]), ['uSun', { value: new T.Vector2() }],
      ...['uSunA', 'uCloud', 'uGloom', 'uRain', 'uSnow', 'uMist', 'uFlash', 'uStar', 'uT', 'uWind'].map(k => [k, { value: 0 }])]),
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy + vec2(0., 2.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: JAR_VIEW, toneMapped: false }));
  const VIEW_Z = -8; view.position.set(0, 2, VIEW_Z); scene.add(view);
  const hall = makeJarWalls(T, { plaster, wood: woods[0].map, shade, plank, view, floor: JAR_FLOOR, back: JAR_WALL }); scene.add(hall.group);

  // Its grains of sand, spread over the frame's parts by their size.
  const rng = new Rng(21), area = parts.map(([w, h, d]) => w * h + h * d + w * d), all = area.reduce((a, b) => a + b, 0), at = [], seeds = [];
  parts.forEach(([w, h, d, x, y, z], i) => {
    for (let n = Math.round(detail.sand * area[i] / all); n > 0; n--) {
      at.push(x + rng.uniform(-w / 2, w / 2), y + rng.uniform(-h / 2, h / 2), z + d / 2); seeds.push(rng.uniform(0, 1));
    }
  });
  const grains = new T.BufferGeometry();
  grains.setAttribute('position', new T.Float32BufferAttribute(at, 3)); grains.setAttribute('aSeed', new T.Float32BufferAttribute(seeds, 1));
  const sandLook = new T.ShaderMaterial({ uniforms: { uK: { value: 0 }, uSide: { value: 1 }, uPs: { value: 1 }, uC: { value: new T.Color('#cfc7b6') } },
                                          vertexShader: JAR_SAND_V, fragmentShader: JAR_SAND_F, transparent: true, depthWrite: false });
  const sandDots = new T.Points(grains, sandLook); sandDots.frustumCulled = false; scene.add(sandDots);

  // The blinds: slats in one instanced mesh, a head rail, a bottom rail, three cords and a wand.
  const blinds = new T.Group(); scene.add(blinds);
  const blindZ = JAR_WALL - 0.03, slats = Math.floor((high - 0.14) / climate.PITCH), headY = W.y1 - 0.045;
  const slatShape = new T.PlaneGeometry(W.w - 0.05, climate.SLAT, 1, 6); slatShape.rotateX(-Math.PI / 2);
  { const p = slatShape.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 0.012 * (1 - (2 * p.getZ(i) / climate.SLAT) ** 2)); slatShape.computeVertexNormals(); }
  const slatPaint = new T.MeshStandardMaterial({ color: '#f1ece1', roughness: 0.65, side: T.DoubleSide, shadowSide: T.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0 });
  const slat = new T.InstancedMesh(slatShape, slatPaint, slats);
  slat.castShadow = slat.receiveShadow = true; slat.frustumCulled = false; blinds.add(slat);
  mesh(new T.BoxGeometry(W.w - 0.03, 0.07, 0.12), white, 0, headY + 0.01, blindZ, blinds);
  const rail = mesh(new T.BoxGeometry(W.w - 0.05, 0.035, 0.1), white, 0, 0, blindZ, blinds);
  const cordPaint = paint('#d8d1c2', 0.9), cords = [-1, 0, 1].map(s => mesh(new T.BoxGeometry(0.012, 1, 0.004), cordPaint, s * W.w * 0.36, 0, blindZ + 0.056, blinds));
  const wand = mesh(new T.CylinderGeometry(0.011, 0.011, 0.95, 8), cordPaint, -W.w / 2 + 0.2, headY - 0.52, blindZ + 0.1, blinds);
  const blindsHit = new T.Mesh(new T.PlaneGeometry(W.w, high), new T.MeshBasicMaterial()); blindsHit.visible = false;
  blindsHit.position.set(0, mid, JAR_WALL + 0.06); blindsHit.updateMatrixWorld();

  // The light: the sun through the window, the sky's soft light spreading from the
  // window, what the room gives back, and a warm lamp somewhere in the room in the evening. (The lamp on the table: web/jar/lamp.js. It and the sun have shadows.)
  const sun = new T.DirectionalLight('#ffffff', 0); sun.castShadow = true; sun.target.position.set(0, 0, 0.3);
  sun.shadow.mapSize.set(detail.shadow, 2 * detail.shadow);   // (finer upward: the slats are thin and long)
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.01; sun.shadow.radius = 2;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 4.4, bottom: -4.4, near: 0.5, far: 24 });
  const sky = new T.SpotLight('#ffffff', 0, 0, 0.95, 1, 1); sky.position.set(0, 3.4, JAR_WALL - 2.2); sky.target.position.set(0, -0.6, 1.4);
  const spill = new T.PointLight('#ffffff', 0, 0, 1.5); spill.position.set(0, 1.5, JAR_WALL + 1.5);   // the room's light back on the wall round the window
  const room = new T.HemisphereLight('#ffffff', '#6b5240', 0), front = new T.DirectionalLight('#ffffff', 0); front.position.set(-2.5, 4, 6);
  const lamp = new T.PointLight('#ffb878', 0, 0, 1.4); lamp.position.set(-1.9, 2.6, 1.5);
  scene.add(sun, sun.target, sky, sky.target, spill, room, front, lamp);

  // The jar, and the light in the room for its glass and plants (JAR_LIGHT, web/jar/glass.js).
  const light = Object.fromEntries([['uSunDir', new T.Vector3(0, 0, 1)], ...['uSunCol', 'uSkyCol', 'uRoomUp', 'uRoomLow', 'uFrontCol', 'uLampCol', 'uDeskCol', 'uViewCol', 'uWallCol', 'uWallLit'].map(k => [k, new T.Color(0, 0, 0)]),
    ...['uTilt', 'uStep', 'uFirst', 'uRail', 'uBlinds', 'uGap', 'uPale', 'uByDesk'].map(k => [k, 0])].map(([k, value]) => [k, { value }]));
  const seen = Object.fromEntries([['uGlow', null], ['uCube', null], ['uAround', null], ['uSpots', new T.Vector2(1, 1)], ['uLampIs', new T.Color()], ['uDeskIs', new T.Color()]].map(([k, value]) => [k, { value }]));   // (what is stored of it: web/jar/light.js)
  const vessel = makeJar(T, light, seen, detail, scans); scene.add(vessel.whole);
  // It darkens the table: most right at its foot, less and less up to a hand's breadth away.
  const foot = (() => {
    const c = document.createElement('canvas'), g = c.getContext('2d'), s = g.createRadialGradient(128, 128, 0, 128, 128, 128), R = JAR_SHAPE.R * JAR_SIZE, wide = 2.1 * R; c.width = c.height = 256;
    for (const [out, dark] of [[0, 0.62], [0.86, 0.62], [0.95, 0.56], [1.0, 0.42], [1.06, 0.27], [1.16, 0.16], [1.35, 0.07], [1.65, 0.02], [2.1, 0]]) s.addColorStop(out * R / wide, `rgba(10,6,3,${dark})`);
    g.fillStyle = s; g.fillRect(0, 0, 256, 256);
    const m = mesh(new T.PlaneGeometry(2 * wide, 2 * wide), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }), 0, 0.0015, 0, scene); m.rotation.x = -Math.PI / 2; m.castShadow = m.receiveShadow = false; return m;
  })();
  // (a tank's foot is a rectangle, and turns with it)
  const round = foot.material.map; let square = null; function shadeFoot() {
    const S = JAR_SHAPE; if (square) { square.dispose(); square = null; } foot.scale.set(1, 1, 1); under.scale.set(S.BOX ? 1.12 * S.RX / 0.76 : 1, S.BOX ? 1.12 * S.RZ / 0.76 : 1, 1); foot.material.map = round; if (S.FACES) foot.scale.set(0.76, 0.76, 1); if (!S.BOX) return;
    const beyond = JAR_WALL_THICK + (JAR_SKIRT[S.kind] || 0), X = (S.RX + beyond) * JAR_SIZE, Z = (S.RZ + beyond) * JAR_SIZE, far = 0.50, n = 192, c = document.createElement('canvas'), g = c.getContext('2d'), im = g.createImageData(n, n); c.width = c.height = n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = Math.abs((i + 0.5) / n * 2 - 1) * (X + far) - X, z = Math.abs((j + 0.5) / n * 2 - 1) * (Z + far) - Z, d = Math.max(x, z) <= 0 ? Math.max(x, z) : Math.hypot(Math.max(x, 0), Math.max(z, 0)), k = d <= 0 ? 0.62 - 0.20 * clamp(1 + d / 0.05) : 0.42 * Math.exp(-d / 0.055) * clamp((far - d) / 0.2); im.data.set([10, 6, 3, 255 * k], 4 * (j * n + i)); }
    g.putImageData(im, 0, 0); square = new T.CanvasTexture(c); foot.material.map = square; foot.scale.set((X + far) / (2.1 * 0.76 * JAR_SIZE), (Z + far) / (2.1 * 0.76 * JAR_SIZE), 1);
  }
  const under = new T.Mesh(new T.PlaneGeometry(2.5 * JAR_SIZE, 2.3 * JAR_SIZE), new T.MeshBasicMaterial({ map: shade, transparent: true, opacity: 0.5, depthWrite: false })); under.rotation.x = -Math.PI / 2; under.position.y = 0.003; scene.add(under);

  const aircon = makeJarAircon(T, mesh, paint, shade), mister = makeJarMister(T, mesh, paint), snips = makeJarSnips(T, mesh), desk = makeJarDeskLamp(T, mesh, detail.shadow / 2); scene.add(aircon.group, mister.group, snips.group, desk.group);
  { const m = new T.Mesh(new T.PlaneGeometry(0.62, 0.62), new T.MeshBasicMaterial({ map: shade, transparent: true, opacity: 0.55, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(-1.16, 0.0012, -0.32); desk.group.add(m); }   // (dark round its foot)

  let fitted = null, over_ = null, low_ = 0;   // for which container the mister and the scissors are set; how much higher than the jar the one the view is set for is (0: as high as it, or lower); 1: it is the open bowl, which is so low that a near view looks further down
  const mix = new T.Color(), other = new T.Color(), pose = new T.Object3D(), U = view.material.uniforms;
  const LOW_SUN = new T.Color('#ff9d5c'), HIGH_SUN = new T.Color('#fff0d8'), DAY_AIR = new T.Color('#dfeaff'), DUSK_AIR = new T.Color('#ffc9a0'), NIGHT_AIR = new T.Color('#7f94d8');
  function skyAt(hour) {
    const h = hour < JAR_SKY[0][0] ? hour + 24 : hour, last = JAR_SKY.length - 1;
    let i = 0;
    while (i < last && h >= JAR_SKY[i + 1][0]) i++;
    const a = JAR_SKY[i], b = JAR_SKY[(i + 1) % JAR_SKY.length], end = i < last ? b[0] : b[0] + 24, k = clamp((h - a[0]) / (end - a[0]));
    ['uTop', 'uLow', 'uHill'].forEach((name, j) => U[name].value.set(a[j + 1]).lerp(other.set(b[j + 1]), k));
  }
  const at_ = { turn: 0, lift: 0.2 };   // where the camera is: how far round, and how high (radians)
  let shadowKey = '', themeKey = null, crisp = 0;   // crisp: how much of the lamp's light comes to the plants straight, with clear shade. That is only worked out for one light: the sun, or without it the lamp

  // s: {hour, sun, strength, daylight, soft, light (theme), open, enter: {table, side, zoom, window, drop, glow, jar}, weather, t, yaw, pitch, near, roam: how far the free camera has taken over, 0..1, gaze: {turn, lift}: where the visitor wants it, grown (each of the plants, 0..1), gnats (how many), calm (nothing moves by itself), turn, aside: how far it is shaken to the right now,
  // direct: how much sun comes in, lamp: how bright the one on the table shines, 0..1, air: the jar's (makeJarAir), lid: 0 shut .. 1 ajar, target: the air conditioner's °C, misting, trimming: seconds into it or null, care: the plants' health (makeJarCare), shaken, swing: what turning it did and does (makeJarSpin), busy: it is being turned, dt,
  // clear: pixels at the left the settings take; cover: [top, bottom] pixels taken on an upright screen, or null}
  function update(s, width, height, dpr) {
    const e = s.enter;
    if (themeKey !== s.light) {   // the light page has a pale room, the dark page a dark one
      themeKey = s.light;
      for (const m of [wallPaint, coverPaint]) m.color.set(s.light ? '#efece2' : '#5c685f'); hall.theme(s.light);
      sandLook.uniforms.uC.value.set(s.light ? '#94866f' : '#cfc7b6');
      floorPaint.color.set(s.light ? '#ffffff' : '#a39c96');
    }
    table.position.x = e.side * 9 * (1 - e.table);
    frameWork.visible = e.window > 0.55; blinds.visible = e.drop > 0;
    white.transparent = e.window < 1; white.opacity = clamp((e.window - 0.55) / 0.35);
    cover.visible = e.window < 1; coverPaint.opacity = 1 - smooth01(0.6, 1, e.window);
    view.visible = e.window > 0.55;
    sandDots.visible = e.window > 0 && e.window < 1;
    sandLook.uniforms.uK.value = e.window; sandLook.uniforms.uSide.value = -e.side; sandLook.uniforms.uPs.value = height * dpr * 0.022;
    // the slats
    const tilt = climate.tiltOf(s.open), step = 0.012 + (climate.PITCH - 0.012) * e.drop, first = headY - 0.075;
    for (let i = 0; i < slats; i++) {
      pose.position.set(0, first - i * step, blindZ); pose.rotation.set(-tilt, 0, 0); pose.updateMatrix(); slat.setMatrixAt(i, pose.matrix);
    }
    slat.instanceMatrix.needsUpdate = true;
    rail.position.y = first - slats * step + 0.02;
    for (const c of cords) { c.scale.y = headY - rail.position.y; c.position.y = (headY + rail.position.y) / 2; }
    wand.rotation.y = tilt;
    // outside
    const w = s.weather, a = w.amounts;
    skyAt(s.hour);
    const el = Math.max(s.sun.el, -0.2), away = JAR_WALL - VIEW_Z;
    U.uSun.value.set(Math.tan(s.sun.az) * away * 0.55, 0.55 + Math.tan(el) * away * 1.5);
    U.uSunC.value.copy(LOW_SUN).lerp(HIGH_SUN, clamp(el / 0.35)); U.uSunA.value = s.sun.up ? clamp(el / 0.06) * (0.25 + 0.75 * s.strength) : 0;
    U.uCloud.value = clamp((a.cloud || 0) * 0.75 + (a.overcast || 0) * 0.75); U.uGloom.value = w.gloom; U.uRain.value = a.rain || 0; U.uSnow.value = a.snow || 0;
    U.uMist.value = a.mist || 0; U.uWind.value = w.gust; U.uStar.value = clamp(1 - s.daylight * 4) * (1 - U.uCloud.value); U.uT.value = s.t;
    U.uFlash.value = w.flash > 0 ? Math.min(1, w.flash * flashAt(w.time)) : 0;
    // inside
    const day = s.daylight, lit = e.glow, bounce = s.soft * lit;
    sun.position.set(Math.sin(s.sun.az) * Math.cos(el), Math.sin(Math.max(el, 0.05)), -Math.cos(s.sun.az) * Math.cos(el)).multiplyScalar(11);
    sun.shadow.camera.up.set(0, -sun.position.z, sun.position.y).normalize();   // its rows of pixels run along the slats: straight stripes, no steps
    sun.position.add(sun.target.position);
    sun.color.copy(U.uSunC.value); sun.intensity = 20 * s.strength * lit; sun.visible = sun.intensity > 0.01;
    mix.copy(NIGHT_AIR).lerp(DAY_AIR, smooth01(0.1, 0.8, day)).lerp(DUSK_AIR, 0.55 * clamp(1 - Math.abs(day - 0.45) / 0.4));
    const flash = U.uFlash.value * climate.gap(s.open) * lit;
    sky.color.copy(mix); sky.intensity = 8.5 * bounce + 9 * flash;
    spill.color.copy(mix); spill.intensity = (s.light ? 1.6 : 2.4) * bounce + 2 * flash;
    mix.lerp(other.set('#fff4e4'), 0.7);   // (by the room's own walls it comes back warmer)
    room.color.copy(mix); room.intensity = s.light ? 1.6 + 1.0 * bounce : 0.6 + 0.8 * bounce;
    front.color.copy(mix); front.intensity = s.light ? 1.0 : 0.4 + 0.2 * bounce;
    lamp.intensity = (s.light ? 7 : 9) * (1 - smooth01(0.1, 0.6, day));
    desk.update(s.lamp, e.bottle, s.dt); const near = desk.level;   // (what it lights throws some light back into the room)
    room.intensity += (s.light ? 0.22 : 0.16) * near; front.intensity += 0.06 * near; hall.glow(lamp.intensity / 9, room);
    slatPaint.emissive.copy(U.uLow.value); slatPaint.emissiveIntensity = lit * (0.05 + 0.5 * day) * (1 - 0.4 * w.gloom);
    // the same light for the jar
    const L = light, k = 1.25;
    L.uSunDir.value.copy(sun.position).sub(sun.target.position).normalize(); L.uSunCol.value.copy(sun.color).multiplyScalar(sun.visible ? sun.intensity * 0.6 : 0);
    L.uSkyCol.value.copy(sky.color).multiplyScalar(sky.intensity * 0.42 * k); L.uRoomUp.value.copy(room.color).multiplyScalar(room.intensity * k); L.uRoomLow.value.copy(room.groundColor).multiplyScalar(room.intensity * k);
    L.uFrontCol.value.copy(front.color).multiplyScalar(front.intensity * k); L.uLampCol.value.copy(lamp.color).multiplyScalar(lamp.intensity * k);
    { const to = near > 0 && s.direct < 0.004 ? 1 : 0; crisp = s.calm || s.dt <= 0 ? to : crisp + clamp(to - crisp, -s.dt / 0.35, s.dt / 0.35); }
    L.uByDesk.value = crisp > 0 && near > 0 ? 1 : 0; if (L.uByDesk.value) { L.uSunDir.value.set(...jarDeskWay); L.uSunCol.value.copy(desk.light.color).multiplyScalar(crisp * desk.light.intensity / jarDeskFar); }
    seen.uDeskIs.value.copy(desk.light.color).multiplyScalar((1 - crisp) * desk.light.intensity);   // (the rest of it is soft: web/jar/light.js)
    L.uDeskCol.value.copy(desk.light.color).multiplyScalar(3.0 * (1 - 0.9 * crisp) * desk.light.intensity);   // (as uLampCol, for how much of it reaches the jar)
    L.uViewCol.value.copy(U.uLow.value).lerp(U.uTop.value, 0.18).multiplyScalar(0.8 * (1 - 0.6 * w.gloom)); L.uGap.value = climate.gap(s.open) * lit;
    L.uWallCol.value.copy(room.color).multiplyScalar(0.28 * room.intensity).multiply(wallPaint.color);
    L.uWallLit.value.copy(room.color).multiplyScalar(0.22 * room.intensity).add(other.copy(lamp.color).multiplyScalar(0.035 * lamp.intensity));   // (the blinds' slats, shut)
    L.uTilt.value = tilt; L.uStep.value = step; L.uFirst.value = first; L.uRail.value = rail.position.y; L.uBlinds.value = e.drop > 0 ? 1 : 0; L.uPale.value = s.light ? 1 : 0;
    vessel.whole.visible = e.jar > 0; vessel.whole.position.set(s.aside, 2.6 * (1 - e.jar), 0); foot.position.x = under.position.x = s.aside; foot.visible = e.jar > 0.5; foot.material.opacity = clamp((e.jar - 0.8) / 0.2) ** 2; vessel.group.rotation.y = s.turn - 0.9 * (1 - e.jar);
    if (fitted !== JAR_SHAPE.kind || JAR_SHAPE.FLAT) { if (fitted !== JAR_SHAPE.kind) shadeFoot(); fitted = JAR_SHAPE.kind; const by = vessel.group.rotation.y, reach = jarReach(fitted, by); mister.aim(reach, reach.turns ? by : 0); snips.aim(JAR_SHAPE.TOP, reach, reach.turns ? by : 0); foot.rotation.z = under.rotation.z = JAR_SHAPE.BOX ? by : 0; }
    vessel.setLid(s.lid, vessel.group.rotation.y); mister.update(s.misting, e.bottle); snips.update(s.trimming, e.bottle);
    under.visible = e.jar > 0; under.material.opacity = 0.5 * e.jar * e.jar;
    // the camera: close to the table at first, then back; it always fits the window's width
    const aspect = width / height, half = Math.tan(JAR_FOV * Math.PI / 360), far = Math.max(7.4, Math.min(9, 3.4 / (half * aspect)), 2.15 / (half * aspect)), z = e.zoom;
    // then toward the jar once it stands there, and as near as the visitor likes (s.near)
    let close = Math.max(6.1, 1.22 / (half * aspect));
    const edge = W.w / 2 + 0.24, asideAt = d => clamp(s.clear - (width / 2 - edge * height / (2 * half * (d - JAR_WALL))), 0, s.clear / 2);   // how far the settings push the room over
    // the air conditioner: on the wall right of the window where there is room for it; or else over the window, and the view keeps that in
    const free = 2 * half * aspect * (close - JAR_WALL - 0.4) * (0.5 - asideAt(close) / width) - edge, size = Math.min(1, (free - 0.12) / (aircon.W + 0.06)), beside = size > 0.62;
    if (!beside) close = Math.max(close, 2.72 / half + JAR_WALL);
    aircon.group.scale.setScalar(beside ? size : 0.74); aircon.group.position.set(beside ? edge + free / 2 - 0.03 : 0, beside ? 2.36 : W.y1 + 0.36, JAR_WALL);
    aircon.update({ show: e.aircon, by: s.target - s.air.room, target: s.target, t: s.t, dt: s.dt, light: s.light });
    // an upright screen has the title at the top and the panel at the bottom (s.cover, pixels): the air conditioner and the jar stay between them
    const nearest = Math.max(1.75, 0.40 / (half * aspect));
    { const to = Math.max(0, JAR_SHAPE.HIGH / 1.9 - 1); const low = JAR_SHAPE.RIM ? 1 : 0; low_ = over_ === null || s.calm || s.dt <= 0 ? low : low_ + (low - low_) * (1 - Math.exp(-3.5 * s.dt)); over_ = over_ === null || s.calm || s.dt <= 0 ? to : over_ + (to - over_) * (1 - Math.exp(-3.5 * s.dt)); }
    let up = 0, fits = 1 / (1 + over_); const midway = 1 - Math.abs(2 * s.near - 1);   // fits: how much of the jar's usual size fits there when it is near
    if (s.cover) {
      const tip = 0.175, free = Math.max(140, height - s.cover[0] - s.cover[1]), at = (y, z, d) => ((y - 0.82) * Math.cos(tip) - z * Math.sin(tip)) / (d - z * Math.cos(tip) - (y - 0.82) * Math.sin(tip)) * height / (2 * half);
      const top = d => at(W.y1 + 0.55, JAR_WALL + 0.25, d), foot = d => at(-0.03, 0.8, d);
      while (top(close) - foot(close) > free && close < 16) close += 0.1;
      fits = Math.min(fits, free * 2 * half * Math.sqrt(nearest * close) / (1.4 * (1 + over_) * height));   // (1.4: the jar with its cork, seen a little from above)
      up = ((s.cover[1] - s.cover[0]) / 2 - (top(close) + foot(close)) / 2 * Math.max(0, 1 - 2 * s.near)) * e.close;   // (nearer: the jar alone is in the middle there)
    }
    const stand = far + (close - far) * e.close;
    let dist = (2.6 + (stand - 2.6) * z) * Math.pow(nearest / stand, s.near) / (1 - (1 - fits) * midway), turn = s.yaw, lift = 0.10 + 0.075 * z + 0.13 * s.near + s.pitch, aim = 0.12 + 0.58 * z + 0.12 * e.close - 0.38 * s.near + 0.6 * over_ * midway - 0.15 * low_ * Math.max(0, 2 * s.near - 1);
    // beside the settings: the room moves over as far as its window needs to be clear of them
    const over = asideAt(dist) * z;
    camera.aspect = aspect; let wide = half;
    if (s.roam > 0) {   // the free camera: round the jar as the visitor likes. The walls, the ceiling and the table stop it; where it can't step back as far as it would, it sees wider instead
      const k = s.roam, mix_ = (a, b) => a + (b - a) * k; turn = mix_(turn, s.gaze.turn); lift = mix_(lift, s.gaze.lift); aim = mix_(aim, 0.36 + 0.6 * over_ * midway);
      const way = [Math.sin(turn) * Math.cos(lift), Math.sin(lift), Math.cos(turn) * Math.cos(lift)], H = JAR_HALL, room_ = Math.min(way[0] ? (H.x - 0.4) / Math.abs(way[0]) : 99, way[2] ? (way[2] > 0 ? H.z - 0.4 : -JAR_WALL - 0.36) / Math.abs(way[2]) : 99, way[1] > 0 ? (H.y - 0.35 - aim) / way[1] : way[1] < 0 ? (aim - 0.07) / -way[1] : 99);
      const to = mix_(dist, Math.max(0.55 + 0.16 * Math.max(0, way[1]), Math.min(dist, room_))), want = half * dist / to, most = Math.tan(JAR_WIDEST * Math.PI / 360), soft = 0.42; wide = want < soft ? want : soft + (most - soft) * (1 - Math.exp((soft - want) / (most - soft))); dist = to;
    }
    camera.fov = Math.atan(wide) * 360 / Math.PI; if (s.roam > 0) camera.layers.enable(JAR_HALL_LAYER); else camera.layers.disable(JAR_HALL_LAYER);
    at_.turn = turn; at_.lift = lift;
    camera.setViewOffset(width, height, -over, up, width, height);
    camera.position.set(Math.sin(turn) * Math.cos(lift) * dist, aim + Math.sin(lift) * dist, Math.cos(turn) * Math.cos(lift) * dist);
    camera.lookAt(0, aim, 0);
    if (s.near > 0.55) { const k = (s.near - 0.55) / 0.45 * 0.40; camera.position.lerp(pose.position.set(0.10 * Math.sin(turn) * s.roam, 0.24 + 0.12 * s.roam, 0.10 * (1 - s.roam + s.roam * Math.cos(turn))), k * (1 - 0.6 * s.roam)); camera.updateMatrixWorld(); }   // (right up to the glass)
    vessel.water(s.air, s.t, s.misting, height * dpr / (2 * wide));
    vessel.grow(s.grown, s.care, s.shaken, height * dpr / (2 * wide), s.busy); vessel.sway(s.swing);
    vessel.gnats.update(s.gnats, s.dt, s.lid, () => { const kind = Math.floor(Math.random() * 5); return vessel.spot(kind, Math.floor(Math.random() * vessel.plants.models[kind].n)); }, s.calm);
    // the shadows only need drawing again when the sun, the slats, the lamp, the table or the jar moved, or its plants grew
    const key = [sun.position.x, sun.position.y, tilt, e.drop, e.table, e.window, e.jar, e.bottle, s.turn, vessel.shaded, s.lid, s.misting || 0, s.trimming || 0, near > 0 ? 1 : 0, s.aside, JAR_SHAPE.TOP].map(v => v.toFixed(3)).join();
    const moved = key !== shadowKey; shadowKey = key;
    return moved && (sun.visible || near > 0);
  }
  return { scene, camera, at: at_, get roams() { return camera.layers.isEnabled(JAR_HALL_LAYER); },   // roams: whether the free camera has it, and the rest of the room is seen
            sunWay: light.uSunDir.value, get shades() { return light.uByDesk.value ? 1.7 : sun.visible ? 1 : 0; }, blindsHit, vessel, mister, snips, desk, view, light, seen, lights: { sun, sky, room, front, lamp, desk: desk.light }, update };
}
