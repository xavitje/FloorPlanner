import * as THREE from 'three';
import { unzipSync, strFromU8 } from 'fflate';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js';
import { importModel, exportGLB } from './models.js';
import { uid } from './util.js';

// A model pack is a .zip with .glb / .gltf (+ .bin + textures) / .obj (+ .mtl + textures) files.
// Optional pack.json: { "name": "...", "items": [{ "file": "chair.glb", "name": "Stoel", "category": "Eten", "w": 45, "d": 50, "h": 90 }] }  (sizes in cm)
// Everything is converted to one .glb per model so it can be stored and reused in any project.
const MODEL_EXT = ['glb', 'gltf', 'obj'];
const ext = p => p.split('.').pop().toLowerCase();
const dirOf = p => (p.includes('/') ? p.slice(0, p.lastIndexOf('/') + 1) : '');
const base = p => p.split('/').pop();

function zipManager(files) {
  const urls = new Map(), lower = new Map();
  for (const [p, b] of Object.entries(files)) {
    const u = URL.createObjectURL(new Blob([b]));
    urls.set(p, u); lower.set(p.toLowerCase(), u); lower.set(base(p).toLowerCase(), lower.get(base(p).toLowerCase()) || u);
  }
  let total = 0, done = 0;
  const m = new THREE.LoadingManager();
  m.onStart = (_u, l, t) => { done = l; total = t; };
  m.onProgress = (_u, l, t) => { done = l; total = t; };
  m.setURLModifier(url => {
    if (url.startsWith('blob:') || url.startsWith('data:')) return url;
    const p = decodeURIComponent(url.replace(/^zip:\/\//, '')).replace(/\\/g, '/').replace(/^\.\//, '');
    // resolve "dir/../x.png" style paths
    const parts = [];
    for (const s of p.split('/')) s === '..' ? parts.pop() : s && s !== '.' && parts.push(s);
    const full = parts.join('/');
    return urls.get(full) || lower.get(full.toLowerCase()) || lower.get(base(full).toLowerCase()) || url;
  });
  m.idle = async () => { const t0 = Date.now(); while (done < total && Date.now() - t0 < 20000) await new Promise(r => setTimeout(r, 50)); };
  m.dispose = () => urls.forEach(u => URL.revokeObjectURL(u));
  return m;
}

async function toGLB(path, files, mgr) {
  const e = ext(path), bytes = files[path];
  if (e === 'glb') return bytes;
  let obj;
  if (e === 'gltf') {
    obj = (await new GLTFLoader(mgr).parseAsync(strFromU8(bytes), 'zip://' + dirOf(path))).scene;
  } else {
    const text = strFromU8(bytes), lib = text.match(/^mtllib\s+(.+)$/m)?.[1]?.trim();
    const loader = new OBJLoader(mgr);
    const mtlPath = lib && Object.keys(files).find(p => p.toLowerCase() === (dirOf(path) + lib).toLowerCase() || base(p).toLowerCase() === base(lib).toLowerCase());
    if (mtlPath) {
      const mats = new MTLLoader(mgr).setResourcePath('zip://' + dirOf(mtlPath)).parse(strFromU8(files[mtlPath]), '');
      mats.preload();
      loader.setMaterials(mats);
    }
    obj = loader.parse(text);
  }
  await mgr.idle();
  return exportGLB(obj);
}

export async function importPack(fileName, bytes, onProgress = () => {}) {
  const files = unzipSync(bytes, { filter: f => !f.name.startsWith('__MACOSX') && !f.name.endsWith('/') });
  const metaPath = Object.keys(files).filter(p => base(p).toLowerCase() === 'pack.json').sort((a, b) => a.length - b.length)[0];
  let meta = {};
  try { if (metaPath) meta = JSON.parse(strFromU8(files[metaPath])); } catch { /* invalid pack.json: ignore, use file names */ }
  const packName = meta.name || fileName.replace(/\.zip$/i, '');
  const list = meta.items?.length
    ? meta.items.map(i => ({ ...i, path: Object.keys(files).find(p => p === i.file || p.endsWith('/' + i.file) || base(p) === i.file) })).filter(i => i.path)
    : Object.keys(files).filter(p => MODEL_EXT.includes(ext(p))).map(path => ({ path }));
  if (!list.length) throw new Error('Geen .glb, .gltf of .obj in dit zip-bestand');
  const mgr = zipManager(files), models = {}, failed = [];
  for (const [i, it] of list.entries()) {
    onProgress(i, list.length, base(it.path));
    try {
      const glb = await toGLB(it.path, files, mgr);
      const { md } = await importModel(base(it.path).replace(/\.[^.]+$/, '') + '.glb', glb);
      if (it.name) md.name = it.name;
      const want = it.h ? it.h / 100 / md.h : it.w ? it.w / 100 / md.w : 1; // sizes from pack.json win over the guessed unit
      if (want !== 1 && isFinite(want)) { md.s *= want; md.off = md.off.map(v => v * want); md.w *= want; md.d *= want; md.h *= want; }
      md.cat = it.category || packName;
      models[uid()] = md;
    } catch (e) { console.warn('Model overgeslagen', it.path, e); failed.push(base(it.path)); }
  }
  mgr.dispose();
  if (!Object.keys(models).length) throw new Error('Geen enkel model kon worden geladen');
  return { pack: { id: uid(), name: packName, created: Date.now(), models }, failed };
}
