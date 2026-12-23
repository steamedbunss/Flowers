let W, H, DPR;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR;
  gl.viewport(0, 0, cv.width, cv.height);
}
addEventListener('resize', resize); resize();

const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
let controlMode = 'follow', viewYaw = 0, viewPitch = 0, dragPointer = null, dragX = 0, dragY = 0;
addEventListener('pointermove', e => {
  const pointerX = e.clientX / W * 2 - 1, pointerY = 1 - e.clientY / H * 2;
  if (controlMode === 'follow') {
    // Over a part label or its card the flower holds still, so the label doesn't slide away.
    if (e.target.closest && e.target.closest('.part-label, #partCard')) return;
    mouse.tx = pointerX; mouse.ty = -pointerY;
  } else if (dragPointer === e.pointerId) {
    viewYaw += (e.clientX - dragX) * 0.004;
    viewPitch = clamp(viewPitch + (e.clientY - dragY) * 0.004, -1.45, 1.45);
    dragX = e.clientX; dragY = e.clientY;
  }
});
let paused = false, t = 0, last = performance.now();
addEventListener('keydown', e => {
  if (e.key === ' ' && !e.target.closest('button,input')) { paused = !paused; e.preventDefault(); }
  else if ((e.key === 'l' || e.key === 'L') && !e.target.closest('input') && !e.repeat) toggleLabels();
  else if ((e.key === 'd' || e.key === 'D') && !e.target.closest('input') && !e.repeat && !e.metaKey && !e.ctrlKey) toggleTheme();
  else if ((e.key === 'm' || e.key === 'M') && !e.target.closest('input') && !e.repeat) { setControlMode(controlMode === 'drag' ? 'follow' : 'drag'); saveState(); }
  else if ((e.key === 's' || e.key === 'S') && !e.target.closest('input') && !e.repeat) togglePlay();
  else if (play === 'sim' && !e.target.closest('input') && ['g', 'G', '2', 'w', 'W'].includes(e.key)) { /* the sim sets these */ }
  else if ((e.key === 'g' || e.key === 'G') && !e.target.closest('input') && !e.repeat) toggleGrowth();
  else if (e.key === '2' && !e.target.closest('input') && !e.repeat) toggleSpeed();
  else if ((e.key === 'w' || e.key === 'W') && !e.target.closest('input') && !e.repeat) cycleWeather();
  else if ((e.key === 'i' || e.key === 'I') && !e.target.closest('input') && !e.repeat) toggleLightList();
  else if ((e.key === 't' || e.key === 'T') && !e.target.closest('input') && !e.repeat) cycleTime();
  else if ((e.key === 'a' || e.key === 'A') && play === 'sim' && !e.target.closest('input') && !e.repeat) toggleAutoplay();
  else if (e.key === 'Escape' && labelView.open !== null) { closeCard(true); }
});

