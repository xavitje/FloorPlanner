// Import a material: one photo, or a texture set (zip from Poly Haven, ambientCG and the like).
import { unzipSync } from 'fflate';
import { pickFile, saveMaterial } from './store.js';
import { registerMaterial } from './designs.js';
import { modal, toast, uid, esc } from './util.js';
import { t } from './i18n.js';
import { mapKind } from './texnames.js';

const IMG = /\.(jpe?g|png|webp)$/i;
// shrink to at most 1024 px and store as JPEG data URL, so designs and projects stay small
async function shrink(bytes) {
  const bmp = await createImageBitmap(new Blob([bytes]));
  const k = Math.min(1, 1024 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
  return c.toDataURL('image/jpeg', 0.88);
}

export async function importMaterial() {
  const f = await pickFile(t('Afbeelding of textureset'), ['jpg', 'jpeg', 'png', 'webp', 'zip']);
  if (!f) return null;
  let files = [[f.name, f.bytes]];
  if (/\.zip$/i.test(f.name)) {
    try { files = Object.entries(unzipSync(f.bytes, { filter: e => IMG.test(e.name) && !e.name.startsWith('__MACOSX') })); }
    catch { toast(t('Dit zip-bestand kan niet worden gelezen')); return null; }
    if (!files.length) { toast(t('Geen afbeeldingen gevonden in het zip-bestand')); return null; }
  }
  const maps = {};
  for (const [n, b] of files) { const k = mapKind(n.split('/').pop()); if (k && !maps[k]) maps[k] = b; }
  const diff = maps.diff || maps['diff?'] || files[0][1], nor = maps.nor || maps.nor_dx;
  let data;
  try { data = { diff: await shrink(diff), nor: nor ? await shrink(nor) : null, roughMap: maps.rough ? await shrink(maps.rough) : null }; }
  catch (e) { console.error(e); toast(t('Deze afbeelding kan niet worden gelezen')); return null; }
  const base = f.name.replace(/\.[a-z]+$/i, '').replace(/[_-](diff|diffuse|albedo|basecolor|col|color|\d+k)\b/gi, '').replace(/[_-]+/g, ' ').trim();
  const found = [t('kleur'), data.nor && t('reliëf'), data.roughMap && t('glans')].filter(Boolean).join(', ');
  const v = await modal({
    title: t('Materiaal toevoegen'), ok: t('Toevoegen'), body: `
      <img src="${data.diff}" alt="" style="width:100%;max-height:180px;object-fit:cover;border-radius:8px">
      <p class="mut small">${t('Gevonden')}: ${esc(found)}</p>
      <label class="fld">${t('Naam')}<input name="name" value="${esc(base || t('Mijn materiaal'))}" required></label>
      <label class="fld">${t('Tegelgrootte: hoe groot is de foto in het echt? (cm)')}<input name="tile" type="number" min="1" max="1000" step="1" value="50"></label>
      ${data.roughMap ? '' : `<label class="fld">${t('Glans')}<select name="rough"><option value="0.9">${t('Mat')}</option><option value="0.6" selected>${t('Zijdeglans')}</option><option value="0.3">${t('Glanzend')}</option><option value="0.1">${t('Hoogglans')}</option></select></label>`}
      <label class="fld">${t('Kleur (wit = de foto zoals hij is)')}<input type="color" name="tint" value="#ffffff"></label>
      <label class="chk"><input type="checkbox" name="metal"> ${t('Metaal')}</label>`,
  });
  if (!v) return null;
  const m = { id: uid(), name: v.name.trim() || t('Mijn materiaal'), ...data, tile: Math.max(0.01, (+v.tile || 50) / 100), rough: v.rough ? +v.rough : 0.8, metal: !!v.metal, tint: v.tint || '#ffffff' };
  try { await saveMaterial(m); } catch (e) { console.error(e); toast(t('Opslaan mislukt') + ': ' + e); return null; }
  registerMaterial(m);
  return m;
}
