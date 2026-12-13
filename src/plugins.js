import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { unzipSync, strFromU8 } from 'fflate';
import { CAT, wood, oak, dark, grey, cream, metal, mirror, glassM, white, stone, glow, screen } from './catalog.js';
import { EN } from './lang-en.js';
import { S } from './settings.js';
import { t } from './i18n.js';
import { listPluginFiles, savePluginFile, deletePluginFile } from './store.js';

// Plugins are .hpplugin files: a zip with plugin.json ({ id, name, version, description, author, main }),
// the main ES module (export default function activate(api) { ... }) and any assets it needs.
// Plugins run with the same rights as the app, so only install plugins you trust.
export const API_VERSION = 1;
export const plugins = [];          // { manifest, enabled, error }
const hooks = { wall: [], room: [], item: [], scene: [] };
const fields = { item: [], room: [], project: [] };

const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', glb: 'model/gltf-binary' };

import pkg from '../package.json';

import { versionAtLeast } from './version.js';

export function readManifest(bytes) {
  const files = unzipSync(bytes);
  const raw = files['plugin.json'];
  if (!raw) throw new Error('Geen plugin.json in dit bestand');
  const m = JSON.parse(strFromU8(raw));
  if (!/^[a-z0-9-]+$/.test(m.id || '') || !m.name || !m.main || !files[m.main]) throw new Error('plugin.json mist id, name of main');
  if (m.minApp && !versionAtLeast(pkg.version, m.minApp)) throw new Error(t('Deze plugin vraagt Huisplanner {v} of nieuwer', { v: m.minApp }));
  return { m, files };
}

// Value of a plugin option stored on a wall, room, item or the project: obj.opt[pluginId][key].
export const optValue = (obj, pid, key, def) => obj?.opt?.[pid]?.[key] ?? def;

function makeApi(m, files) {
  const urls = {};
  const ctx = P => ({ project: P, get: (obj, key, def) => optValue(obj, m.id, key, def), setting: (key, def) => optValue(P, m.id, key, def) });
  const on = kind => fn => hooks[kind].push({ id: m.id, fn: (a, b, P) => fn(a, b, ctx(P)) });
  return {
    apiVersion: API_VERSION, THREE, lib: { RoomEnvironment, RoundedBoxGeometry, GLTFLoader },
    materials: { wood, oak, dark, grey, cream, metal, mirror, glass: glassM, white, stone, glow, screen },
    catalog: CAT, lang: () => S.lang, t,
    asset: path => { if (!files[path]) throw new Error(`${m.id}: ${path} ontbreekt`); return (urls[path] ||= URL.createObjectURL(new Blob([files[path]], { type: MIME[path.split('.').pop()] || 'application/octet-stream' }))); },
    addTranslations: o => Object.assign(EN, o),
    addCatalog: (key, def) => { CAT[`${m.id}:${key}`] = def; },
    onWall: on('wall'), onRoom: on('room'), onItem: on('item'),
    onScene: fn => hooks.scene.push({ id: m.id, fn: (c, _b, P) => fn({ ...c, ...ctx(P) }) }),
    // option fields shown in the app: [{ key, label, type: 'select'|'color'|'check', options: [[value, label]], default }]
    itemOptions: fn => fields.item.push({ id: m.id, fn }),
    roomOptions: fn => fields.room.push({ id: m.id, fn }),
    projectOptions: list => fields.project.push({ id: m.id, fn: () => list }),
  };
}

export async function loadPlugins() {
  plugins.length = 0;
  for (const k of Object.keys(hooks)) hooks[k].length = 0;
  for (const k of Object.keys(fields)) fields[k].length = 0;
  let stored = [];
  try { stored = await listPluginFiles(); } catch (e) { console.warn('Plugins niet te lezen', e); }
  for (const { bytes } of stored) {
    let m = { id: '?', name: '?' };
    try {
      const r = readManifest(bytes); m = r.m;
      const enabled = !(S.pluginsOff || []).includes(m.id);
      plugins.push({ manifest: m, enabled });
      if (!enabled) continue;
      if ((m.apiVersion || 1) > API_VERSION) throw new Error(t('Deze plugin vraagt een nieuwere versie van Huisplanner'));
      const url = URL.createObjectURL(new Blob([r.files[m.main]], { type: 'text/javascript' }));
      const mod = await import(/* @vite-ignore */ url);
      await mod.default(makeApi(m, r.files));
    } catch (e) {
      console.error('Plugin', m.id, e);
      const p = plugins.find(p => p.manifest === m) || (plugins.push({ manifest: m, enabled: true }), plugins.at(-1));
      p.error = e.message;
    }
  }
}

// Run hooks; one broken plugin never breaks the editor.
export function runHooks(kind, a, b, P) {
  for (const h of hooks[kind]) { try { h.fn(a, b, P); } catch (e) { console.warn(`Plugin ${h.id} (${kind})`, e); } }
}
export function optionFields(kind, target, P) {
  const out = [];
  for (const f of fields[kind]) {
    let list = [];
    try { list = f.fn(target, P) || []; } catch (e) { console.warn(e); }
    for (const fl of list) out.push({ ...fl, pid: f.id, value: optValue(target, f.id, fl.key, fl.default) });
  }
  return out;
}
export const hasProjectOptions = () => fields.project.length > 0;
export function setOpt(obj, pid, key, value) { obj.opt ||= {}; obj.opt[pid] ||= {}; obj.opt[pid][key] = value; }

// Small HTML for a list of option fields; values are read back with readField().
export function fieldsHtml(list, esc) {
  return list.map(f => {
    const id = `${f.pid}:${f.key}`, label = esc(t(f.label));
    if (f.type === 'color') return `<label class="fld">${label} <input type="color" name="${id}" data-popt="${id}" value="${esc(f.value)}"></label>`;
    if (f.type === 'check') return `<label class="chk"><input type="checkbox" name="${id}" data-popt="${id}" ${f.value ? 'checked' : ''}> ${label}</label>`;
    return `<label class="fld">${label} <select name="${id}" data-popt="${id}">${(f.options || []).map(([v, n]) => `<option value="${esc(v)}" ${String(v) === String(f.value) ? 'selected' : ''}>${esc(t(n))}</option>`).join('')}</select></label>`;
  }).join('');
}
export const readField = el => [...el.dataset.popt.split(':'), el.type === 'checkbox' ? el.checked : el.value];

export async function installPlugin(bytes) {
  const { m } = readManifest(bytes);
  await savePluginFile(m.id, bytes);
  return m;
}
export const removePlugin = id => deletePluginFile(id);
