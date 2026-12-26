// What can be asked of the Jar (web/shared/places.js says what each entry is). It comes before the rest of its files, so it only
// says where to look.
SIDES.jar = {
  before() {},
  step: now => stepJar(now),   // (it is drawn there, too)
  covers: () => jar.covers,
  draw: now => jar.drawn === now,
  sharp: () => ` \u00b7 ${Math.round(100 * jar.picture.scale)} % sharp`,   // it draws fewer points where the graphics card is too slow for all (picture.js)
  save: () => ({ jar: saveJar() }),
  layout() {},
};
PLACES.jar = { title: 'Jar Garden', key: 'j', hides: ['plant', 'soil', 'light'], speeds: 'Speed of Fast and Lapse', panel: () => jarPanel, low: true,   // (its Auto is real time)
  enter: atOnce => enterJar(atOnce), leave: () => leaveJar(), ready: () => jarIsReady(), ahead: () => fetchJarTools(),
  keys: { g: null, i: null, 2: null, a: () => setAllAuto(!jarAllAuto()) }, escape: () => { if (!skipJarEntrance()) closeJarCard(true); },
  view: { mode: () => jar.free ? 'drag' : 'follow', set: mode => setJarFree(mode === 'drag'), nameless: () => jarTight.matches,
          tips: { follow: 'The view follows the cursor a little, and dragging the jar turns it (M)', drag: 'Free camera: drag to look at the jar from all sides and from above, scroll to go nearer, double-click the jar to shake its soil level (M)', labels: 'Show the names of the plants (L)' } },
  card: { close: () => closeJarCard(true), step: by => stepJarPart(by) },
  wind: () => windHeld,
  clock: { now: () => jar.cal, step() {}, hour: () => jarHourNow(), holds: () => !!jar.pass } };   // (main.js moves it on; while many days pass, the window keeps its weather)
