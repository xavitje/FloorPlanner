import { S, DEFAULTS, setSettings } from './settings.js';
import { listPacks, deletePack, savePack, pickFile } from './store.js';
import { importPack } from './library.js';
import { t } from './i18n.js';
import { esc, modal, confirmBox, toast } from './util.js';
import pkg from '../package.json';

const opt = (name, cur, list) => `<select name="${name}">${list.map(([v, n]) => `<option value="${v}" ${String(cur) === String(v) ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
const numF = (name, label, v, min, max, step, unit) => `<label class="fld">${label} <span><input name="${name}" type="number" min="${min}" max="${max}" step="${step}" value="${v}"> ${unit}</span></label>`;

export async function openSettings() {
  let packs = await listPacks();
  const packList = () => packs.length
    ? packs.map(p => `<li><span>${esc(p.name)} <small class="mut">· ${Object.keys(p.models).length} ${t('modellen')}</small></span><button type="button" class="danger-t" data-delpack="${p.id}">${t('Verwijderen')}</button></li>`).join('')
    : `<li class="mut">${t('Nog geen modelpakketten.')}</li>`;
  const v = await modal({
    title: t('Instellingen'), ok: t('Opslaan'), wide: true, body: `
    <div class="settings">
      <h3>${t('Algemeen')}</h3>
      <div class="grid2">
        <label class="fld">${t('Taal')} ${opt('lang', S.lang, [['nl', 'Nederlands'], ['en', 'English']])}</label>
        <label class="fld">${t('Thema')} ${opt('theme', S.theme, [['system', t('Systeem')], ['light', t('Licht')], ['dark', t('Donker')]])}</label>
        <label class="fld">${t('Beeldkwaliteit')} ${opt('quality', S.quality, [['low', t('Snel (lichte computers)')], ['normal', t('Normaal')], ['high', t('Mooi (met schaduwen)')]])}</label>
      </div>
      <h3>${t('Tekenen')}</h3>
      <div class="grid2">
        <label class="fld">${t('Snappen op raster')} ${opt('grid', S.grid, [[1, '1 cm'], [5, '5 cm'], [10, '10 cm'], [25, '25 cm']])}</label>
        ${numF('wallH', t('Muurhoogte nieuw project'), S.wallH, 150, 500, 1, 'cm')}
        ${numF('wallTh', t('Dikte nieuwe muren'), S.wallTh, 2, 60, 1, 'cm')}
      </div>
      <label class="chk"><input type="checkbox" name="snap" ${S.snap ? 'checked' : ''}> ${t('Snappen aan (raster, 45°-hoeken en punten)')}</label>
      <label class="chk"><input type="checkbox" name="labels" ${S.labels ? 'checked' : ''}> ${t('Kamernamen op de vloer tonen')}</label>
      <h3>${t('Rondlopen')}</h3>
      <div class="grid2">
        ${numF('speed', t('Loopsnelheid'), S.speed, 0.5, 5, 0.1, 'm/s')}
        ${numF('sens', t('Muisgevoeligheid'), S.sens, 0.2, 3, 0.1, '×')}
        ${numF('eye', t('Ooghoogte'), S.eye, 100, 210, 1, 'cm')}
      </div>
      <h3>${t('Modelpakketten')}</h3>
      <p class="mut">${t('Een .zip met .glb-, .gltf- of .obj-modellen. De modellen zijn daarna in al je projecten te gebruiken.')}</p>
      <ul class="packs" id="packs">${packList()}</ul>
      <button type="button" id="addpack">${t('Modelpakket toevoegen…')}</button>
      <p><button type="button" class="ghost" id="reset">${t('Standaardinstellingen herstellen')}</button></p>
    </div>`,
    onOpen: f => {
      f.addEventListener('click', async e => {
        const b = e.target.closest('button[type=button]'); if (!b) return;
        if (b.dataset.delpack && await confirmBox(t('Modelpakket verwijderen?'), t('Projecten waarin je deze modellen al gebruikt houden hun eigen kopie.'))) {
          await deletePack(b.dataset.delpack); packs = await listPacks(); f.querySelector('#packs').innerHTML = packList();
        }
        if (b.id === 'addpack') {
          const file = await pickFile(t('Modelpakket'), ['zip']); if (!file) return;
          try {
            toast(t('Pakket wordt ingelezen…'));
            const { pack, failed } = await importPack(file.name, file.bytes);
            await savePack(pack); packs = await listPacks(); f.querySelector('#packs').innerHTML = packList();
            toast(t('{n} modellen toegevoegd uit {p}', { n: Object.keys(pack.models).length, p: pack.name }) + (failed.length ? ' · ' + t('{n} overgeslagen', { n: failed.length }) : ''));
          } catch (err) { toast(t('Importeren mislukt') + ': ' + t(err.message)); }
        }
        if (b.id === 'reset') {
          for (const [k, val] of Object.entries(DEFAULTS)) { const el = f.elements[k]; if (!el) continue; el.type === 'checkbox' ? (el.checked = val) : (el.value = val); }
        }
      });
    },
  });
  if (!v) return;
  const n = k => (isFinite(+v[k]) && v[k] !== '' ? +v[k] : S[k]);
  setSettings({ lang: v.lang, theme: v.theme, quality: v.quality, grid: n('grid'), wallH: n('wallH'), wallTh: n('wallTh'), snap: v.snap, labels: v.labels, speed: n('speed'), sens: n('sens'), eye: n('eye') });
}

export function showShortcuts() {
  const rows = [
    ['1 / 2 / 3', t('3D / bovenaanzicht / rondlopen')], ['F', t('Alles in beeld')], ['L', t('Muren laag')],
    ['W', t('Muren tekenen')], ['M', t('Meten')], ['Ctrl+F', t('Meubel zoeken')],
    ['Ctrl+Z / Ctrl+Y', t('Ongedaan maken / opnieuw')], ['Ctrl+D', t('Dupliceren')], ['R / Shift+R', t('Draaien 90° / 15°')],
    ['Delete', t('Verwijderen')], ['Esc', t('Stoppen met tekenen of selectie opheffen')], ['Shift', t('Vrije hoek tijdens tekenen')], ['Ctrl+S', t('Opslaan')],
    ['WASD', t('Lopen (rondlopen)')], ['E', t('Deur open/dicht (rondlopen)')],
  ];
  return modal({ title: t('Sneltoetsen'), cancel: '', ok: t('Sluiten'), body: `<table class="keys">${rows.map(([k, d]) => `<tr><td><kbd>${k}</kbd></td><td>${d}</td></tr>`).join('')}</table>` });
}
export function showAbout() {
  return modal({ title: 'Huisplanner', cancel: '', ok: t('Sluiten'), body: `<p>${t('Versie')} ${pkg.version}</p><p class="mut">${t('Richt je huis in, in 3D. Gemaakt met Tauri (Rust) en three.js.')}</p>` });
}
