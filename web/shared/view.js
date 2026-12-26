// How the page is looked at: the theme, the names of the parts, the frame rate and the View list.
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

let labelsOn = false;
function setLabelsOn(on) {
  labelsOn = on;
  sideToggle('view', 'labels', on); showViewValue();
  if (!on) SIDES.flowers.closeCard();
}
function toggleLabels() { setLabelsOn(!labelsOn); saveState(); }

// The frame rate, small at the top right: how many pictures were drawn each second, over the last half second.
const fpsBox = document.getElementById('fps'), fpsNow = { n: 0, since: 0, last: 0 };
let fpsOn = false;
function setFpsOn(on) { fpsOn = on; fpsNow.last = 0; fpsBox.textContent = ''; fpsBox.hidden = true; sideToggle('view', 'fps', on); showViewValue(); }
function toggleFps() { setFpsOn(!fpsOn); saveState(); }
function countPicture(now, besides) {   // one more was drawn, for the frame that began at now; besides: what else there is to say
  if (!fpsOn) return;
  if (now - fpsNow.last > 1000) Object.assign(fpsNow, { n: 0, since: now }); else fpsNow.n++;   // (the page was hidden, or it has just been turned on)
  fpsNow.last = now; const ms = now - fpsNow.since; if (ms < 500) return;
  fpsBox.textContent = `${Math.round(1000 * fpsNow.n / ms)} fps` + besides; fpsBox.hidden = false; fpsNow.n = 0; fpsNow.since = now;
}

function showViewValue() {   // what the closed View list says; each place has a choice of its own there
  const { view } = place(), mode = view.mode(), { b: names } = side.items['view.labels'];
  sideValue('view', mode === 'drag' ? 'Drag 360' : 'Follow cursor'); sideChosen('view', mode);
  for (const key of ['follow', 'drag']) side.items['view.' + key].b.title = view.tips[key];
  names.hidden = view.nameless(); names.title = view.tips.labels;
}

// The colour of a slider's track: green from a to b, what suits the plants.
const trackFor = (low, high, a, b) => {
  const p = v => ((v - low) / (high - low) * 100).toFixed(1) + '%';
  const rest = 'var(--track-rest)', green = 'var(--track-good)';  // (the theme's: CSS)
  return `linear-gradient(to right, ${rest} ${p(a)}, ${green} ${p(a)}, ${green} ${p(b)}, ${rest} ${p(b)})`;
};
