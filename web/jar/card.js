// The Jar's "What's happening" card (web/jar/words.js says what is on it): at the bottom right, across from the
// controls; on small screens one line, which opens when tapped (upright: above the controls).
const JAR_WORDS = makeJarWords(JAR_CARE, JAR_AIR), jarTight = matchMedia('(max-width:760px),(max-height:480px)');   // tight: no room for floating names or an open card
const jarStory = document.getElementById('jarStory'), jarStoryHead = jarStory.querySelector('button');
const jarTale = new JAR_WORDS.Story();
let jarTold = null;
const jarState = () => ({ vessel: jar.vessel, now: jarNow(), hours: jar.hours, days: jar.days, day: jar.out.daylight, weather: weather.kind, air: { ...jar.air }, guests: { ...jar.guests }, pass: jar.pass && jar.pass.why, passed: jar.passed, lid: jar.ajar, care: jar.care, grown: jarGrown(), filled: jarFullness(), up: jar.sprout >= 1 && jar.next === null, seed: jar.seed, lamp: jar.lamp, switched: jar.switched,
  mists: jar.mists, trims: jar.trims, shakes: jar.shakes, levels: jar.levels, rough: jar.rough, untidy: JAR_SPIN.canTidy(jar.shaken), rooted: JAR_SPIN.rooted(jar.shaken, jar.care), trimming: jar.trimming !== null, rim: jar.rim, mine: jar.mine, auto: { blinds: jar.auto, lamp: jar.lampAuto, ac: jar.acAuto, lid: jar.lidAuto, mist: jar.mistAuto, trim: jar.trimAuto }, touch: matchMedia('(pointer:coarse)').matches });
function stepJarCard(dt) {   // every frame (dt: 0 while paused), once the jar stands on the table
  if (!jar.room || jar.clock < JAR_LONG || !jar.air) { jarStory.hidden = true; return; }
  const m = jarTale.update(dt, jarState());
  if (m === jarTold && !jarStory.hidden) return;
  jarTold = m;
  const open = jarStory.classList.contains('open'), [small, title] = jarStoryHead.children, [text, note] = jarStory.querySelectorAll('p');
  title.textContent = m.title; text.textContent = m.text; note.textContent = m.note;
  jarStory.className = m.kind + (open ? ' open' : ''); jarStory.hidden = false;
  void jarStory.offsetWidth;   // (so the fade starts again)
  jarStory.classList.add('fresh');
}
jarStoryHead.addEventListener('click', () => { jarStory.classList.toggle('open'); layoutJarStory(); });
function layoutJarStory() {   // with room it is always open, and there is nothing to press
  jarStoryHead.tabIndex = jarTight.matches ? 0 : -1;
  jarStoryHead.setAttribute('aria-expanded', String(!jarTight.matches || jarStory.classList.contains('open')));
}
jarTight.addEventListener('change', layoutJarStory);
jarTight.addEventListener('change', () => { if (play === 'jar') { hideSideGroups(); layoutSide(); } });   // (without names there is less to choose under View)
layoutJarStory();
