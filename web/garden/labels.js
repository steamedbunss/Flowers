// --- Part labels: the names of the flower's parts, with arrows (render/labels.py) ---
// geometry/labels.py gives each label a few anchors (points of the bouquet with their
// motion seeds); every frame they move and turn like the shader moves them, the arrow
// points at the one nearest the viewer, and the label sits just outside the bouquet's
// outline on that side. Same rules and numbers as render/labels.py: keep them alike.
const labelButtons = document.getElementById('labelButtons');
const labelArrows = document.getElementById('labelArrows');
const partHint = document.getElementById('partHint');
const flowerInfoBox = document.getElementById('flowerInfo');
const labelView = { layer: null, labels: [], buttons: [], arrows: [], glows: [], chosen: [], pos: [], alpha: [], sizes: [], open: null, hover: null };
// The part lit up in the flower while its label is hovered or its card is open (ui/window.py _step_highlight):
// its number (geometry/helpers.py PART_IDS) and how far (0..1, fading in HIGHLIGHT_FADE s).
const highlight = { part: 0, amount: 0 }, HIGHLIGHT_FADE = 0.15;
function stepHighlight(target, dt) {
  if (target && target !== highlight.part && highlight.amount <= 0) highlight.part = target;
  const goal = target && target === highlight.part ? 1 : 0, step = dt / HIGHLIGHT_FADE;
  highlight.amount = goal > highlight.amount ? Math.min(goal, highlight.amount + step) : Math.max(goal, highlight.amount - step);
  if (highlight.amount <= 0 && !target) highlight.part = 0;
}

function labelData(data) {  // what a bouquet layer keeps for its labels: anchors, outline samples, root time
  const sample = (values, count) => {  // xyz of up to `count` points spread evenly through a packed buffer
    const n = values.length / 11, k = Math.min(n, count), out = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { const j = Math.floor((i + 0.5) * n / k) * 11; out.set(values.subarray(j, j + 3), i * 3); }
    return out;
  };
  let rootsTime = 0;
  for (let j = 6; j < data.roots.length; j += 11) rootsTime = Math.max(rootsTime, data.roots[j]);
  // The opening pieces' pivots and axes, for the uniforms (web_entry.py pieces).
  const piv = new Float32Array(3 * OPEN.maxPieces), ax = new Float32Array(3 * OPEN.maxPieces);
  (data.pieces || []).forEach((row, i) => { piv.set(row.slice(0, 3), 3 * i); ax.set(row.slice(3, 6), 3 * i); });
  return { labels: data.labels || [], outline: sample(data.pts, 900), rootOutline: sample(data.roots, 300), rootsTime,
           growth: data.growth || null, pieces: { piv, ax } };
}
function setLabelScene(layer) {
  closeCard(false);
  const L = labelView;
  L.layer = layer; L.labels = layer.labels || [];
  labelButtons.replaceChildren(); labelArrows.replaceChildren();
  L.hover = null;
  L.buttons = L.labels.map((label, i) => {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'part-label'; button.textContent = label.title;
    button.setAttribute('aria-expanded', 'false'); button.setAttribute('aria-controls', 'partCard');
    button.addEventListener('click', () => labelView.open === i ? closeCard(false) : openCard(i));
    // Hovered (or focused with the keyboard): its part lights up in the flower.
    const enter = () => { labelView.hover = i; }, leave = () => { if (labelView.hover === i) labelView.hover = null; };
    button.addEventListener('pointerenter', enter); button.addEventListener('pointerleave', leave);
    button.addEventListener('focus', () => { if (button.matches(':focus-visible')) enter(); });  // keyboard focus, not a click's
    button.addEventListener('blur', leave);
    labelButtons.appendChild(button);
    return button;
  });
  const path = cls => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    if (cls) el.setAttribute('class', cls);
    labelArrows.appendChild(el);
    return el;
  };
  L.glows = L.labels.map(() => path('glow'));   // the lines' soft glow, under the lines
  L.arrows = L.labels.map(() => path(''));
  L.sizes = L.buttons.map(b => [b.offsetWidth, b.offsetHeight]);
  L.chosen = L.labels.map(() => 0); L.pos = L.labels.map(() => null); L.alpha = L.labels.map(() => 0);
  L.symptoms = null; symptomKey = '';
  updateSymptomLabels();
}

