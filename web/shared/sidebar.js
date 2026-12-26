// The sidebar (ui/side_tree.py, ui/sidebar.py): a group per setting; its items on a line under it, the chosen
// one lit, toggles On/Off; a closed group says what it is set to. Several groups open at once, down to the
// Conditions panel: when the next won't fit, the one opened longest ago closes. Only Plant starts open.
// They slide open and shut (CSS above). Narrow windows fold it behind the Menu button. When one group alone
// doesn't fit, the tree scrolls with no scroll bar showing: a faint slider while it moves.
const SIDEBAR = /*@SIDEBAR@*/{"groups": [], "icons": {}, "tips": {}};
const sidebar = document.getElementById('sidebar'), sideTree = document.getElementById('sideTree');
const sideThumb = document.getElementById('sideThumb'), sideTreeBox = document.getElementById('sideTreeBox');
const menuToggle = document.getElementById('menuToggle'), headerTitle = document.querySelector('#sideTop strong');
const side = { opened: ['plant'], room: null, groups: {}, items: {} };   // opened: the oldest first
function sideIcon(name, cls) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), path = document.createElementNS(svg.namespaceURI, 'path');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); path.setAttribute('d', SIDEBAR.icons[name] || '');
  if (cls) svg.classList.add(cls);
  svg.append(path); return svg;
}
function sideSpan(cls, text) { const s = document.createElement('span'); s.className = cls; s.textContent = text || ''; return s; }
for (const g of SIDEBAR.groups) {
  const box = document.createElement('div'), head = document.createElement('button'), list = document.createElement('div');
  box.className = 'st-group'; head.type = 'button'; head.className = 'st-head';
  head.setAttribute('aria-expanded', 'false'); head.setAttribute('aria-controls', 'st-' + g.key);
  const value = sideSpan('st-value');
  head.append(sideIcon(g.icon), sideSpan('st-title', g.title), value, sideIcon('chevron', 'st-chev'));
  head.addEventListener('click', () => sideToggleGroup(g.key));
  list.className = 'st-items'; list.id = 'st-' + g.key; list.setAttribute('role', 'group'); list.setAttribute('aria-label', g.title);
  const inner = document.createElement('div'), rows = document.createElement('div');
  inner.className = 'st-inner'; rows.className = 'st-list'; inner.append(rows); list.append(inner);
  for (const it of g.items) {
    if (it.kind === 'head') { const h = sideSpan('st-sub', it.title); h.dataset.garden = it.garden ? '1' : ''; rows.append(h); continue; }
    const b = document.createElement('button'), tag = sideSpan('st-tag');
    b.type = 'button'; b.className = 'st-item'; b.dataset.kind = it.kind; b.dataset.garden = it.garden ? '1' : ''; b.dataset.set = it.set || g.key;
    b.append(sideIcon(it.icon), sideSpan('st-title', it.title), tag);
    const tip = SIDEBAR.tips[g.key + '.' + it.key]; if (tip) b.title = tip;
    if (it.kind === 'choice') b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => sideClicked(g.key, it.key));
    side.items[g.key + '.' + it.key] = { b, tag };
    rows.append(b);
  }
  box.append(head, list); sideTree.append(box);
  side.groups[g.key] = { box, head, value, inner };
  box.classList.toggle('open', side.opened.includes(g.key)); head.setAttribute('aria-expanded', String(side.opened.includes(g.key)));
}
requestAnimationFrame(() => {   // once the page is all there: the tree's height, and again whenever what is under it changes
  layoutSide();
  for (const p of Object.values(PLACES)) new ResizeObserver(layoutSide).observe(p.panel());
});
const sideShown = () => Object.entries(side.groups).filter(([, g]) => !g.box.hidden);
function sideFull(opened = side.opened) {   // the tree's height once settled with these groups open
  const head = sideTree.classList.contains('tight') ? 28 : 32;   // (page.css)
  return 8 + sideShown().reduce((h, [k, g]) => h + head + (opened.includes(k) ? g.inner.scrollHeight : 0), 0);
}
function sideShow() {   // the open groups get .open (and slide open; the others shut)
  for (const [k, g] of Object.entries(side.groups)) {
    const on = side.opened.includes(k);
    g.box.classList.toggle('open', on); g.head.setAttribute('aria-expanded', String(on));
  }
}
function sideFit() {   // close the oldest open groups until the rest fit (keeping the newest). If that one alone is still too tall, its rows draw together
  let closed = false; sideTree.classList.remove('tight');
  while (side.room !== null && side.opened.length > 1 && sideFull() > side.room) { side.opened.shift(); closed = true; }
  if (side.room !== null && sideFull() > side.room) sideTree.classList.add('tight');
  return closed;
}
function sideOpenGroup(key) {
  const g = side.groups[key];
  if (!g || g.box.hidden) return;
  if (drawerView() && !sidebar.classList.contains('open')) toggleDrawer(true);
  side.opened = side.opened.filter(k => k !== key); side.opened.push(key);
  sideFit(); sideShow();
  setTimeout(() => { sideScrollTo(key); showSideThumb(false); }, 230);   // once it has opened: all of it in view, if it fits
}
function sideCloseGroup(key) { side.opened = side.opened.filter(k => k !== key); sideFit(); sideShow(); }
function sideToggleGroup(key) { if (side.opened.includes(key)) sideCloseGroup(key); else sideOpenGroup(key); }
function sideScrollTo(key) {
  const g = side.groups[key];
  const top = g.box.offsetTop - sideTree.offsetTop, bottom = top + g.box.offsetHeight;
  if (bottom > sideTree.scrollTop + sideTree.clientHeight) sideTree.scrollTop = Math.min(top, bottom - sideTree.clientHeight);
  else if (top < sideTree.scrollTop) sideTree.scrollTop = top;
}
function hideSideGroups() {   // those that have no use here
  const { hides: keys, clock, speeds = 'Speed' } = place();
  for (const el of sideTree.querySelectorAll('[data-garden="1"]')) el.hidden = !!clock.still;
  for (const el of sideTree.querySelectorAll('#st-time .st-sub[data-garden="1"]')) el.textContent = speeds;
  for (const [k, g] of Object.entries(side.groups)) g.box.hidden = keys.includes(k);
  side.opened = side.opened.filter(k => !keys.includes(k));
  sideShow(); showViewValue();
}
const sideValue = (g, text) => { side.groups[g].value.textContent = text; };
function sideChosen(set, key) {   // set: the group, or a list of its own in it (ui/sidebar.py)
  for (const [k, it] of Object.entries(side.items)) {
    if (it.b.dataset.set !== set || it.b.dataset.kind !== 'choice') continue;
    const on = k.slice(k.indexOf('.') + 1) === key;
    it.b.classList.toggle('chosen', on); it.b.setAttribute('aria-pressed', String(on));
  }
}
function sideToggle(g, key, on) {
  const it = side.items[g + '.' + key];
  it.b.classList.toggle('on', on); it.b.setAttribute('aria-pressed', String(on)); it.tag.textContent = on ? 'On' : 'Off';
}
const sideTag = (g, key, text) => { side.items[g + '.' + key].tag.textContent = text; };
const sideEnabled = (g, key, on) => { side.items[g + '.' + key].b.disabled = !on; };
const SIDE_SETS = {   // what a click in a list does; the lists that are only the flowers': SIDES.flowers.settings
  weather: key => { setWeather(key); saveState(); },
  time: key => { if (key === 'auto') toggleTimeAuto(); else if (CLOCK_DATA.speeds[key]) setClockSpeed(key); else setTimeOfDay(key); saveState(); },
  view: key => { if (key === 'labels') toggleLabels(); else if (key === 'fps') toggleFps(); else place().view.set(key); },
};
const sideClicked = (g, key) => (SIDE_SETS[g] || SIDES.flowers.settings[g])(key);
// (page.css; and jar.css: where a place needs the whole height of a low window, too)
const lowPlace = () => !!place().low && innerHeight <= 480, drawerView = () => innerWidth <= 760 || lowPlace();
function toggleDrawer(open = !sidebar.classList.contains('open')) {   // narrow windows: the settings over the view
  sidebar.classList.toggle('open', open);
  menuToggle.textContent = open ? 'Close' : 'Menu'; menuToggle.title = open ? 'Hide the settings' : 'Show the settings';
  menuToggle.setAttribute('aria-expanded', String(open));
  layoutSide();
}
menuToggle.addEventListener('click', () => toggleDrawer());
sideTree.addEventListener('keydown', e => {   // Up and Down go through the rows shown
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  const rows = [...sideTree.querySelectorAll('button')].filter(b => b.offsetParent && !b.disabled &&
    (b.classList.contains('st-head') || b.closest('.st-group').classList.contains('open')));
  const i = rows.indexOf(document.activeElement);
  rows[(i + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length].focus();
  e.preventDefault(); e.stopPropagation();
});
// The tree goes down to the place's panel (the Garden's: Conditions; Flower Sim's: its dock) and scrolls past that.
function layoutSide() {
  if (!sideTree.offsetParent) return;
  const r = place().panel().getBoundingClientRect(), bottom = (r.height && !lowPlace() ? r.top : innerHeight) - 12;
  const room = Math.max(80, bottom - sideTreeBox.getBoundingClientRect().top);
  sideTree.style.maxHeight = room + 'px';
  side.room = room;
  if (sideFit()) sideShow();   // shorter: the oldest open close until the rest fit
  showSideThumb(false);
}
let sideThumbTimer = null;
function showSideThumb(on = true) {   // the slider: shown while scrolling, gone 0.7 s after (then a 0.35 s fade)
  const h = sideTree.clientHeight, full = sideTree.scrollHeight; sideTree.classList.toggle('more', sideTree.scrollTop + h < full - 2);   // (more below: its last row fades out)
  if (full <= h + 1) { sideThumb.classList.remove('on'); sideThumb.style.height = '0'; return; }
  const th = Math.max(24, h * h / full), top = (h - th) * sideTree.scrollTop / (full - h);
  sideThumb.style.height = th - 8 + 'px'; sideThumb.style.top = top + 4 + 'px';
  if (!on) return;
  sideThumb.classList.add('on');
  clearTimeout(sideThumbTimer);
  sideThumbTimer = setTimeout(() => sideThumb.classList.remove('on'), 700);
}
sideTree.addEventListener('scroll', () => showSideThumb());
addEventListener('resize', () => { layoutSides(); if (!drawerView() && sidebar.classList.contains('open')) toggleDrawer(false); layoutSide(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && sidebar.classList.contains('open') && !e.target.closest('input')) toggleDrawer(false); });
