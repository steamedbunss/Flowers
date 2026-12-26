// --- Changing bouquets: sand in the wind (render/wind.py) --------------------
// The old bouquet blows away to the right as soon as a new one is asked for;
// the new one blows in from the left once it is built (and the old one has
// been leaving for WIND.arriveAfter seconds). Same as the desktop app. The sand is for choosing another flower: where nobody
// sees it (on the way to another place, or while the Jar is there) the new one takes the old one's place at once, and
// the first one is simply there.
class WindClock {  // WindChange in render/wind.py (grow: the new plant grows in place once the old one has gone)
  constructor(leaving = true, grow = false) { this.leave = leaving ? 0 : null; this.arrive = null; this.isReady = false; this.grow = grow; this.still = false; }
  settle() { this.leave = null; this.still = true; }   // no sand
  ready() { this.isReady = true; }
  step(dt) {
    if (this.leave !== null) {
      let speed = 1;
      if (!this.isReady && this.leave > 1.3) speed = Math.min(1, Math.max(0.02, (WIND.hold - this.leave) / 0.8));
      this.leave += dt * speed;
      if (this.leave >= WIND.duration) this.leave = null;
    }
    if (this.isReady && this.arrive === null && (this.leave === null || (!this.grow && this.leave >= WIND.arriveAfter))) this.arrive = 0;
    else if (this.arrive !== null) this.arrive += dt;
    return [this.leave, this.arrive, this.arrive !== null && this.arrive >= (this.grow || this.still ? 0 : WIND.duration) && this.leave === null];
  }
}
const MAX_STEP = 0.05;  // seconds: a stalled frame doesn't make the sand jump
// The change-over (old bouquet away, new one in) is a timeline, not physics, so it keeps to the clock down to
// 4 frames a second: with MAX_STEP a slow device took 15-30 s over its 2.8 s (each frame gave it 0.05 s at
// most). Hidden, nobody sees a jump, so it doesn't wait for frames at all (ui/window.py CHANGE_MAX_STEP).
const CHANGE_MAX_STEP = 0.25;
// A bouquet on screen: {buffers, phase (0 steady, 1 leaving, 2 arriving), tau, growClock, whole}; growClock is
// the seconds it has been growing (null: not yet; it runs with the animation, so it stops while paused);
// whole: the whole plant grows (geometry/growth.py), otherwise only its roots, after it has blown in. life, rootClock:
// its life in the Garden and the roots' own clock in it (life.js lifeOf, showLife).
let cur = null, inc = null;
let change = null;            // {clock, last, result, flowerType, seed} while changing
let uploadJob = null, requestId = 0, pythonReady = false, codeErrorShown = false, windError = null;

addEventListener('pagehide', () => { if (cur && !change) saveState(); });   // (the clock and the plant's life move on by themselves)

// Whether there is a bouquet to be seen (PLACES), or there won't be one.
const flowersReady = () => !change && (!!cur || flowerLoader.dataset.status === 'error');

function dropIncoming() {
  if (inc) { deleteScene(inc.buffers); inc = null; }
  if (uploadJob) { deleteScene(uploadJob.buffers); uploadJob = null; }
}

function arriveDone() {
  if (inc) { if (cur) deleteScene(cur.buffers); cur = inc; inc = null; }
  if (cur) { cur.phase = 0; cur.tau = 0; }
}

// Whether a new plant grows in place or blows in whole: Growth is the Garden's choice; Flower Sim always grows
// its plants from the seed (ui/window.py _grows_in).
const growsIn = () => growthOn || play === 'sim';
function wholeInGarden() {  // back in the Garden with Growth off: no plant grows there, on screen or on its way
  if (growsIn()) return;
  if (cur) cur.whole = false;
  if (!change || change.result === 'error' || change.clock.arrive !== null) return;
  change.clock.grow = false;   // (it blows in after all)
  if (inc) { inc.whole = false; inc.phase = 2; inc.tau = 0; }
}
function startWind() {
  const now = performance.now();
  if (change && change.result === null && change.clock.arrive === null) {
    // Still blowing away (an earlier request was replaced): keep going and
    // wait for the new bouquet instead of the earlier one.
    dropIncoming();
    change.clock.isReady = false;
    change.clock.grow = growsIn();   // (it may be Flower Sim's plant now)
    return;
  }
  if (change) arriveDone();  // something was blowing in: let it settle at once
  if (cur) { cur.phase = 1; cur.tau = 0; }
  change = { clock: new WindClock(!!cur, growsIn()), last: now, result: null };
  if (!cur) change.clock.settle();
}