// A stressed plant's labels say what it shows (geometry/symptoms.py symptom_card): "Leaf" becomes "Yellowing leaf".
function symptomCard(part) {
  const cards = COND.cards[part];
  if (!cards) return null;
  let best = null;
  for (const name of COND.stresses) {
    const v = conditions.stress[name];
    if (cards[name] && v >= COND.shows && (!best || v > best[0])) best = [v, name];
  }
  if (!best) return null;
  const n = conditions.needs, flower = FLOWERS.find(f => f.type === n.type);
  const note = `${flower ? flower.title : n.type}: happiest at ${n.water[0].toFixed(0)}\u2013${n.water[1].toFixed(0)} % water, ${n.temp[0].toFixed(0)}\u2013${n.temp[1].toFixed(0)} \u00b0C and ${n.feed[0].toFixed(0)}\u2013${n.feed[1].toFixed(0)} food.`;
  // The roots are only at risk until the harm is real (geometry/symptoms.py harm_is_real).
  const real = sim ? (sim.harmed[best[1]] ?? 0) >= COND.harmed : best[0] >= COND.harmsAt;
  const [title, text] = part === 'roots' && COND.risks[best[1]] && !real ? COND.risks[best[1]] : cards[best[1]];
  return [title, text, note];
}
const cardOf = i => labelView.symptoms && labelView.symptoms[i] || [labelView.labels[i].title, labelView.labels[i].text, labelView.labels[i].note];
let symptomKey = '';
function updateSymptomLabels() {  // only when what they say changes
  const L = labelView;
  if (!L.buttons || !L.labels.length) return;
  const cards = L.labels.map(label => symptomCard(label.part));
  const key = cards.map(c => c ? c[0] + c[2] : '').join('|');
  if (key === symptomKey && L.symptoms && L.symptoms.length === cards.length) return;
  symptomKey = key; L.symptoms = cards;
  L.buttons.forEach((button, i) => { button.textContent = cardOf(i)[0]; button.classList.toggle('symptom', !!cards[i]); });
  L.sizes = L.buttons.map(b => [b.offsetWidth, b.offsetHeight]);
  if (L.open !== null) showCard(L.open);
}
function showCard(i) {
  const [title, text, note] = cardOf(i);
  document.getElementById('partCardTitle').textContent = title;
  document.getElementById('partCardText').textContent = text;
  document.getElementById('partCardNote').textContent = note || '';
}

function openCard(i) {
  const L = labelView, label = L.labels[i];
  if (L.open !== null && L.buttons[L.open]) L.buttons[L.open].setAttribute('aria-expanded', 'false');
  L.open = i;
  L.buttons[i].setAttribute('aria-expanded', 'true');
  showCard(i);
  partCard.hidden = false;
}
function closeCard(refocus) {
  const L = labelView;
  if (L.open === null) return;
  const button = L.buttons[L.open];
  if (button) { button.setAttribute('aria-expanded', 'false'); if (refocus) button.focus(); }
  L.open = null;
  partCard.hidden = true;
}

