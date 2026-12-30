// Project storage + file dialogs. Inside Tauri: JSON files in the app-data folder and native dialogs.
// In a plain browser (for development/testing): IndexedDB and <input type=file>/download links.
export const isTauri = !!window.__TAURI_INTERNALS__;

let fs, dlg;
async function tauri() {
  if (!fs) {
    fs = await import('@tauri-apps/plugin-fs');
    dlg = await import('@tauri-apps/plugin-dialog');
    await fs.mkdir('projects', { baseDir: fs.BaseDirectory.AppData, recursive: true });
    await fs.mkdir('library', { baseDir: fs.BaseDirectory.AppData, recursive: true });
    await fs.mkdir('plugins', { baseDir: fs.BaseDirectory.AppData, recursive: true });
    await fs.mkdir('designs', { baseDir: fs.BaseDirectory.AppData, recursive: true });
    await fs.mkdir('materials', { baseDir: fs.BaseDirectory.AppData, recursive: true });
  }
  return { fs, dlg, base: { baseDir: fs.BaseDirectory.AppData } };
}

function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('huisplanner', 5);
    r.onupgradeneeded = () => { for (const n of ['projects', 'library', 'plugins', 'designs', 'materials']) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx(mode, fn, store = 'projects') {
  const db = await idb();
  return new Promise((res, rej) => {
    const t = db.transaction(store, mode), q = fn(t.objectStore(store));
    t.oncomplete = () => res(q?.result);
    t.onerror = () => rej(t.error);
  });
}

// Generic JSON collections: 'projects' (one file per project) and 'library' (one file per model pack).
async function listAll(dir) {
  if (!isTauri) return (await tx('readonly', s => s.getAll(), dir)) || [];
  const { fs, base } = await tauri();
  const out = [];
  for (const e of await fs.readDir(dir, base)) {
    if (!e.name.endsWith('.json')) continue;
    try { out.push(JSON.parse(await fs.readTextFile(dir + '/' + e.name, base))); } catch (err) { console.warn('Kapot bestand', e.name, err); }
  }
  return out;
}
async function put(dir, obj) {
  if (!isTauri) return tx('readwrite', s => s.put(JSON.parse(JSON.stringify(obj))), dir);
  const { fs, base } = await tauri();
  // write-then-rename so a crash mid-save never leaves a half-written file
  await fs.writeTextFile(`${dir}/${obj.id}.tmp`, JSON.stringify(obj), base);
  await fs.rename(`${dir}/${obj.id}.tmp`, `${dir}/${obj.id}.json`, { oldPathBaseDir: fs.BaseDirectory.AppData, newPathBaseDir: fs.BaseDirectory.AppData });
}
async function del(dir, id) {
  if (!isTauri) return tx('readwrite', s => s.delete(id), dir);
  const { fs, base } = await tauri();
  await fs.remove(`${dir}/${id}.json`, base);
}
export const listProjects = () => listAll('projects');
export const saveProject = p => { p.updated = Date.now(); return put('projects', p); };
export const deleteProject = id => del('projects', id);
export const listPacks = () => listAll('library');
export const listDesigns = () => listAll('designs');
export const saveDesign = d => { d.updated = Date.now(); return put('designs', d); };
export const deleteDesign = id => del('designs', id);
export const listMaterials = () => listAll('materials');
export const saveMaterial = m => { m.updated = Date.now(); return put('materials', m); };
export const savePack = p => put('library', p);
export const deletePack = id => del('library', id);

// Plugins are kept as the original .hpplugin bytes.
export async function listPluginFiles() {
  if (!isTauri) return (await tx('readonly', s => s.getAll(), 'plugins')) || [];
  const { fs, base } = await tauri();
  const out = [];
  for (const e of await fs.readDir('plugins', base)) if (e.name.endsWith('.hpplugin')) out.push({ id: e.name.slice(0, -9), bytes: await fs.readFile('plugins/' + e.name, base) });
  return out;
}
export async function savePluginFile(id, bytes) {
  if (!isTauri) return tx('readwrite', s => s.put({ id, bytes }), 'plugins');
  const { fs, base } = await tauri();
  await fs.writeFile(`plugins/${id}.hpplugin`, bytes, base);
}
export async function deletePluginFile(id) {
  if (!isTauri) return tx('readwrite', s => s.delete(id), 'plugins');
  const { fs, base } = await tauri();
  await fs.remove(`plugins/${id}.hpplugin`, base);
}

// Ask the user for a file. Returns {name, bytes} or null.
export async function pickFile(label, exts) {
  exts = [...new Set(exts.flatMap(e => [e, e.toUpperCase()]))];
  if (isTauri) {
    const { fs, dlg } = await tauri();
    const path = await dlg.open({ multiple: false, filters: [{ name: label, extensions: exts }] });
    if (!path) return null;
    return { name: String(path).split(/[\\/]/).pop(), bytes: await fs.readFile(path) };
  }
  return new Promise(res => {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = exts.map(e => '.' + e).join(',');
    i.onchange = async () => { const f = i.files[0]; res(f ? { name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) } : null); };
    i.click();
  });
}

// Save bytes (Uint8Array) or text under a suggested name. Returns true when written.
export async function saveFile(name, data, label, ext) {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  if (isTauri) {
    const { fs, dlg } = await tauri();
    const path = await dlg.save({ defaultPath: name, filters: [{ name: label, extensions: [ext] }] });
    if (!path) return false;
    await fs.writeFile(path, bytes);
    return true;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return true;
}

// Download a file from the web (model from a link). In the app this goes through Tauri's http plugin, so other sites' CORS rules don't block it.
export async function download(url, maxBytes = 150e6) {
  let u;
  try { u = new URL(url.trim(), location.href); } catch { throw new Error('Geen geldige link'); } // relative = the web version's own site
  if (!/^https?:$/.test(u.protocol)) throw new Error('Alleen http- of https-links');
  const get = isTauri ? (await import('@tauri-apps/plugin-http')).fetch : fetch;
  let r;
  try { r = await get(u.href, { method: 'GET' }); }
  catch (e) { if (isTauri) throw e; throw new Error('Deze site staat downloaden vanuit de browser niet toe. Download het bestand zelf en kies dan 3D-model…'); }
  if (!r.ok) throw new Error(`Download mislukt (${r.status})`);
  if (+r.headers.get('content-length') > maxBytes) throw new Error('Bestand te groot');
  const bytes = new Uint8Array(await r.arrayBuffer());
  if (bytes.length > maxBytes) throw new Error('Bestand te groot');
  const name = decodeURIComponent(u.pathname.split('/').pop() || 'model');
  return { name, bytes, type: r.headers.get('content-type') || '' };
}
// What kind of model file is this? Looks at the content when the link has no clear extension.
export function modelKind(name, bytes) {
  const ext = name.split('.').pop().toLowerCase();
  if (['glb', 'gltf', 'obj', 'zip'].includes(ext)) return ext;
  const head = String.fromCharCode(...bytes.subarray(0, 4));
  if (head === 'glTF') return 'glb';
  if (head.startsWith('PK')) return 'zip';
  if (head.trimStart().startsWith('{')) return 'gltf';
  if (/^(#|v |o |mtllib|g )/m.test(new TextDecoder().decode(bytes.subarray(0, 2000)))) return 'obj';
  return null;
}
