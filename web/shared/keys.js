// The keyboard. What a key does in every place is here; a place's own keys, and those that do nothing there, are on its list (place().keys).
let paused = false;
const KEYS = {
  l: () => toggleLabels(), w: () => cycleWeather(), t: () => cycleTime(),
  f: e => { if (!e.metaKey && !e.ctrlKey) toggleFps(); }, d: e => { if (!e.metaKey && !e.ctrlKey) toggleTheme(); },
  m: () => { const { view } = place(); view.set(view.mode() === 'drag' ? 'follow' : 'drag'); },
};
addEventListener('keydown', e => {
  if (e.key === ' ' && !e.target.closest('button,input')) { paused = !paused; e.preventDefault(); return; }
  if (e.key === 'Escape') { place().escape(); return; }
  const k = (e.key || '').toLowerCase(), own = place().keys, to = Object.keys(PLACES).find(p => PLACES[p].key === k);
  const act = Object.hasOwn(own, k) ? own[k] : to ? () => setPlay(play === to ? FIRST_PLACE : to) : KEYS[k];
  if (act && !e.target.closest('input') && !e.repeat) act(e);
});