// The tour (narrow windows; the bubble's arrows): the parts shown now, top to bottom on screen.
function tourOrder() {
  const placed = labelView.placed || [];
  return placed.map((o, i) => [o, i]).filter(([o]) => o.goal > 0.01)
    .sort(([a], [b]) => a.tip[1] - b.tip[1] || a.tip[0] - b.tip[0]).map(([, i]) => i);
}
function stepCard(by) {  // by: +1 the next part, -1 the one before (around the ends)
  const order = tourOrder();
  if (!order.length) return;
  const k = order.indexOf(labelView.open);
  openCard(order[k < 0 ? (by > 0 ? 0 : order.length - 1) : (k + by + order.length) % order.length]);
}
partHint.addEventListener('click', () => { stepCard(1); document.getElementById('partCardNext').focus({ preventScroll: true }); });
// A tap on the plant (narrow windows): the part nearest the tap (any of its anchors, within TAP_REACH px) lights
// up with its card; a tap elsewhere closes it. A press that moves or lasts is a drag or a hold, not a tap.
const TAP_REACH = 40, TAP_SLOP = 10, TAP_TIME = 600;
function tapParts(x, y) {
  const placed = labelView.placed || [];
  let best = null, bestD = TAP_REACH;
  placed.forEach((o, i) => {
    if (o.goal <= 0.01) return;
    for (const [px, py] of o.points) { const d = Math.hypot(px - x, py - y); if (d < bestD) { bestD = d; best = i; } }
  });
  if (best === null) closeCard(false); else openCard(best);
}
// Where the bubble goes: across the top under the flower's name, or, if its part is there, at the bottom
// above the growth slider and the conditions.
function narrowCardAt(o, cw, ch) {
  const x = (W - cw) / 2, top = flowerInfoBox.getBoundingClientRect().bottom + 10;
  if (!o || o.tip[1] > top + ch + 14 || o.tip[1] < top - 10) return [x, top];
  let bottom = growthBarTop();
  const panel = conditionsPanel.getBoundingClientRect();
  if (panel.height > 0) bottom = Math.min(bottom, panel.top - 4);
  return [x, Math.min(H, bottom) - ch - 10];
}
function flowAt(x, y, z, t) {  // render/motion.py flow
  return [Math.sin(y * 1.9 + t * 0.55) + 0.6 * Math.sin(z * 3.1 + x * 1.3 + t * 0.37),
          Math.sin(x * 2.2 + t * 0.47 + 1.7) + 0.6 * Math.sin(z * 2.7 - t * 0.41 + y * 0.9),
          Math.sin(x * 2.9 + y * 1.1 + t * 0.43) + 0.6 * Math.sin(y * 2.5 - t * 0.52)];
}
function openAnchor(a, grown) {  // render/motion.py open_up: an anchor on a bud or leaf still opening
  if (a.length < 11 || !isFinite(grown)) return a;
  let ax = a[8], ay = a[9], az = a[10];
  const kind = Math.hypot(ax, ay, az);
  if (kind < 0.5) return a;
  ax /= kind; ay /= kind; az /= kind;
  const head = kind < 1.5, px = a[5], py = a[6], pz = a[7];
  const o = Math.min(Math.max((grown - a[4]) / (head ? OPEN.headOpen : OPEN.leafOpen), 0), 1);
  const dx = a[0] - px, dy = a[1] - py, dz = a[2] - pz, h = dx * ax + dy * ay + dz * az;
  const rx = dx - h * ax, ry = dy - h * ay, rz = dz - h * az;
  let s, along, across;
  if (head) {
    s = OPEN.budSize + (1 - OPEN.budSize) * smooth01(0, 0.6, o);
    const u = smooth01(0.3, 1, o);
    along = h + (1 - u) * OPEN.budLift * Math.hypot(rx, ry, rz); across = OPEN.budClosed + (1 - OPEN.budClosed) * u;
  } else {
    s = OPEN.leafSize + (1 - OPEN.leafSize) * smooth01(0, 1, o);
    along = h; across = OPEN.leafFold + (1 - OPEN.leafFold) * smooth01(0.2, 1, o);
  }
  return [px + s * (ax * along + rx * across), py + s * (ay * along + ry * across), pz + s * (az * along + rz * across), a[3]];
}
function droopAnchor(p, a) {  // render/motion.py droop: an anchor (p, opened) of a wilting plant (a: its pivot and axis)
  const [wet, dry, cold, hot, hungry, overfed, wind] = COND.stresses.map(k => conditions.stress[k]);
  const w = Math.max(dry, 0.8 * hot, 0.5 * wet, 0.6 * cold, vital[0], 0.4 * hungry, 0.6 * overfed, 0.7 * wind);
  if (w <= 0) return p;
  const add = (u, v) => [u[0] + v[0], u[1] + v[1], u[2] + v[2]], sc = (u, k) => [u[0] * k, u[1] * k, u[2] * k];
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const turn = (d, k, ang) => { const c = Math.cos(ang), s = Math.sin(ang); return add(add(sc(d, c), sc(cross(k, d), s)), sc(k, dot(k, d) * (1 - c))); };
  const slump = q => {
    const h = Math.max(q[1] - WEATHER.ground, 0) / WEATHER.side, ox = q[0] - COND.stems[0], oz = q[2] - COND.stems[1], r = Math.hypot(ox, oz);
    const dx = r > 1e-4 ? ox / r : 0, dz = r > 1e-4 ? oz / r : 0, k = w * h * h, l = wind * h * h;
    return [k * dx * COND.droopOut + l * COND.leanSide, -k * COND.droopDown - l * COND.leanDown, k * dz * COND.droopOut];
  };
  const kind = a.length >= 11 ? Math.hypot(a[8], a[9], a[10]) : 0;
  if (kind < 0.5) return [...add(p, slump(p)), ...p.slice(3)];
  const ax = sc([a[8], a[9], a[10]], 1 / kind), piv = [a[5], a[6], a[7]];
  let d = [p[0] - piv[0], p[1] - piv[1], p[2] - piv[2]];
  const h = dot(d, ax), r = add(d, sc(ax, -h)), rl = Math.hypot(...r);
  if (kind > 1.5 && dry > 0 && rl > 1e-4) {   // too dry: the leaf rolls up
    const k = cross(sc(r, 1 / rl), ax), kn = Math.hypot(...k);
    d = turn(d, sc(k, 1 / kn), dry * COND.curl * rl);
  } else if (kind < 1.5 && cold > 0) {        // too cold: the flower closes toward a bud
    const u = 1 - COND.shut * cold;
    d = add(sc(ax, h + (1 - u) * OPEN.budLift * rl), sc(r, OPEN.budClosed + (1 - OPEN.budClosed) * u));
  }
  let k = [-ax[2], 0, ax[0]];   // cross(axis, up)
  const kl = Math.hypot(...k);
  k = kl > 0.1 ? sc(k, 1 / kl) : [1, 0, 0];
  d = turn(d, k, -w * (kind < 1.5 ? COND.droopHead : COND.droopLeaf));
  return [...add(add(piv, slump(piv)), d), ...p.slice(3)];
}
const stakedNow = () => !!(sim && sim.staked);
function movedAnchor(a, t) {  // render/motion.py displace (the roots sway like the rest; the wind leans it)
  let x = a[0], y = a[1], z = a[2];
  if (stakedNow()) return [x, y, z];   // a staked plant stands still
  const s = a[3];
  let f = flowAt(x, y, z, t); x += 0.045 * f[0]; y += 0.045 * f[1]; z += 0.045 * f[2];
  f = flowAt(x * 3.7 + 4, y * 3.7 + 4, z * 3.7 + 4, t * 1.9); x += 0.012 * f[0]; y += 0.012 * f[1]; z += 0.012 * f[2];
  const g = gustAt(a[0], a[1], a[2], weather.gust, t);  // and the weather's wind
  return [x + 0.0035 * Math.sin(t * 2.3 + s * 90) + g[0], y + 0.0035 * Math.cos(t * 2.9 + s * 70) + g[1],
          z + 0.0035 * Math.sin(t * 1.7 + s * 50) + g[2]];
}
function turnRows(yaw, pitch) {  // R = Rx(pitch) Ry(yaw) (render/fit.py turn)
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch);
  return [[cy, 0, sy], [sx * sy, cx, -sx * cy], [-cx * sy, sx, cx * cy]];
}
function turned(R, x, y, z) {
  return [R[0][0] * x + R[0][1] * y + R[0][2] * z, R[1][0] * x + R[1][1] * y + R[1][2] * z, R[2][0] * x + R[2][1] * y + R[2][2] * z];
}
function toScreen(q, f, shift, D) {
  const w = D - q[2];
  return [(q[0] * f / (W / H) / w + 1) * 0.5 * W, (1 - (q[1] + shift) * f / w) * 0.5 * H];
}
function menuRects() {  // where the menu is: labels keep clear of it
  const rects = [];
  for (const el of [menuToggle, placeSwitch, sideTreeBox, flowerName, flowerDescription, simStory, infoCard, flowerSearch, conditionsPanel]) {
    const r = el.getBoundingClientRect();
    if (r.width && r.height) rects.push([r.left - 4, r.top - 4, r.right + 4, r.bottom + 4]);
  }
  return rects;
}

