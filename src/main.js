import '@fontsource/figtree/400.css';
import '@fontsource/figtree/700.css';
import '@fontsource/figtree/800.css';
import './style.css';
import './catalog-more.js';
import { openHome } from './home.js';
import { openEditor } from './editor.js';
import { applyTheme, onSettings } from './settings.js';

const root = document.getElementById('app');
let screen = 'home';
applyTheme();
function home(opts = {}) { screen = 'home'; window.__editor = null; openHome(root, { open, ...opts }); }
function open(p, startMode) {
  screen = 'editor';
  window.__editor = openEditor(root, p, { onBack: () => home(), onNew: () => home({ startNew: true }), startMode, rerender: (P, m) => open(P, m) });
}
onSettings(p => { if (screen === 'home' && 'lang' in p) home(); });
home();