const flowerStatus = document.getElementById('flowerStatus');
const flowerName = document.getElementById('flowerName');
const flowerDescription = document.getElementById('flowerDescription');
const flowerSoil = document.getElementById('flowerSoil');
const flowerSearch = document.getElementById('flowerSearch');
const flowerSuggestions = document.getElementById('flowerSuggestions');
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
  for (const el of [conditionsPanel, document.getElementById('simPanel')]) new ResizeObserver(layoutSide).observe(el);
});
const sideShown = () => Object.entries(side.groups).filter(([, g]) => !g.box.hidden);
function sideFull(opened = side.opened) {   // the tree's height once settled with these groups open
  return 8 + sideShown().reduce((h, [k, g]) => h + 32 + (opened.includes(k) ? g.inner.scrollHeight : 0), 0);
}
function sideShow() {   // the open groups get .open (and slide open; the others shut)
  for (const [k, g] of Object.entries(side.groups)) {
    const on = side.opened.includes(k);
    g.box.classList.toggle('open', on); g.head.setAttribute('aria-expanded', String(on));
  }
}
function sideFit() {   // close the oldest open groups until the rest fit (keeping the newest)
  let closed = false;
  while (side.room !== null && side.opened.length > 1 && sideFull() > side.room) { side.opened.shift(); closed = true; }
  return closed;
}
function sideOpenGroup(key) {
  const g = side.groups[key];
  if (!g || g.box.hidden) return;
  if (innerWidth <= 760 && !sidebar.classList.contains('open')) toggleDrawer(true);
  side.opened = side.opened.filter(k => k !== key); side.opened.push(key);
  sideFit(); sideShow();
  setTimeout(() => sideScrollTo(key), 230);   // once it has opened: all of it in view, if it fits
}
function sideCloseGroup(key) { side.opened = side.opened.filter(k => k !== key); sideShow(); }
function sideToggleGroup(key) { if (side.opened.includes(key)) sideCloseGroup(key); else sideOpenGroup(key); }
function sideScrollTo(key) {
  const g = side.groups[key];
  const top = g.box.offsetTop - sideTree.offsetTop, bottom = top + g.box.offsetHeight;
  if (bottom > sideTree.scrollTop + sideTree.clientHeight) sideTree.scrollTop = Math.min(top, bottom - sideTree.clientHeight);
  else if (top < sideTree.scrollTop) sideTree.scrollTop = top;
}
function sideHide(keys) {   // Flower Sim hides the groups it sets itself, and the items that are the Garden's (its clock)
  for (const el of sideTree.querySelectorAll('[data-garden="1"]')) el.hidden = keys.length > 0;
  for (const [k, g] of Object.entries(side.groups)) g.box.hidden = keys.includes(k);
  side.opened = side.opened.filter(k => !keys.includes(k));
  sideShow();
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
function sideClicked(g, key) {
  if (g === 'plant') ({ random: chooseRandom, refresh: () => requestScene(flowerType), growth: toggleGrowth, speed: toggleSpeed })[key]();
  else if (g === 'weather') { setWeather(key); saveState(); }
  else if (g === 'time') { if (key === 'auto') toggleTimeAuto(); else if (CLOCK_DATA.speeds[key]) setClockSpeed(key); else setTimeOfDay(key); saveState(); }
  else if (g === 'soil') { chooseSoil(key); saveState(); }
  else if (g === 'light') {
    if (LIGHTS.levels.includes(key)) lightLevel = key; else if (lightsOn.has(key)) lightsOn.delete(key); else lightsOn.add(key);
    showLights(); saveState();
  }
  else if (g === 'view') { if (key === 'labels') toggleLabels(); else if (key !== controlMode) { setControlMode(key); saveState(); } }
}
function toggleLightList() { if (side.opened.includes('light') && sideTree.offsetParent) sideCloseGroup('light'); else sideOpenGroup('light'); }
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
// The tree goes down to the Conditions panel (Flower Sim: to its dock) and scrolls past that.
function layoutSide() {
  if (!sideTree.offsetParent) return;
  const below = play === 'sim' ? document.getElementById('simPanel') : conditionsPanel;
  const r = below.getBoundingClientRect(), bottom = (r.height ? r.top : innerHeight) - 12;
  const room = Math.max(80, bottom - sideTreeBox.getBoundingClientRect().top);
  sideTree.style.maxHeight = room + 'px';
  side.room = room;
  if (sideFit()) sideShow();   // shorter: the oldest open close until the rest fit
  showSideThumb(false);
}
let sideThumbTimer = null;
function showSideThumb(on = true) {   // the slider: shown while scrolling, gone 0.7 s after (then a 0.35 s fade)
  const h = sideTree.clientHeight, full = sideTree.scrollHeight;
  if (full <= h + 1) { sideThumb.classList.remove('on'); sideThumb.style.height = '0'; return; }
  const th = Math.max(24, h * h / full), top = (h - th) * sideTree.scrollTop / (full - h);
  sideThumb.style.height = th - 8 + 'px'; sideThumb.style.top = top + 4 + 'px';
  if (!on) return;
  sideThumb.classList.add('on');
  clearTimeout(sideThumbTimer);
  sideThumbTimer = setTimeout(() => sideThumb.classList.remove('on'), 700);
}
sideTree.addEventListener('scroll', () => showSideThumb());
addEventListener('resize', () => { if (innerWidth > 760 && sidebar.classList.contains('open')) toggleDrawer(false); layoutSide(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && sidebar.classList.contains('open') && !e.target.closest('input')) toggleDrawer(false); });
const flowerLoader = document.getElementById('flowerLoader');
const flowerLoaderLabel = document.getElementById('flowerLoaderLabel');
const flowerLoaderTimer = document.getElementById('flowerLoaderTimer');
const loaderAnnouncement = document.getElementById('loaderAnnouncement');
let flowerLoaderStartedAt = 0, flowerLoaderInterval = null, flowerLoaderHideTimeout = null;

function setFlowerLoaderState(status) {
  if (flowerLoaderInterval !== null) {
    clearInterval(flowerLoaderInterval);
    flowerLoaderInterval = null;
  }
  if (flowerLoaderHideTimeout !== null) {
    clearTimeout(flowerLoaderHideTimeout);
    flowerLoaderHideTimeout = null;
  }
  flowerLoader.dataset.status = status;
  flowerLoader.hidden = false;
  if (status === 'working') {
    flowerLoaderStartedAt = performance.now();
    flowerLoaderLabel.textContent = 'Fading';
    flowerLoaderTimer.textContent = '0.0s';
    loaderAnnouncement.textContent = 'Fading, in progress';
    flowerLoaderInterval = setInterval(() => {
      flowerLoaderTimer.textContent = ((performance.now() - flowerLoaderStartedAt) / 1000).toFixed(1) + 's';
    }, 100);
    return;
  }
  const elapsed = Math.max(0, performance.now() - flowerLoaderStartedAt);
  const seconds = (elapsed / 1000).toFixed(1);
  const label = status === 'done' ? 'Done in' : 'Failed after';
  flowerLoaderLabel.textContent = label;
  flowerLoaderTimer.textContent = seconds + 's';
  loaderAnnouncement.textContent = label + ' ' + seconds + ' seconds';
  flowerLoaderHideTimeout = setTimeout(() => {
    flowerLoader.hidden = true;
    loaderAnnouncement.textContent = '';
    flowerLoaderHideTimeout = null;
  }, 1800);
}

function setControlMode(mode) {   // the View group: Follow cursor or Drag 360
  controlMode = mode === 'drag' ? 'drag' : 'follow';
  sideChosen('view', controlMode); sideValue('view', controlMode === 'drag' ? 'Drag 360' : 'Follow cursor');
  cv.style.cursor = controlMode === 'drag' ? 'grab' : '';
  cv.style.touchAction = controlMode === 'follow' ? '' : 'none';
  if (controlMode === 'follow') { mouse.tx = 0; mouse.ty = 0; }
}
function chooseRandom() {
  const choices = FLOWERS.filter(flower => flower.type !== flowerType);
  chooseFlower(choices[Math.floor(Math.random() * choices.length)]);
}
let tapStart = null;   // narrow windows: a press on the plant that may be a tap (controls.js tapParts)
cv.addEventListener('pointerdown', e => {
  if (narrowView.matches) tapStart = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now() };
  else closeCard(false);  // a click on the flowers closes a label's card
  if (controlMode !== 'drag') return;
  dragPointer = e.pointerId; dragX = e.clientX; dragY = e.clientY;
  cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing';
});
function endViewDrag(e) {
  if (dragPointer !== e.pointerId) return;
  dragPointer = null;
  if (cv.hasPointerCapture(e.pointerId)) cv.releasePointerCapture(e.pointerId);
  if (controlMode === 'drag') cv.style.cursor = 'grab';
}
cv.addEventListener('pointerup', e => {
  const tap = tapStart;
  tapStart = null;
  if (tap && tap.id === e.pointerId && narrowView.matches && labelsOn && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < TAP_SLOP
      && performance.now() - tap.at < TAP_TIME) tapParts(e.clientX, e.clientY);
});
cv.addEventListener('pointerup', endViewDrag);
cv.addEventListener('pointercancel', endViewDrag);
setControlMode(savedState && savedState.mode);

