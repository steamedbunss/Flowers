// Flower Sim's "What's happening" card (ui/story_card.py): the story's message (web/story.js), under the flower's
// name. Narrow windows show its title in one line, which opens when tapped.
let story = null, storyShown = null;
const simStory = document.getElementById('simStory'), storyHead = document.getElementById('storyHead');
const [storySmall, storyTitle] = storyHead.children, [storyText, storyNote] = document.getElementById('storyBody').children;
storySmall.textContent = STORY.D.CARD_TITLE;
storyHead.addEventListener('click', () => { simStory.classList.toggle('open'); layoutStory(); });
function layoutStory() {   // wide: always open, and nothing to press
  const narrow = narrowView.matches;
  storyHead.tabIndex = narrow ? 0 : -1;
  storyHead.setAttribute('aria-expanded', String(!narrow || simStory.classList.contains('open')));
}
narrowView.addEventListener('change', layoutStory);
layoutStory();
function stepStory(dt, speed, stage) {   // every frame of a run (dt: 0 while paused)
  if (!story || story.sim !== sim) story = new STORY.Story(sim);
  showStory(story.update(dt, speed, stage));
}
function showStory(message) {   // null: no run yet
  if (message === storyShown) return;
  storyShown = message;
  simStory.hidden = !message;
  if (!message) { story = null; return; }
  const open = simStory.classList.contains('open');
  storyTitle.textContent = message.title; storyText.textContent = message.text; storyNote.textContent = message.note;
  simStory.className = message.kind + (open ? ' open' : '');
  void simStory.offsetWidth;   // (so the fade starts again)
  simStory.classList.add('fresh');
}
function storyPart(labels) {   // the number of the part to light up now (0: none): the first of its parts this flower has
  if (!sim || !story || change) return 0;
  for (const part of story.lit()) { const label = labels.find(l => l.part === part); if (label) return label.id; }
  return 0;
}
