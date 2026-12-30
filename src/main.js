import '@fontsource/figtree/400.css';
import '@fontsource/figtree/700.css';
import '@fontsource/figtree/800.css';
import './style.css';
import './catalog-more.js';
import { openHome } from './home.js';
import { openEditor } from './editor.js';
import { openDesigner } from './designer.js';
import { DESIGNS, registerDesign, mergeDesigns, registerMaterial } from './designs.js';
import { listDesigns, listMaterials, isTauri } from './store.js';
import { applyTheme, onSettings } from './settings.js';
import { loadPlugins, plugins } from './plugins.js';
import { toast } from './util.js';
import { migrate } from './migrate.js';
import { checkUpdate } from './update.js';
import { S } from './settings.js';
import { t } from './i18n.js';

// Pinch and ctrl+scroll zoom the 3D view, never the whole app (WebView2 zoom is on so the pinch reaches the page).
addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && ['=', '+', '-', '0'].includes(e.key)) e.preventDefault(); });

const root = document.getElementById('app');
let screen = 'home';
applyTheme();
function home(opts = {}) { screen = 'home'; window.__editor = null; openHome(root, { open, ...opts }); }
function open(p, startMode, place) {
  try { migrate(p); } catch (e) { return toast(t(e.message)); }
  mergeDesigns(p.designs);
  screen = 'editor';
  window.__editor = openEditor(root, p, { onBack: () => home(), onNew: () => home({ startNew: true }), startMode, place, rerender: (P, m) => open(P, m), onDesign: id => design(p, id) });
}
// Meubelmaker: own screen; afterwards back to the project, a new design is placed right away
function design(p, id) {
  screen = 'designer'; window.__editor = null;
  window.__designer = openDesigner(root, id ? DESIGNS[id] : null, { onClose: (saved, isNew) => { window.__designer = null; open(p, 'meubels', saved && isNew ? 'd:' + saved.id : null); } });
}
onSettings(p => { if (screen === 'home' && 'lang' in p) home(); });
(async () => {
  if (!isTauri) navigator.storage?.persist?.(); // ask the browser not to clear projects when space runs low
  await loadPlugins();
  try { for (const m of await listMaterials()) registerMaterial(m); for (const d of await listDesigns()) registerDesign(d); } catch (e) { console.warn('Mijn meubels laden mislukt', e); }
  for (const p of plugins) if (p.error) toast(t('Plugin {n} kon niet laden', { n: p.manifest.name }) + ': ' + p.error);
  home();
  if (S.autoUpdate) setTimeout(() => checkUpdate({ quiet: true }), 3000); // after start-up, never in the way
})();
