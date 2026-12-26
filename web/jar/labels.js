// The names of the Jar's plants and layers, with lines to them, as the flowers have theirs (web/garden/labels.js; web/shared/cards.js, whose
// placing they share): each just outside the glass, on the side its part is on. A click on a name, or on the plant
// itself, opens a card about it (the flowers' #partCard) and lights the plant up. Small screens have no floating
// names: there a tap on the jar opens the card, and its arrows go through the parts.
const jarLabels = document.getElementById('jarLabels'), jarArrows = document.getElementById('jarArrows');
const jarMarks = { list: null, spots: null, others: [], plants: null, open: null, from: null, hover: null, part: null, amount: 0, said: '' };   // spots: for each plant, some of its leaves to point at; from: what to give the focus back to; part, amount: what is lit up, and how much
const JAR_RIM = [0.06, 0.3, 0.6, 0.9, 1.2, 1.35, 1.5, 1.6, 1.74].map(y => y / 1.74);   // heights at which the glass's outline is looked at, against its rim's

function makeJarLabels() {
  const NS = 'http://www.w3.org/2000/svg';
  jarMarks.list = JAR_WORDS.PARTS.map(({ name }, i) => {
    const button = document.createElement('button'), glow = document.createElementNS(NS, 'path'), line = document.createElementNS(NS, 'path');
    button.type = 'button'; button.className = 'part-label'; button.textContent = name; button.setAttribute('aria-expanded', 'false'); button.setAttribute('aria-controls', 'partCard');
    button.addEventListener('click', () => jarMarks.open === i ? closeJarCard() : openJarCard(i, button));
    button.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') jarMarks.hover = i; });
    button.addEventListener('pointerleave', () => { if (jarMarks.hover === i) jarMarks.hover = null; });
    glow.setAttribute('class', 'glow'); jarArrows.append(glow, line); jarLabels.append(button);
    return { i, button, glow, line, size: null, side: 0, spot: 0, pos: null, alpha: 0 };
  });
}
const JAR_MORE_OF = { 0: 9, 3: 7, 4: 8 };   // which of JAR_PLANTS goes on where another one's place ends
function jarAnySpot(part, vessel, last, width, height) {   // in an overgrown jar the leaves above may all have dropped: then one that is there, until it drops too
  const L = jarMarks, see = s => { const p = s && vessel.spot(...s); return p && jarOnScreen(jarTurned(p), width, height); }, q = see(L.others[part]); if (q) return q;
  let best = null, at = null; for (const kind of [part, JAR_MORE_OF[part]]) { const m = vessel.plants.models[kind], by = m ? Math.max(1, Math.floor(m.n / 150)) : 1; for (let i = 0; m && i < m.n; i += by) { const p = see([kind, i]); if (p && (!at || last(p) < last(at))) { at = p; best = [kind, i]; } } }
  L.others[part] = best; return at;
}
// Some leaves of each plant to point at, [which of JAR_PLANTS, which leaf]: ones that are there from early on, brown last,
// lie open and are spread out.
function* jarSpots({ shape, models, mold, past, ground }) {   // (in steps, of plants that aren't seen yet)
  const spots = JAR_WORDS.PARTS.map(() => []), at = [];
  for (const [kind, m] of models.slice(0, 6).entries()) {
    jarUpright(m); m.pose(1); if (past.events.length) jarTumble(shape, m, kind, { chain: past.events, litter: 0 }, ground); at.push(m.at.slice()); const all = m.there.slice(); jarUpright(m); yield;
    const early = m.pose(JAR_CARE.START[kind]) > 0 ? m.there.slice().map((x, i) => x && all[i]) : null, dry = shape.SET === 1, open = dry ? 0.4 : [0.35, 0.3, 0.3, 0.5, 0.3, 0.6][kind], fig = !dry && kind === 4;
    const tall = dry && kind === 3 ? [0, 1, 2, 5].flatMap(k => models[k].clumps.map(c => [c.at[0], c.at[2], c.gap + 0.14])) : [], clear = i => tall.every(([x, z, r]) => Math.hypot(at[3][3 * i] - x, at[3][3 * i + 2] - z) > r);   // (the bowl's low stonecrop: not at a leaf that hides behind a cactus)
    for (const rule of [i => clear(i) && early && all[i] && (early[i] || (fig && at[4][3 * i + 1] > 0.95)) && m.leaflets[i].turn > 0.6 && m.shade[i] > open && (!fig || at[4][3 * i + 1] > 0.75), i => clear(i) && early && early[i], i => early && early[i], i => all[i], () => true]) {   // (the fig: up on the glass; if none is like that, any)
      if (!spots[kind].length) for (let i = 0; i < m.n; i++) if (rule(i)) spots[kind].push([kind, i]);
    }
    yield;
  }
  for (let i = 0; i < mold.n; i += 9) spots[JAR_WORDS.MOLD].push([JAR_MOLD, i]);
  const place = ([kind, i]) => kind === JAR_MOLD ? [0, 1, 2].map(k => mold.position[3 * i + k]) : [0, 1, 2].map(k => at[kind][3 * i + k]);
  return spots.map(all => {   // (of many, eight that are far from each other)
    const some = all.filter((_, k) => k % Math.ceil(all.length / 300) === 0).map(s => [s, place(s)]), out = [];
    while (some.length && out.length < 8) {
      const far = p => out.length ? Math.min(...out.map(([, q]) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]))) : 1;
      out.push(some.reduce((a, b) => far(b[1]) > far(a[1]) ? b : a));
    }
    return out.map(([s]) => s);
  });
}
const jarTurned = p => { const c = Math.cos(jar.turn), s = Math.sin(jar.turn), k = JAR_SIZE; return [k * (p[0] * c + p[2] * s), k * p[1], k * (p[2] * c - p[0] * s)]; };   // from the jar's frame, which turns and has its own lengths, to the room's
function jarOnScreen(p, width, height) {  // a point of the room, in pixels, and how far it is from the camera
  const v = jar.point3.set(...p), away = v.distanceTo(jar.room.camera.position);
  v.project(jar.room.camera);
  return [(v.x + 1) / 2 * width, (1 - v.y) / 2 * height, away];
}
const jarFacing = () => { const { x, z } = jar.room.camera.position; return Math.atan2(x, z); };   // from which side the camera looks at it: 0 from the front
const jarOwnWay = a => [Math.sin(a) * Math.cos(jar.turn) - Math.cos(a) * Math.sin(jar.turn), Math.sin(a) * Math.sin(jar.turn) + Math.cos(a) * Math.cos(jar.turn)];   // the same way in the jar's frame
function jarLayerAt(part, a) {  // the middle of the soil's, or the pebbles', side at the glass, at angle a from the front of the room
  if (JAR_SHAPE.BOX) { const S = JAR_SHAPE, [dx, dz] = jarOwnWay(a), k = Math.min(S.RX / Math.max(1e-6, Math.abs(dx)), S.RZ / Math.max(1e-6, Math.abs(dz))), x = dx * k, z = dz * k; return jarTurned([x, part === JAR_WORDS.PEBBLES ? S.LIP ? (0.09 + S.PEBBLES) / 2 : (S.FLOOR + S.PEBBLES) / 2 : (S.PEBBLES + S.soil(x, z)) / 2, z]); }
  if (JAR_SHAPE.FACES) { const S = JAR_SHAPE, [c, s] = jarOwnWay(a), at = y => { const d = S.FACES.far(c, s, y); return [d * c, y, d * s]; }, [x, , z] = at(S.MIDDLE); return jarTurned(at(part === JAR_WORDS.PEBBLES ? (S.FLOOR + S.PEBBLES) / 2 : (S.PEBBLES + S.soil(x, z)) / 2)); }
  const x = JAR_SHAPE.R * Math.sin(a), z = JAR_SHAPE.R * Math.cos(a), own = [x * Math.cos(jar.turn) - z * Math.sin(jar.turn), x * Math.sin(jar.turn) + z * Math.cos(jar.turn)];
  return [x, part === JAR_WORDS.PEBBLES ? (JAR_SHAPE.FLOOR + JAR_SHAPE.PEBBLES) / 2 : (JAR_SHAPE.PEBBLES + JAR_SHAPE.soil(...own)) / 2, z].map(v => v * JAR_SIZE);
}