function layoutLabels(layer, t, dt, f, shift, D, show, rootsShown, grown) {  // render/labels.py LabelLayout.update
  const L = labelView, R = turnRows(viewYaw, viewPitch);
  const drop = vital[3] || 0, opened = drop >= 1 ? Infinity : grown;   // (dying back, its flowers don't close again)
  const ox = [], oy = [];
  const addOutline = values => {
    for (let k = 0; k < values.length; k += 3) {
      const s = toScreen(turned(R, values[k], values[k + 1], values[k + 2]), f, shift, D);
      ox.push(s[0]); oy.push(s[1]);
    }
  };
  addOutline(layer.outline);
  if (rootsShown) addOutline(layer.rootOutline);
  const sorted = ox.slice().sort((a, b) => a - b);
  const middle = sorted.length ? sorted[sorted.length >> 1] : W / 2;
  const [cx, cz] = frame && frame.center ? frame.center : [0, 0];
  const out = L.labels.map((label, i) => {
    const [w, h] = L.sizes[i];
    const moved = label.anchors.map(a => label.still ? a.slice(0, 3) : movedAnchor(label.roots ? openAnchor(a, opened) : droopAnchor(openAnchor(a, opened), a), t));  // the soil stays put
    const q = moved.map(p => turned(R, p[0], p[1], p[2]));
    // While the plant grows, only anchors already grown count (the 5th value: when each grows).
    let ready = label.anchors.map(a => (a[4] || 0) <= grown);
    if (!ready.some(r => r)) ready = ready.map(() => true);  // not shown yet: placed as if grown
    let best = ready.indexOf(true);
    for (let k = 0; k < q.length; k++) if (ready[k] && q[k][2] > q[best][2]) best = k;
    let current = Math.min(L.chosen[i], q.length - 1);
    if (!ready[current] || q[best][2] > q[current][2] + LABEL.SWITCH) current = best;
    L.chosen[i] = current;
    const tip = toScreen(q[current], f, shift, D);
    const axisZ = turned(R, cx, moved[current][1], cz)[2];
    const facing = smooth01(-0.35, 0.05, q[current][2] - axisZ);
    const side = tip[0] >= middle ? 1 : -1;
    const band = Math.max(h, 18);
    let reach = tip[0];
    for (let k = 0; k < ox.length; k++) {
      if (Math.abs(oy[k] - tip[1]) < band) reach = side > 0 ? Math.max(reach, ox[k]) : Math.min(reach, ox[k]);
    }
    let other = tip[0];  // (the other side's reach: where it goes if the open card leaves it no room on its own)
    for (let k = 0; k < ox.length; k++) {
      if (Math.abs(oy[k] - tip[1]) < band) other = side > 0 ? Math.min(other, ox[k]) : Math.max(other, ox[k]);
    }
    const fitX = x => Math.min(Math.max(x, LABEL.EDGE), W - LABEL.EDGE - w);
    const x = fitX(side > 0 ? reach + LABEL.GAP : reach - LABEL.GAP - w);
    const xAlt = fitX(side > 0 ? other - LABEL.GAP - w : other + LABEL.GAP);
    const wanted = show && (rootsShown || !label.roots) && (label.roots || grown >= (label.born || 0))
      && !(drop > LABEL.FALLEN && (label.part === 'petal' || label.part === 'floret'));   // its petals have dropped
    const points = narrowView.matches ? q.filter((_, k) => ready[k]).map(p => toScreen(p, f, shift, D)) : [];  // (tapParts)
    return { x, xAlt, y: tip[1] - h / 2, w, h, tip, side, points, goal: wanted ? LABEL.DIM + (1 - LABEL.DIM) * facing : 0 };
  });
  const avoid = menuRects(), floor = Math.min(H, growthBarTop());
  for (const o of out) o.natural = o.y;
  for (const side of [1, -1]) stackColumn(out.filter(o => o.side === side), avoid, floor);
  // The open card: placed from this layout (so it never chases labels moving out of its way), then the other
  // labels move out of its way (render/labels.py clear_card).
  L.cardAt = null;
  const open = L.open !== null ? out[L.open] : null;
  if (open && open.goal > 0.01 && !partCard.hidden && !narrowView.matches) {
    const cw = partCard.offsetWidth, ch = partCard.offsetHeight;
    const [x, y] = cardPlace(open, cw, ch, out, avoid, floor);
    L.cardAt = [x, y];
    clearCard(out, open, [x - LABEL.SPACE, y - LABEL.SPACE, x + cw + LABEL.SPACE, y + ch + LABEL.SPACE], avoid, floor);
  }
  const glide = 1 - Math.exp(-dt * LABEL.EASE), fade = 1 - Math.exp(-dt * LABEL.FADE);
  out.forEach((o, i) => {
    if (L.pos[i] === null || L.alpha[i] < 0.02) L.pos[i] = [o.x, o.y];
    else L.pos[i] = [L.pos[i][0] + (o.x - L.pos[i][0]) * glide, L.pos[i][1] + (o.y - L.pos[i][1]) * glide];
    L.alpha[i] += (o.goal - L.alpha[i]) * fade;
    [o.x, o.y] = L.pos[i];
    o.alpha = L.alpha[i];
    o.start = [o.side > 0 ? o.x : o.x + o.w, o.y + o.h / 2];
  });
  return out;
}
function updateLabels(now, dt, f, shift, D) {
  const L = labelView;
  if (!change && cur && L.layer !== cur) setLabelScene(cur);
  const layer = L.layer;
  const show = !!layer && L.labels.length > 0 && labelsOn && !change && layer === cur;
  const hot = !show ? null : L.hover !== null ? L.hover : L.open;
  // (no label pointed at: the part the What's happening card tells of)
  stepHighlight(hot !== null && L.labels[hot] ? L.labels[hot].id : layer && layer === cur ? storyPart(L.labels) : 0, dt);
  if (!layer || !L.labels.length) return;
  if (!show && L.alpha.every(a => a < 0.01)) {  // nothing to draw: skip the work
    if (L.open !== null) closeCard(false);
    for (const b of L.buttons) b.style.visibility = 'hidden';
    for (const a of L.arrows) a.setAttribute('d', '');
    for (const g of L.glows) g.setAttribute('d', '');
    return;
  }
  if (!show && L.open !== null) closeCard(false);  // the card goes with its label
  const rootsShown = layer.growClock !== null && (layer.rootClock ?? layer.growClock) >= layer.rootsTime;
  const grown = !layer.whole ? Infinity : layer.growClock === null ? -1 : layer.growClock;
  const placed = layoutLabels(layer, t, dt, f, shift, D, show, rootsShown, grown);
  L.placed = placed;
  const narrow = narrowView.matches;
  partCard.classList.toggle('narrow', narrow);
  const hint = narrow && show && L.open === null && !sidebar.classList.contains('open') && placed.some(o => o.goal > 0.01);
  partHint.hidden = !hint;
  if (hint) partHint.style.transform = `translate(${((W - partHint.offsetWidth) / 2).toFixed(1)}px,${(flowerInfoBox.getBoundingClientRect().bottom + 10).toFixed(1)}px)`;
  placed.forEach((o, i) => {
    const button = L.buttons[i], line = L.arrows[i], glow = L.glows[i], a = o.alpha;
    // (narrow windows: no floating labels; the parts are tapped)
    if (a < 0.01 || narrow) { button.style.visibility = 'hidden'; line.setAttribute('d', ''); glow.setAttribute('d', ''); return; }
    button.style.visibility = 'visible';
    button.style.opacity = a.toFixed(3);
    button.style.pointerEvents = a > 0.15 ? 'auto' : 'none';
    button.style.transform = `translate(${o.x.toFixed(1)}px,${o.y.toFixed(1)}px)`;
    button.classList.toggle('hot', i === hot);
    const [sx, sy] = o.start, [tx, ty] = o.tip;
    const d = Math.hypot(tx - sx, ty - sy) > 4 ? `M${sx.toFixed(1)} ${sy.toFixed(1)}L${tx.toFixed(1)} ${ty.toFixed(1)}` : '';
    line.setAttribute('d', d); glow.setAttribute('d', d);
    line.style.opacity = (0.85 * a).toFixed(3);
    glow.style.opacity = ((i === hot ? 0.25 : 0.14) * a).toFixed(3);
  });
  if (L.open !== null) {
    const o = placed[L.open];
    if (!show || !o || o.alpha < 0.01) { closeCard(false); return; }
    if (narrow && sidebar.classList.contains('open')) { closeCard(false); return; }
    const [x, y] = narrow ? narrowCardAt(o, partCard.offsetWidth, partCard.offsetHeight)
      : L.cardAt || cardPlace(o, partCard.offsetWidth, partCard.offsetHeight, placed, menuRects(), growthBarTop());
    if (narrow) {
      const order = tourOrder(), k = order.indexOf(L.open), count = k < 0 ? '' : `${k + 1} / ${order.length}`;
      if (partCardCount.textContent !== count) partCardCount.textContent = count;
    }
    partCard.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    partCard.style.opacity = Math.min(1, o.alpha / LABEL.DIM).toFixed(3);
  }
}
