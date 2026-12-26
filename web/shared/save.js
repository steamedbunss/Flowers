// What is kept while this tab is open: the choices, the plant and where the visitor is (saveState writes it, whatever changed). Each side adds its own.
const STATE_KEY = 'flower-garden-state';
const session = (() => { try { return window.sessionStorage; } catch (e) { return null; } })();  // none in some previews
const savedState = (() => { try { return JSON.parse(session.getItem(STATE_KEY)); } catch (e) { return null; } })();
function saveState() {
  if (!session) return;
  const all = { play, labels: labelsOn, fps: fpsOn, weather: weatherAuto ? 'auto' : weather.kind, wind: windHeld, time: timeAuto ? 'auto' : timeOfDay, clockSpeed };
  session.setItem(STATE_KEY, JSON.stringify(Object.assign(all, ...sides().map(side => side.save()))));
}
