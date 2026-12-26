// Three things in the Jar's room, in three.js (T): the air conditioner on the wall; the mister, a bottle that stands
// by the jar and comes over to spray into it (for the open bowl: a small watering can); and the scissors, which come over to trim its plants.

const JAR_BREEZE_F = `varying vec2 vU; uniform float uT, uOn, uPale; uniform vec3 uC;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main(){
  float s = 1. - vU.y, x = vU.x + .03 * sin(s * 5. + uT * .9);
  float line = smoothstep(.45, .95, noise(vec2(x * 8., s * 2.3 - uT * 1.1))) + .55 * smoothstep(.55, .95, noise(vec2(x * 19. + 9., s * 3.4 - uT * 1.6)));
  float a = uOn * line * smoothstep(0., .10, s) * pow(max(1. - s, 0.), 1.3) * smoothstep(0., .12, vU.x) * smoothstep(1., .88, vU.x);
  gl_FragColor = vec4(uC, a * mix(.20, .42, uPale));
}`;

function makeJarAircon(T, mesh, paint, shade) {
  const group = new T.Group(), W = 1.5, white = paint('#f3f1ea', 0.42), dark = paint('#23272b', 0.7), all = [white, dark];
  for (const m of all) m.transparent = true;
  // its side: flat at the back, round in front, slanting back to the opening at the bottom
  const side = new T.Shape(); side.moveTo(0, -0.21); side.lineTo(0.17, -0.21); side.lineTo(0.285, -0.105); side.quadraticCurveTo(0.33, -0.05, 0.33, 0.02); side.lineTo(0.325, 0.13);
  side.quadraticCurveTo(0.32, 0.21, 0.23, 0.21); side.lineTo(0, 0.21);
  const body = new T.ExtrudeGeometry(side, { depth: W - 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 3, curveSegments: 10 });
  body.translate(0, 0, -(W - 0.03) / 2); body.rotateY(-Math.PI / 2);   // (its depth toward the viewer)
  mesh(body, white, 0, 0, 0, group);
  const slot = mesh(new T.PlaneGeometry(W - 0.16, 0.115), dark, 0, -0.166, 0.240, group); slot.rotation.x = 0.83;
  const flap = new T.Group(); flap.position.set(0, -0.112, 0.298); group.add(flap);
  mesh(new T.BoxGeometry(W - 0.14, 0.012, 0.115), white, 0, -0.004, -0.055, flap);
  mesh(new T.BoxGeometry(W + 0.01, 0.006, 0.004), dark, 0, -0.072, 0.327, group).material = Object.assign(paint('#c9c6bd', 0.6), { transparent: true });
  all.push(group.children[group.children.length - 1].material);
  const soft = new T.Mesh(new T.PlaneGeometry(W * 1.5, 0.95), new T.MeshBasicMaterial({ map: shade, transparent: true, opacity: 0, depthWrite: false })); soft.position.set(0, -0.10, 0.004); group.add(soft);

  // the number it is set to, and a dot: blue while it cools, orange while it heats
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 192; c.height = 80;
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace;
  const sign = new T.Mesh(new T.PlaneGeometry(0.30, 0.125), new T.MeshBasicMaterial({ map, transparent: true, toneMapped: false })); sign.position.set(W / 2 - 0.26, 0.045, 0.3435); group.add(sign);
  let shown = '';
  function write(target, mode) {
    const key = target + mode; if (key === shown) return; shown = key;
    g.clearRect(0, 0, 192, 80); g.font = '600 58px system-ui,sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'right'; g.fillStyle = '#35585f'; g.fillText(target + '\u00b0', 186, 44);
    g.fillStyle = mode < 0 ? '#3aa0e8' : mode > 0 ? '#f08a3c' : '#9fb0ac'; g.beginPath(); g.arc(34, 42, 11, 0, 2 * Math.PI); g.fill();
    map.needsUpdate = true;
  }
  // the air it blows, seen a little: a sheet of thin moving lines, out and down
  const air = new T.PlaneGeometry(W - 0.2, 1, 1, 18), p = air.attributes.position;
  for (let i = 0; i < p.count; i++) { const s = 0.5 - p.getY(i); p.setXYZ(i, p.getX(i) * (1 + 0.16 * s), -0.17 - 1.05 * s, 0.27 + 0.85 * Math.pow(s, 0.75)); }
  const U = { uT: { value: 0 }, uOn: { value: 0 }, uPale: { value: 0 }, uC: { value: new T.Color() } };
  const breeze = new T.Mesh(air, new T.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: JAR_BREEZE_F, transparent: true, depthWrite: false, side: T.DoubleSide }));
  breeze.renderOrder = 3; group.add(breeze);
  const COOL = [new T.Color('#a9dcff').convertLinearToSRGB(), new T.Color('#4d9fd6').convertLinearToSRGB()], WARM = [new T.Color('#ffc794').convertLinearToSRGB(), new T.Color('#e88a3e').convertLinearToSRGB()];
  let on = 0, mode = 0;
  // s: {show: 0..1, by: °C the room still has to go (- to cool), target, t, dt, light (theme)}
  return { group, W, update(s) {
    group.visible = s.show > 0; if (!group.visible) return;
    for (const m of all) m.opacity = s.show;
    sign.material.opacity = s.show; soft.material.opacity = (s.light ? 0.22 : 0.45) * s.show;
    if (Math.abs(s.by) > 0.35) mode = Math.sign(s.by); else if (Math.abs(s.by) < 0.12) mode = 0;
    on += ((mode ? 0.45 + 0.55 * clamp(Math.abs(s.by) / 3) : 0) - on) * (1 - Math.exp(-s.dt * 2.5));
    flap.rotation.x = 0.80 - 0.95 * clamp(0.25 + on);   // (nearly shut while it rests)
    write(s.target, mode);
    breeze.visible = on > 0.01; U.uOn.value = on * s.show; U.uT.value = s.t % 1000; U.uPale.value = s.light ? 1 : 0;
    if (mode) U.uC.value.copy((mode < 0 ? COOL : WARM)[s.light ? 1 : 0]);
  } };
}