function finish(state) {
  setMenuLocked(false);
  if (flowerLoader.dataset.status !== state) setFlowerLoaderState(state);
  if (state === 'done') console.log(`[app] showing ${FLOWERS[activeIndex].title} (seed ${seed})`);
  saveState();
}

function stepChange(now) {
  if (!change) return;
  const dt = Math.min(Math.max((now - change.last) / 1000, 0), document.hidden ? Infinity : CHANGE_MAX_STEP);
  change.last = now;
  const clock = change.clock;
  if (isLoading() || !flowersHere(play)) clock.settle();
  const [leave, arrive, finished] = clock.step(dt);
  if (leave !== null) { if (cur) cur.tau = leave; }
  else if (clock.isReady && change.result === 'done' && inc && cur) { deleteScene(cur.buffers); cur = null; }
  const arriving = inc || cur;
  if (arrive !== null && arriving) {
    if (clock.grow) { if (arriving.growClock === null) arriving.growClock = 0; }  // the new plant grows in place
    else arriving.tau = arrive;
  }
  if (!finished) return;
  const done = change;
  change = null;
  arriveDone();
  if (cur && cur.growClock === null) cur.growClock = 0;  // its roots grow now (a growing or returning bouquet keeps its own)
  if (done.result === 'done') {
    flowerType = done.flowerType; seed = done.seed;
    draggableAgain();   // (Growth turned on while it blew in whole)
    resoil();           // (the Soil list changed while it came in)
    prebuildSoil();
    if (codeErrorShown) { syncMenuToFlower(); codeErrorShown = false; }
    if (windError) showCodeError(windError);
  }
  finish(done.result);
}

function showPyFail(why) {  // Python itself never started (offline, or the download was blocked): say so, offer a retry
  const box = document.getElementById('pyFail');
  box.querySelector('.why').textContent = why ? 'Details: ' + why : '';
  box.hidden = false;
  box.querySelector('button').focus();
}

function showCodeError(message) {  // the Python code failed to load: say what broke
  flowerDescription.textContent = 'Error: ' + message;
  codeErrorShown = true;
}

function sceneFailed(message) {
  console.error('Flower scene generation failed:', message);
  syncMenuToFlower();  // back to the flower on screen
  setFlowerLoaderState('error');
  dropIncoming();
  if (!cur) { change = null; finish('error'); return; }
  cur.phase = 2; cur.tau = 0;  // the bouquet that was blowing away blows back in
  const clock = new WindClock(false); clock.ready();
  change = { clock, last: performance.now(), result: 'error' };
}

function startSceneUpload(data) {
  const buffers = {}, items = [];
  for (const key of ['pts', 'hair', 'roots']) {
    const values = data[key];
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, values.byteLength, gl.DYNAMIC_DRAW);
    buffers[key] = { b, n: values.length / 11 };
    items.push({ b, values, offset: 0 });
  }
  uploadJob = { buffers, items, index: 0, flowerType: data.flowerType, seed: data.seed, labels: labelData(data),
                soil: data.soil, soilLabels: data.soilLabels || {}, earth: data.earth, earthKind: data.earthKind || data.soil };
}

// The upload goes in UPLOAD_CHUNK pieces, as many a frame as fit in UPLOAD_MS of it (at least one), so a fast
// machine takes the bouquet in a few frames and a slow one keeps its frame rate (it was a fixed 2 MB a frame:
// 7-22 frames, 100-370 ms; a whole bouquet in one frame stalled it ~95 ms; 4 ms: 3-11 frames, 40-190 ms, measured
// 2026-12-15 on a fast machine, no more dropped frames than before).
const UPLOAD_CHUNK = 1 << 20, UPLOAD_MS = 4;
function pumpSceneUpload(now) {
  if (!uploadJob) return;
  const start = performance.now();
  let first = true;
  while (uploadJob.index < uploadJob.items.length && (first || performance.now() - start < (isLoading() ? 3 * UPLOAD_MS : UPLOAD_MS))) {
    first = false;
    const item = uploadJob.items[uploadJob.index];
    const count = Math.min(item.values.length - item.offset, UPLOAD_CHUNK / Float32Array.BYTES_PER_ELEMENT);
    if (count > 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, item.b);
      gl.bufferSubData(gl.ARRAY_BUFFER, item.offset * Float32Array.BYTES_PER_ELEMENT, item.values.subarray(item.offset, item.offset + count));
      item.offset += count;
    }
    if (item.offset === item.values.length) uploadJob.index++;
  }
  if (uploadJob.index < uploadJob.items.length) return;
  const job = uploadJob;
  uploadJob = null;
  if (!change) { deleteScene(job.buffers); return; }
  // It waits beyond the left edge (or, growing, unseen in place) until its time comes.
  const grow = change.clock.grow;
  inc = Object.assign({ buffers: job.buffers, phase: grow ? 0 : 2, tau: 0, growClock: null, whole: grow, soil: job.soil,
                        flowerType: job.flowerType, seed: job.seed, soilLabels: job.soilLabels, life: null, rootClock: null }, job.labels);
  Object.assign(change, { flowerType: job.flowerType, seed: job.seed, result: 'done', last: now });
  change.clock.ready();
  if (job.earth) soilPictures.set(job.earthKind, job.earth);
  dressSoil(inc);
  showSoil(inc.soil);  // the soil changes to the new flower's while it comes in
}

