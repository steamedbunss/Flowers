// Names around what they name, and the card about one of them: both sides show theirs in it. Same rules and numbers as render/labels.py: keep them alike.
const LABEL = { GAP: 26, SPACE: 6, EDGE: 10, TOP: 64, SWITCH: 0.12, FALLEN: 0.6, DIM: 0.35, EASE: 10, FADE: 8, CARD_GAP: 8 };
const partCard = document.getElementById('partCard');
const partCardCount = document.getElementById('partCardCount');
document.getElementById('partCardClose').addEventListener('click', () => place().card.close());
for (const [id, by] of [['partCardPrev', -1], ['partCardNext', 1]]) document.getElementById(id).addEventListener('click', () => place().card.step(by));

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