// The theme (the sun/moon button right of the title, or D): dark or light. Kept between visits (localStorage),
// unlike the other settings (this tab's sessionStorage). Light: the page's panels go light (CSS
// html[data-theme="light"]), the backdrop goes pale (lightBackdrop) and the weather darkens so it shows on it
// (uInk in FS_WEATHER).
const THEME_KEY = 'flowerGarden.theme', themeToggle = document.getElementById('themeToggle');
const themeStore = (() => { try { return window.localStorage; } catch (e) { return null; } })();
const lightTheme = () => document.documentElement.dataset.theme === 'light';
function setTheme(theme) {
  const light = theme === 'light';
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  themeToggle.title = light ? 'Light page: switch to dark (D)' : 'Dark page: switch to light (D)';
  themeToggle.setAttribute('aria-label', light ? 'Switch to the dark page' : 'Switch to the light page');
  try { if (themeStore) themeStore.setItem(THEME_KEY, light ? 'light' : 'dark'); } catch (e) { /* (private windows) */ }
}
const toggleTheme = () => setTheme(lightTheme() ? 'dark' : 'light');
themeToggle.addEventListener('click', toggleTheme);
setTheme(document.documentElement.dataset.theme);

let activeIndex = Math.max(0, FLOWERS.findIndex(flower => flower.type === flowerType)), menuLocked = true;
let matchingFlowers = [], activeSuggestion = -1;