// --- Python in a Web Worker ----------------------------------------------------
let sceneWorker = null;
function createSceneWorker() {
  // Opened as a file, Chrome only runs classic workers from a Blob; served
  // pages (and previews that can't load scripts into classic workers) get a
  // module worker.
  const asModule = location.protocol !== 'file:';
  const source = 'const PYODIDE_URL = ' + JSON.stringify(PYODIDE_URL) + ', MODULE_WORKER = ' + asModule + ';\n' +
                 document.getElementById('pythonWorker').textContent;
  const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  const worker = new Worker(url, asModule ? { type: 'module' } : undefined);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return worker;
}

function applyInfo(data) {
  recentScenes.clear(); early = null;   // (the flower code may have changed)
  if (!pythonReady) {
    pythonReady = true;
    if (!data.loadFailed) console.log(`[app] Flower Garden ${VERSION}: Python ready after ${(performance.now() / 1000).toFixed(1)} s`);
    if (flowerLoader.dataset.status === 'working') flowerLoaderLabel.textContent = 'Fading';
  }
  if (data.loadFailed) { console.error('Python:', data.error); showPyFail(data.loadFailed); return; }
  if (data.error) { console.error('Python code:', data.error); showCodeError(data.error); return; }
  if (data.info.error) { console.error('Python code:', data.info.error); showCodeError(data.info.error); return; }

  if (data.info.flowers.length) {  // catalog.py may have changed
    const shown = FLOWERS[activeIndex] ? FLOWERS[activeIndex].type : flowerType;
    FLOWERS = data.info.flowers;
    activeIndex = Math.max(0, FLOWERS.findIndex(flower => flower.type === shown));
    if (!codeErrorShown) showFlowerText(FLOWERS[activeIndex]);
  }
  try {
    useWind(data.info.wind);
    if (windError) { windError = null; syncMenuToFlower(); codeErrorShown = false; }
  } catch (error) {  // the old wind keeps blowing; the message stays until the GLSL works again
    windError = 'Wind shader: ' + String(error.message).trim();
    console.error(windError);
    showCodeError(windError);
  }
}

// What the loader says until Python is ready: how much of it has come down so far (the worker counts it), then
// that it's starting. The first visit downloads ~16 MB; after that the browser has it and this flashes by.
let pythonLoadingText = 'Loading Python';
function showPythonProgress(data) {
  pythonLoadingText = data.stage === 'starting' ? 'Starting Python'
    : `Downloading Python · ${(data.loaded / 1048576).toFixed(1)} MB`;
  if (data.stage === 'starting') console.log(`[app] Python downloaded after ${(performance.now() / 1000).toFixed(1)} s`);
  if (!pythonReady && flowerLoader.dataset.status === 'working') flowerLoaderLabel.textContent = pythonLoadingText;
}

try {
  sceneWorker = createSceneWorker();
  sceneWorker.onmessage = event => {
    const data = event.data;
    if (data.kind === 'info') { applyInfo(data); return; }
    if (data.kind === 'progress') { showPythonProgress(data); return; }
    if (data.kind === 'fatal') { console.error('Python worker:', data.error); if (!pythonReady) showPyFail(data.error); return; }
    if (data.kind === 'frame') { frameReady(data); return; }
    if (data.kind === 'soil') { soilBuilt(data); return; }
    if (data.id === EARLY_ID) { earlyBuilt(data); return; }
    if (data.id !== requestId) return;  // an older request's late result
    sceneBuilt(data);
  };
  sceneWorker.onerror = event => { if (!pythonReady) showPyFail(event.message || 'Worker error'); else sceneFailed(event.message || 'Worker error'); };
  sceneWorker.postMessage({ kind: 'init', files: SOURCES });
} catch (error) {
  console.error(error);
  showPyFail(error.message || String(error));
}