// clock: seconds into a misting. It rises, comes over the jar's open mouth, is squeezed twice and goes home.
const JAR_MISTING = 3.3;
function makeJarMister(T, mesh, paint) {
  const whole = new T.Group(), group = new T.Group(), can = new T.Group(), P2 = (x, y) => new T.Vector2(x, y);
  const amber = new T.MeshStandardMaterial({ color: '#8a4a1c', roughness: 0.16, metalness: 0.05 }), black = paint('#1f2124', 0.5), paper = paint('#ece5d3', 0.85);
  mesh(new T.LatheGeometry([P2(0, 0), P2(0.115, 0), P2(0.13, 0.015), P2(0.13, 0.27), P2(0.12, 0.31), P2(0.075, 0.355), P2(0.045, 0.37), P2(0.045, 0.40), P2(0, 0.40)], 40), amber, 0, 0, 0, group);
  mesh(new T.CylinderGeometry(0.1315, 0.1315, 0.13, 40, 1, true), paper, 0, 0.145, 0, group);
  mesh(new T.CylinderGeometry(0.055, 0.055, 0.05, 28), black, 0, 0.405, 0, group);
  mesh(new T.CylinderGeometry(0.024, 0.030, 0.07, 16), black, 0, 0.46, 0, group);
  mesh(new T.BoxGeometry(0.20, 0.055, 0.06), black, -0.035, 0.515, 0, group);
  const tip = mesh(new T.CylinderGeometry(0.019, 0.024, 0.04, 16), black, -0.153, 0.517, 0, group); tip.rotation.z = Math.PI / 2;
  const trigger = new T.Group(); trigger.position.set(-0.075, 0.495, 0); group.add(trigger);
  mesh(new T.BoxGeometry(0.018, 0.13, 0.035), black, -0.012, -0.06, 0, trigger).rotation.z = -0.25;
  // The can: a small steel one with a long, thin spout, as for houseplants
  const steel = new T.MeshStandardMaterial({ color: '#b9c0bf', roughness: 0.30, metalness: 0.62, side: T.DoubleSide }), V3 = (x, y) => new T.Vector3(x, y, 0);
  mesh(new T.LatheGeometry([P2(0, 0.004), P2(0.128, 0.004), P2(0.134, 0.012), P2(0.128, 0.20), P2(0.120, 0.225), P2(0.082, 0.245), P2(0.074, 0.243), P2(0.112, 0.222), P2(0.122, 0.198), P2(0.126, 0.02), P2(0, 0.014)], 48), steel, 0, 0, 0, can);
  mesh(new T.TorusGeometry(0.131, 0.005, 10, 48), steel, 0, 0.018, 0, can).rotation.x = Math.PI / 2;
  const spout = new T.CatmullRomCurve3([V3(-0.118, 0.055), V3(-0.20, 0.10), V3(-0.27, 0.20), V3(-0.35, 0.295), V3(-0.43, 0.325)]), pipe = new T.TubeGeometry(spout, 40, 1, 14);
  { const p = pipe.attributes.position, c = new T.Vector3(); for (let i = 0; i < p.count; i++) { const k = Math.floor(i / 15) / 40; spout.getPointAt(k, c); const r = 0.021 - 0.0125 * Math.pow(k, 0.8); p.setXYZ(i, c.x + (p.getX(i) - c.x) * r, c.y + (p.getY(i) - c.y) * r, p.getZ(i) * r); } }
  mesh(pipe, steel, 0, 0, 0, can);
  mesh(new T.TubeGeometry(new T.CatmullRomCurve3([V3(0.060, 0.240), V3(0.105, 0.325), V3(0.195, 0.320), V3(0.225, 0.215), V3(0.128, 0.085)]), 40, 0.009, 10), steel, 0, 0, 0, can);
  whole.add(group, can); can.visible = false;
  const HOME = [1.42, 0.001, 0.52], TILT = 0.62; let tipAt = [-0.175, 0.517];
  let over = HOME, yaw = 0;   // where it stands, tilted, while it sprays, and how it is turned then
  const ease = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
  const hit = new T.Mesh(new T.CylinderGeometry(0.19, 0.19, 0.62, 12), new T.MeshBasicMaterial()); hit.position.y = 0.3; hit.visible = false; whole.add(hit);
  return { group: whole, hit, aim({ nozzle, pours = false, yaw: to = 0 }, turn = 0) {   // so that its nozzle comes to this place (jarReach); pours: it is the can; yaw: how it is turned there, turn: and the tank with it
    can.visible = pours; group.visible = !pours; tipAt = pours ? [-0.436, 0.322] : [-0.175, 0.517]; yaw = to ? to + turn : 0; if (yaw > Math.PI || yaw < -Math.PI) yaw -= TAU * Math.round(yaw / TAU);
    const [nx, ny, nz] = nozzle.map(v => v * JAR_SIZE), out = tipAt[0] * Math.cos(TILT) - tipAt[1] * Math.sin(TILT), c = Math.cos(turn), s = Math.sin(turn); over = to ? [nx * c + nz * s - out * Math.cos(yaw), ny - (tipAt[0] * Math.sin(TILT) + tipAt[1] * Math.cos(TILT)), nz * c - nx * s + out * Math.sin(yaw)] : [nx - out, ny - (tipAt[0] * Math.sin(TILT) + tipAt[1] * Math.cos(TILT)), nz];
  }, update(clock, show) {   // show: 0..1, set down on the table with the jar
    const c = clock ?? 0, up = ease(0.05, 0.55, c) - ease(2.6, 3.2, c), across = ease(0.2, 0.85, c) - ease(2.15, 2.9, c), tilt = ease(0.45, 0.9, c) - ease(1.95, 2.4, c);
    whole.visible = show > 0;
    whole.position.set(HOME[0] + (over[0] - HOME[0]) * across, HOME[1] + (over[1] - HOME[1]) * up + 2.2 * (1 - show), HOME[2] + (over[2] - HOME[2]) * across);
    whole.rotation.set(0, 0.35 * (1 - across) + yaw * across, TILT * tilt);
    const squeeze = Math.max(...JAR_PUFFS.map(p => ease(p - 0.08, p, c) - ease(p + 0.16, p + 0.36, c)));
    trigger.rotation.z = -0.38 * squeeze;
  } };
}

