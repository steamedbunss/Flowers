// The places. The Garden and Flower Sim share their flowers, so they are one side of the page (web/garden/); the Jar is the other
// (web/jar/). Neither side uses the other's code, and what is shared (web/shared/) uses neither's: each side has a list of what can be
// asked of it (web/garden/place.js, web/jar/place.js), and nothing else is. flowers_py/checks/check_apart.py looks after that.
//
// SIDES, what goes on wherever the visitor is:
//   before(now, dt)       every frame, before the time goes on (dt: seconds, also while paused)
//   step(now, dt, hours)  every frame, after that (hours: by how much the clock went on)
//   covers()              whether it is seen, and nothing of the sides before it
//   draw(now, dt)         draws it, if step hasn't; true: there is a new picture. sharp(): what the frame rate says besides
//   save()                what it keeps (saveState); layout(): the window or the place has changed
//   flowers, besides: settings (the lists of the menu that are only theirs), showClock, closeCard
// PLACES, what depends on where the visitor is:
//   title, key            its name, and the key that leads there
//   enter(atOnce), leave(to)
//   ready()               whether it can be shown: until then the loading screen is (web/shared/loading.js)
//   ahead()               in a quiet moment elsewhere: gets ready what it can (false: not now)
//   hides                 the lists of the menu that have no use there; speeds: what the clock's speeds are called
//   panel()               what the menu goes down to; low: on a low window it needs the whole height, so the menu folds away
//   keys, escape()        its own keys (null: does nothing there)
//   view                  the View list: mode(), set(mode), tips, nameless(): whether there is no room for names
//   card                  the card about a part: close(), step(by)
//   wind()                the wind held by hand, or null
//   clock                 now(): the clock that counts there; step(dt); hour(): of its light; holds(): the weather waits; still: it stands
const SIDES = {}, PLACES = {}, FIRST_PLACE = 'garden';
const sides = () => Object.values(SIDES), place = () => PLACES[play];
const placeSwitch = document.getElementById('placeSwitch');
function setPlay(p, atOnce = false) {  // to the Garden, Flower Sim or the Jar (atOnce: the page came back to it)
  if (p === play) return;
  const from = play;
  play = p; showLoading();   // (what is left is gone at once)
  for (const k of Object.keys(PLACES)) document.body.classList.toggle(k, k === p);
  headerTitle.textContent = document.title = place().title;
  for (const b of placeSwitch.children) b.setAttribute('aria-pressed', String(b.dataset.place === p));
  PLACES[from].leave(p); place().enter(atOnce);
  hideSideGroups();
  layoutSides(); layoutSide();
  saveState(); linkPlace();
}
const layoutSides = () => { for (const side of sides()) side.layout(); };
placeSwitch.addEventListener('click', e => { const b = e.target.closest('button'); if (b) setPlay(b.dataset.place); });
// The address says where the page is (#sim, #jar; nothing in the Garden), so a link can lead straight there.
const linkedPlace = () => { const p = location.hash.slice(1).toLowerCase(); return Object.hasOwn(PLACES, p) ? p : null; };
const openedPlace = () => linkedPlace() || (savedState && Object.hasOwn(PLACES, savedState.play) ? savedState.play : FIRST_PLACE);   // where the page starts
function linkPlace() {
  if ((linkedPlace() || FIRST_PLACE) === play) return;
  try { history.replaceState(null, '', play === FIRST_PLACE ? location.pathname + location.search : '#' + play); } catch (e) { /* (a page that may not change its address) */ }
}
addEventListener('hashchange', () => setPlay(linkedPlace() || FIRST_PLACE));