function sceneBuilt(data) {
  if (data.error) { sceneFailed(data.error); return; }
  console.log(`[app] Python built the bouquet in ${data.seconds.toFixed(2)} s`);
  rememberScene(data);
  try { startSceneUpload(data); }
  catch (error) { sceneFailed(error.message || String(error)); }
}

let frameRequestId = 0;
// The soil (catalog.py SOILS, geometry/soil.py): each kind's picture is built by Python once, the first time
// it's needed (with the box, or with a bouquet), and kept here.
const soilPictures = new Map();   // kind -> RGBA bytes
let soilComing = new Set();       // kinds the box being built will bring
// The other soils' pictures are built while the worker is idle, one at a time, most used first, so a flower in a
// new soil doesn't wait 0.3-1.4 s for its picture (measured 2026-12-14; ui/window.py _prebuild_soil).
let soilBuilding = null;
const soilFailed = new Set();
function prebuildSoil() {
  if (!sceneWorker || !pythonReady || soilBuilding || change || uploadJob) return;
  const uses = new Map();
  for (const f of FLOWERS) { const k = soilOf(f.type); uses.set(k, (uses.get(k) || 0) + 1); }
  const wanted = soilNow(flowerType);   // (the Soil list's first)
  const next = [...uses.keys()].sort((a, b) => (b === wanted) - (a === wanted) || uses.get(b) - uses.get(a))
    .find(k => !soilPictures.has(k) && !soilComing.has(k) && !soilFailed.has(k));
  if (!next) return;
  soilBuilding = next;
  sceneWorker.postMessage({ kind: 'soil', soil: next });
}
function soilBuilt(data) {
  soilBuilding = null;
  if (data.error || !data.earth) soilFailed.add(data.soil);
  else if (!soilPictures.has(data.soil)) soilPictures.set(data.soil, data.earth);
  if (cur && !change && cur.soil === data.soil) showSoil(cur.soil);   // the soil the Soil list chose, now it has its picture
  prebuildSoil();
}
function requestFrame() {  // quick; the view refits when it arrives
  if (!sceneWorker) return;
  const kind = soilNow(flowerType);
  soilComing = new Set([kind]);
  sceneWorker.postMessage({ kind: 'frame', id: ++frameRequestId, soil: kind });
}
function earthTexture(bytes, size) {  // a soil picture as a texture: its first row is v = 0; mipmaps for when it's small
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size[0], size[1], 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}
// A new bouquet's soil (render/viewer.py BoxLayer.set_soil): the old picture fades into the new one over
// SOIL_INFO.fade seconds (stepSoil); a change while one is fading starts from whichever shows more.
// A bouquet into the soil it grows in now: its soil, and that soil's labels in place of the others
// (geometry/scene.py builds them for every soil; ui/window.py _dress_soil).
function dressSoil(layer) {
  const kind = soilNow(layer.flowerType);
  if (layer.soil === kind || !layer.soilLabels || !layer.soilLabels[kind]) return;
  layer.labels = layer.labels.filter(l => !l.part.startsWith('soil-')).concat(layer.soilLabels[kind]);
  layer.soil = kind;
  if (labelView.layer === layer) labelView.layer = null;   // (made again next frame)
}
function resoil() {  // the plant on screen into its soil now (after the Soil list, or Flower Sim on or off)
  if (!cur || change) return;
  dressSoil(cur); showSoil(cur.soil);
  if (!soilPictures.has(cur.soil)) prebuildSoil();
}
function showSoil(kind, bytes) {
  if (bytes) soilPictures.set(kind, bytes);
  if (!frame || !soilPictures.has(kind) || kind === frame.kinds[frame.kinds.length - 1]) return;
  if (frame.soilMix !== null && frame.soilMix >= 0.5) {
    gl.deleteTexture(frame.earth); frame.earth = frame.earthNew; frame.kinds = [frame.kinds[1]];
  } else if (frame.soilMix !== null) {
    gl.deleteTexture(frame.earthNew); frame.kinds = [frame.kinds[0]];
  }
  frame.earthNew = earthTexture(soilPictures.get(kind), frame.soilSize);
  frame.kinds.push(kind);
  frame.soilMix = 0;
}
function stepSoil(dt) {
  if (!frame || frame.soilMix === null) return;
  frame.soilMix = Math.min(1, frame.soilMix + dt / SOIL_INFO.fade);
  if (frame.soilMix < 1) return;
  gl.deleteTexture(frame.earth);
  frame.earth = frame.earthNew; frame.kinds = [frame.kinds[1]]; frame.soilMix = null;
}
function frameReady(data) {
  if (data.id !== frameRequestId) return;
  if (data.error) {
    console.error('Box failed:', data.error);
    return;
  }
  const first = !frame;
  if (frame) {
    gl.deleteBuffer(frame.b); gl.deleteBuffer(frame.soil.b); gl.deleteTexture(frame.earth);
    if (frame.soilMix !== null) gl.deleteTexture(frame.earthNew);
  }
  const upload = array => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, array, gl.STATIC_DRAW);
    return { b, n: array.length / 11 };
  };
  const lines = upload(data.pts);
  soilPictures.set(data.soilKind, data.earth);
  soilComing = new Set();
  // earth: the soil's picture (earthNew, soilMix 0..1: the one fading in while the soil changes, showSoil).
  frame = { b: lines.b, n: lines.n, soil: upload(data.soil), earth: earthTexture(data.earth, data.soilTexture),
            earthNew: null, soilMix: null, kinds: [data.soilKind], soilSize: data.soilTexture,
            distance: data.distance, rest: data.rest, fit: data.fit, center: data.center };
  if (data.weather && data.weather.length) {  // the weather's particles (web_entry.py weather_particles)
    if (weatherParticles) gl.deleteBuffer(weatherParticles.b);
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data.weather, gl.STATIC_DRAW);
    const [low, high] = data.air;
    weatherParticles = { b, sets: data.weatherSets, low, size: high.map((v, i) => v - low[i]) };
  }
  if (cur && cur.soil && !change) showSoil(cur.soil);  // a bouquet already on screen keeps its own soil
  // Follow cursor turns around the style's resting turn: the first time it starts there,
  // later it eases over to it (render/camera.py set_rest).
  if (first) { viewYaw = data.rest[0]; viewPitch = data.rest[1]; }
}

