// The Web Worker (classic or module, see createSceneWorker): loads Pyodide (Python + NumPy, from the
// jsDelivr CDN), writes the Python files into its file system and builds
// bouquets with them.
const ROOT = '/home/pyodide/flowers';
const PURGE = `
import sys, importlib
for name in list(sys.modules):
    if name in ('catalog', 'web_entry') or name.split('.')[0] in ('geometry', 'render'):
        del sys.modules[name]
importlib.invalidate_caches()
`;
let pyodide = null, api = null, problem = null, written = new Set();
let queue = Promise.resolve();
self.onmessage = event => {
  queue = queue.then(() => handle(event.data)).catch(error => {
    self.postMessage({ kind: 'fatal', error: String(error && error.message || error) });
  });
};

function lastLine(error) {
  const lines = String(error && error.message || error).trim().split('\n');
  return lines[lines.length - 1];
}

function writeFiles(files) {
  for (const path of written) {
    if (!(path in files)) { try { pyodide.FS.unlink(ROOT + '/' + path); } catch (e) { /* already gone */ } }
  }
  for (const [path, text] of Object.entries(files)) {
    const full = ROOT + '/' + path;
    pyodide.FS.mkdirTree(full.slice(0, full.lastIndexOf('/')));
    pyodide.FS.writeFile(full, text);
  }
  written = new Set(Object.keys(files));
}

function loadCode() {  // (re)import the Python code; returns the page's info message
  if (api) { api.destroy(); api = null; }
  pyodide.runPython(PURGE);
  try {
    api = pyodide.pyimport('web_entry');
    problem = null;
    return { kind: 'info', info: JSON.parse(api.info()) };
  } catch (error) {
    problem = lastLine(error);
    return { kind: 'info', error: problem };
  }
}

// Python's first download is ~16 MB (the runtime, its standard library, NumPy) and can take 20 s or more on a
// slow connection. Pyodide doesn't report progress, so count the bytes of its fetches as they arrive and tell
// the page (at most every 100 ms). No total: the files' sizes change with Pyodide's version. Returns an undo.
function countDownloads() {
  const realFetch = self.fetch;
  let loaded = 0, lastSent = 0;
  const report = force => {
    const now = performance.now();
    if (!force && now - lastSent < 100) return;
    lastSent = now;
    self.postMessage({ kind: 'progress', stage: 'downloading', loaded });
  };
  self.fetch = async (...args) => {
    const response = await realFetch(...args);
    const url = String(args[0] && args[0].url || args[0]);
    if (!url.startsWith(PYODIDE_URL) || !response.ok || !response.body) return response;
    const reader = response.body.getReader();
    const counted = new ReadableStream({
      async pull(controller) {
        const { done, value } = await reader.read();
        if (done) { report(true); controller.close(); return; }
        loaded += value.byteLength;
        report(false);
        controller.enqueue(value);
      },
      cancel(reason) { return reader.cancel(reason); },
    });
    // (same status and headers, so WebAssembly.instantiateStreaming still sees application/wasm)
    return new Response(counted, { status: response.status, statusText: response.statusText, headers: response.headers });
  };
  return () => { self.fetch = realFetch; };
}

function take(proxy, type = 'f32') {  // copy a NumPy array (float32, or 'u8' for bytes) out of Python
  const buffer = proxy.getBuffer(type);
  const copy = buffer.data.slice();
  buffer.release();
  proxy.destroy();
  return copy;
}

async function handle(message) {
  if (message.kind === 'init') {
    try {
      if (!MODULE_WORKER) {
        // Chrome won't importScripts() from the web into a Blob worker of a
        // page opened as a file; Pyodide then loads its parts with import().
        self.importScripts = () => { throw new TypeError('importScripts is blocked here'); };
      }
      const restoreFetch = countDownloads();
      try {
        const { loadPyodide } = await import(PYODIDE_URL + 'pyodide.mjs');
        pyodide = await loadPyodide({ indexURL: PYODIDE_URL });
        await pyodide.loadPackage('numpy');
      } finally { restoreFetch(); }
      self.postMessage({ kind: 'progress', stage: 'starting' });
      pyodide.runPython(`import sys\nsys.dont_write_bytecode = True\nsys.path.insert(0, '${ROOT}')`);
    } catch (error) {
      problem = 'Python did not load: is the computer online? (' + lastLine(error) + ')';
      self.postMessage({ kind: 'info', error: problem, loadFailed: lastLine(error) });
      pyodide = null;
      return;
    }
    writeFiles(message.files);
    self.postMessage(loadCode());
  } else if (message.kind === 'build') {
    if (!pyodide || !api) { self.postMessage({ kind: 'scene', id: message.id, error: problem || 'Python is not ready' }); return; }
    const started = performance.now();
    const error = api.build(message.flowerType, message.seed, message.soil || false);  // a kind (the Soil list's) or false
    if (error) { self.postMessage({ kind: 'scene', id: message.id, error }); return; }
    const pts = take(api.result_points), hair = take(api.result_hairs), roots = take(api.result_roots);
    const earth = message.soil ? take(api.result_soil_texture, 'u8') : null;  // its soil's picture, if the page hasn't got it
    const { labels, growth, soil, pieces, soilLabels } = JSON.parse(String(api.result_labels || '{}'));
    self.postMessage({ kind: 'scene', id: message.id, flowerType: message.flowerType, seed: message.seed, pts, hair, roots, labels, growth, pieces,
                       soil, soilLabels, earth, earthKind: message.soil || null, seconds: (performance.now() - started) / 1000 },
                     [pts.buffer, hair.buffer, roots.buffer, ...(earth ? [earth.buffer] : [])]);
  } else if (message.kind === 'soil') {   // a soil's picture, built while the page is idle
    const error = !pyodide || !api ? (problem || 'Python is not ready') : api.soil_picture(message.soil);
    if (error) { self.postMessage({ kind: 'soil', soil: message.soil, error }); return; }
    const earth = take(api.result_soil_texture, 'u8');
    self.postMessage({ kind: 'soil', soil: message.soil, earth }, [earth.buffer]);
  } else if (message.kind === 'frame') {
    if (!pyodide || !api) { self.postMessage({ kind: 'frame', id: message.id, error: problem || 'Python is not ready' }); return; }
    const result = JSON.parse(api.frame(message.soil || 'loam'));
    if (result.error) { self.postMessage({ kind: 'frame', id: message.id, error: result.error }); return; }
    const pts = take(api.result_frame), soil = take(api.result_soil), earth = take(api.result_soil_texture, 'u8');
    const weather = take(api.result_weather);  // the weather's particles (web_entry.py weather_particles)
    self.postMessage(Object.assign(result, { kind: 'frame', id: message.id, pts, soil, earth, weather }),
                     [pts.buffer, soil.buffer, earth.buffer, weather.buffer]);
  }
}
