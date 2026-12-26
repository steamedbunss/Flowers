// The Garden's card under a flower's name (flowers_py/flower_info.py): two tabs, Basic info and Care. Both lie in the same place, one of
// them unseen, so the card keeps the size of the longer one. (Flower Sim has another card there: story_card.js.)
const INFO = /*@INFO@*/{};   // {tabs: [[key, title]], rows: [[label]] of each tab, soilRow, flowers: {type: [[text] of each tab]}}
let infoTab = savedState && INFO.tabs.some(([key]) => key === savedState.tab) ? savedState.tab : INFO.tabs[0][0];
const infoCard = document.getElementById('infoCard'), infoTabs = document.getElementById('infoTabs'), infoBody = document.getElementById('infoBody');
const infoParts = INFO.tabs.map(([key, title], i) => {
  const tab = document.createElement('button'), panel = document.createElement('dl');
  tab.type = 'button'; tab.id = 'infoTab-' + key; tab.textContent = title;
  tab.setAttribute('role', 'tab'); tab.setAttribute('aria-controls', 'infoPanel-' + key);
  panel.id = 'infoPanel-' + key;
  panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-labelledby', tab.id);
  const rows = INFO.rows[i].map(label => {
    const row = panel.appendChild(document.createElement('div'));
    row.appendChild(document.createElement('dt')).textContent = label;
    return [row, row.appendChild(document.createElement('dd'))];
  });
  tab.addEventListener('click', () => {
    infoCard.classList.toggle('open', infoTab !== key || !infoCard.classList.contains('open'));   // (narrow windows: it folds)
    chooseInfoTab(key); saveState();
  });
  infoTabs.appendChild(tab); infoBody.appendChild(panel);
  return { key, tab, panel, rows };
});
function chooseInfoTab(key) {
  infoTab = key;
  for (const { key: k, tab, panel } of infoParts) {
    tab.setAttribute('aria-selected', String(k === key)); tab.tabIndex = k === key ? 0 : -1;
    panel.classList.toggle('shown', k === key);
  }
}
chooseInfoTab(infoTab);
infoTabs.addEventListener('keydown', e => {   // Left and Right go from tab to tab
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  const n = infoParts.length, i = infoParts.findIndex(part => part.key === infoTab);
  const next = infoParts[(i + (e.key === 'ArrowRight' ? 1 : n - 1)) % n];
  chooseInfoTab(next.key); next.tab.focus(); saveState();
  e.preventDefault(); e.stopPropagation();
});
cv.addEventListener('pointerdown', () => infoCard.classList.remove('open'));   // (narrow windows: out of the flower's way)

function setInfoRow([row, text], value) { row.hidden = !value; text.textContent = value; }
function showInfoSoil(type) {   // the soil it likes, and the one it's in if that's another (the Soil list)
  const soil = SOIL_INFO.soils[soilOf(type)], now = soilNow(type);
  setInfoRow(infoParts[1].rows[INFO.soilRow], `${soil.name}: ${soil.summary}` + (now !== soilOf(type) ? ` · now in ${lowerSoil(now)}` : ''));
}
function showInfo(type) {
  infoBody.scrollTop = 0;
  INFO.flowers[type].forEach((texts, i) => texts.forEach((text, k) => setInfoRow(infoParts[i].rows[k], text)));
  showInfoSoil(type);
}