// The last RECENT_SCENES bouquets, by flower and seed (in this tab's memory only), without their soil pictures (kept
// in soilPictures): going back to one uploads it again without building it (ui/window.py recent).
const RECENT_SCENES = 3, recentScenes = new Map();
const sceneCopy = d => ({ flowerType: d.flowerType, seed: d.seed, pts: d.pts, hair: d.hair, roots: d.roots, soil: d.soil, earth: null, soilLabels: d.soilLabels,
                          labels: structuredClone(d.labels), growth: structuredClone(d.growth), pieces: structuredClone(d.pieces) });
function rememberScene(data) {
  const key = data.flowerType + '|' + data.seed;
  recentScenes.delete(key);
  recentScenes.set(key, sceneCopy(data));
  while (recentScenes.size > RECENT_SCENES) recentScenes.delete(recentScenes.keys().next().value);
}

// The plant of Flower Sim's next run, built while the visitor is elsewhere (sim_panel.js buildAhead), so that the Sim opens with it:
// {mode, simSeed, key, scene: the plant once it is built, wanted: the request that already waits for it}.
const EARLY_ID = -1;
let early = null;
function earlyBuilt(data) {
  const e = early;
  if (!e || (!data.error && data.flowerType + '|' + data.seed !== e.key)) return;
  if (e.wanted === null && !data.error) { e.scene = data; return; }
  early = null;
  if (e.wanted === requestId) sceneBuilt(data);
}

function requestScene(type, seedArg) {
  if (!sceneWorker) return;
  requestId++;
  const s = seedArg ?? (Math.floor(Math.random() * 0x100000000) >>> 0);
  pendingSeed = s;
  setMenuLocked(true);
  setFlowerLoaderState('working');
  if (!pythonReady) flowerLoaderLabel.textContent = pythonLoadingText;
  startWind();
  const key = type + '|' + s;
  if (early && early.key === key) {
    if (!early.scene) { early.wanted = requestId; return; }   // (it is being built)
    rememberScene(early.scene); early = null;
  }
  const remembered = recentScenes.get(key);
  if (remembered) {  // (after the change-over has started, like a build that came back)
    recentScenes.delete(key); recentScenes.set(key, remembered);
    const id = requestId;
    setTimeout(() => {
      if (id !== requestId) return;
      try { startSceneUpload(sceneCopy(remembered)); } catch (error) { sceneFailed(error.message || String(error)); }
    }, 0);
    return;
  }
  const kind = soilNow(type);
  sceneWorker.postMessage({ kind: 'build', id: requestId, flowerType: type, seed: s, soil: !soilPictures.has(kind) && !soilComing.has(kind) ? kind : false });
}

requestFrame();  // first: it's quick, and the view fits it
if (openedPlace() !== 'sim') requestScene(flowerType, savedState && savedState.flower === flowerType && savedState.seed != null ? savedState.seed : undefined);   // (Flower Sim asks for its own plant)