// Long scissors that lie by the jar. clock: seconds into a trimming. They rise, go down through the open mouth, cut
// three times, each time somewhere else, and go home.
const JAR_TRIMMING = 4.4, JAR_SNIPS = [1.55, 2.2, 2.85];
const jarTrimmed = c => JAR_SNIPS.reduce((k, at) => k + clamp((c - at) / 0.4) / JAR_SNIPS.length, 0);   // how much of it is done by then, 0..1
function makeJarSnips(T, mesh) {
  const group = new T.Group(), steel = new T.MeshStandardMaterial({ color: '#c6ccd0', roughness: 0.28, metalness: 0.55 }), halves = [];
  for (const s of [-1, 1]) {   // each half: a blade, a long shank past the pivot (y = 0.45) and a ring. The scissors stand on their points
    const half = new T.Group(), shape = new T.Shape(); half.position.y = 0.45; group.add(half); halves.push(half);
    shape.moveTo(0.002 * s, -0.45); shape.lineTo(0.026 * s, -0.10); shape.lineTo(0.022 * s, 0.03); shape.lineTo(-0.018 * s, 0.03); shape.lineTo(-0.006 * s, -0.12); shape.closePath();
    const blade = new T.ExtrudeGeometry(shape, { depth: 0.008, bevelEnabled: false });
    mesh(blade, steel, 0, 0, s > 0 ? 0.001 : -0.009, half).material = Object.assign(steel.clone(), { side: T.DoubleSide });
    const shank = mesh(new T.CylinderGeometry(0.013, 0.016, 0.52, 12), steel, -0.044 * s, 0.27, 0, half); shank.rotation.z = 0.14 * s;
    mesh(new T.TorusGeometry(0.062, 0.013, 12, 32), steel, -0.128 * s, 0.575, 0, half).scale.y = 1.25;
  }
  mesh(new T.CylinderGeometry(0.018, 0.018, 0.03, 16), steel, 0, 0.45, 0, group).rotation.x = Math.PI / 2;
  const HOME = [0.60, 0.016, 0.87], ease = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
  const PLACES = [[-0.06, 0.49, -0.02, -0.12], [0.09, 0.53, -0.08, 0.10], [0.01, 0.47, -0.14, -0.03]];   // for each cut: where its points are, and how it leans
  const lying = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, -1.50, 'XYZ')), over = new T.Quaternion(), turn = new T.Euler(), home = new T.Vector3(...HOME), to = new T.Vector3(), above = new T.Vector3(), up = new T.Vector3(0, 1, 0); let slim = 1, shift = [0, 0], door = null, leans = 0;   // (door: they go in at a tank's front, or through a glass house's roof, which is turned so far; leans: how far they lean toward the viewer then)
  const hit = new T.Mesh(new T.BoxGeometry(0.42, 1.15, 0.2), new T.MeshBasicMaterial()); hit.position.y = 0.55; hit.visible = false; group.add(hit);
  return { group, hit, aim(rim, { slim: by, shift: by_ = [0, 0], front = false, over: held = [0, 0, 0], lean = 0 }, turn = 0) {   // through which mouth: how high its rim is, how narrow it is (jarReach)
    slim = by; shift = by_.map(v => v * JAR_SIZE); door = front ? turn : null; above.set(0.12 * slim + shift[0], rim * JAR_SIZE + 0.2, 0.05 * slim + shift[1]); leans = lean; if (front) above.set(...held).applyAxisAngle(up, turn);
  },
  update(clock, show) {   // show: 0..1, laid down on the table with the jar
    const c = clock ?? 0, lift = ease(0.05, 0.9, c) - ease(3.65, 4.35, c), down = ease(0.95, 1.4, c) - ease(3.2, 3.6, c);
    const at = ease(1.8, 2.1, c) + ease(2.45, 2.75, c), i = Math.min(1, Math.floor(at)), k = at - i, P = PLACES[i].map((x, j) => (x + (PLACES[i + 1][j] - x) * k) * (j === 1 ? 1 : slim));
    group.visible = show > 0;
    group.position.set(P[0] + shift[0], P[1], P[2] + shift[1]); if (door !== null) group.position.applyAxisAngle(up, door); to.copy(above).lerp(group.position, down);
    group.position.copy(home).lerp(to, lift); group.position.y += 0.5 * Math.sin(Math.PI * clamp(lift)) * (1 - down) + 2.2 * (1 - show);
    if (door === null) over.setFromEuler(turn.set(0, 0.5, P[3] * down, 'XYZ')); else over.setFromEuler(turn.set(leans, door + 0.06, P[3] * down, 'YXZ')); group.quaternion.copy(lying).slerp(over, lift);
    const shut = Math.max(...JAR_SNIPS.map(p => ease(p - 0.10, p + 0.02, c) - ease(p + 0.12, p + 0.3, c))), open = 0.17 * (0.4 + 0.6 * slim) * ease(1.1, 1.4, c) * (1 - ease(3.1, 3.4, c)) * (1 - shut);
    halves[0].rotation.z = -open; halves[1].rotation.z = open;
  } };
}
