import '@fontsource/figtree/400.css';
import '@fontsource/figtree/700.css';
import '@fontsource/figtree/800.css';
import './style.css';
import './catalog-more.js';
import { openHome } from './home.js';
import { openEditor } from './editor.js';
import { applyTheme, onSettings } from './settings.js';
import { loadPlugins, plugins } from './plugins.js';
import { toast } from './util.js';
import { t } from './i18n.js';

// Pinch and ctrl+scroll zoom the 3D view, never the whole app (WebView2 zoom is on so the pinch reaches the page).
addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && ['=', '+', '-', '0'].includes(e.key)) e.preventDefault(); });

const root = document.getElementById('app');
let screen = 'home';
applyTheme();
function home(opts = {}) { screen = 'home'; window.__editor = null; openHome(root, { open, ...opts }); }
function open(p, startMode) {
  screen = 'editor';
  window.__editor = openEditor(root, p, { onBack: () => home(), onNew: () => home({ startNew: true }), startMode, rerender: (P, m) => open(P, m) });
}
onSettings(p => { if (screen === 'home' && 'lang' in p) home(); });
(async () => {
  await loadPlugins();
  for (const p of plugins) if (p.error) toast(t('Plugin {n} kon niet laden', { n: p.manifest.name }) + ': ' + p.error);
  home();
})();
