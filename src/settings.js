// App-wide settings, kept in the webview's localStorage (lives in the app-data folder under Tauri).
const KEY = 'huisplanner-settings';
export const DEFAULTS = {
  lang: navigator.language?.startsWith('nl') ? 'nl' : 'en',
  theme: 'system',      // light | dark | system
  quality: 'normal',    // low | normal | high  (high = shadows)
  grid: 5,              // snap grid in cm
  snap: true,           // snap to grid / angles / points
  labels: true,         // room names on the floor
  wallH: 260,           // default wall height for new projects (cm)
  wallTh: 10,           // default thickness of new walls (cm)
  speed: 1.6,           // walking speed m/s
  sens: 1,              // mouse sensitivity while walking
  eye: 165,             // eye height (cm)
  light: 'day',         // day | evening | night
  pluginsOff: [],       // ids of installed plugins that are switched off
  autoUpdate: true,     // look for a new version at startup
  fps: false,           // show frames per second in the 3D view (performance check)
};
export const S = { ...DEFAULTS };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* corrupt settings: use defaults */ }

const subs = new Set();
export const onSettings = fn => (subs.add(fn), () => subs.delete(fn));
export function setSettings(patch) {
  Object.assign(S, patch);
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage full or blocked: keep in memory */ }
  applyTheme();
  subs.forEach(f => f(patch));
}
export function applyTheme() {
  const dark = S.theme === 'dark' || (S.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  return dark;
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);