function stepJarLabels(dt, width, height) {  // every frame, after the room was drawn
  const L = jarMarks, vessel = jar.room.vessel, up = play === 'jar' && jar.clock >= JAR_LONG && jar.sprout >= 1 && jar.next === null;
  if (!L.list) makeJarLabels();
  if (L.plants !== vessel.plants) { const other = !L.plants || L.plants.seed !== vessel.plants.seed; L.plants = vessel.plants; L.spots = vessel.plants.spots; L.others = []; if (other) { closeJarCard(); for (const o of L.list) { setJarText(o.button, JAR_WORDS.of(jar).PARTS[o.i].name); o.size = null; } } }   // (the bowl has other plants)
  const tight = jarTight.matches, floating = up && labelsOn && !tight;
  jarLabels.hidden = !up || tight;
  if (L.hover !== null && !floating) L.hover = null;
  if (L.open !== null && (!up || sidebar.classList.contains('open'))) closeJarCard();
  // what is lit up: the name pointed at, the open card's part, or what the "What's happening" card tells of
  const told = up ? jarTale.lit() : null, want = L.hover ?? L.open ?? told, goal = want === null ? 0 : L.hover === null && L.open === null ? 0.55 : 1;
  if (want !== null && L.part !== want && L.amount <= 0) L.part = want;
  const to = L.part === want ? goal : 0, by = dt / 0.18; L.amount = to > L.amount ? Math.min(to, L.amount + by) : Math.max(to, L.amount - by);
  if (L.amount <= 0 && want === null) L.part = null;
  if (!up) return;
  // where each part is, the nearest of its spots; the glass's outline
  const rim = []; if (JAR_SHAPE.BOX) for (const h of JAR_RIM) for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) rim.push(jarOnScreen(jarTurned([x * (JAR_SHAPE.RX + 0.03), h * (JAR_SHAPE.TOP + 0.03), z * (JAR_SHAPE.deep(h * JAR_SHAPE.TOP) + 0.03)]), width, height));
  else if (JAR_SHAPE.FACES) for (const p of JAR_SHAPE.FACES.corners) rim.push(jarOnScreen(jarTurned([1.03 * p[0], p[1], 1.03 * p[2]]), width, height));
  else for (const h of JAR_RIM) for (let k = 0; k < 24; k++) { const y = h * JAR_SHAPE.TOP, r = JAR_SHAPE.inner(y) + 0.02; rim.push(jarOnScreen([r * Math.sin(k * TAU / 24), y, r * Math.cos(k * TAU / 24)].map(v => v * JAR_SIZE), width, height)); }
  const middle = jarOnScreen([0, 0.6 * JAR_SIZE, 0], width, height)[0], half = Math.max(...rim.map(([x]) => x)) - middle, low = width > 760 ? 336 : LABEL.EDGE;
  const tips = L.list.map(o => {
    if (o.i === JAR_WORDS.SOIL || o.i === JAR_WORDS.PEBBLES || o.i === JAR_WORDS.AIRY) return null;
    if (o.i === JAR_WORDS.GNATS) { const p = vessel.gnats.spot(); return p && jarOnScreen(jarTurned(p), width, height); }
    const at = L.spots[o.i].map(([kind, i]) => vessel.spot(kind, i)).map(p => p && jarOnScreen(jarTurned(p), width, height));
    const last = q => o.i === 4 && !jarBare() ? q[1] / height : q[2];   // (the fig, behind the others: its highest)
    let best = -1;
    at.forEach((q, k) => { if (q && (best < 0 || last(q) < last(at[best]))) best = k; });
    if (best >= 0 && at[o.spot] && last(at[o.spot]) < last(at[best]) + 0.08) best = o.spot;   // (it doesn't jump between two)
    o.spot = Math.max(best, 0);
    return best < 0 ? vessel.plants.wild && o.i < 6 ? jarAnySpot(o.i, vessel, last, width, height) : null : at[best];
  });
  // Its side: the one its part is on; near the middle, and for the soil and the pebbles, the one with fewer names (and it stays there).
  const facing = jarFacing(), names = { 1: 0, [-1]: 0 }, fewer = () => names[1] < names[-1] ? 1 : -1, off = i => tips[i] ? tips[i][0] - middle : 0;
  for (const o of L.list.slice().sort((a, b) => Math.abs(off(b.i)) - Math.abs(off(a.i)))) {
    if (tips[o.i] && Math.abs(off(o.i)) > 0.3 * half) o.side = Math.sign(off(o.i));
    else if (!o.side || (!tips[o.i] && names[o.side] - names[-o.side] > 2)) o.side = fewer();
    if (o.i !== JAR_WORDS.MOLD && o.i !== JAR_WORDS.GNATS && jarPartThere(o.i)) names[o.side]++;
    if (o.i === JAR_WORDS.AIRY) tips[o.i] = jarOnScreen([0.30 * o.side * Math.cos(facing), Math.max(0.6, Math.min(1.38, JAR_SHAPE.TOP - 0.32)), 0.1 - 0.30 * o.side * Math.sin(facing)].map(v => v * JAR_SIZE), width, height);
    if (o.i === JAR_WORDS.SOIL || o.i === JAR_WORDS.PEBBLES) tips[o.i] = jarOnScreen(jarLayerAt(o.i, facing + o.side * (o.i === JAR_WORDS.SOIL ? 0.95 : 0.7)), width, height);
  }
  const out = L.list.map(o => {
    const tip = tips[o.i];
    if (!tip) return { o, there: false };
    if (!o.size && !tight) o.size = [o.button.offsetWidth, o.button.offsetHeight];   // (hidden, it has no size)
    const [w, h] = o.size || [0, 0];
    let right = tip[0], left = tip[0];
    for (const [x, y] of rim) if (Math.abs(y - tip[1]) < 40) { right = Math.max(right, x); left = Math.min(left, x); }
    const fit = x => Math.min(Math.max(x, low), width - LABEL.EDGE - w), xs = [fit(left - LABEL.GAP - w), fit(right + LABEL.GAP)];
    const wanted = floating && jarPartThere(o.i);
    return { o, there: true, side: o.side, x: xs[o.side > 0 ? 1 : 0], xAlt: xs[o.side > 0 ? 0 : 1], y: tip[1] - h / 2, natural: tip[1] - h / 2, w, h, tip, goal: wanted ? 1 : 0 };
  });
  const shown = out.filter(p => p.there && p.goal), avoid = [], floor = jarStory.hidden || tight ? height - LABEL.EDGE : jarStory.getBoundingClientRect().top;
  for (const el of [menuToggle, placeSwitch, sideTreeBox, jarPanel, jarStory]) { const r = el.getBoundingClientRect(); if (r.width && r.height) avoid.push([r.left - 4, r.top - 4, r.right + 4, r.bottom + 4]); }
  for (const side of [1, -1]) stackColumn(shown.filter(p => p.side === side), [], floor);
  const open = L.open === null ? null : out[L.open];
  let cardAt = null;
  if (open && open.there && open.goal) {
    const cw = partCard.offsetWidth, ch = partCard.offsetHeight;
    cardAt = cardPlace(open, cw, ch, shown, avoid, floor);
    clearCard(shown, open, [cardAt[0] - LABEL.SPACE, cardAt[1] - LABEL.SPACE, cardAt[0] + cw + LABEL.SPACE, cardAt[1] + ch + LABEL.SPACE], [], floor);
  }
  const glide = 1 - Math.exp(-dt * LABEL.EASE), fade = 1 - Math.exp(-dt * LABEL.FADE), hot = L.hover ?? L.open;
  for (const p of out) {
    const o = p.o; o.alpha += ((p.there ? p.goal : 0) - o.alpha) * fade;
    if (!p.there || o.alpha < 0.01) { o.pos = null; o.button.style.visibility = 'hidden'; o.line.setAttribute('d', ''); o.glow.setAttribute('d', ''); continue; }
    o.pos = o.pos ? [o.pos[0] + (p.x - o.pos[0]) * glide, o.pos[1] + (p.y - o.pos[1]) * glide] : [p.x, p.y];
    const [x, y] = o.pos, d = `M${(p.side > 0 ? x : x + p.w).toFixed(1)} ${(y + p.h / 2).toFixed(1)}L${p.tip[0].toFixed(1)} ${p.tip[1].toFixed(1)}`;
    o.button.style.cssText = `visibility:visible;opacity:${o.alpha.toFixed(3)};transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    o.button.classList.toggle('hot', o.i === hot);
    o.line.setAttribute('d', d); o.glow.setAttribute('d', d); o.line.style.opacity = (0.8 * o.alpha).toFixed(3); o.glow.style.opacity = ((o.i === hot ? 0.3 : 0.12) * o.alpha).toFixed(3);
  }
  const state = jarState();
  for (const o of L.list) o.button.classList.toggle('symptom', o.i === JAR_WORDS.MOLD || JAR_WORDS.card(o.i, state)[3]);
  if (L.open === null) return;
  sayJarCard(state);
  partCard.classList.toggle('narrow', tight);
  if (!cardAt) cardAt = jarCardAt(open && open.there ? open.tip : null, width, height);
  partCard.style.opacity = '1'; partCard.style.transform = `translate(${cardAt[0].toFixed(1)}px,${cardAt[1].toFixed(1)}px)`;
}
// Where the card goes without a floating name to stand by: on a small upright screen across the top, or right above
// the controls if its part is up there; else in the corner at the right.
function jarCardAt(tip, width, height) {
  const w = partCard.offsetWidth, h = partCard.offsetHeight;
  if (width > 760) return [width - w - 14, Math.min(tip ? Math.max(14, tip[1] - h / 2) : 14, height - h - 62)];
  const top = menuToggle.getBoundingClientRect().bottom + 10, x = (width - w) / 2;
  return [x, tip && tip[1] < top + h + 12 ? (jarStory.hidden ? jarPanel : jarStory).getBoundingClientRect().top - h - 8 : top];
}

function sayJarCard(state) {  // (its last line tells how the plant does now, so it can change while the card is open)
  const [title, text, note, bad] = JAR_WORDS.card(jarMarks.open, state), said = title + note;
  if (said === jarMarks.said) return;
  jarMarks.said = said;
  document.getElementById('partCardTitle').textContent = title;
  document.getElementById('partCardText').textContent = text;
  document.getElementById('partCardNote').textContent = note;
  partCard.classList.toggle('well', !bad);
  const order = jarTour(); partCardCount.textContent = `${order.indexOf(jarMarks.open) + 1} / ${order.length}`;
}
const jarPartThere = i => i === JAR_WORDS.MOLD ? jar.care.mold > 0.15 : i === JAR_WORDS.GNATS ? JAR_GUESTS.many(jar.guests) > 0 : i === JAR_WORDS.AIRY ? !jarBare() : true;   // (these two only now and then; an open bowl has no air of its own)
const jarTour = () => JAR_WORDS.PARTS.map((_, i) => i).filter(jarPartThere);
function openJarCard(i, from = null) {
  if (jarMarks.open !== null) closeJarCard();
  jarMarks.open = i; jarMarks.from = from; jarMarks.said = '';
  jarMarks.list[i].button.setAttribute('aria-expanded', 'true');
  sayJarCard(jarState()); partCard.hidden = false;
}
function closeJarCard(refocus = false) {
  const L = jarMarks;
  if (L.open === null) return;
  L.list[L.open].button.setAttribute('aria-expanded', 'false');
  L.open = null; partCard.hidden = true; partCard.classList.remove('well');
  if (refocus && L.from) L.from.focus({ preventScroll: true });
}
function stepJarPart(by) { const order = jarTour(), k = order.indexOf(jarMarks.open); openJarCard(order[(k + by + order.length) % order.length]); }
function hideJarLabels() { closeJarCard(); jarMarks.hover = null; jarLabels.hidden = true; for (const o of jarMarks.list || []) { o.alpha = 0; o.pos = null; } }

// The part of the jar under a click: its side (pebbles, soil) by the height on the glass; else the plant whose leaves
// are nearest to it, of those right under it the one in front; else the soil, where it can be seen.
function jarPartAt(x, y) {
  const { room, ray, point } = jar, vessel = room.vessel, near = matchMedia('(pointer:coarse)').matches ? 34 : 16;
  point.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(point, room.camera);
  const on = ray.intersectObject(vessel.hit)[0];
  if (!on) return null;
  const own = on.point.clone().divideScalar(JAR_SIZE), back = p => { const c = Math.cos(jar.turn), s = Math.sin(jar.turn); return [p.x * c - p.z * s, p.x * s + p.z * c]; };   // (into the jar's lengths, and its frame)
  if (own.y < JAR_SHAPE.PEBBLES + 0.01) return JAR_WORDS.PEBBLES;
  if (own.y < JAR_SHAPE.soil(...back(own))) return JAR_WORDS.SOIL;
  for (const p of vessel.gnats.all()) { const q = jarOnScreen(jarTurned(p), innerWidth, innerHeight); if (Math.hypot(q[0] - x, q[1] - y) < near / 2) return JAR_WORDS.GNATS; }
  let front = null, away = Infinity, side = null, far = near;
  JAR_PLANTS.forEach((_, kind) => {
    const mold = kind === JAR_MOLD, m = mold ? vessel.plants.mold : vessel.plants.models[kind], n = m ? m.n : 0, by = mold ? 5 : 1, part = JAR_PART_OF[kind];
    for (let i = 0; i < n; i += by) {
      const p = vessel.spot(kind, i);
      if (!p) continue;
      const q = jarOnScreen(jarTurned(p), innerWidth, innerHeight), d = Math.hypot(q[0] - x, q[1] - y);
      if (d < 6 && q[2] < away) { away = q[2]; front = part; }
      if (d < far) { far = d; side = part; }
    }
  });
  if (front !== null) return front;
  for (let k = 0; k < 160; k++) {
    own.addScaledVector(ray.ray.direction, 0.01);
    if (JAR_SHAPE.FLAT ? JAR_SHAPE.past(...((x, z) => [x, own.y, z])(...back(own)), -0.01) : Math.hypot(own.x, own.z) > JAR_SHAPE.R + 0.01) break;
    if (own.y < JAR_SHAPE.soil(...back(own))) return side !== null && far < near / 2 ? side : JAR_WORDS.SOIL;
  }
  return side;
}
function tapJar(x, y) {
  if (!jarMarks.list || jar.sprout < 1 || jar.next !== null) return;
  const part = jarPartAt(x, y);
  if (part === null || part === jarMarks.open) closeJarCard(); else openJarCard(part);
}
