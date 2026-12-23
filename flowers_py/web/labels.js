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
  for (const el of [menuToggle, simToggle, sideTreeBox, flowerName, flowerDescription, simStory, flowerSearch, conditionsPanel]) {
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

// One side's labels, top to bottom: below the top and the menu (avoid), above the growth slider (floor), apart,
// each as near its part as that allows (render/labels.py stack_column). blocks: rectangles they must not
// overlap either (the open card, its label): a label in a block's way goes above it if there is room, else
// below. Returns the labels that still don't fit (they overlap a block, or are pushed off the top).
function stackColumn(labels, avoid, floor, blocks = []) {
  const column = labels.slice().sort((a, b) => a.natural - b.natural);
  for (const o of column) o.y = o.natural;
  const across = (o, r) => o.x < r[2] && o.x + o.w > r[0];
  const hit = (o, r) => across(o, r) && o.y < r[3] && o.y + o.h > r[1];
  let top = LABEL.TOP;
  for (const o of column) {
    let first = LABEL.TOP;
    for (const r of avoid) if (across(o, r) && o.y < r[3]) first = Math.max(first, r[3] + LABEL.SPACE);
    o.y = Math.max(o.y, first, top);
    for (let pass = 0; pass < blocks.length + 1; pass++) {
      const r = blocks.find(r => hit(o, r));
      if (!r) break;
      const above = r[1] - LABEL.SPACE - o.h;
      o.y = above >= Math.max(first, top) && o.natural + o.h / 2 < (r[1] + r[3]) / 2 ? above : r[3] + LABEL.SPACE;
    }
    top = o.y + o.h + LABEL.SPACE;
  }
  let low = floor - LABEL.EDGE;  // and back up from the bottom
  for (let k = column.length - 1; k >= 0; k--) {
    const o = column[k];
    o.y = Math.min(o.y, low - o.h);
    const r = blocks.find(r => hit(o, r));
    if (r) o.y = Math.min(o.y, r[1] - LABEL.SPACE - o.h);
    low = o.y - LABEL.SPACE;
  }
  return column.filter(o => o.y < LABEL.TOP - 0.5 || blocks.some(r => hit(o, r)));
}

// The open card's way cleared (render/labels.py clear_card): each side's labels stacked again around it and
// its label (which stay put); those with no room left on their side go to the other side (once).
function clearCard(out, open, card, avoid, floor) {
  const blocks = [card, [open.x, open.y, open.x + open.w, open.y + open.h]];
  const others = side => out.filter(o => o !== open && o.side === side);
  for (const o of stackColumn(others(open.side), avoid, floor, blocks)) { o.side = -open.side; o.x = o.xAlt; }
  stackColumn(others(-open.side), avoid, floor, blocks);
}

function cardPlace(o, cw, ch, others, avoid = [], floor = H) {  // render/labels.py card_place
  // Beside the label (clear of the others on its side), else under it, else above it, else beside it over the
  // bouquet (a narrow window has no room between the menu and the label): the first of these
  // that, pushed sideways out of the menu if it's in the way, fits in the window above the growth slider
  // without covering the menu or its own label. None fits (a small window): the first, on top of the menu.
  const gap = LABEL.CARD_GAP, edge = LABEL.EDGE, bottom = Math.min(H, floor);
  const fitX = x => Math.min(Math.max(x, edge), W - edge - cw);
  const fitY = y => Math.min(Math.max(y, edge), bottom - edge - ch);
  const hits = (x, y, [x0, y0, x1, y1]) => x < x1 && x + cw > x0 && y < y1 && y + ch > y0;
  const own = [o.x, o.y, o.x + o.w, o.y + o.h];
  const yBeside = fitY(o.y + o.h / 2 - ch / 2);
  const column = others.filter(p => p !== o && p.side === o.side && (p.alpha ?? p.goal) > 0.01 && p.y < yBeside + ch && p.y + p.h > yBeside).concat([o]);
  const right = Math.max(...column.map(p => p.x + p.w)), left = Math.min(...column.map(p => p.x));
  const tries = [];
  if (o.side > 0 && right + gap + cw <= W - edge) tries.push([right + gap, yBeside]);
  else if (o.side < 0 && left - gap - cw >= edge) tries.push([left - gap - cw, yBeside]);
  const xUnder = o.side > 0 ? o.x : o.x + o.w - cw;
  tries.push([xUnder, o.y + o.h + gap], [xUnder, o.y - gap - ch], [o.side > 0 ? o.x - gap - cw : o.x + o.w + gap, yBeside]);
  for (let [x, y] of tries) {
    x = fitX(x);
    if (y < edge || y + ch > bottom - edge) continue;
    for (const r of avoid) {  // out of the menu's way, to the side with more room
      if (!hits(x, y, r)) continue;
      x = fitX((r[0] + r[2]) / 2 < x + cw / 2 ? r[2] + gap : r[0] - gap - cw);
    }
    if (!avoid.some(r => hits(x, y, r)) && !hits(x, y, own)) return [x, y];
  }
  const [x, y] = tries[0];
  return [fitX(x), fitY(y)];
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

