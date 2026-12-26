// The lamp on the Jar's table, in three.js (T): an LED lamp for plants, with a heavy foot, a thin brass stem that bends over and a shade that looks
// down at the jar. What it gives the plants, and when Auto turns it on: web/jar/climate.js. It is a real light in the room, with shadows; how it lights what
// is in the jar is worked out with the stored light (web/jar/light.js) from where it is: JAR_DESK.
const JAR_DESK = [-0.74, 1.17, 0.06], JAR_DESK_AIM = [0.04, 0.22, 0.02], JAR_DESK_R = 0.088;   // where its light comes from and where it looks; how wide the light is
const JAR_DESK_FULL = 13;   // how bright it is at 100 %
const jarDeskFar = [0, 0.36, 0].reduce((s, x, i) => s + (JAR_DESK[i] - x) ** 2, 0), jarDeskWay = (() => { const d = JAR_DESK.map((x, i) => x - [0, 0.36, 0][i]), l = Math.hypot(...d); return d.map(x => x / l); })();   // from the middle of the jar (JAR_LIGHT_MID, web/jar/light.js): how far it is, squared, and which way
function makeJarDeskLamp(T, mesh, detail) {   // detail: how fine its shadow is, pixels
  const group = new T.Group(), P2 = (x, y) => new T.Vector2(x, y), V = (...p) => new T.Vector3(...p), at = V(...JAR_DESK), aim = V(...JAR_DESK_AIM), up = at.clone().sub(aim).normalize();   // up: from what it looks at to the lamp
  const enamel = new T.MeshStandardMaterial({ color: '#23292a', roughness: 0.34, metalness: 0.08, side: T.DoubleSide }), brass = new T.MeshStandardMaterial({ color: '#b98d4c', roughness: 0.30, metalness: 0.5 }), rubber = new T.MeshStandardMaterial({ color: '#17181a', roughness: 0.8 });
  const warm = new T.Color('#ffdcb2'), HOME = [-1.16, 0, -0.32];

  // The foot, with a round button; and the stem: up, and over in one bend to the middle of the shade.
  const foot = [P2(0, 0.040), P2(0.150, 0.040), P2(0.168, 0.037), P2(0.178, 0.029), P2(0.181, 0.018), P2(0.181, 0.004), P2(0.176, 0), P2(0, 0)];
  mesh(new T.LatheGeometry(foot, 64), enamel, ...HOME, group);
  const button = mesh(new T.LatheGeometry([P2(0, 0.014), P2(0.022, 0.014), P2(0.027, 0.010), P2(0.028, 0)], 32), brass, HOME[0] + 0.07, 0.039, HOME[2] + 0.085, group);
  mesh(new T.CylinderGeometry(0.026, 0.034, 0.05, 32), brass, HOME[0], 0.062, HOME[2], group);
  const head = at.clone().addScaledVector(up, 0.198), way = new T.CatmullRomCurve3([V(HOME[0], 0.05, HOME[2]), V(HOME[0], 0.45, HOME[2]), V(HOME[0], 0.90, HOME[2]), V(HOME[0] + 0.01, 1.22, HOME[2] + 0.02), V(HOME[0] + 0.07, 1.42, HOME[2] + 0.12), head.clone().addScaledVector(up, 0.10).add(V(-0.01, 0.02, -0.03)), head], false, 'centripetal');
  mesh(new T.TubeGeometry(way, 90, 0.0125, 14), brass, 0, 0, 0, group);
  // Its cable: from the foot over the back edge of the table.
  const cable = new T.CatmullRomCurve3([V(HOME[0], 0.012, HOME[2] - 0.17), V(HOME[0] - 0.03, 0.009, HOME[2] - 0.30), V(HOME[0] - 0.13, 0.009, HOME[2] - 0.42), V(HOME[0] - 0.16, 0.009, HOME[2] - 0.55), V(HOME[0] - 0.16, -0.02, HOME[2] - 0.608), V(HOME[0] - 0.15, -0.30, HOME[2] - 0.63), V(HOME[0] - 0.10, -1.0, HOME[2] - 0.66), V(HOME[0] - 0.16, JAR_FLOOR + 0.01, HOME[2] - 0.75)]);
  mesh(new T.TubeGeometry(cable, 70, 0.0085, 8), rubber, 0, 0, 0, group);

  // The shade: a bell of enamelled steel, white inside, with a frosted disc over the LEDs a little way in.
  const shade = new T.Group(); shade.position.copy(at); shade.quaternion.setFromUnitVectors(V(0, 1, 0), up); group.add(shade);
  const bell = off => [[0.210, -0.038], [0.207, -0.017], [0.195, 0.025], [0.172, 0.071], [0.139, 0.113], [0.097, 0.144], [0.052, 0.161], [0.025, 0.168], [0.0, 0.170]].map(([r, y]) => P2(Math.max(0, r - off), y - off * 0.8));
  mesh(new T.LatheGeometry(bell(0), 72), enamel, 0, 0, 0, shade);
  const inner = new T.MeshStandardMaterial({ color: '#f3ede0', roughness: 0.6, side: T.DoubleSide, emissive: warm, emissiveIntensity: 0 }), inside = mesh(new T.LatheGeometry(bell(0.006), 72), inner, 0, 0, 0, shade); inside.castShadow = false;
  { const c = document.createElement('canvas'), g = c.getContext('2d'), s = g.createLinearGradient(0, 0, 0, 64); c.width = 4; c.height = 64;   // (lit by its own light: most near the disc, less toward its edge)
    s.addColorStop(0, '#ffffff'); s.addColorStop(0.55, '#cfcfcf'); s.addColorStop(1, '#707070'); g.fillStyle = s; g.fillRect(0, 0, 4, 64); inner.emissiveMap = new T.CanvasTexture(c); inner.emissiveMap.colorSpace = T.SRGBColorSpace; }
  const rim = mesh(new T.TorusGeometry(0.2085, 0.0040, 10, 90), brass, 0, -0.038, 0, shade); rim.rotation.x = Math.PI / 2;
  mesh(new T.CylinderGeometry(0.022, 0.034, 0.045, 32), brass, 0, 0.181, 0, shade);
  const frosted = new T.MeshStandardMaterial({ color: '#f4efe6', roughness: 0.5, side: T.DoubleSide, emissive: warm, emissiveIntensity: 0 }), disc = mesh(new T.CircleGeometry(JAR_DESK_R, 48), frosted, 0, 0.002, 0, shade); disc.rotation.x = Math.PI / 2; disc.castShadow = false;
  mesh(new T.CylinderGeometry(JAR_DESK_R + 0.008, JAR_DESK_R + 0.012, 0.05, 48, 1, true), inner, 0, 0.022, 0, shade).castShadow = false;
  for (const m of [inner, frosted]) m.userData.shines = true;   // (web/jar/photo_scene.js)

  // Its light: a wide cone with a soft edge; it reaches the jar, and a round of the table about it.
  const light = new T.SpotLight(warm, 0, 0, 1.02, 0.55, 2); light.position.copy(at).addScaledVector(up, -0.012); light.target.position.copy(aim); light.castShadow = true;
  light.shadow.mapSize.set(detail, detail); light.shadow.camera.near = 0.12; light.shadow.camera.far = 6; light.shadow.bias = -0.0008; light.shadow.normalBias = 0.006; light.shadow.radius = 4;
  group.add(light, light.target);

  // Its shape for the pointer.
  const plain = new T.MeshBasicMaterial(), hit = new T.Group(); group.add(hit);
  for (const [r, h, x, y, z] of [[0.25, 0.36, at.x - 0.05, at.y + 0.07, at.z - 0.02], [0.09, 1.3, HOME[0], 0.65, HOME[2]], [0.21, 0.10, HOME[0], 0.04, HOME[2]]]) { const m = new T.Mesh(new T.CylinderGeometry(r, r, h, 14), plain); m.position.set(x, y, z); m.visible = false; hit.add(m); }
  let pressed = 0, was = null;
  return { group, hit, light, get level() { return light.intensity / JAR_DESK_FULL; }, update(level, show, dt = 0) {   // level: how bright it shines, 0..1; show: 0..1, set down on the table with the jar
    group.visible = show > 0; group.position.y = 2.2 * (1 - show);
    if (was !== null && (level > was + 0.01 || level < was - 0.01)) pressed = 1; was = level; pressed = Math.max(0, pressed - dt * 5); button.position.y = 0.039 - 0.007 * pressed;
    const now = level * show; light.intensity = JAR_DESK_FULL * now; frosted.emissiveIntensity = 7 * now; inner.emissiveIntensity = 1.5 * now;
  } };
}
