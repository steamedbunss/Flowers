// The loading screen. On the way to another place (setPlay) nothing is seen but the menu and a flower made of characters that turns,
// until that place says that it is ready(). What it left is gone at once, and what gets ready behind it needn't look good meanwhile.
// The flower and the bar beside the word are strips of still pictures that page.css moves along: that goes on evenly even while
// the page itself is busy, as it is when the Jar is built.
const loadingFlower = document.getElementById('loadingFlower'), LOADING_LEAST = 400;   // milliseconds it stays at least, or it would only flicker
let loadingSince = null;   // since when it has been there; null: it isn't
const isLoading = () => loadingSince !== null;
function showLoading() {
  if (isLoading()) return;
  if (!loadingFlower.textContent) loadingFlower.textContent = Array.from({ length: 48 }, (_, i) => flowerOfCharacters(2 * Math.PI * i / 48)).join('\n');   // (once around; page.css: steps(48))
  loadingSince = performance.now(); document.body.classList.add('loading');
}
function stepLoading() {   // every frame: gone as soon as the place is ready
  if (!isLoading() || performance.now() - loadingSince < LOADING_LEAST || !place().ready()) return;
  loadingSince = null; document.body.classList.remove('loading');
  getOthersReady();
}
// A flower with five petals, turned by a: 34 characters wide and 15 lines high, darker characters for what is nearer.
function flowerOfCharacters(a) {
  const W = 34, H = 15, lines = Array.from({ length: H }, () => Array(W).fill(' ')), near = Array.from({ length: H }, () => Array(W).fill(-9));
  const put = (x, y, z, c) => {
    const across = x * Math.cos(a) + z * Math.sin(a), back = z * Math.cos(a) - x * Math.sin(a), up = y * 0.94 - back * 0.34, d = back * 0.94 + y * 0.34;   // (seen a little from above)
    const i = Math.round(W / 2 + across * 14.5), j = Math.round(5.2 - up * 7.2);
    if (i < 0 || i >= W || j < 0 || j >= H || d <= near[j][i]) return;
    near[j][i] = d; lines[j][i] = c || '.:-=+*#%@'[clamp(Math.round(4.2 + d * 4.4), 0, 8)];
  };
  for (let q = 0; q < 6.283; q += 0.04) for (let s = 0.2; s <= 1; s += 0.05) { const r = s * (0.3 + 0.7 * Math.abs(Math.cos(2.5 * q)) ** 0.6); put(r * Math.cos(q), 0.55 * s * s - 0.12, r * Math.sin(q)); }
  for (let q = 0; q < 6.283; q += 0.3) for (let s = 0; s < 0.2; s += 0.05) put(s * Math.cos(q), 0.12, s * Math.sin(q), '@');
  for (let y = -0.2; y > -1.35; y -= 0.05) put(0, y, 0, '|');
  for (let s = 0; s < 0.5; s += 0.03) { put(s, -0.95 + s * 0.5, 0, '/'); put(-s, -0.8 + s * 0.5, 0, '\\'); }
  return lines.map(line => line.join('')).join('\n');
}
// While the visitor is in one place and it is quiet there, the others get ready what they can (ahead), so that there is less to wait for later.
let othersTimer = 0;
function getOthersReady() {
  clearTimeout(othersTimer);
  othersTimer = setTimeout(() => {
    const quiet = !isLoading() && !document.hidden && place().ready();
    const later = quiet ? Object.keys(PLACES).filter(k => k !== play && PLACES[k].ahead && !PLACES[k].ahead()) : [play];
    if (later.length) getOthersReady();   // (not now: tried again)
  }, 1500);
}
if (document.body.classList.contains('loading')) showLoading();   // the page opened in another place than the Garden (web/template.html)
