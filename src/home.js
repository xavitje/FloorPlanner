import { listProjects, saveProject, deleteProject, pickFile, saveFile, isTauri } from './store.js';
import { emptyProject, sampleProject } from './sample.js';
import { openSettings } from './settings-ui.js';
import { S } from './settings.js';
import { t, locale } from './i18n.js';
import { esc, uid, modal, confirmBox, toast, polyArea, fmtM2 } from './util.js';

export async function openHome(root, { open, startNew }) {
  const list = (await listProjects()).sort((a, b) => b.updated - a.updated);
  const reload = () => openHome(root, { open });
  root.innerHTML = `
  <div class="home">
    <header class="hhead">
      <div><h1>Huisplanner</h1><p class="mut">${t('Richt je huis in, in 3D.')}</p></div>
      <span class="sp"></span>
      <button id="set">${t('Instellingen')}</button>
      <button id="imp">${t('Project importeren')}</button>
      <button id="new" class="primary">${t('Nieuw project')}</button>
    </header>
    ${isTauri ? '' : `<p class="webnote mut">${t('Je projecten worden in deze browser bewaard. Maak af en toe een back-up met Exporteren.')} <a href="https://github.com/xavitje/FloorPlanner/releases/latest" target="_blank" rel="noopener">${t('Download de desktop-app (Windows en Mac)')}</a></p>`}
    <section class="cards">
      ${list.length ? list.map(p => `
        <article class="card" data-id="${p.id}">
          <button class="thumb" data-open="${p.id}" aria-label="${t('Openen')}: ${esc(p.name)}">${p.thumb ? `<img src="${p.thumb}" alt="">` : `<span class="mut">${t('Nog leeg')}</span>`}</button>
          <div class="meta">
            <b>${esc(p.name)}</b>
            <small class="mut">${fmtM2(p.rooms.reduce((s, r) => s + polyArea(r.pts), 0))} · ${t('{n} meubels', { n: p.items.length })} · ${new Date(p.updated).toLocaleDateString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small>
          </div>
          <div class="acts">
            <button data-open="${p.id}" class="primary">${t('Openen')}</button>
            <button data-a="ren">${t('Hernoemen')}</button>
            <button data-a="dup">${t('Dupliceren')}</button>
            <button data-a="exp">${t('Exporteren')}</button>
            <button data-a="del" class="danger-t">${t('Verwijderen')}</button>
          </div>
        </article>`).join('') : `
        <div class="empty">
          <h2>${t('Nog geen projecten')}</h2>
          <p class="mut">${t('Begin met het voorbeeldappartement, of laad een plattegrond van je eigen huis.')}</p>
          <button id="new2" class="primary">${t('Nieuw project')}</button>
        </div>`}
    </section>
  </div>`;

  const byId = id => list.find(p => p.id === id);
  async function newProject() {
    const v = await modal({
      title: t('Nieuw project'), ok: t('Maken'), body: `
      <label class="fld">${t('Naam')} <input name="name" required value="${t('Mijn huis')}"></label>
      <div class="choices">
        <label><input type="radio" name="start" value="plan" checked><b>${t('Vanaf een plattegrond')}</b><small>${t('Afbeelding, PDF, SVG, DXF of Sweet Home 3D. Zet de schaal en teken de muren erover.')}</small></label>
        <label><input type="radio" name="start" value="empty"><b>${t('Leeg')}</b><small>${t('Zelf muren en kamers tekenen')}</small></label>
        <label><input type="radio" name="start" value="sample"><b>${t('Voorbeeld: het appartement')}</b><small>${t('Met alle kamers en een ingerichte indeling')}</small></label>
      </div>`
    });
    if (!v) return;
    const p = v.start === 'sample' ? sampleProject() : emptyProject(v.name);
    if (v.start !== 'sample') p.wallH = S.wallH / 100;
    p.name = v.name.trim() || t('Naamloos');
    await saveProject(p);
    open(p, v.start === 'plan' ? 'plattegrond' : v.start === 'empty' ? 'muren' : 'meubels');
  }
  root.querySelector('#new').onclick = newProject;
  root.querySelector('#new2')?.addEventListener('click', newProject);
  root.querySelector('#set').onclick = () => openSettings();
  root.querySelector('#imp').onclick = async () => {
    const f = await pickFile(t('Huisplan-project'), ['huisplan', 'json']);
    if (!f) return;
    try {
      const p = JSON.parse(new TextDecoder().decode(f.bytes));
      if (!Array.isArray(p.walls) || !Array.isArray(p.items)) throw new Error(t('geen huisplan-bestand'));
      p.id = uid(); p.rooms ||= []; p.models ||= {};
      await saveProject(p);
      toast(t('{n} geïmporteerd', { n: p.name }));
      reload();
    } catch (e) { toast(t('Kan dit bestand niet openen') + ': ' + e.message); }
  };
  root.querySelector('.cards').onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.open) return open(byId(b.dataset.open));
    if (!b.closest('.card')) return;
    const p = byId(b.closest('.card').dataset.id);
    if (b.dataset.a === 'ren') {
      const v = await modal({ title: t('Hernoemen'), ok: t('Opslaan'), body: `<label class="fld">${t('Naam')} <input name="n" required value="${esc(p.name)}"></label>` });
      if (v) { p.name = v.n.trim() || p.name; await saveProject(p); reload(); }
    }
    if (b.dataset.a === 'dup') { await saveProject({ ...structuredClone(p), id: uid(), name: p.name + ' ' + t('(kopie)'), created: Date.now() }); reload(); }
    if (b.dataset.a === 'exp') await saveFile(p.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() + '.huisplan', JSON.stringify(p), t('Huisplan-project'), 'huisplan');
    if (b.dataset.a === 'del' && await confirmBox(t('Project verwijderen?'), t('"{n}" wordt definitief verwijderd. Exporteer het eerst als je het wilt bewaren.', { n: p.name }))) {
      await deleteProject(p.id); reload();
    }
  };
  if (startNew) newProject();
}
