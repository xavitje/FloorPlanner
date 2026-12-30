// Updates of the app (signed, from GitHub Releases) and the online plugin catalog.
import pkg from '../package.json';
import { isTauri, download } from './store.js';
import { installPlugin, plugins } from './plugins.js';
import { versionAtLeast } from './version.js';
import { modal, toast, esc } from './util.js';
import { t } from './i18n.js';

// the web version serves the plugins from its own site (no CORS); the desktop app downloads them from GitHub Releases
const RELEASES = isTauri ? 'https://github.com/xavitje/FloorPlanner/releases/latest/download' : '/plugins';

// quiet = at startup: say nothing when there is no update or no internet
export async function checkUpdate({ quiet = false } = {}) {
  if (!isTauri) return quiet ? null : toast(t('Updates werken alleen in de geïnstalleerde app'));
  let u;
  try { u = await (await import('@tauri-apps/plugin-updater')).check(); }
  catch (e) { console.warn('update check', e); return quiet ? null : toast(t('Zoeken naar updates mislukt') + ': ' + e); }
  if (!u) return quiet ? null : toast(t('Je hebt de nieuwste versie ({v})', { v: pkg.version }));
  const ok = await modal({
    title: t('Nieuwe versie: {v}', { v: u.version }), ok: t('Nu bijwerken'), cancel: t('Later'),
    body: `<p>${t('Je hebt nu versie {v}. De app sluit even af om bij te werken; je werk is al opgeslagen.', { v: pkg.version })}</p>${u.body ? `<pre class="notes">${esc(u.body)}</pre>` : ''}`,
  });
  if (!ok) return;
  try { await window.__editor?.save(); } catch { /* nothing open */ }
  toast(t('Update wordt gedownload…'));
  try {
    await u.downloadAndInstall();
    await (await import('@tauri-apps/plugin-process')).relaunch();
  } catch (e) { console.error(e); toast(t('Bijwerken mislukt') + ': ' + e); }
}

// Plugins → Plugins zoeken: the plugins.json that every release carries, with install / update buttons
export async function pluginCatalog(reload) {
  let list;
  try { list = JSON.parse(new TextDecoder().decode((await download(`${RELEASES}/plugins.json`, 1e6)).bytes)); }
  catch (e) { return toast(t('Plugin-catalogus niet bereikbaar') + ': ' + t(e.message)); }
  const have = Object.fromEntries(plugins.map(p => [p.manifest.id, p.manifest.version || '0']));
  const row = p => {
    const tooOld = p.minApp && !versionAtLeast(pkg.version, p.minApp), mine = have[p.id];
    const action = tooOld ? `<small class="mut">${t('Vraagt Huisplanner {v}', { v: esc(p.minApp) })}</small>`
      : mine && versionAtLeast(mine, p.version) ? `<small class="mut">${t('Geïnstalleerd')}</small>`
      : `<button type="button" class="primary" data-get="${esc(p.id)}">${mine ? t('Bijwerken') : t('Installeren')}</button>`;
    return `<li><span><b>${esc(p.name)}</b> <small class="mut">${esc(p.version)} · ${(p.size / 1e6).toFixed(1)} MB</small><br><small class="mut">${esc(p.description || '')}</small></span><span class="row">${action}</span></li>`;
  };
  await modal({
    title: t('Plugins zoeken'), ok: t('Sluiten'), cancel: '', wide: true,
    body: `<p class="mut">${isTauri ? t('Officiële plugins voor Huisplanner. Ze worden gedownload van de Huisplanner-releases op GitHub.') : t('Officiële plugins voor Huisplanner.')}</p><ul class="packs">${list.map(row).join('') || `<li class="mut">${t('Nog geen plugins.')}</li>`}</ul>`,
    onOpen: f => f.addEventListener('click', async e => {
      const b = e.target.closest('[data-get]'); if (!b) return;
      const p = list.find(x => x.id === b.dataset.get);
      b.disabled = true; b.textContent = t('Bezig…');
      try {
        const { bytes } = await download(`${RELEASES}/${p.file}`, 500e6);
        const m = await installPlugin(bytes);
        toast(t('{n} geïnstalleerd', { n: m.name })); await reload();
      } catch (err) { console.error(err); toast(t('Installeren mislukt') + ': ' + t(err.message)); b.disabled = false; b.textContent = t('Installeren'); }
    }),
  });
}
