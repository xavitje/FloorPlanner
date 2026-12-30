// Meubelmaker: a separate screen to design your own furniture from parts.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { M } from './catalog.js';
import { t } from './i18n.js';
import { S } from './settings.js';
import { $, uid, esc, toast, confirmBox } from './util.js';
import { saveDesign, saveMaterial } from './store.js';
import { importMaterial } from './matimport.js';
import { renderThumb } from './thumbs.js';
import { buildParts, registerDesign, registerMaterial, normalize, fromTemplate, newPart, TEMPLATES, SHAPES, MATS, MAT_NAMES, KINDS, MYMATS } from './designs.js';

const cm = v => Math.round(v * 1000) / 10; // metres → cm with one decimal
const SNAP = 0.02; // parts within 2 cm line up

// d: existing design to edit, or null for a new one. onClose(savedDesign|null, isNew)
export function openDesigner(root, d, { onClose }) {
  const isNew = !d;
  let D = d ? JSON.parse(JSON.stringify(d)) : null, sel = null, dirty = false, mode = 'translate', keep = null;
  root.innerHTML = `
  <div class="ed dz">
    <header class="top"><div class="menubar">
      <button id="dzback" class="ghost">← ${t('Terug')}</button>
      <b class="dztitle">${t('Meubelmaker')}</b>
      <input id="dzname" aria-label="${t('Naam')}" placeholder="${t('Naam van je meubel')}">
      <span class="sp"></span>
      <button id="dzundo" class="ghost" title="Ctrl+Z">↶ ${t('Ongedaan')}</button><button id="dzredo" class="ghost" title="Ctrl+Y">↷ ${t('Opnieuw')}</button>
      <div class="seg" id="dzmode"><button data-g="translate" title="G">${t('Verplaatsen')}</button><button data-g="rotate" title="R">${t('Draaien')}</button><button data-g="scale" title="S">${t('Schalen')}</button></div>
      <button id="dzsave" class="primary">${t('Opslaan')}</button>
    </div></header>
    <aside id="dzside"></aside>
    <main id="dzview"><div id="dzhint"></div><div id="dzsize"></div></main>
    <aside id="dzprops"></aside>
  </div>`;
  const side = $('#dzside', root), props = $('#dzprops', root), view = $('#dzview', root);

  // ---------- 3D ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.shadowMap.enabled = S.quality !== 'low';
  view.prepend(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(document.documentElement.dataset.theme === 'dark' ? 0x1b2026 : 0xe6eaec);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8070, 2.3));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(2, 4, 3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 }); scene.add(sun);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.18 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const grid = new THREE.GridHelper(6, 60, 0x9aa4ad, 0xc3cad0); grid.material.transparent = true; grid.material.opacity = 0.5; scene.add(grid);
  const cam = new THREE.PerspectiveCamera(40, 1, 0.01, 100); cam.position.set(1.8, 1.4, 2.2);
  const orbit = new OrbitControls(cam, renderer.domElement); orbit.target.set(0, 0.4, 0); orbit.enableDamping = true;
  const gizmo = new TransformControls(cam, renderer.domElement);
  gizmo.setTranslationSnap(0.01); gizmo.setRotationSnap(THREE.MathUtils.degToRad(15)); gizmo.setSize(0.8);
  scene.add(gizmo.getHelper());
  const group = new THREE.Group(); scene.add(group);
  const main = M(0x8a8a8a); main.name = 'main';
  let meshes = {};
  const outline = new THREE.BoxHelper(undefined, 0x1a73e8); outline.visible = false; scene.add(outline);

  function rebuild() {
    gizmo.detach(); group.clear(); meshes = {};
    main.color.set(D.color);
    for (const m of buildParts(D, group, main)) { m.castShadow = m.receiveShadow = true; meshes[m.userData.pid] = m; }
    if (sel && meshes[sel]) { gizmo.attach(meshes[sel]); outline.setFromObject(meshes[sel]); outline.visible = true; } else { sel = null; outline.visible = false; }
    const b = new THREE.Box3().setFromObject(group);
    $('#dzsize', root).textContent = b.isEmpty() ? '' : `${cm(b.max.x - b.min.x)} × ${cm(b.max.z - b.min.z)} × ${cm(b.max.y - b.min.y)} cm`;
  }
  // gizmo: live feedback while dragging, values written back and snapped when let go
  gizmo.addEventListener('dragging-changed', e => { orbit.enabled = !e.value; if (!e.value) commitGizmo(); });
  gizmo.addEventListener('objectChange', () => { if (sel) outline.setFromObject(meshes[sel]); });
  function commitGizmo() {
    const m = meshes[sel], p = part(sel); if (!m || !p) return;
    if (mode === 'scale') {
      const unitGeo = !['box', 'rbox', 'cushion'].includes(p.shape); // unit geometries carry their size in the scale
      const f = unitGeo ? [m.scale.x / p.w, m.scale.y / p.h, m.scale.z / p.d] : [m.scale.x, m.scale.y, m.scale.z];
      p.w = Math.max(0.005, p.w * f[0]); p.h = Math.max(0.005, p.h * f[1]); p.d = Math.max(0.005, p.d * f[2]);
    }
    p.x = m.position.x; p.y = m.position.y; p.z = m.position.z;
    const deg = v => Math.round(THREE.MathUtils.radToDeg(v));
    p.rx = deg(m.rotation.x); p.ry = deg(m.rotation.y); p.rz = deg(m.rotation.z);
    if (mode === 'translate') snap(p);
    changed();
  }
  // line the part up with the floor and with faces of other parts within 2 cm
  function snap(p) {
    rebuild();
    const mb = new THREE.Box3().setFromObject(meshes[p.id]), off = [0, 0, 0], ax = ['x', 'y', 'z'];
    const others = Object.values(meshes).filter(m => m.userData.pid !== p.id).map(m => new THREE.Box3().setFromObject(m));
    ax.forEach((a, i) => {
      let best = a === 'y' && Math.abs(mb.min.y) < SNAP ? -mb.min.y : null;
      for (const ob of others) {
        const near = ax.filter(o => o !== a).every(o => mb.min[o] < ob.max[o] + 0.05 && mb.max[o] > ob.min[o] - 0.05);
        if (!near) continue;
        for (const mine of [mb.min[a], mb.max[a]]) for (const t2 of [ob.min[a], ob.max[a]]) {
          const dlt = t2 - mine;
          if (Math.abs(dlt) < SNAP && (best === null || Math.abs(dlt) < Math.abs(best))) best = dlt;
        }
      }
      if (best) off[i] = best;
    });
    p.x += off[0]; p.y += off[1]; p.z += off[2];
  }

  // ---------- data ----------
  const part = id => D?.parts.find(p => p.id === id);
  let undo = [], redo = [];
  function changed(keepTpl) {
    if (D.tpl && !keepTpl) { D.tpl = null; toast(t('Sjabloon losgelaten: je bewerkt nu de losse onderdelen')); }
    undo.push(snap0); if (undo.length > 100) undo.shift(); redo = []; snap0 = JSON.stringify(D); dirty = true;
    rebuild(); renderSide(); renderProps(); updUndo();
  }
  let snap0 = '';
  function restore(s) { D = JSON.parse(s); snap0 = s; if (!part(sel)) sel = null; rebuild(); renderSide(); renderProps(); updUndo(); dirty = true; }
  const updUndo = () => { $('#dzundo', root).disabled = !undo.length; $('#dzredo', root).disabled = !redo.length; };
  function doUndo() { if (undo.length) { redo.push(snap0); restore(undo.pop()); } }
  function doRedo() { if (redo.length) { undo.push(snap0); restore(redo.pop()); } }
  function select(id) { sel = id; rebuild(); renderSide(); renderProps(); }
  function setTemplate(key) {
    const T = TEMPLATES[key], r = fromTemplate(key);
    // starting over keeps the id (placed copies update) and a name the user typed
    const own = keep && !Object.values(TEMPLATES).some(x => t(x.name) === keep.name) ? keep.name : null;
    D = { id: keep?.id || uid(), name: own || t(T.name), kind: T.kind, color: T.color, top: false, light: false, ...r };
    $('#dzname', root).value = D.name; sel = null; undo = []; redo = []; snap0 = JSON.stringify(D);
    rebuild(); renderSide(); renderProps(); updUndo(); frame();
  }
  function frame() {
    const b = new THREE.Box3().setFromObject(group); if (b.isEmpty()) return;
    const s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), r = Math.max(s.x, s.y, s.z, 0.4);
    orbit.target.copy(c); cam.position.set(c.x + r * 1.1, c.y + r * 0.8, c.z + r * 1.5); orbit.update();
  }

  // ---------- left: template sliders, add parts, list of parts ----------
  const thumbs = {};
  function tplThumb(k) {
    if (thumbs[k]) return thumbs[k];
    const g = new THREE.Group(), T = TEMPLATES[k], m = M(T.color);
    buildParts({ parts: fromTemplate(k).parts }, g, m);
    return (thumbs[k] = renderThumb(g));
  }
  function renderSide() {
    if (!D) {
      side.innerHTML = `<h3>${t('Waar begin je mee?')}</h3><div class="dztpl">${Object.entries(TEMPLATES).map(([k, T]) => `<button data-tpl="${k}"><img src="${tplThumb(k)}" alt=""><b>${t(T.name === 'Mijn meubel' ? 'Leeg ontwerp' : T.name)}</b></button>`).join('')}</div>`;
      return;
    }
    const T = D.tpl && TEMPLATES[D.tpl];
    side.innerHTML = `
      ${T && T.params.length ? `<h3>${t(T.name)} — ${t('maten en opties')}</h3>${T.params.map(q => q.type === 'range'
        ? `<label class="fld"><span>${t(q.label)} <b>${D.params[q.key]}${q.unit ? ' ' + q.unit : ''}</b></span><input type="range" data-param="${q.key}" min="${q.min}" max="${q.max}" step="${q.step}" value="${D.params[q.key]}"></label>`
        : `<label class="fld">${t(q.label)}<select data-param="${q.key}">${q.options.map(([v, n]) => `<option value="${v}" ${String(D.params[q.key]) === v ? 'selected' : ''}>${t(n)}</option>`).join('')}</select></label>`).join('')}
        <p class="mut small">${t('Wil je één onderdeel apart aanpassen? Klik het aan in beeld; het sjabloon wordt dan losgelaten.')}</p>` : ''}
      <h3>${t('Onderdeel toevoegen')}</h3>
      <div class="dzadd">${Object.entries(SHAPES).map(([k, n]) => `<button data-add="${k}">${t(n)}</button>`).join('')}</div>
      <h3>${t('Onderdelen')} <small class="mut">(${D.parts.length})</small></h3>
      <ul class="dzlist">${D.parts.map((p, i) => `<li><button data-sel="${p.id}" class="${p.id === sel ? 'on' : ''}"><i style="background:${p.mat === 'main' ? D.color : p.mat.startsWith('x:') ? `url(${MYMATS[p.mat.slice(2)]?.data.diff}) center/cover` : '#' + (MATS[p.mat]?.color.getHexString() || '888')}"></i>${t(SHAPES[p.shape])} ${i + 1}<small>${cm(p.w)}×${cm(p.d)}×${cm(p.h)}</small></button></li>`).join('')}</ul>
      <button id="dznewtpl" class="ghost wide">${t('Opnieuw beginnen met een sjabloon…')}</button>`;
  }
  side.addEventListener('input', e => {
    const k = e.target.dataset.param; if (!k) return;
    D.params[k] = e.target.value;
    const label = e.target.closest('.fld')?.querySelector('b'), q = TEMPLATES[D.tpl].params.find(x => x.key === k);
    if (label && q.type === 'range') label.textContent = e.target.value + (q.unit ? ' ' + q.unit : '');
    D.parts = fromTemplate(D.tpl, D.params).parts; sel = null; rebuild(); renderProps();
  });
  side.addEventListener('change', e => { if (e.target.dataset.param) { changed(true); } });
  side.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tpl) return setTemplate(b.dataset.tpl);
    if (b.dataset.sel) return select(b.dataset.sel);
    if (b.dataset.add) {
      const box = new THREE.Box3().setFromObject(group), p = newPart(b.dataset.add, [0, box.isEmpty() ? 0 : box.max.y, 0]);
      D.parts.push(p); sel = p.id; changed(); return;
    }
    if (b.id === 'dznewtpl' && (!dirty || await confirmBox(t('Opnieuw beginnen?'), t('Je huidige ontwerp gaat dan verloren. Dit kun je niet ongedaan maken.'), t('Opnieuw beginnen')))) {
      keep = { id: D.id, name: D.name }; D = null; sel = null; gizmo.detach(); group.clear(); outline.visible = false; renderSide(); renderProps();
    }
  });

  // ---------- right: properties of the selected part, or of the whole design ----------
  const num = (k, v, label, step = 0.5) => `<label>${t(label)}<input type="number" data-k="${k}" value="${v}" step="${step}"></label>`;
  function renderProps() {
    if (!D) { props.innerHTML = `<p class="mut">${t('Kies links een sjabloon om te beginnen. Je kunt alles daarna aanpassen.')}</p>`; return; }
    const p = part(sel);
    if (!p) {
      props.innerHTML = `<h3>${t('Meubel')}</h3>
        <label class="fld">${t('Soort')}<select id="dzkind">${Object.entries(KINDS).map(([k, [n]]) => `<option value="${k}" ${D.kind === k ? 'selected' : ''}>${t(n)}</option>`).join('')}</select></label>
        <label class="fld">${t('Hoofdkleur')}<input type="color" id="dzcolor" value="${D.color}"></label>
        <p class="mut small">${t('De hoofdkleur kun je later per geplaatst meubel nog veranderen. Met de plugin Realistisch wordt een bank of stoel in de hoofdkleur stof.')}</p>
        <label class="chk"><input type="checkbox" id="dztop" ${D.top ? 'checked' : ''}> ${t('Op een oppervlak zetten (zoals een lamp op een kast)')}</label>
        <label class="chk"><input type="checkbox" id="dzlight" ${D.light ? 'checked' : ''}> ${t('Geeft licht als het donker is')}</label>
        <p class="mut small">${t('Klik een onderdeel aan om het te bewerken. Sneltoetsen: G verplaatsen, R draaien, S schalen, Ctrl+D dupliceren, M spiegelen, Delete verwijderen.')}</p>`;
      return;
    }
    const bottom = p.y - p.h / 2, own = p.mat?.startsWith('x:') && MYMATS[p.mat.slice(2)]?.data;
    props.innerHTML = `<h3>${t(SHAPES[p.shape])}</h3>
      <label class="fld">${t('Vorm')}<select data-k="shape">${Object.entries(SHAPES).map(([k, n]) => `<option value="${k}" ${p.shape === k ? 'selected' : ''}>${t(n)}</option>`).join('')}</select></label>
      <div class="dznums"><b>${t('Maten (cm)')}</b>${num('w', cm(p.w), 'Breedte')}${num('d', cm(p.d), 'Diepte')}${num('h', cm(p.h), 'Hoogte')}</div>
      <div class="dznums"><b>${t('Plaats (cm)')}</b>${num('x', cm(p.x), 'Links/rechts')}${num('z', cm(p.z), 'Voor/achter')}${num('bottom', cm(bottom), 'Onderkant')}</div>
      <div class="dznums"><b>${t('Draaiing (°)')}</b>${num('rx', p.rx || 0, 'X', 15)}${num('ry', p.ry || 0, 'Y', 15)}${num('rz', p.rz || 0, 'Z', 15)}</div>
      ${p.shape === 'rbox' ? `<label class="fld">${t('Afronding (cm)')}<input type="number" data-k="r" value="${cm(p.r ?? 0.02)}" step="0.5" min="0"></label>` : ''}
      ${p.shape === 'cone' ? `<label class="fld">${t('Bovenkant smaller')} <input type="range" data-k="taper" min="0.1" max="1" step="0.05" value="${p.taper ?? 0.6}"></label>` : ''}
      <div class="fld">${t('Materiaal')}<div class="dzmats">${Object.keys(MATS).map(k => `<button data-mat="${k}" class="${p.mat === k ? 'on' : ''}" title="${t(MAT_NAMES[k])}"><i style="background:${k === 'main' ? D.color : '#' + MATS[k].color.getHexString()}"></i>${t(MAT_NAMES[k])}</button>`).join('')}</div></div>
      <div class="fld">${t('Mijn materialen')}<div class="dzmats">${Object.values(MYMATS).map(({ data: m }) => `<button data-mat="x:${m.id}" class="${p.mat === 'x:' + m.id ? 'on' : ''}" title="${esc(m.name)}"><i style="background:url(${m.diff}) center/cover"></i>${esc(m.name)}</button>`).join('')}<button data-act="import" class="ghost">＋ ${t('Importeren…')}</button></div></div>
      ${own ? `<div class="dznums"><b>${esc(own.name)}</b><label>${t('Tegel (cm)')}<input type="number" data-mk="tile" min="1" step="1" value="${Math.round(own.tile * 100)}"></label><label>${t('Kleur')}<input type="color" data-mk="tint" value="${own.tint || '#ffffff'}"></label>${own.roughMap ? '' : `<label>${t('Glans')}<select data-mk="rough">${[[0.9, 'Mat'], [0.6, 'Zijdeglans'], [0.3, 'Glanzend'], [0.1, 'Hoogglans']].map(([v, n]) => `<option value="${v}" ${Math.abs(own.rough - v) < 0.01 ? 'selected' : ''}>${t(n)}</option>`).join('')}</select></label>`}</div>` : ''}
      <div class="two"><button data-act="dup">${t('Dupliceren')}</button><button data-act="mirror">${t('Spiegelen')}</button></div>
      <div class="two"><button data-act="drop">${t('Laten zakken')}</button><button data-act="del" class="danger">${t('Verwijderen')}</button></div>
      <button data-act="none" class="ghost">${t('Klaar met dit onderdeel')}</button>`;
  }
  props.addEventListener('change', e => {
    const el = e.target;
    if (el.id === 'dzkind') { D.kind = el.value; return changed(true); }
    if (el.id === 'dzcolor') { D.color = el.value; return changed(true); }
    if (el.id === 'dztop') { D.top = el.checked; return changed(true); }
    if (el.id === 'dzlight') { D.light = el.checked; return changed(true); }
    if (el.dataset.mk) { // tune an own material: applies everywhere it is used
      const m = MYMATS[part(sel).mat.slice(2)].data;
      if (el.dataset.mk === 'tile') m.tile = Math.max(0.01, (+el.value || 50) / 100); else if (el.dataset.mk === 'tint') m.tint = el.value; else m.rough = +el.value;
      saveMaterial(m).then(() => { registerMaterial(m); rebuild(); dirty = true; });
      return;
    }
    const p = part(sel), k = el.dataset.k; if (!p || !k) return;
    if (k === 'shape') p.shape = el.value;
    else if (k === 'taper') p.taper = +el.value;
    else if (['rx', 'ry', 'rz'].includes(k)) p[k] = +el.value || 0;
    else {
      const v = (+el.value || 0) / 100;
      if (k === 'bottom') p.y = v + p.h / 2;
      else if (['w', 'd', 'h'].includes(k)) { const b0 = p.y - p.h / 2; p[k] = Math.max(0.005, v); if (k === 'h') p.y = b0 + p.h / 2; } // height grows upwards
      else p[k] = v;
    }
    changed();
  });
  props.addEventListener('click', e => {
    const b = e.target.closest('button'), p = part(sel); if (!b || !p) return;
    if (b.dataset.mat) { p.mat = b.dataset.mat; return changed(); }
    const act = b.dataset.act;
    if (act === 'import') return importMaterial().then(m => { if (m) { p.mat = 'x:' + m.id; changed(); } });
    if (act === 'dup') duplicate(p);
    else if (act === 'mirror') mirror(p);
    else if (act === 'del') remove();
    else if (act === 'drop') drop(p);
    else if (act === 'none') select(null);
  });
  function duplicate(p) { const c = { ...p, id: 'p' + uid() }; c.x += Math.max(0.05, p.w * 0.5); D.parts.push(c); sel = c.id; changed(); }
  // copy on the other side of the middle (x = 0), like the left and right legs of a chair
  function mirror(p) { const c = { ...p, id: 'p' + uid(), x: -p.x, ry: -(p.ry || 0), rz: -(p.rz || 0) }; D.parts.push(c); sel = c.id; changed(); }
  function remove() { D.parts = D.parts.filter(q => q.id !== sel); sel = null; changed(); }
  // move down until it rests on the floor or on the part underneath
  function drop(p) {
    rebuild();
    const mb = new THREE.Box3().setFromObject(meshes[p.id]);
    let floorY = 0;
    for (const m of Object.values(meshes)) {
      if (m.userData.pid === p.id) continue;
      const ob = new THREE.Box3().setFromObject(m);
      if (ob.max.y <= mb.min.y + 0.001 && mb.min.x < ob.max.x && mb.max.x > ob.min.x && mb.min.z < ob.max.z && mb.max.z > ob.min.z) floorY = Math.max(floorY, ob.max.y);
    }
    p.y -= mb.min.y - floorY; changed();
  }

  // ---------- picking in the 3D view ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let down = null;
  renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4 || gizmo.dragging || !D) return;
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, cam);
    const hit = ray.intersectObjects(Object.values(meshes), false)[0];
    select(hit ? hit.object.userData.pid : null);
  });
  function setGizmo(m) { mode = m; gizmo.setMode(m); root.querySelectorAll('#dzmode button').forEach(b => b.classList.toggle('on', b.dataset.g === m)); }
  $('#dzmode', root).addEventListener('click', e => { const g = e.target.closest('button')?.dataset.g; if (g) setGizmo(g); });
  setGizmo('translate');

  function key(e) {
    if (e.target.matches('input, select, textarea')) return;
    const k = e.key.toLowerCase(), p = part(sel);
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); }
    else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); doRedo(); }
    else if ((e.ctrlKey || e.metaKey) && k === 'd' && p) { e.preventDefault(); duplicate(p); }
    else if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); save(); }
    else if (k === 'g') setGizmo('translate');
    else if (k === 'r') setGizmo('rotate');
    else if (k === 's') setGizmo('scale');
    else if (k === 'm' && p) mirror(p);
    else if ((k === 'delete' || k === 'backspace') && p) remove();
    else if (k === 'escape') select(null);
    else if (k === 'f') frame();
  }
  document.addEventListener('keydown', key);
  $('#dzundo', root).onclick = doUndo; $('#dzredo', root).onclick = doRedo;
  $('#dzname', root).addEventListener('input', e => { if (D) { D.name = e.target.value; dirty = true; } });

  // ---------- save / close ----------
  async function save() {
    if (!D || !D.parts.length) return toast(t('Voeg eerst een onderdeel toe'));
    D.name = $('#dzname', root).value.trim() || t('Mijn meubel');
    const ids = [...new Set(D.parts.filter(p => p.mat?.startsWith('x:')).map(p => p.mat.slice(2)))].filter(id => MYMATS[id]);
    D.mats = Object.fromEntries(ids.map(id => [id, MYMATS[id].data])); // textures travel with the design and the project file
    const out = normalize(JSON.parse(JSON.stringify(D)));
    try { await saveDesign(out); } catch (e) { console.error(e); return toast(t('Opslaan mislukt') + ': ' + e); }
    registerDesign(out); dirty = false;
    close(); onClose(out, isNew);
  }
  $('#dzsave', root).onclick = save;
  $('#dzback', root).onclick = async () => {
    if (dirty && !(await confirmBox(t('Sluiten zonder opslaan?'), t('Je wijzigingen aan dit meubel gaan verloren.'), t('Sluiten')))) return;
    close(); onClose(null, isNew);
  };
  function resize() {
    const w = view.clientWidth, h = view.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize); ro.observe(view);
  function close() { document.removeEventListener('keydown', key); ro.disconnect(); renderer.setAnimationLoop(null); gizmo.dispose(); orbit.dispose(); renderer.dispose(); }

  $('#dzhint', root).textContent = t('Klik een onderdeel aan en sleep aan de pijlen. Rechtermuis of slepen in het lege vlak = draaien om het meubel, scroll = zoomen.');
  setTimeout(() => $('#dzhint', root)?.classList.add('gone'), 8000);
  if (D) { $('#dzname', root).value = D.name; snap0 = JSON.stringify(D); rebuild(); frame(); }
  renderSide(); renderProps(); updUndo();
  renderer.setAnimationLoop(() => { orbit.update(); if (sel && meshes[sel]) outline.setFromObject(meshes[sel]); renderer.render(scene, cam); });
  return { debug: { get D() { return D; }, select, setTemplate, save, scene, cam, orbit } };
}
