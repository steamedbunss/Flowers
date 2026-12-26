// The size of Flower Sim's dock. Its left, right and top edges and its two top corners are dragged like a window's, and all of it (width, height,
// words, bars, buttons) grows or shrinks as one piece about the middle of its bottom edge: garden.css makes everything from one number, --dock
// (1: the normal size). A double click on an edge: the normal size again, its auto. The flower keeps fitting above it (layoutSim).
const DOCK = { least: 0.75, most: 1.5, wide: 1180, beside: 56, tall: 200, step: 0.05, back: 160 };   // (wide, beside: garden.css; tall: about; back: ms)
const dockStacks = matchMedia('(max-width:956px)');   // its parts are in rows (garden.css), as wide as the window: no other size
const simDock = simPanel.firstChild, dockWide = () => Math.min(DOCK.wide, innerWidth - DOCK.beside);
let dockWant = simPrefs.dock || 1, dockSize = 1, dockDrag = null, dockEdge = null;
function dockLimits() {   // as large as the window has room for: not past its sides, and the flower keeps more than half (simReserve)
  const room = Math.min((innerWidth - DOCK.beside) / dockWide(), (0.45 * innerHeight - 28) / DOCK.tall);
  return [DOCK.least, clamp(room, 1, DOCK.most)];
}
function fitDock() {   // the size wanted, as far as the window allows it; in a larger window it is that size again
  const [least, most] = dockLimits(), wide = dockWide(), want = dockStacks.matches ? 1 : clamp(dockWant, least, most);
  const size = want === 1 ? 1 : 2 * Math.round(want * wide / 2) / wide;   // (whole pixels on both sides of the middle: sharp words)
  if (size !== dockSize) { dockSize = size; simPanel.style.setProperty('--dock', size); }
  if (!dockEdge) return;
  const percent = v => String(Math.round(100 * v));
  for (const [name, v] of [['min', least], ['max', most], ['now', size]]) dockEdge.setAttribute('aria-value' + name, percent(v));
  dockEdge.setAttribute('aria-valuetext', percent(size) + ' %');
}
function sizeDock(want) { dockWant = want; fitDock(); dockWant = dockSize; }
function keepDock() { if (dockWant === 1) delete simPrefs.dock; else simPrefs.dock = dockWant; saveSimPrefs(); }
function resetDock() {   // back to the normal size, quickly but not at once
  const from = dockSize, start = performance.now();
  const step = now => {
    if (dockDrag) return;
    const k = clamp((now - start) / DOCK.back);
    sizeDock(k < 1 ? from + (1 - from) * k * (2 - k) : 1);
    if (k < 1) requestAnimationFrame(step); else keepDock();
  };
  requestAnimationFrame(step);
}
// Where something in the dock is, in the window's pixels: browsers with the older kind of zoom give it in the dock's.
function inDock(el) {
  const r = el.getBoundingClientRect(), k = (simPanel.getBoundingClientRect().width - 2) / simDock.getBoundingClientRect().width;
  return !(Math.abs(k - 1) > 0.01) ? r : { left: r.left * k, right: r.right * k, top: r.top * k, bottom: r.bottom * k };
}
if ('zoom' in document.documentElement.style) for (const at of ['n', 'w', 'e', 'nw', 'ne']) {
  const edge = simPanel.appendChild(simText('div', 'dock-edge'));
  edge.dataset.at = at; edge.title = 'Drag to resize the dock; double-click for the normal size';
  edge.addEventListener('pointerdown', e => {
    if (e.button) return;
    // From the middle of the bottom edge to what was taken hold of, at the normal size: how much of that the pointer goes is the change.
    const dx = at.includes('w') ? -dockWide() / 2 : at.includes('e') ? dockWide() / 2 : 0, dy = at.includes('n') ? -simPanel.offsetHeight / dockSize : 0;
    dockDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: dockSize, dx, dy, moved: false };
    edge.setPointerCapture(e.pointerId); simPanel.classList.add('sizing');
  });
  edge.addEventListener('pointermove', e => {
    const d = dockDrag;
    if (!d || d.id !== e.pointerId) return;
    const x = d.dx && (e.clientX - d.x) / d.dx, y = d.dy && (e.clientY - d.y) / d.dy;
    if (!d.moved && !x && !y) return;
    // A corner stays with the pointer the way that is pulled more; pulled out one way and in the other, one takes from the other.
    d.moved = true; sizeDock(d.from + (x * y > 0 ? (Math.abs(x) > Math.abs(y) ? x : y) : x + y));
  });
  const end = e => {
    if (!dockDrag || dockDrag.id !== e.pointerId) return;
    if (dockDrag.moved) keepDock();
    dockDrag = null; simPanel.classList.remove('sizing');
  };
  for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture']) edge.addEventListener(kind, end);
  edge.addEventListener('dblclick', resetDock);
  if (at !== 'n') continue;
  dockEdge = edge;   // the keyboard's: arrows, Home and End, Enter for the normal size
  edge.tabIndex = 0;
  for (const [name, value] of [['role', 'separator'], ['aria-orientation', 'horizontal'], ['aria-label', 'Size of the dock']]) edge.setAttribute(name, value);
  edge.addEventListener('keydown', e => {
    const by = { ArrowUp: DOCK.step, ArrowRight: DOCK.step, ArrowDown: -DOCK.step, ArrowLeft: -DOCK.step }[e.key];
    if (by) sizeDock(Math.round((dockSize + by) * 20) / 20);
    else if (e.key === 'Home' || e.key === 'End') sizeDock(dockLimits()[e.key === 'End' ? 1 : 0]);
    else if (e.key === 'Enter') sizeDock(1);
    else return;
    keepDock(); e.preventDefault(); e.stopPropagation();
  });
}
fitDock();
