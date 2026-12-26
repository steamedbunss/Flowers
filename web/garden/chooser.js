// Choosing a flower: the search, its name and lines at the top right, and the loader beside it.
const flowerStatus = document.getElementById('flowerStatus');
const flowerName = document.getElementById('flowerName');
const flowerDescription = document.getElementById('flowerDescription');
const flowerSoil = document.getElementById('flowerSoil');
const flowerSearch = document.getElementById('flowerSearch');
const flowerSuggestions = document.getElementById('flowerSuggestions');
const flowerLoader = document.getElementById('flowerLoader');
const flowerLoaderLabel = document.getElementById('flowerLoaderLabel');
const flowerLoaderTimer = document.getElementById('flowerLoaderTimer');
const loaderAnnouncement = document.getElementById('loaderAnnouncement');
let flowerLoaderStartedAt = 0, flowerLoaderInterval = null, flowerLoaderHideTimeout = null;

function setFlowerLoaderState(status) {
  if (flowerLoaderInterval !== null) {
    clearInterval(flowerLoaderInterval);
    flowerLoaderInterval = null;
  }
  if (flowerLoaderHideTimeout !== null) {
    clearTimeout(flowerLoaderHideTimeout);
    flowerLoaderHideTimeout = null;
  }
  flowerLoader.dataset.status = status;
  flowerLoader.hidden = false;
  if (status === 'working') {
    flowerLoaderStartedAt = performance.now();
    flowerLoaderLabel.textContent = 'Fading';
    flowerLoaderTimer.textContent = '0.0s';
    loaderAnnouncement.textContent = 'Fading, in progress';
    flowerLoaderInterval = setInterval(() => {
      flowerLoaderTimer.textContent = ((performance.now() - flowerLoaderStartedAt) / 1000).toFixed(1) + 's';
    }, 100);
    return;
  }
  if (status === 'done' && isLoading()) { flowerLoader.hidden = true; loaderAnnouncement.textContent = ''; return; }   // (the loading screen has said it)
  const elapsed = Math.max(0, performance.now() - flowerLoaderStartedAt);
  const seconds = (elapsed / 1000).toFixed(1);
  const label = status === 'done' ? 'Done in' : 'Failed after';
  flowerLoaderLabel.textContent = label;
  flowerLoaderTimer.textContent = seconds + 's';
  loaderAnnouncement.textContent = label + ' ' + seconds + ' seconds';
  flowerLoaderHideTimeout = setTimeout(() => {
    flowerLoader.hidden = true;
    loaderAnnouncement.textContent = '';
    flowerLoaderHideTimeout = null;
  }, 1800);
}
function chooseRandom() {
  const choices = FLOWERS.filter(flower => flower.type !== flowerType);
  chooseFlower(choices[Math.floor(Math.random() * choices.length)]);
}

let activeIndex = Math.max(0, FLOWERS.findIndex(flower => flower.type === flowerType)), menuLocked = true;
let matchingFlowers = [], activeSuggestion = -1;

function closeFlowerSuggestions() {
  matchingFlowers = []; activeSuggestion = -1;
  flowerSuggestions.replaceChildren();
  flowerSuggestions.dataset.open = 'false';
  flowerSearch.setAttribute('aria-expanded', 'false');
  flowerSearch.removeAttribute('aria-activedescendant');
}

function setActiveSuggestion(index) {
  if (!matchingFlowers.length) return;
  activeSuggestion = (index + matchingFlowers.length) % matchingFlowers.length;
  const options = flowerSuggestions.querySelectorAll('[role="option"]');
  options.forEach((option, i) => option.setAttribute('aria-selected', String(i === activeSuggestion)));
  const active = options[activeSuggestion];
  flowerSearch.setAttribute('aria-activedescendant', active.id);
  active.scrollIntoView({ block: 'nearest' });
}

function updateFlowerSuggestions() {
  const query = flowerSearch.value.trim().toLowerCase();
  closeFlowerSuggestions();
  if (!query) return;
  matchingFlowers = FLOWERS.filter(flower => flower.title.toLowerCase().startsWith(query));
  flowerSuggestions.dataset.open = 'true';
  flowerSearch.setAttribute('aria-expanded', 'true');
  if (!matchingFlowers.length) {
    const empty = document.createElement('div');
    empty.className = 'flower-no-results'; empty.textContent = 'No matching flowers';
    flowerSuggestions.appendChild(empty);
    return;
  }
  matchingFlowers.forEach((flower, i) => {
    const option = document.createElement('button');
    option.type = 'button'; option.className = 'flower-option'; option.id = 'flower-option-' + i;
    option.setAttribute('role', 'option'); option.setAttribute('aria-selected', 'false');
    option.textContent = flower.title;
    option.addEventListener('mousedown', e => e.preventDefault());
    option.addEventListener('click', () => chooseFlower(flower));
    flowerSuggestions.appendChild(option);
  });
}

function showSoilText(type) { flowerSoil.textContent = soilLine(type); showInfoSoil(type); }
function showFlowerText(flower) {   // all that is said of it at the top right
  flowerName.textContent = flower.title; flowerDescription.textContent = flower.description;
  showInfo(flower.type); showSoilText(flower.type);
}
function chooseFlower(flower) {
  activeIndex = FLOWERS.indexOf(flower);
  showFlowerText(flower);
  flowerSearch.value = '';
  closeFlowerSuggestions();
  if (flower.type !== flowerType) requestScene(flower.type);
}

flowerSearch.addEventListener('input', updateFlowerSuggestions);
flowerSearch.addEventListener('focus', updateFlowerSuggestions);
flowerSearch.addEventListener('blur', () => setTimeout(closeFlowerSuggestions, 120));
flowerSearch.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown') { e.preventDefault(); setActiveSuggestion(activeSuggestion + 1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveSuggestion(activeSuggestion < 0 ? matchingFlowers.length - 1 : activeSuggestion - 1); }
  else if (e.key === 'Enter' && matchingFlowers.length) {
    e.preventDefault(); chooseFlower(matchingFlowers[activeSuggestion < 0 ? 0 : activeSuggestion]);
  } else if (e.key === 'Escape') closeFlowerSuggestions();
});

function setMenuLocked(locked) {
  menuLocked = locked;
  flowerSearch.disabled = locked;
  sideEnabled('plant', 'refresh', !locked);
  sideEnabled('plant', 'random', !locked);
  if (locked) closeFlowerSuggestions();
}

function syncMenuToFlower() {
  const index = FLOWERS.findIndex(flower => flower.type === flowerType);
  if (index >= 0) activeIndex = index;
  showFlowerText(FLOWERS[activeIndex]);
  flowerSearch.value = '';
}
syncMenuToFlower();