function closeFlowerSuggestions() {
  matchingFlowers = []; activeSuggestion = -1;
  flowerSuggestions.replaceChildren();
  flowerSuggestions.dataset.open = 'false';
  flowerSearch.setAttribute('aria-expanded', 'false');
  flowerSearch.removeAttribute('aria-activedescendant');
}

function setActiveSuggestion(index) {
  if (!matchingFlowers.length) return;
  activeSuggestion = (index + matchingFlowers.length) % matchingFlowers.length;
  const options = flowerSuggestions.querySelectorAll('[role="option"]');
  options.forEach((option, i) => option.setAttribute('aria-selected', String(i === activeSuggestion)));
  const active = options[activeSuggestion];
  flowerSearch.setAttribute('aria-activedescendant', active.id);
  active.scrollIntoView({ block: 'nearest' });
}

function updateFlowerSuggestions() {
  const query = flowerSearch.value.trim().toLowerCase();
  closeFlowerSuggestions();
  if (!query) return;
  matchingFlowers = FLOWERS.filter(flower => flower.title.toLowerCase().startsWith(query));
  flowerSuggestions.dataset.open = 'true';
  flowerSearch.setAttribute('aria-expanded', 'true');
  if (!matchingFlowers.length) {
    const empty = document.createElement('div');
    empty.className = 'flower-no-results'; empty.textContent = 'No matching flowers';
    flowerSuggestions.appendChild(empty);
    return;
  }
  matchingFlowers.forEach((flower, i) => {
    const option = document.createElement('button');
    option.type = 'button'; option.className = 'flower-option'; option.id = 'flower-option-' + i;
    option.setAttribute('role', 'option'); option.setAttribute('aria-selected', 'false');
    option.textContent = flower.title;
    option.addEventListener('mousedown', e => e.preventDefault());
    option.addEventListener('click', () => chooseFlower(flower));
    flowerSuggestions.appendChild(option);
  });
}

function chooseFlower(flower) {
  activeIndex = FLOWERS.indexOf(flower);
  flowerName.textContent = flower.title;
  flowerDescription.textContent = flower.description;
  flowerSoil.textContent = soilLine(flower.type);
  flowerSearch.value = '';
  closeFlowerSuggestions();
  if (flower.type !== flowerType) requestScene(flower.type);
}

flowerSearch.addEventListener('input', updateFlowerSuggestions);
flowerSearch.addEventListener('focus', updateFlowerSuggestions);
flowerSearch.addEventListener('blur', () => setTimeout(closeFlowerSuggestions, 120));
flowerSearch.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown') { e.preventDefault(); setActiveSuggestion(activeSuggestion + 1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveSuggestion(activeSuggestion < 0 ? matchingFlowers.length - 1 : activeSuggestion - 1); }
  else if (e.key === 'Enter' && matchingFlowers.length) {
    e.preventDefault(); chooseFlower(matchingFlowers[activeSuggestion < 0 ? 0 : activeSuggestion]);
  } else if (e.key === 'Escape') closeFlowerSuggestions();
});

function setMenuLocked(locked) {
  menuLocked = locked;
  flowerSearch.disabled = locked;
  sideEnabled('plant', 'refresh', !locked);
  sideEnabled('plant', 'random', !locked);
  if (locked) closeFlowerSuggestions();
}

function syncMenuToFlower() {
  const index = FLOWERS.findIndex(flower => flower.type === flowerType);
  if (index >= 0) activeIndex = index;
  flowerName.textContent = FLOWERS[activeIndex].title;
  flowerDescription.textContent = FLOWERS[activeIndex].description;
  flowerSoil.textContent = soilLine(FLOWERS[activeIndex].type);
  flowerSearch.value = '';
}
syncMenuToFlower();

