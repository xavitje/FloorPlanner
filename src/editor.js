import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { usedDesigns } from './designs.js';
import { CAT, CATS, M } from './catalog.js';
import { wallMesh, roomMesh, roomLabel, underlayMesh, itemMesh, itemSize, itemName, cutOpening, openingDefaults, OPEN_KINDS } from './world.js';
import { importModel, loadModel, exportGLB } from './models.js';
import { makePdf, bounds } from './pdf.js';
import { CABLE_TYPES, cableLen, wallCrossings, cablesCsv } from './cables.js';
import { saveProject, pickFile, saveFile, listPacks, savePack, download, modelKind, isTauri } from './store.js';
import { importPack } from './library.js';
import { readPlan, pdfUnderlay, PLAN_EXT } from './plans.js';
import { fillThumbs } from './thumbs.js';
import { Walker } from './fp.js';
import { S, setSettings, onSettings, applyTheme } from './settings.js';
import { sunPos } from './sun.js';
import { openSettings, showShortcuts, showAbout, reloadApp } from './settings-ui.js';
import { checkUpdate, pluginCatalog } from './update.js';
import { t, locale } from './i18n.js';
import { runHooks, optionFields, fieldsHtml, readField, setOpt, hasProjectOptions, plugins } from './plugins.js';
import { $, uid, esc, modal, confirmBox, toast, polyArea, polyCentroid, inPoly, fmtM, fmtM2, num } from './util.js';

const SW = ['#efe9df', '#d9d2c5', '#c8a77a', '#9a7550', '#2a2a2a', '#7d8287', '#9fb3c8', '#5d7a8c', '#3e4a5c', '#6d7b6a', '#6f8f5f', '#c4826a', '#e0b84a', '#b33b3b'];
const ROOMC = ['#e2d6b8', '#e9e1cc', '#c6ddb0', '#a9bfd9', '#b7c5d6', '#c9b8a2', '#d6d6d6', '#f0cfc0', '#e6d9ef'];
const TOOLS = () => [['select', t('Selecteren')], ...KINDS()];
const KINDS = () => [['wall', t('Muur')], ['window', t('Raam')], ['door', t('Deur')], ['glassdoor', t('Glazen deur')], ['opening', t('Opening')]];
const fname = P => P.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'huisplan';

export function openEditor(root, P, { onBack, onNew, startMode, rerender, onDesign, place }) {
  // variants: alternative furniture layouts; P.items is the current one, the others keep their own items
  if (!P.variants?.length) { P.variants = [{ id: uid(), name: t('Indeling') + ' A', items: null }]; P.cur = P.variants[0].id; }
  const MODES = [['meubels', t('Inrichten')], ['muren', t('Muren, ramen & deuren')], ['kamers', t('Kamers')], ['plattegrond', t('Plattegrond')], ['meten', t('Meten')], ['kabels', t('Kabels')]];
  root.innerHTML = `
  <div class="ed">
    <header class="top">
      <div class="menubar">
        <button id="back" class="ghost" title="${t('Terug naar projecten')}">← ${t('Projecten')}</button>
        <nav class="menus" id="menus">${[['file', t('Bestand')], ['edit', t('Bewerken')], ['view', t('Beeld')], ['insert', t('Invoegen')], ['plug', t('Plugins')], ['help', t('Help')]].map(([k, n]) => `<button data-menu="${k}">${n}</button>`).join('')}</nav>
        <input id="pname" aria-label="${t('Projectnaam')}" value="${esc(P.name)}">
        <span class="sp"></span>
        <div class="quick" id="quick">
          <button data-q="snap" title="${t('Uitlijnen op raster, hoeken en punten')}">${t('Snappen')}</button>
          <button data-q="labels">${t('Kamernamen')}</button>
          <button data-q="low">${t('Muren laag')}</button>
          <select id="qlight" title="${t('Licht')}" aria-label="${t('Licht')}">${[['day', t('Dag')], ['evening', t('Avond')], ['night', t('Nacht')], ['sun', t('Zon (tijd)')]].map(([k, n]) => `<option value="${k}" ${S.light === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
          <button data-q="theme" title="${t('Licht of donker thema')}">${t('Donker')}</button>
          <button id="settings">${t('Instellingen')}</button>
        </div>
      </div>
      <div class="toolbar">
        <nav class="tabs" id="modes">${MODES.map(([k, n]) => `<button data-m="${k}">${n}</button>`).join('')}</nav>
        <span class="sp"></span>
        <select id="variant" title="${t('Variant (andere indeling)')}" aria-label="${t('Variant')}"></select>
        <button id="undo" class="ghost" title="${t('Ongedaan maken')} (Ctrl+Z)">↶ ${t('Ongedaan')}</button>
        <button id="redo" class="ghost" title="${t('Opnieuw')} (Ctrl+Y)">↷ ${t('Opnieuw')}</button>
        <div class="seg"><button id="v3d" title="1">3D</button><button id="vtop" title="2">${t('Bovenaf')}</button><button id="vwalk" title="3">${t('Rondlopen')}</button></div>
        <button id="exp" class="primary">${t('Exporteren')}</button>
      </div>
    </header>
    <aside id="side"></aside>
    <main id="view"><div id="hint"></div><div id="fps" hidden></div><div id="measure" hidden></div><div id="panel" hidden></div>
      <div id="walkui" hidden><div class="cross"></div><div class="whelp"></div></div>
      <button id="walkstart" hidden></button>
      <div id="sunbar" hidden>
        <span aria-hidden="true">☀</span>
        <input type="range" id="sunh" min="5" max="22" step="0.25" aria-label="${t('Tijd')}"><b id="suntime"></b>
        <select id="sunm" aria-label="${t('Maand')}">${['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'].map((m, i) => `<option value="${i + 1}">${t(m)}</option>`).join('')}</select>
        <label>${t('Noorden')} <input type="range" id="sunn" min="0" max="355" step="5"></label><span id="compass" title="${t('Noorden')}">N↑</span>
        <span id="suninfo" class="muted"></span>
      </div>
    </main>
  </div>`;
  const view = $('#view', root), side = $('#side', root), panel = $('#panel', root), hint = $('#hint', root), measure = $('#measure', root);

  // ---------- three.js setup ----------
  const scene = new THREE.Scene();
  const q = S.quality;
  const renderer = new THREE.WebGLRenderer({ antialias: q !== 'low', preserveDrawingBuffer: true });
  renderer.setPixelRatio(q === 'low' ? 1 : Math.min(devicePixelRatio, q === 'high' ? 2 : 1.5));
  const shadowsOn = () => q === 'high' || (S.light === 'sun' && q !== 'low'); // sunlight is pointless without shadows
  renderer.shadowMap.enabled = shadowsOn();
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  view.prepend(renderer.domElement);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8070, 2.2); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(8, 15, 4); scene.add(sun, sun.target);
  sun.castShadow = shadowsOn(); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), M(0xc9d0c8));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.03; ground.receiveShadow = true; scene.add(ground);

  const gRoof = new THREE.Group(), gWalls = new THREE.Group(), gRooms = new THREE.Group(), gItems = new THREE.Group(), gUnder = new THREE.Group(), gHelp = new THREE.Group(), gMeas = new THREE.Group(), gLamps = new THREE.Group(), gCables = new THREE.Group();
  scene.add(gRoof, gWalls, gRooms, gItems, gUnder, gHelp, gMeas, gLamps, gCables);

  const persp = new THREE.PerspectiveCamera(45, 1, 0.1, 500);
  const ortho = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 500);
  const fpCam = new THREE.PerspectiveCamera(72, 1, 0.05, 300);
  let cam = persp, viewMode = '3d', hh = 10;

  // ---------- state ----------
  let mode = 'meubels', sel = null, selWall = null, selRoom = null, chain = null, roomPts = [], calib = null, drag = null, down = null, measA = null;
  let wallKind = P.walls.length ? 'select' : 'wall', wallTh = S.wallTh / 100, lowWalls = false;
  const itemObjs = new Map(), modelCache = {}, measures = [];
  let selCable = null, cDraw = null, cDrag = null, cablesOn = false; // cablesOn: also show cables outside the Kabels mode
  P.cables ||= [];
  let packs = [];
  const snap0 = () => JSON.stringify({ walls: P.walls, rooms: P.rooms, items: P.items, wallH: P.wallH, variants: P.variants, cur: P.cur, opt: P.opt || {}, cables: P.cables }); // underlay and sun stay out: image data / slider moves
  let hist = [snap0()], hi = 0;

  // ---------- rebuild ----------
  const clear = g => { while (g.children.length) g.remove(g.children[0]); };
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xff7a00, transparent: true, opacity: 0.45, depthWrite: false }));
  mark.rotation.x = -Math.PI / 2; mark.position.y = 0.012;
  const dark = () => document.documentElement.dataset.theme === 'dark';
  function shadows(g) { if (shadowsOn()) g.traverse(o => { if (o.isMesh && !o.material.transparent) { o.castShadow = true; o.receiveShadow = true; } }); }
  function rebuildWalls() {
    clear(gWalls);
    for (const w of P.walls) { const g = wallMesh(w, P.wallH); runHooks('wall', g, w, P); gWalls.add(g); }
    const w = P.walls.find(w => w.id === selWall);
    if (w) {
      const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), m = new THREE.Mesh(new THREE.BoxGeometry(L, 0.02, w.th + 0.06), new THREE.MeshBasicMaterial({ color: 0xff7a00 }));
      m.position.set((w.a[0] + w.b[0]) / 2, P.wallH + 0.02, (w.a[1] + w.b[1]) / 2); m.rotation.y = -Math.atan2(w.b[1] - w.a[1], w.b[0] - w.a[0]);
      gWalls.add(m);
    }
    gWalls.scale.y = gRoof.scale.y = lowWalls && viewMode !== 'walk' ? 0.35 : 1;
    shadows(gWalls);
  }
  function rebuildRooms() {
    clear(gRooms); buildRoof();
    for (const r of P.rooms) {
      const m = roomMesh(r);
      if (r.id === selRoom) m.material.color.lerp(new THREE.Color(0xff7a00), 0.35);
      m.receiveShadow = shadowsOn();
      runHooks('room', m, r, P);
      gRooms.add(m);
      if (r.name && S.labels) gRooms.add(roomLabel(r, false));
    }
  }
  function rebuildItems() {
    clear(gItems); itemObjs.clear();
    for (const it of P.items) { const g = itemMesh(it, P.models, modelCache); if (g) { runHooks('item', g, it, P); gItems.add(g); itemObjs.set(it.id, g); } }
    shadows(gItems); showMark(); applyLight();
  }
  function rebuildUnder() { clear(gUnder); if (P.underlay?.show) gUnder.add(underlayMesh(P.underlay)); }
  const rebuildAll = () => { rebuildWalls(); rebuildRooms(); rebuildItems(); rebuildUnder(); rebuildCables(); fitShadow(); };
  const shC = new THREE.Vector3(), sunDir = new THREE.Vector3(0.6, 1, 0.3);
  let shR = 10;
  function fitShadow() {
    const bb = bounds(P);
    shC.set((bb.x1 + bb.x2) / 2, 0, (bb.z1 + bb.z2) / 2); shR = Math.max(bb.x2 - bb.x1, bb.z2 - bb.z1) / 2 + 2;
    placeSun();
  }
  function placeSun() {
    if (S.light !== 'sun') sunDir.set(shR * 0.6, 20, shR * 0.3).normalize();
    const dist = shR + 25;
    sun.target.position.copy(shC); sun.position.copy(shC).addScaledVector(sunDir, dist);
    Object.assign(sun.shadow.camera, { left: -shR, right: shR, top: shR, bottom: -shR, near: 1, far: dist + shR + 10 }); sun.shadow.camera.updateProjectionMatrix();
  }
  const sunOpts = () => ({ hour: 14, month: 6, north: 0, ...P.sun });

  // Day / evening / night. At night the lamps in the room light up.
  function applyLight() {
    if (renderer.shadowMap.enabled !== shadowsOn()) { // switching to or from sunlight: shaders must be rebuilt with or without shadows
      renderer.shadowMap.enabled = sun.castShadow = shadowsOn();
      scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); });
      return rebuildAll();
    }
    $('#sunbar', root).hidden = S.light !== 'sun';
    buildRoof();
    if (S.light === 'sun') return applySun();
    placeSun();
    const L = S.light, d = dark();
    hemi.intensity = { day: 2.2, evening: 1.1, night: 0.25 }[L];
    hemi.color.set(L === 'evening' ? 0xffd6a8 : L === 'night' ? 0x8090c0 : 0xffffff);
    sun.intensity = { day: 1.4, evening: 1.1, night: 0.05 }[L];
    sun.color.set(L === 'evening' ? 0xffa060 : 0xffffff);
    scene.background = new THREE.Color(L === 'night' ? 0x0d1220 : L === 'evening' ? (d ? 0x3a2a24 : 0xe8c9a8) : d ? 0x1b2026 : 0xdfe5e8);
    ground.material.color.set(L === 'night' || d ? 0x2b3036 : 0xc9d0c8);
    clear(gLamps);
    if (L !== 'day') lamps(L);
  }

  // Real sun for a time and month; the plan's north can be turned.
  // invisible roof that only casts shadow, so sunlight comes in through the windows and not from above
  const roofM = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
  function buildRoof() {
    clear(gRoof);
    if (S.light !== 'sun') return;
    for (const r of P.rooms) {
      const geo = new THREE.ShapeGeometry(new THREE.Shape(r.pts.map(([x, z]) => new THREE.Vector2(x, z)))).rotateX(Math.PI / 2).translate(0, P.wallH - 0.005, 0);
      const m = new THREE.Mesh(geo, roofM); m.castShadow = true; gRoof.add(m);
    }
  }
  function applySun() {
    const o = sunOpts(), { alt, az } = sunPos(o.month, o.hour), d = dark();
    const nr = o.north * Math.PI / 180, a = az * Math.PI / 180, ca = Math.cos(alt * Math.PI / 180);
    // north points up in the plan (-z) when north = 0, turned clockwise
    sunDir.set(ca * (Math.cos(a) * Math.sin(nr) + Math.sin(a) * Math.cos(nr)), Math.sin(alt * Math.PI / 180), ca * (-Math.cos(a) * Math.cos(nr) + Math.sin(a) * Math.sin(nr))).normalize();
    placeSun();
    const up = Math.max(0, Math.sin(alt * Math.PI / 180)), low = THREE.MathUtils.clamp(alt / 20, 0, 1);
    sun.intensity = alt > 0 ? 3.6 * Math.min(1, up * 3) : 0;
    sun.color.set(0xffa060).lerp(new THREE.Color(0xfff6ea), low);
    hemi.intensity = alt > -4 ? 0.25 + 0.6 * Math.min(1, up * 2.5) : 0.25; // low, so sun patches stand out from the shade
    hemi.color.set(alt < -4 ? 0x8090c0 : 0xffd6a8).lerp(new THREE.Color(0xffffff), low);
    scene.background = new THREE.Color(alt < -4 ? 0x0d1220 : alt < 8 ? (d ? 0x3a2a24 : 0xe8c9a8) : d ? 0x1b2026 : 0xdfe5e8);
    ground.material.color.set(alt < -4 || d ? 0x2b3036 : 0xc9d0c8);
    const hh = Math.floor(o.hour), mm = Math.round((o.hour - hh) * 60);
    $('#sunh', root).value = o.hour; $('#sunm', root).value = o.month; $('#sunn', root).value = o.north;
    $('#suntime', root).textContent = `${hh}:${String(mm).padStart(2, '0')}`;
    $('#compass', root).style.transform = `rotate(${o.north}deg)`;
    $('#suninfo', root).textContent = alt > 0 ? `${t('zonhoogte')} ${Math.round(alt)}°` : t('zon onder');
    clear(gLamps);
    if (alt < 3) lamps(alt < -4 ? 'night' : 'evening');
  }
  function lamps(L) {
    let n = 0;
    for (const it of P.items) {
      const lh = CAT[it.t]?.lh;
      if (!lh || n++ >= 16) continue; // shortcut: max 16 lights for speed, upgrade to light baking if users need more
      const l = new THREE.PointLight(0xffc98a, L === 'night' ? 6 : 3, 7, 1.6);
      l.position.set(it.x, (it.y || 0) + lh, it.z);
      gLamps.add(l);
    }
  }
  for (const [id, key] of [['sunh', 'hour'], ['sunm', 'month'], ['sunn', 'north']])
    $('#' + id, root).addEventListener('input', e => { P.sun = { ...sunOpts(), [key]: +e.target.value }; applySun(); scheduleSave(); });

  function showMark() {
    mark.parent && mark.parent.remove(mark);
    const it = P.items.find(i => i.id === sel), g = it && itemObjs.get(it.id);
    if (!g) return;
    const s = itemSize(it, P.models);
    mark.scale.set(s.w + 0.12, s.d + 0.12, 1);
    g.add(mark);
  }

  // ---------- history + saving ----------
  let saveT;
  function changed(what = 'all') {
    hist = hist.slice(0, hi + 1); hist.push(snap0()); if (hist.length > 100) hist.shift(); hi = hist.length - 1;
    if (what === 'items') rebuildItems(); else if (what === 'walls') rebuildWalls(); else if (what === 'rooms') rebuildRooms(); else if (what === 'cables') rebuildCables(); else if (what !== 'none') rebuildAll();
    updUndo(); scheduleSave();
  }
  function updUndo() { $('#undo', root).disabled = hi === 0; $('#redo', root).disabled = hi >= hist.length - 1; }
  function scheduleSave() { clearTimeout(saveT); saveT = setTimeout(save, 700); }
  async function save() {
    clearTimeout(saveT);
    P.thumb = shot(360, 240, 'top', 'jpeg', 0.7);
    P.designs = usedDesigns(P); // own furniture travels with the project file
    try { await saveProject(P); } catch (e) { console.error(e); toast(t('Opslaan mislukt') + ': ' + e); }
  }
  function restore(s) {
    Object.assign(P, JSON.parse(s));
    sel = selWall = selRoom = selCable = null; panel.hidden = true;
    sceneHooks(); rebuildAll(); renderSide(); updUndo(); updVariants(); scheduleSave();
  }
  const undo = () => { if (hi > 0) restore(hist[--hi]); };
  const redo = () => { if (hi < hist.length - 1) restore(hist[++hi]); };

  // ---------- cameras ----------
  function fit() {
    const bb = bounds(P), u = P.underlay;
    if (u?.show && (!P.walls.length || calib)) Object.assign(bb, { x1: u.x, z1: u.z, x2: u.x + u.pw * u.mpp, z2: u.z + u.ph * u.mpp });
    const cx = (bb.x1 + bb.x2) / 2, cz = (bb.z1 + bb.z2) / 2, bw = bb.x2 - bb.x1, bh = bb.z2 - bb.z1;
    const a = view.clientWidth / Math.max(1, view.clientHeight);
    hh = Math.max(bh / 2, bw / 2 / a) * 1.12 + 0.5;
    ortho.zoom = 1; ortho.position.set(cx, 60, cz + 0.001); octl.target.set(cx, 0, cz);
    persp.position.set(cx + bw * 0.5 + 5, Math.max(bw, bh) * 0.8 + 4, cz + bh * 0.6 + 6); pctl.target.set(cx, 0, cz);
    resize();
  }
  function resize() {
    const w = view.clientWidth, h = view.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    for (const c of [persp, fpCam]) { c.aspect = w / h; c.updateProjectionMatrix(); }
    ortho.left = -hh * w / h; ortho.right = hh * w / h; ortho.top = hh; ortho.bottom = -hh; ortho.updateProjectionMatrix();
  }
  function setView(v) {
    if (v === 'walk') return startWalk();
    if (walker.active) walker.pc.unlock();
    viewMode = v; cam = v === 'top' ? ortho : persp;
    pctl.enabled = v === '3d'; octl.enabled = v === 'top';
    $('#walkui', root).hidden = true; $('#walkstart', root).hidden = true;
    for (const [id, k] of [['#v3d', '3d'], ['#vtop', 'top'], ['#vwalk', 'walk']]) $(id, root).classList.toggle('on', v === k);
    gWalls.scale.y = gRoof.scale.y = lowWalls ? 0.35 : 1;
    hint.hidden = false;
  }
  const ctl = () => (viewMode === 'top' ? octl : pctl);

  // ---------- first person ----------
  const walker = new Walker(fpCam, renderer.domElement, () => P.walls);
  function startWalk() {
    stopDrawing(); select(null);
    viewMode = 'walk'; cam = fpCam; pctl.enabled = octl.enabled = false; pctl.autoRotate = false;
    gWalls.scale.y = gRoof.scale.y = 1; hint.hidden = true; fpCam.fov = 72; fpCam.updateProjectionMatrix();
    for (const [id, k] of [['#v3d', '3d'], ['#vtop', 'top'], ['#vwalk', 'walk']]) $(id, root).classList.toggle('on', k === 'walk');
    const tg = pctl.target, room = P.rooms.slice().sort((a, b) => polyArea(b.pts) - polyArea(a.pts))[0];
    const [x, z] = room ? polyCentroid(room.pts) : [tg.x, tg.z];
    fpCam.position.set(x, S.eye / 100, z); fpCam.rotation.set(0, Math.PI, 0, 'YXZ');
    const b = $('#walkstart', root);
    b.textContent = t('Klik om te beginnen met rondlopen');
    b.hidden = false;
    walkMeas = false; $('#walkui .whelp', root).textContent = t('WASD of pijltjes = lopen · muis = kijken · Shift = rennen · E of klik = deur open/dicht · M = meten · Esc = stoppen');
  }
  $('#walkstart', root).onclick = () => {
    $('#walkstart', root).hidden = true; $('#walkui', root).hidden = false;
    walker.start(fpCam.position.x, fpCam.position.z, fpCam.rotation.y);
  };
  walker.pc.addEventListener('unlock', () => { if (viewMode === 'walk') { $('#walkui', root).hidden = true; const b = $('#walkstart', root); b.textContent = t('Klik om verder te lopen'); b.hidden = false; } });
  function toggleDoor() {
    const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(0, 0), fpCam); r.far = 3;
    const h = r.intersectObjects(gWalls.children, true)[0];
    const w = h && P.walls.find(w => w.id === h.object.userData.wid && w.kind === 'door');
    if (w) { w.open = (w.open ?? 70) > 20 ? 0 : 70; changed('walls'); }
  }
  renderer.domElement.addEventListener('mousedown', () => {
    if (!walker.active) return;
    if (walkMeas) { ray.setFromCamera(new THREE.Vector2(0, 0), fpCam); measureClick(); } else toggleDoor();
  });
  function toggleWalkMeasure() {
    walkMeas = !walkMeas; measA3 = null; clear(gHelp);
    $('#walkui .whelp', root).textContent = walkMeas ? t('Meten: richt het bolletje en klik op twee punten · M = klaar met meten') : t('WASD of pijltjes = lopen · muis = kijken · Shift = rennen · E of klik = deur open/dicht · M = meten · Esc = stoppen');
  }

  // Render a still (thumbnails, PDF, screenshots).
  function shot(w, h, which = viewMode, fmt = 'png', qual) {
    const prev = renderer.getSize(new THREE.Vector2()), vis = [gHelp.visible, gUnder.visible, gMeas.visible];
    gHelp.visible = gUnder.visible = gMeas.visible = false; mark.visible = false;
    renderer.setSize(w, h, false);
    let c;
    if (which === 'top') {
      const bb = bounds(P), cx = (bb.x1 + bb.x2) / 2, cz = (bb.z1 + bb.z2) / 2, k = Math.max((bb.z2 - bb.z1) / 2, (bb.x2 - bb.x1) / 2 / (w / h)) * 1.08;
      c = new THREE.OrthographicCamera(-k * w / h, k * w / h, k, -k, 0.1, 500); c.position.set(cx, 60, cz + 0.001); c.lookAt(cx, 0, cz);
    } else { c = (which === 'walk' ? fpCam : persp).clone(); c.aspect = w / h; c.updateProjectionMatrix(); }
    renderer.render(scene, c);
    const url = renderer.domElement.toDataURL('image/' + fmt, qual);
    renderer.setSize(prev.x, prev.y, false); [gHelp.visible, gUnder.visible, gMeas.visible] = vis; mark.visible = true;
    resize();
    return url;
  }

  // ---------- picking ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  function aim(e) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, cam);
  }
  const floorPt = () => (ray.ray.intersectPlane(floor, hit) ? [hit.x, hit.z] : null);
  const pxWorld = px => (viewMode === 'top' ? (2 * hh / ortho.zoom) / view.clientHeight * px : 0.15);
  function snapPt(p, from, free) {
    if (!S.snap || free) return [+p[0].toFixed(3), +p[1].toFixed(3)];
    const tol = pxWorld(12);
    const cands = [...P.walls.flatMap(w => [w.a, w.b]), ...P.rooms.flatMap(r => r.pts), ...roomPts];
    let best = null, bd = tol;
    for (const c of cands) { const d = Math.hypot(c[0] - p[0], c[1] - p[1]); if (d < bd) { bd = d; best = c; } }
    if (best) return [...best];
    let [x, z] = p;
    if (from) {
      const dx = x - from[0], dz = z - from[1], L = Math.hypot(dx, dz), a = Math.atan2(dz, dx), s = Math.round(a / (Math.PI / 4)) * Math.PI / 4;
      if (Math.abs(a - s) < 0.12) { x = from[0] + Math.cos(s) * L; z = from[1] + Math.sin(s) * L; }
      if (Math.abs(Math.sin(s)) < 1e-6) z = from[1];
      if (Math.abs(Math.cos(s)) < 1e-6) x = from[0];
    }
    const g = v => Math.round(v * 100 / S.grid) * S.grid / 100;
    return [+g(x).toFixed(3), +g(z).toFixed(3)];
  }
  function itemAt() {
    const h = ray.intersectObjects(gItems.children, true).find(h => h.object !== mark);
    if (!h) return null;
    let o = h.object; while (o && !o.userData.iid) o = o.parent;
    return o?.userData.iid;
  }
  // Height of the furniture top under (x, z), so small items land on tables, counters and cabinets.
  const down0 = new THREE.Raycaster(), dirDown = new THREE.Vector3(0, -1, 0);
  function surfaceAt(x, z, skip) {
    down0.set(new THREE.Vector3(x, 1.6, z), dirDown);
    const h = down0.intersectObjects(gItems.children.filter(g => g !== skip), true).find(h => h.object !== mark && h.object.visible);
    return h ? +h.point.y.toFixed(3) : 0;
  }
  const isTop = it => !!CAT[it.t]?.top;
  const wallAt = () => ray.intersectObjects(gWalls.children, true).find(h => h.object.userData.wid)?.object.userData.wid;

  // ---------- helpers drawn while editing ----------
  const lineMat = new THREE.LineBasicMaterial({ color: 0xff5a00, depthTest: false });
  function line3(pts, closed, g = gHelp, y = P.wallH + 0.05) {
    const v = pts.map(([x, z]) => new THREE.Vector3(x, y, z));
    if (closed) v.push(v[0]);
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(v), lineMat); l.renderOrder = 9;
    g.add(l);
    return l;
  }
  function helpLine(pts, closed) { clear(gHelp); if (pts.length >= 2) line3(pts, closed); }
  function showMeasure(e, text) {
    measure.hidden = !text;
    if (!text) return;
    const r = view.getBoundingClientRect();
    measure.textContent = text; measure.style.left = e.clientX - r.left + 14 + 'px'; measure.style.top = e.clientY - r.top + 14 + 'px';
  }
  function textSprite(text, bg = '#14171a') {
    const c = document.createElement('canvas'), k = c.getContext('2d'), font = '700 36px Figtree, sans-serif';
    k.font = font; c.width = Math.max(256, Math.ceil(k.measureText(text).width) + 48); c.height = 72;
    k.fillStyle = bg; k.beginPath(); k.roundRect(4, 8, c.width - 8, 56, 14); k.fill();
    k.fillStyle = '#fff'; k.font = font; k.textAlign = 'center'; k.fillText(text, c.width / 2, 50);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
    s.scale.set(0.9 * c.width / 256, 0.25, 1); s.renderOrder = 10;
    return s;
  }
  function addMeasure(a, b) {
    const g = new THREE.Group(), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    line3([a, b], false, g, 1.0);
    const s = textSprite(fmtM(L)); s.position.set((a[0] + b[0]) / 2, 1.25, (a[1] + b[1]) / 2); g.add(s);
    gMeas.add(g); measures.push(L);
  }

  // 3D measuring: point on furniture, a wall or the floor; in walk mode at the crosshair
  let measA3 = null, walkMeas = false;
  const measHit = () => {
    const h = ray.intersectObjects([gItems, gWalls, gRooms], true).find(i => i.object !== mark && !i.object.userData.label && i.object.visible);
    return h ? h.point.clone() : ray.ray.intersectPlane(floor, hit) ? hit.clone() : null;
  };
  function line3d(a, b, g) {
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color: 0xff7a00, depthTest: false }));
    l.renderOrder = 9; g.add(l);
    for (const p of [a, b]) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff7a00, depthTest: false })); d.position.copy(p); d.renderOrder = 9; g.add(d); }
  }
  function addMeasure3(a, b) {
    const g = new THREE.Group(), L = a.distanceTo(b);
    line3d(a, b, g);
    const s = textSprite(fmtM(L)); s.position.copy(a).add(b).multiplyScalar(0.5).add(new THREE.Vector3(0, 0.15, 0)); g.add(s);
    gMeas.add(g); measures.push(L);
  }
  function measureClick() { // returns true when it measured something
    const q = measHit(); if (!q) return false;
    if (!measA3) { measA3 = q; return true; }
    addMeasure3(measA3, q); measA3 = null; clear(gHelp); renderSide();
    if (walkMeas) $('#walkui .whelp', root).textContent = `${fmtM(measures[measures.length - 1])} ✓ · ${t('klik voor een nieuwe meting · M = klaar')}`;
    return true;
  }
  function measurePreview(e) {
    const q = measA3 && measHit();
    clear(gHelp);
    if (!q) return '';
    line3d(measA3, q, gHelp);
    return fmtM(measA3.distanceTo(q));
  }

  // ---------- cables ----------
  const cableName = ty => t((CABLE_TYPES[ty] || CABLE_TYPES.anders)[0]);
  const near2 = (p, a, b) => { // distance from p to segment a-b on the floor
    const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1e-12, u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2));
    return Math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dz);
  };
  const segAt = (c, p) => c.pts.findIndex((q, i) => i && near2(p, c.pts[i - 1], q) < pxWorld(8)) - 1;
  const handleAt = (c, p) => c.pts.findIndex(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < pxWorld(10));
  const cableAt = p => P.cables.slice().reverse().find(c => segAt(c, p) >= 0)?.id || null;
  function rebuildCables() {
    clear(gCables);
    if (mode !== 'kabels' && !cablesOn) return;
    const xray = mode === 'kabels'; // while editing, cables show through furniture and walls
    const tube = (a, b, r, mat) => {
      const v = new THREE.Vector3().subVectors(b, a), L = v.length(); if (L < 1e-4) return;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 10), mat);
      m.position.copy(a).addScaledVector(v, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); m.renderOrder = xray ? 8 : 0; gCables.add(m);
    };
    for (const c of P.cables) {
      const on = c.id === selCable, mat = new THREE.MeshStandardMaterial({ color: c.color, roughness: 0.6, depthTest: !xray, emissive: on ? 0x552200 : 0 }), r = (on ? 1.5 : 1) * (xray ? 0.025 : 0.013); // thicker while editing so it reads on the plan
      // flat run at the height of the point it starts from, then straight up or down at the next point
      for (let i = 1; i < c.pts.length; i++) {
        const [x0, z0, y0] = c.pts[i - 1], [x1, z1, y1] = c.pts[i];
        tube(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y0, z1), r, mat);
        tube(new THREE.Vector3(x1, y0, z1), new THREE.Vector3(x1, y1, z1), r, mat);
      }
      if (!c.pts.length) continue;
      const L = cableLen(c), mid = c.pts.reduce((b, q, i) => (i && Math.hypot(q[0] - c.pts[i - 1][0], q[1] - c.pts[i - 1][1]) > b.l ? { l: Math.hypot(q[0] - c.pts[i - 1][0], q[1] - c.pts[i - 1][1]), i } : b), { l: -1, i: 0 });
      const a = c.pts[Math.max(0, mid.i - 1)], b = c.pts[mid.i], s = textSprite(`${c.name || cableName(c.type)} · ${fmtM(L.total)}`, on ? '#e65c00' : '#14171a');
      s.position.set((a[0] + b[0]) / 2, Math.max(a[2], b[2]) + 0.4, (a[1] + b[1]) / 2); gCables.add(s);
      if (on) for (const q of c.pts) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), new THREE.MeshBasicMaterial({ color: 0xff7a00, depthTest: false })); d.position.set(q[0], q[2], q[1]); d.renderOrder = 11; gCables.add(d); }
    }
  }
  function selectCable(id) { selCable = id; rebuildCables(); renderSide(); }
  function newCable(c = null) { stopDrawing(); selCable = c?.id || null; cDraw = { pts: c ? [c.pts[c.pts.length - 1]] : [], c }; rebuildCables(); renderSide(); }
  function finishCable() {
    const d = cDraw; cDraw = null; helpLine([]); measure.hidden = true;
    const pts = d.pts.filter((q, i) => !i || Math.hypot(q[0] - d.pts[i - 1][0], q[1] - d.pts[i - 1][1]) > 0.01);
    if (d.c) { if (pts.length > 1) { d.c.pts.push(...pts.slice(1)); changed('cables'); } else rebuildCables(); return; }
    if (pts.length < 2) return;
    const n = P.cables.length + 1, ty = P.cables[P.cables.length - 1]?.type || 'utp';
    const c = { id: uid(), name: t('Kabel') + ' ' + n, type: ty, color: CABLE_TYPES[ty][1], from: '', to: '', reserve: 10, pts };
    P.cables.push(c); selCable = c.id; changed('cables');
  }
  function cablesDbl(e) {
    if (cDraw) return stopDrawing(), renderSide();
    aim(e); const c = P.cables.find(c => c.id === selCable), p = floorPt(), h = c && p ? handleAt(c, p) : -1;
    if (h >= 0 && c.pts.length > 2) { c.pts.splice(h, 1); changed('cables'); renderSide(); }
  }
  function cableSide() {
    const c = P.cables.find(c => c.id === selCable), L = c && cableLen(c);
    const byType = {};
    for (const k of P.cables) { const l = cableLen(k); (byType[k.type] ||= { m: 0, buy: 0 }).m += l.total; byType[k.type].buy += l.buy; }
    return `${cDraw ? `<p class="mut">${t('Klik de route in de plattegrond. Dubbelklik of Enter = klaar.')}</p><button id="cdone" class="primary wide">${t('Klaar met tekenen')}</button>`
        : `<button id="cnew" class="primary wide">+ ${t('Nieuwe kabel')}</button>`}
      <label class="chk"><input type="checkbox" id="cshow" ${cablesOn ? 'checked' : ''}> ${t('Kabels ook tonen in 3D en bij inrichten')}</label>
      ${c ? `<h3>${t('Gekozen kabel')}</h3>
        <label class="fld">${t('Naam')} <input id="cname" value="${esc(c.name)}"></label>
        <label class="fld">${t('Soort')} <select id="ctype">${Object.keys(CABLE_TYPES).map(k => `<option value="${k}" ${c.type === k ? 'selected' : ''}>${cableName(k)}</option>`).join('')}</select></label>
        <label class="fld">${t('Kleur')} <input type="color" id="ccol" value="${c.color}"></label>
        <label class="fld">${t('Van')} <input id="cfrom" value="${esc(c.from)}" placeholder="${t('bijv. meterkast')}"></label>
        <label class="fld">${t('Naar')} <input id="cto" value="${esc(c.to)}" placeholder="${t('bijv. tv-meubel')}"></label>
        <label class="fld">${t('Hoogte hele route')} <span><input type="number" id="cy" min="0" max="400" value="${Math.round(c.pts[0][2] * 100)}"> cm</span></label>
        <details><summary>${t('Hoogte per punt')}</summary><div class="cpts">${c.pts.map((q, i) => `<label>${i ? i === c.pts.length - 1 ? t('Eind') : t('Bocht {n}', { n: i }) : t('Begin')} <span><input type="number" data-cpi="${i}" min="0" max="400" value="${Math.round(q[2] * 100)}"> cm</span></label>`).join('')}</div></details>
        <label class="fld">${t('Reserve')} <span><input type="number" id="cres" min="0" max="100" value="${c.reserve ?? 10}"> %</span></label>
        <div class="cstat">
          <span>${t('Over vloer en muur')}</span><b>${fmtM(L.flat)}</b>
          <span>${t('Omhoog en omlaag')}</span><b>${fmtM(L.up)}</b>
          <span>${t('Totale lengte')}</span><b>${fmtM(L.total)}</b>
          <span>${t('Met reserve')}</span><b>${fmtM(L.withRes)}</b>
          <span>${t('Kopen')}</span><b class="acc">${fmtM(L.buy)}</b>
          <span>${t('Door muren')}</span><b>${wallCrossings(c, P.walls) || t('geen')}</b>
        </div>
        ${wallCrossings(c, P.walls) ? `<p class="mut small">${t('Op elke plek waar de kabel door een muur gaat heb je een gat of doorvoer nodig.')}</p>` : ''}
        <div class="two"><button id="cext">${t('Verder tekenen')}</button><button id="crev">${t('Omdraaien')}</button></div>
        <button id="cdel" class="danger-t wide">${t('Kabel verwijderen')}</button>` : ''}
      <h3>${t('Kabels')}</h3>
      ${P.cables.length ? `<ul class="list">${P.cables.map(k => `<li><button data-cid="${k.id}" class="${k.id === selCable ? 'on' : ''}"><i style="background:${k.color}"></i><span>${esc(k.name)}</span><small>${fmtM(cableLen(k).total)}</small></button></li>`).join('')}</ul>
        <h3>${t('Totaal per soort')}</h3><ul class="plain">${Object.entries(byType).map(([k, v]) => `<li>${cableName(k)}: ${fmtM(v.m)} · ${t('kopen')} ${fmtM(v.buy)}</li>`).join('')}</ul>
        <button id="ccsv" class="wide">${t('Kabellijst exporteren (CSV)')}</button>` : `<p class="mut">${t('Nog geen kabels.')}</p>`}`;
  }

  // ---------- walls ----------
  function addSegment(a, b) {
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) return;
    if (wallKind !== 'wall' && cutOpening(P.walls, a, b, wallKind)) return;
    P.walls.push({ id: uid(), a, b, th: wallTh, kind: wallKind, ...openingDefaults(wallKind), cap: wallKind === 'wall' });
  }

  // ---------- pointer ----------
  const el = renderer.domElement;
  el.addEventListener('pointerdown', e => {
    if (e.button !== 0 || viewMode === 'walk') return;
    aim(e);
    down = { x: e.clientX, y: e.clientY, used: false };
    const p = floorPt();
    if (mode === 'meubels') {
      const id = itemAt();
      if (!id) return;
      select(id); down.used = true;
      const it = P.items.find(i => i.id === id);
      if (it.lock || !p) return;
      ctl().enabled = false;
      drag = { it, dx: it.x - p[0], dz: it.z - p[1], id: e.pointerId, moved: false };
      el.setPointerCapture(e.pointerId);
      return;
    }
    if (!p) return;
    ctl().enabled = false; down.used = true;
    if (mode === 'muren') {
      if (wallKind === 'select') { selectWall(wallAt() || null); return; }
      if (!chain) {
        chain = snapPt(p, null, e.shiftKey); selectWall(null);
      } else {
        const q2 = snapPt(p, chain, e.shiftKey);
        addSegment(chain, q2); changed('walls');
        chain = wallKind === 'wall' ? q2 : null;
        if (!chain) helpLine([]);
      }
    } else if (mode === 'kamers') {
      if (!roomPts.length) {
        const r = P.rooms.slice().reverse().find(r => inPoly(p, r.pts));
        if (r && !e.altKey) { selectRoom(r.id); return; }
        selectRoom(null);
      }
      const q2 = snapPt(p, roomPts[roomPts.length - 1], e.shiftKey);
      if (roomPts.length >= 3 && Math.hypot(q2[0] - roomPts[0][0], q2[1] - roomPts[0][1]) < 0.01) finishRoom();
      else roomPts.push(q2);
    } else if (mode === 'plattegrond' && calib) {
      calib.push(p);
      if (calib.length === 2) finishCalib();
    } else if (mode === 'meten' && viewMode === '3d') {
      measureClick();
    } else if (mode === 'kabels') {
      if (cDraw) { const last = cDraw.pts[cDraw.pts.length - 1]; cDraw.pts.push([...snapPt(p, last, e.shiftKey), last ? last[2] : 0.05]); return; }
      const c = P.cables.find(c => c.id === selCable), h = c ? handleAt(c, p) : -1, s = c && h < 0 ? segAt(c, p) : -1;
      if (s >= 0) c.pts.splice(s + 1, 0, [...snapPt(p, null, e.shiftKey), c.pts[s][2]]); // click on the selected cable = new bend point, drag it right away
      if (h >= 0 || s >= 0) { cDrag = { c, i: h >= 0 ? h : s + 1, id: e.pointerId, moved: s >= 0 }; el.setPointerCapture(e.pointerId); rebuildCables(); return; }
      selectCable(cableAt(p));
    } else if (mode === 'meten') {
      const q2 = snapPt(p, measA, e.shiftKey);
      if (!measA) measA = q2; else { addMeasure(measA, q2); measA = null; helpLine([]); renderSide(); }
    } else ctl().enabled = true;
  });
  el.addEventListener('pointermove', e => {
    if (viewMode === 'walk') return;
    aim(e);
    const p = floorPt();
    if (drag && e.pointerId === drag.id && p) {
      const s = v => (S.snap ? Math.round(v * 100 / S.grid) * S.grid / 100 : v), g = itemObjs.get(drag.it.id);
      const nx = s(p[0] + drag.dx), nz = s(p[1] + drag.dz);
      g.position.set(nx, isTop(drag.it) ? surfaceAt(nx, nz, g) : g.position.y, nz); drag.moved = true;
      return;
    }
    if (!p) return;
    if (cDrag && e.pointerId === cDrag.id) {
      const { c, i } = cDrag, q2 = snapPt(p, c.pts[i - 1] || c.pts[i + 1], e.shiftKey);
      c.pts[i] = [...q2, c.pts[i][2]]; cDrag.moved = true; rebuildCables(); showMeasure(e, fmtM(cableLen(c).total));
      return;
    }
    if (cDraw?.pts.length) {
      const last = cDraw.pts[cDraw.pts.length - 1], q2 = snapPt(p, last, e.shiftKey), pts = [...cDraw.pts, [...q2, last[2]]];
      helpLine(pts.map(q => [q[0], q[1]])); showMeasure(e, fmtM(cableLen({ pts }).total + (cDraw.c ? cableLen(cDraw.c).total : 0)));
      return;
    }
    if (mode === 'meten' && viewMode === '3d') { showMeasure(e, measurePreview()); return; }
    const from = mode === 'muren' ? chain : mode === 'meten' ? measA : null;
    if (from) { const q2 = snapPt(p, from, e.shiftKey); helpLine([from, q2]); showMeasure(e, fmtM(Math.hypot(q2[0] - from[0], q2[1] - from[1]))); }
    else if (mode === 'kamers' && roomPts.length) { const q2 = snapPt(p, roomPts[roomPts.length - 1], e.shiftKey); helpLine([...roomPts, q2], roomPts.length > 1); showMeasure(e, roomPts.length > 1 ? fmtM2(polyArea([...roomPts, q2])) : fmtM(Math.hypot(q2[0] - roomPts[0][0], q2[1] - roomPts[0][1]))); }
    else if (calib?.length === 1) { helpLine([calib[0], p]); showMeasure(e, t('Klik het tweede punt')); }
    else showMeasure(e, '');
  });
  const up = e => {
    if (cDrag) { if (cDrag.moved) { changed('cables'); renderSide(); } cDrag = null; down = null; ctl().enabled = true; return; }
    if (drag) {
      const g = itemObjs.get(drag.it.id);
      if (drag.moved) { drag.it.x = +g.position.x.toFixed(3); drag.it.z = +g.position.z.toFixed(3); drag.it.y = +g.position.y.toFixed(3) || undefined; changed('none'); select(drag.it.id); }
      drag = null;
    } else if (down && !down.used && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) { select(null); selectWall(null); selectRoom(null); }
    down = null; if (viewMode !== 'walk') ctl().enabled = true;
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('dblclick', e => { if (mode === 'kabels') cablesDbl(e); if (mode === 'muren') stopDrawing(); if (mode === 'kamers') finishRoom(); });
  el.addEventListener('contextmenu', e => { if (chain || roomPts.length || measA || cDraw) { e.preventDefault(); stopDrawing(); } });

  function stopDrawing() { if (cDraw) finishCable(); chain = null; roomPts = []; calib = null; measA = null; measA3 = null; helpLine([]); measure.hidden = true; }
  function finishRoom() {
    const pts = roomPts.filter((q2, i) => !i || Math.hypot(q2[0] - roomPts[i - 1][0], q2[1] - roomPts[i - 1][1]) > 0.01);
    stopDrawing();
    if (pts.length < 3) return;
    const r = { id: uid(), name: t('Kamer'), color: ROOMC[P.rooms.length % ROOMC.length], pts };
    P.rooms.push(r); selRoom = r.id; changed('rooms'); renderSide();
  }

  // ---------- selection ----------
  function select(id) {
    sel = id; showMark();
    const it = P.items.find(i => i.id === id);
    panel.hidden = !it;
    if (!it) return;
    const base = it.t.startsWith('m:') ? null : CAT[it.t], md = base ? null : P.models[it.t.slice(2)];
    const s = itemSize(it, P.models), sizable = md || base?.rs;
    const col = it.col || (base ? '#' + new THREE.Color(base.c).getHexString() : '#888888');
    panel.innerHTML = `<b>${esc(it.label || itemName(it, P.models))}</b>
      ${base ? `<div class="sw">${SW.map(c => `<button data-c="${c}" style="background:${c}" title="${c}"></button>`).join('')}<input type="color" id="col" value="${col}" title="${t('Eigen kleur')}"></div>` : ''}
      ${sizable ? `<div class="dims">${['w', 'd', 'h'].map((k, i) => `<label>${[t('Breed'), t('Diep'), t('Hoog')][i]}<input type="number" min="5" step="1" data-k="${k}" value="${Math.round(s[k] * 100)}"> cm</label>`).join('')}</div>` : `<small class="mut">${Math.round(s.w * 100)} × ${Math.round(s.d * 100)} × ${Math.round(s.h * 100)} cm</small>`}
      ${fieldsHtml(optionFields('item', it, P), esc)}
      <label class="elev">${t('Hoogte boven vloer')} <input type="number" id="elev" min="0" max="300" step="1" value="${Math.round((it.y || 0) * 100)}"> cm</label>
      <label class="chk"><input type="checkbox" id="lock" ${it.lock ? 'checked' : ''}> ${t('Vastzetten')}</label>
      ${base?.design ? `<button data-a="design" class="primary">${t('Ontwerp aanpassen…')}</button>` : ''}
      <div class="row"><button data-a="r90">${t('Draai')} 90°</button><button data-a="r15">${t('Draai')} 15°</button><button data-a="dup">${t('Kopie')}</button><button data-a="del" class="danger-t">${t('Verwijder')}</button></div>`;
  }
  panel.addEventListener('click', e => {
    const b = e.target.closest('button'), it = P.items.find(i => i.id === sel);
    if (!b || !it) return;
    if (b.dataset.c) { it.col = b.dataset.c; $('#col', panel).value = b.dataset.c; changed('items'); }
    const a = b.dataset.a;
    if (a === 'r90' || a === 'r15') rotateSel(a === 'r90' ? Math.PI / 2 : Math.PI / 12);
    if (a === 'dup') duplicate();
    if (a === 'del') removeSel();
    if (a === 'design') goDesign(CAT[it.t].design);
  });
  // to the Meubelmaker screen; the project is saved first and reopened afterwards
  async function goDesign(id) { await save(); close(); onDesign(id); }
  panel.addEventListener('input', e => {
    const it = P.items.find(i => i.id === sel); if (!it) return;
    if (e.target.id === 'col') { it.col = e.target.value; itemObjs.get(it.id).userData.m?.color.set(it.col); }
  });
  panel.addEventListener('change', e => {
    const it = P.items.find(i => i.id === sel); if (!it) return;
    if (e.target.dataset.popt) { const [pid, key, v] = readField(e.target); setOpt(it, pid, key, v); changed('items'); return; }
    if (e.target.id === 'col') changed('items');
    if (e.target.id === 'lock') { it.lock = e.target.checked; changed('none'); }
    if (e.target.id === 'elev') { const v = Math.max(0, +e.target.value || 0) / 100; it.y = v || undefined; changed('items'); }
    if (e.target.dataset.k) { const v = +e.target.value; if (v >= 1) { it[e.target.dataset.k] = v / 100; changed('items'); } }
  });
  function rotateSel(a) { const it = P.items.find(i => i.id === sel); if (it) { it.r = +((it.r || 0) + a).toFixed(4); changed('items'); } }
  function duplicate() {
    const it = P.items.find(i => i.id === sel); if (!it) return;
    const c = { ...it, id: uid(), x: it.x + 0.3, z: it.z + 0.3, lock: false };
    P.items.push(c); changed('items'); select(c.id);
  }
  function removeSel() {
    if (sel) { P.items = P.items.filter(i => i.id !== sel); select(null); changed('items'); }
    else if (selWall) { P.walls = P.walls.filter(w => w.id !== selWall); selWall = null; changed('walls'); renderSide(); }
    else if (selRoom) { P.rooms = P.rooms.filter(r => r.id !== selRoom); selRoom = null; changed('rooms'); renderSide(); }
    else if (selCable) { P.cables = P.cables.filter(c => c.id !== selCable); selCable = null; changed('cables'); renderSide(); }
  }
  function selectWall(id) { selWall = id; rebuildWalls(); if (mode === 'muren') renderSide(); }
  function selectRoom(id) { selRoom = id; rebuildRooms(); if (mode === 'kamers') renderSide(); }

  function addItem(t2) {
    const tg = ctl().target, it = { id: uid(), t: t2, x: +tg.x.toFixed(2), z: +tg.z.toFixed(2), r: 0 };
    if (isTop(it)) it.y = surfaceAt(it.x, it.z) || undefined;
    P.items.push(it); changed('items'); select(it.id);
  }
  // Library models are copied into the project when placed, so projects stay self-contained.
  async function useLibModel(packId, mid) {
    const md = packs.find(p => p.id === packId)?.models[mid];
    if (!md) return null;
    if (!P.models[mid]) { P.models[mid] = { ...md }; modelCache[mid] = libCache[mid] || await loadModel(md); }
    return 'm:' + mid;
  }
  async function addLibModel(packId, mid) { const t2 = await useLibModel(packId, mid); if (t2) addItem(t2); }

  // ---------- drag an item from the list into the view ----------
  let ld = null, skipClick = false;
  side.addEventListener('pointerdown', e => {
    const b = e.target.closest('button.item');
    if (!b || e.button !== 0) return;
    ld = { key: b.dataset.key, x: e.clientX, y: e.clientY, img: b.querySelector('img')?.src, started: false, t: null, it: null, ghost: null };
    if (ld.key.startsWith('lib:')) { const [, pid, mid] = ld.key.split(':'); const cur = ld; useLibModel(pid, mid).then(t2 => { cur.t = t2; }); } else ld.t = ld.key;
  });
  function overView(e) {
    const r = el.getBoundingClientRect();
    return viewMode !== 'walk' && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom && !panel.contains(document.elementFromPoint(e.clientX, e.clientY));
  }
  function dropRemove() { if (!ld?.it) return; P.items = P.items.filter(i => i !== ld.it); const g = itemObjs.get(ld.it.id); g && gItems.remove(g); itemObjs.delete(ld.it.id); ld.it = null; }
  const onListMove = e => {
    if (!ld) return;
    if (!ld.started) {
      if (Math.hypot(e.clientX - ld.x, e.clientY - ld.y) < 6) return;
      ld.started = true;
      ld.ghost = document.createElement('img'); ld.ghost.className = 'dragghost'; if (ld.img) ld.ghost.src = ld.img;
      document.body.append(ld.ghost); document.body.classList.add('dragging');
    }
    ld.ghost.style.left = e.clientX + 'px'; ld.ghost.style.top = e.clientY + 'px';
    const over = overView(e);
    if (over && ld.t) {
      aim(e); const p = floorPt(); if (!p) return;
      const s = v => (S.snap ? Math.round(v * 100 / S.grid) * S.grid / 100 : +v.toFixed(3));
      if (!ld.it) {
        ld.it = { id: uid(), t: ld.t, x: s(p[0]), z: s(p[1]), r: 0 };
        P.items.push(ld.it);
        const g = itemMesh(ld.it, P.models, modelCache);
        if (!g) { P.items.pop(); ld.it = null; return; }
        runHooks('item', g, ld.it, P);
        shadows(g); gItems.add(g); itemObjs.set(ld.it.id, g);
      }
      const g = itemObjs.get(ld.it.id), x = s(p[0]), z = s(p[1]);
      g.position.set(x, isTop(ld.it) ? surfaceAt(x, z, g) : 0, z);
    } else if (!over) dropRemove();
    ld.ghost.hidden = !!(over && ld.it);
  };
  const onListUp = () => {
    if (!ld) return;
    if (ld.started) {
      skipClick = true; setTimeout(() => { skipClick = false; }, 0);
      ld.ghost.remove(); document.body.classList.remove('dragging');
      if (ld.it) {
        const g = itemObjs.get(ld.it.id), it = ld.it;
        it.x = +g.position.x.toFixed(3); it.z = +g.position.z.toFixed(3); it.y = +g.position.y.toFixed(3) || undefined;
        ld = null; changed('items'); select(it.id); if (it.t.startsWith('m:')) renderSide();
        return;
      }
    }
    ld = null;
  };
  document.addEventListener('pointermove', onListMove);
  document.addEventListener('pointerup', onListUp);

  // ---------- side panel per mode ----------
  function setMode(m) {
    stopDrawing(); mode = m; selWall = null; selRoom = null; selCable = null; select(null);
    if (m !== 'meubels' && m !== 'meten' && viewMode !== 'top') setView('top'); // measuring also works in 3D
    root.querySelectorAll('#modes button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
    rebuildWalls(); rebuildRooms(); rebuildCables(); renderSide();
  }
  const HINTS = () => ({
    meubels: t('Klik of sleep een meubel uit de lijst om het toe te voegen. Klik een meubel in beeld om het te kiezen, sleep om te verplaatsen. Rechtermuis = draaien (3D) of schuiven, scroll = zoomen.'),
    muren: wallKind === 'select' ? t('Klik een muur, raam of deur om hem te bewerken. Kies hiernaast Muur, Raam of Deur om te tekenen.') : t('Klik om te beginnen, klik voor elk volgend punt. Dubbelklik of Esc = stoppen. Shift = vrije hoek. Ramen en deuren teken je over een bestaande muur heen.'),
    kamers: t('Klik de hoeken van een kamer. Klik op het eerste punt of dubbelklik om te sluiten. Klik in een kamer om hem te kiezen (Alt + klik = nieuwe kamer erin).'),
    plattegrond: t('Laad een plattegrond en zet de schaal goed. Teken daarna de muren erover in de modus Muren.'),
    kabels: t('Kies Nieuwe kabel en klik de route: elk klikpunt is een bocht. Dubbelklik, Enter of Esc = klaar. Klik een kabel om hem te kiezen, sleep de bolletjes om de route aan te passen, klik op de lijn voor een extra bocht, dubbelklik een bolletje om het weg te halen.'),
    meten: t('Klik twee punten om een afstand te meten, in 3D ook op meubels en muren (hoogte telt mee). Bovenaf meet je over de vloer. Esc = stoppen.'),
  });
  const sideState = { q: '', cat: 'all', sort: 'cat' };
  function catalogEntries() {
    const own = Object.entries(P.models).map(([id, m]) => ({ key: 'm:' + id, thumb: 'm:' + id, n: m.name, cat: t('Eigen modellen'), catKey: 'own', w: m.w, d: m.d, kind: 'own' }));
    const lib = packs.flatMap(p => Object.entries(p.models).filter(([id]) => !P.models[id]).map(([id, m]) => ({ key: `lib:${p.id}:${id}`, thumb: 'lib:' + id, n: m.name, cat: m.cat || p.name, catKey: 'pack:' + p.id, w: m.w, d: m.d, kind: 'lib' })));
    const cat = Object.entries(CAT).map(([k, c]) => ({ key: k, thumb: k, n: c.design ? c.n : t(c.n), cat: t(c.cat), catKey: c.cat, w: c.w, d: c.d, kind: 'cat', order: CATS.indexOf(c.cat) }))
      .sort((a, b) => (CAT[b.key].design ? 1 : 0) - (CAT[a.key].design ? 1 : 0)); // Mijn meubels on top
    return [...own, ...cat, ...lib];
  }
  // the tip fades out after a few seconds and only comes back when it changes (other mode, calibrating)
  let hintT;
  function showHint(text) {
    if (hint.textContent === text) return;
    hint.textContent = text; hint.classList.remove('gone');
    clearTimeout(hintT); hintT = setTimeout(() => hint.classList.add('gone'), 7000);
  }
  function renderSide() {
    showHint(calib ? t('Kalibreren: klik twee punten waarvan je de echte afstand weet (bijvoorbeeld de uiteinden van een maatlijn).') : HINTS()[mode]);
    if (mode === 'meubels') {
      const all = catalogEntries(), { q: qq, cat, sort } = sideState;
      const cats = [...new Map(all.map(e => [e.catKey, e.cat])).entries()];
      let list = all.filter(e => (cat === 'all' || e.catKey === cat) && (!qq || (e.n + ' ' + e.cat).toLowerCase().includes(qq.toLowerCase())));
      const size = e => e.w * e.d;
      const cmp = { cat: () => 0, az: (a, b) => a.n.localeCompare(b.n), za: (a, b) => b.n.localeCompare(a.n), small: (a, b) => size(a) - size(b), big: (a, b) => size(b) - size(a) }[sort];
      list = list.slice().sort(cmp);
      const card = e => `<button class="item" data-key="${esc(e.key)}" title="${esc(e.n)}"><img data-thumb="${esc(e.thumb)}" alt=""><span>${esc(e.n)}</span><small>${Math.round(e.w * 100)}×${Math.round(e.d * 100)} cm</small></button>`;
      const groups = sort === 'cat' ? [...new Map(list.map(e => [e.cat, null])).keys()].map(c => [c, list.filter(e => e.cat === c)]) : [[null, list]];
      side.innerHTML = `<div class="filters">
          <input id="q" type="search" placeholder="${t('Zoek meubel…')}" value="${esc(qq)}">
          <select id="fcat" aria-label="${t('Categorie')}"><option value="all">${t('Alle categorieën')}</option>${cats.map(([k, n]) => `<option value="${esc(k)}" ${cat === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
          <select id="fsort" aria-label="${t('Sorteren')}">${[['cat', t('Op categorie')], ['az', t('Naam A–Z')], ['za', t('Naam Z–A')], ['small', t('Klein → groot')], ['big', t('Groot → klein')]].map(([k, n]) => `<option value="${k}" ${sort === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
          <div class="two"><button id="imp">${t('3D-model…')}</button><button id="imppack">${t('Modelpakket…')}</button></div>
          <button id="implink" class="ghost wide">${t('3D-model van een link…')}</button>
          <button id="design" class="primary wide">+ ${t('Eigen meubel ontwerpen…')}</button>
        </div>
        ${list.length ? groups.map(([c, l]) => `${c ? `<h3>${esc(c)}</h3>` : ''}<div class="cat">${l.map(card).join('')}</div>`).join('') : `<p class="mut">${t('Niets gevonden.')}</p>`}`;
      const objFns = {};
      for (const [id] of Object.entries(P.models)) if (modelCache[id]) objFns['m:' + id] = () => modelCache[id].clone(true);
      for (const p of packs) for (const id of Object.keys(p.models)) if (libCache[id]) objFns['lib:' + id] = () => libCache[id].clone(true);
      fillThumbs(side, objFns);
    } else if (mode === 'muren') {
      const w = P.walls.find(w => w.id === selWall);
      const d = w ? { ...openingDefaults(w.kind), ...w } : null;
      side.innerHTML = `<h3>${t('Tekenen')}</h3>
        <div class="kinds">${TOOLS().map(([k, n]) => `<button data-kind="${k}" class="${wallKind === k ? 'on' : ''}">${n}</button>`).join('')}</div>
        <label class="fld">${t('Dikte nieuwe muur')} <span><input type="number" id="th" min="2" max="60" value="${Math.round(wallTh * 100)}"> cm</span></label>
        <label class="fld">${t('Hoogte alle muren')} <span><input type="number" id="wh" min="150" max="500" value="${Math.round(P.wallH * 100)}"> cm</span></label>
        ${w ? `<h3>${t('Gekozen deel')}</h3>
          <div class="kinds">${KINDS().map(([k, n]) => `<button data-wk="${k}" class="${w.kind === k ? 'on' : ''}">${n}</button>`).join('')}</div>
          <p>${t('Lengte')} ${fmtM(Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]))}</p>
          <label class="fld">${t('Dikte')} <span><input type="number" id="wth" min="2" max="60" value="${Math.round(w.th * 100)}"> cm</span></label>
          ${w.kind === 'window' ? `<label class="fld">${t('Hoogte onderkant (vensterbank)')} <span><input type="number" id="wsill" min="0" max="250" value="${Math.round(d.sill * 100)}"> cm</span></label>` : ''}
          ${OPEN_KINDS.includes(w.kind) ? `<label class="fld">${t('Hoogte bovenkant')} <span><input type="number" id="whead" min="50" max="${Math.round(P.wallH * 100)}" value="${Math.round(d.head * 100)}"> cm</span></label>` : ''}
          ${w.kind === 'door' ? `<label class="fld">${t('Deur open')} <span><input type="range" id="wopen" min="0" max="110" step="5" value="${d.open}"> ${d.open}°</span></label>
            <div class="two"><button id="whinge">${t('Scharnier wisselen')}</button><button id="wside">${t('Draairichting wisselen')}</button></div>` : ''}
          <button id="delw" class="danger-t wide">${t('Verwijderen')}</button>` : `<p class="mut">${t('Kies Selecteren en klik een muur, raam of deur om hem te bewerken.')}</p>`}
        <p class="mut">${t('{n} muurdelen', { n: P.walls.length })}</p>`;
    } else if (mode === 'kamers') {
      const r = P.rooms.find(r => r.id === selRoom);
      side.innerHTML = `${r ? `<h3>${t('Gekozen kamer')}</h3>
          <label class="fld">${t('Naam')} <input id="rname" value="${esc(r.name)}"></label>
          ${fieldsHtml(optionFields('room', r, P), esc)}
          <div class="sw">${ROOMC.map(c => `<button data-rc="${c}" style="background:${c}"></button>`).join('')}<input type="color" id="rcol" value="${r.color}"></div>
          <p>${fmtM2(polyArea(r.pts))}</p>
          <button id="delr" class="danger-t wide">${t('Kamer verwijderen')}</button>` : `<p class="mut">${t('Klik de hoeken van een nieuwe kamer, of klik in een kamer om hem te bewerken.')}</p>`}
        <h3>${t('Kamers')}</h3><ul class="list">${P.rooms.map(r => `<li><button data-rid="${r.id}" class="${r.id === selRoom ? 'on' : ''}"><i style="background:${r.color}"></i><span>${esc(r.name || t('(naamloos)'))}</span><small>${fmtM2(polyArea(r.pts))}</small></button></li>`).join('')}</ul>
        <p class="mut">${t('Totaal')} ${fmtM2(P.rooms.reduce((s, r) => s + polyArea(r.pts), 0))}</p>`;
    } else if (mode === 'kabels') {
      side.innerHTML = cableSide();
    } else if (mode === 'meten') {
      side.innerHTML = `<h3>${t('Metingen')}</h3>${measures.length ? `<ul class="plain">${measures.map((m, i) => `<li>${i + 1}. ${fmtM(m)}</li>`).join('')}</ul><button id="mclear" class="wide">${t('Metingen wissen')}</button>` : `<p class="mut">${t('Nog niets gemeten.')}</p>`}`;
    } else {
      const u = P.underlay;
      side.innerHTML = `<button id="uimg" class="wide primary">${u ? t('Andere plattegrond laden') : t('Plattegrond laden')}</button>
        <p class="mut small">${t('Afbeelding (PNG, JPG, WebP), PDF, SVG, DXF (CAD, schaal gaat vanzelf) of Sweet Home 3D (.sh3d, muren en kamers worden overgenomen).')}</p>
        ${u ? `<button id="ucal" class="wide">${t('Schaal kalibreren')}</button>
          <p class="mut small">${t('Nu: 1 pixel = {mm} mm · afbeelding {w} × {h}', { mm: num(u.mpp * 1000, 1), w: fmtM(u.pw * u.mpp), h: fmtM(u.ph * u.mpp) })}</p>
          <label class="chk"><input type="checkbox" id="ushow" ${u.show ? 'checked' : ''}> ${t('Tonen')}</label>
          <label class="fld">${t('Doorzichtigheid')} <input type="range" id="uop" min="0.1" max="1" step="0.05" value="${u.opacity}"></label>
          <label class="fld">${t('Verschuiven X / Z (m)')} <span><input type="number" id="ux" step="0.05" value="${u.x}"><input type="number" id="uz" step="0.05" value="${u.z}"></span></label>
          <button id="udel" class="danger-t wide">${t('Plattegrond verwijderen')}</button>` : ''}`;
    }
  }
  side.addEventListener('input', e => {
    const tg = e.target;
    if (tg.id === 'q') { sideState.q = tg.value; const pos = tg.selectionStart; renderSide(); const qi = $('#q', side); qi.focus(); qi.setSelectionRange(pos, pos); }
    if (tg.id === 'uop') { P.underlay.opacity = +tg.value; gUnder.children[0] && (gUnder.children[0].material.opacity = +tg.value); }
    if (tg.id === 'rcol') { const r = P.rooms.find(r => r.id === selRoom); r.color = tg.value; rebuildRooms(); }
    if (tg.id === 'wopen') { const w = P.walls.find(w => w.id === selWall); w.open = +tg.value; tg.nextSibling.textContent = ' ' + tg.value + '°'; rebuildWalls(); }
  });
  side.addEventListener('change', e => {
    const tg = e.target, w = P.walls.find(w => w.id === selWall), r = P.rooms.find(r => r.id === selRoom), v = +tg.value;
    if (tg.dataset.popt && r) { const [pid, key, val] = readField(tg); setOpt(r, pid, key, val); changed('rooms'); return; }
    if (tg.id === 'fcat') { sideState.cat = tg.value; renderSide(); }
    if (tg.id === 'fsort') { sideState.sort = tg.value; renderSide(); }
    if (tg.id === 'th') wallTh = Math.max(0.02, v / 100);
    if (tg.id === 'wh' && v >= 150) { P.wallH = v / 100; changed('walls'); }
    if (tg.id === 'wth' && w && v > 1) { w.th = v / 100; changed('walls'); }
    if (tg.id === 'wsill' && w) { w.sill = v / 100; changed('walls'); }
    if (tg.id === 'whead' && w && v > 0) { w.head = v / 100; changed('walls'); }
    if (tg.id === 'wopen' && w) changed('walls');
    if (tg.id === 'rname' && r) { r.name = tg.value; changed('rooms'); renderSide(); }
    if (tg.id === 'rcol' && r) changed('rooms');
    if (tg.id === 'ushow') { P.underlay.show = tg.checked; rebuildUnder(); scheduleSave(); }
    if (tg.id === 'uop') scheduleSave();
    if (tg.id === 'ux' || tg.id === 'uz') { P.underlay[tg.id.slice(1)] = v; rebuildUnder(); scheduleSave(); }
    const c = P.cables.find(c => c.id === selCable);
    if (tg.id === 'cshow') { cablesOn = tg.checked; rebuildCables(); }
    if (!c) return;
    if (tg.id === 'cname') c.name = tg.value;
    else if (tg.id === 'ctype') { c.type = tg.value; c.color = CABLE_TYPES[tg.value][1]; }
    else if (tg.id === 'ccol') c.color = tg.value;
    else if (tg.id === 'cfrom') c.from = tg.value;
    else if (tg.id === 'cto') c.to = tg.value;
    else if (tg.id === 'cy' && v >= 0) for (const q of c.pts) q[2] = v / 100;
    else if (tg.dataset.cpi && v >= 0) c.pts[+tg.dataset.cpi][2] = v / 100;
    else if (tg.id === 'cres' && v >= 0) c.reserve = v;
    else return;
    changed('cables'); renderSide();
  });
  side.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.key) {
      if (skipClick) return;
      const k = b.dataset.key;
      if (k.startsWith('lib:')) { const [, pid, mid] = k.split(':'); return addLibModel(pid, mid); }
      return addItem(k);
    }
    if (b.id === 'imp') return importModelFile();
    if (b.id === 'implink') return importModelLink();
    if (b.id === 'design') return goDesign(null);
    if (b.id === 'imppack') return importPackFile();
    if (b.dataset.kind) { wallKind = b.dataset.kind; stopDrawing(); if (wallKind !== 'select') selectWall(null); renderSide(); }
    if (b.dataset.wk) { const w = P.walls.find(w => w.id === selWall); Object.assign(w, { kind: b.dataset.wk, cap: b.dataset.wk === 'wall' && w.cap }); changed('walls'); renderSide(); }
    if (b.id === 'whinge' || b.id === 'wside') { const w = P.walls.find(w => w.id === selWall); if (b.id === 'whinge') w.hinge = w.hinge === 'b' ? 'a' : 'b'; else w.side = w.side === -1 ? 1 : -1; changed('walls'); }
    if (b.id === 'delw' || b.id === 'delr') removeSel();
    if (b.dataset.rc) { const r = P.rooms.find(r => r.id === selRoom); r.color = b.dataset.rc; changed('rooms'); renderSide(); }
    if (b.dataset.rid) selectRoom(b.dataset.rid);
    if (b.id === 'uimg') loadPlan();
    if (b.id === 'ucal') { calib = []; renderSide(); }
    if (b.id === 'cnew') newCable();
    if (b.id === 'cdone') { stopDrawing(); renderSide(); }
    if (b.dataset.cid) selectCable(b.dataset.cid);
    const c = P.cables.find(c => c.id === selCable);
    if (b.id === 'cext' && c) newCable(c);
    if (b.id === 'crev' && c) { c.pts.reverse(); [c.from, c.to] = [c.to, c.from]; changed('cables'); renderSide(); }
    if (b.id === 'cdel') removeSel();
    if (b.id === 'ccsv') {
      const num = n => n.toLocaleString(locale(), { maximumFractionDigits: 2, useGrouping: false });
      saveFile((P.name || 'kabels') + ' - kabels.csv', '\ufeff' + cablesCsv(P.cables, P.walls, cableName, num), t('Kabellijst'), 'csv');
    }
    if (b.id === 'mclear') { clear(gMeas); measures.length = 0; renderSide(); }
    if (b.id === 'udel' && await confirmBox(t('Plattegrond verwijderen?'), t('Je getekende muren en kamers blijven staan.'))) { P.underlay = null; rebuildUnder(); scheduleSave(); renderSide(); }
  });

  // ---------- floor plans ----------
  async function loadPlan() {
    const f = await pickFile(t('Plattegrond'), PLAN_EXT);
    if (!f) return;
    try {
      const r = await readPlan(f.name, f.bytes);
      if (r.kind === 'project') {
        if ((P.walls.length || P.rooms.length) && !await confirmBox(t('Muren en kamers vervangen?'), t('Dit bestand bevat muren en kamers. Je huidige muren en kamers worden vervangen; meubels blijven staan.'), t('Vervangen'))) return;
        Object.assign(P, { walls: r.data.walls, rooms: r.data.rooms, wallH: r.data.wallH, items: [...P.items, ...r.data.items] });
        changed('all'); fit(); setMode('meubels'); setView('3d');
        toast(t('{w} muurdelen en {r} kamers geïmporteerd', { w: r.data.walls.length, r: r.data.rooms.length }));
        return;
      }
      let u = r.u;
      if (r.kind === 'pdf') {
        const v = await modal({
          title: t('PDF-plattegrond'), ok: t('Laden'), body: `
          ${r.doc.numPages > 1 ? `<label class="fld">${t('Pagina')} <span><input name="page" type="number" min="1" max="${r.doc.numPages}" value="1"> / ${r.doc.numPages}</span></label>` : ''}
          <label class="fld">${t('Schaal van de tekening')} <select name="scale"><option value="">${t('Weet ik niet, ik kalibreer zelf')}</option><option value="50">1:50</option><option value="100">1:100</option><option value="200">1:200</option></select></label>
          <p class="mut">${t('Staat er een schaal op de tekening en is de PDF niet verkleind? Kies die, dan klopt de maat meteen.')}</p>`
        });
        if (!v) return;
        u = await pdfUnderlay(r.doc, Math.min(r.doc.numPages, Math.max(1, +(v.page || 1))), +v.scale || 0);
      }
      P.underlay = { x: 0, z: 0, opacity: 0.6, show: true, ...u };
      const cal = u.calibrated; delete P.underlay.calibrated;
      rebuildUnder(); setView('top');
      calib = cal ? null : [];
      fit(); renderSide(); scheduleSave();
      toast(cal ? t('Plattegrond geladen op schaal') : t('Klik nu twee punten waarvan je de afstand weet'));
    } catch (e) { console.error(e); toast(t('Laden mislukt') + ': ' + t(e.message)); }
  }
  async function finishCalib() {
    const [a, b] = calib, d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    calib = null; helpLine([]); measure.hidden = true;
    const v = await modal({ title: t('Hoe lang is deze afstand in het echt?'), body: `<label class="fld">${t('Afstand')} <span><input name="m" type="number" step="0.01" min="0.1" required value="${d.toFixed(2)}"> m</span></label><p class="mut">${t('Tip: gebruik een lange maat, zoals de totale lengte van de woning.')}</p>`, ok: t('Schaal instellen') });
    if (v && +v.m > 0 && d > 0) {
      const f = +v.m / d, u = P.underlay;
      u.mpp *= f; u.x = +(a[0] - (a[0] - u.x) * f).toFixed(3); u.z = +(a[1] - (a[1] - u.z) * f).toFixed(3);
      rebuildUnder(); fit(); scheduleSave(); toast(t('Schaal ingesteld'));
    }
    renderSide();
  }

  // ---------- models + packs ----------
  const libCache = {};
  async function loadPacks() {
    packs = await listPacks();
    for (const p of packs) for (const [id, md] of Object.entries(p.models)) if (!libCache[id]) { try { libCache[id] = await loadModel(md); } catch (e) { console.warn(e); } }
  }
  async function importModelFile() {
    const f = await pickFile(t('3D-model'), ['glb', 'gltf', 'obj']);
    if (!f) return;
    try { await addModel(f.name, f.bytes); } catch (e) { console.error(e); toast(t('Importeren mislukt') + ': ' + t(e.message)); }
  }
  async function importModelLink() {
    const v = await modal({
      title: t('3D-model van een link'), ok: t('Importeren'), body: `
        <label class="fld">${t('Link naar een .glb-, .gltf-, .obj- of .zip-bestand')} <input name="url" type="url" required placeholder="https://…/stoel.glb"></label>
        <p class="muted">${t('Plak de downloadlink van het bestand zelf, niet van een productpagina. Webwinkels zoals IKEA bieden meestal geen downloadbaar model; sites als Sketchfab (Download), Poly Haven en Polycam wel.')}</p>`
    });
    if (!v?.url) return;
    toast(t('Model wordt gedownload…'));
    try {
      const f = await download(v.url), kind = modelKind(f.name, f.bytes);
      if (!kind) throw new Error('Dit is geen 3D-model (.glb, .gltf, .obj of .zip)');
      const name = /\.(glb|gltf|obj|zip)$/i.test(f.name) ? f.name : `${f.name || 'model'}.${kind}`;
      if (kind === 'zip') return await addPack(name, f.bytes);
      await addModel(name, f.bytes);
    } catch (e) { console.error(e); toast(t('Importeren mislukt') + ': ' + t(e.message)); }
  }
  async function addModel(name, bytes) {
    const { md, obj } = await importModel(name, bytes);
    const id = uid(); P.models[id] = md; modelCache[id] = obj;
    addItem('m:' + id); renderSide();
    toast(t('{n} geïmporteerd', { n: md.name }) + ` (${Math.round(md.w * 100)}×${Math.round(md.d * 100)}×${Math.round(md.h * 100)} cm)`);
  }
  async function addPack(name, bytes) {
    toast(t('Pakket wordt ingelezen…'));
    const { pack, failed } = await importPack(name, bytes);
    await savePack(pack); await loadPacks();
    sideState.cat = 'pack:' + pack.id; setMode('meubels');
    toast(t('{n} modellen toegevoegd uit {p}', { n: Object.keys(pack.models).length, p: pack.name }) + (failed.length ? ' · ' + t('{n} overgeslagen', { n: failed.length }) : ''));
  }
  async function importPackFile() {
    const f = await pickFile(t('Modelpakket'), ['zip']);
    if (!f) return;
    try { await addPack(f.name, f.bytes); } catch (e) { console.error(e); toast(t('Importeren mislukt') + ': ' + t(e.message)); }
  }

  // ---------- export ----------
  function sceneForExport() {
    const g = new THREE.Group(), walls = gWalls.clone(); walls.scale.y = 1; // "low walls" is only a view setting
    g.add(walls, gRooms.clone(), gItems.clone());
    g.traverse(o => { if (o === mark || o.isLine || o.isSprite || o.userData.label) o.visible = false; o.userData = {}; }); // userData would end up in the file as extras (megabytes)
    return g;
  }
  // one .html file with the 3D model and a small viewer inside; opens in any browser, no app needed
  async function shareHtml(n) {
    toast(t('Deelbestand wordt gemaakt…'));
    const { js, css } = await import('virtual:viewer'), g = sceneForExport();
    g.traverse(o => { for (const m of [].concat(o.material || [])) for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k] && !m.transparent) m[k].userData.mimeType = 'image/jpeg'; }); // jpeg keeps the file small
    let bin;
    try { bin = await exportGLB(g, { maxTextureSize: 512 }); } // 512 px textures keep the file small enough to send
    catch (e) { return toast(t('Exporteren mislukt') + ': ' + e.message); }
    let b64 = ''; for (let i = 0; i < bin.length; i += 0x8000) b64 += String.fromCharCode.apply(null, bin.subarray(i, i + 0x8000));
    const big = P.rooms.reduce((a, r) => (!a || polyArea(r.pts) > polyArea(a.pts) ? r : a), null); // walking starts in the largest room, like in the app
    const data = JSON.stringify({ name: P.name, lang: S.lang === 'en' ? 'en' : 'nl', start: big ? polyCentroid(big.pts) : null, glb: btoa(b64) });
    const html = `<!DOCTYPE html><html lang="${S.lang === 'en' ? 'en' : 'nl'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(P.name)}</title><style>${css}</style></head><body><script>window.HP=${data.replace(/</g, '\\u003c')}</script><script>${js.replace(/<\/script/gi, '<\\/script')}</script></body></html>`;
    const ok = await saveFile(n + ' (3D).html', new TextEncoder().encode(html), t('Webpagina'), 'html');
    if (ok) toast(t('Deelbestand opgeslagen') + ` (${(html.length / 1e6).toFixed(1)} MB)`);
  }
  async function exportMenu(kind) {
    if (!kind) {
      const v = await modal({
        title: t('Exporteren'), ok: t('Verder'), body: `<div class="choices">
          <label><input type="radio" name="k" value="pdf" checked><b>PDF</b><small>${t('Plattegrond met indeling, om te printen of te delen')}</small></label>
          <label><input type="radio" name="k" value="glb"><b>${t('3D-model (.glb)')}</b><small>${t('Voor Blender, SketchUp of andere 3D-programma\'s')}</small></label>
          <label><input type="radio" name="k" value="photo"><b>${t('Foto (mooie render)')}</b><small>${t('Met echte schaduwen en zachte hoeken, tot 4K')}</small></label>
          <label><input type="radio" name="k" value="share"><b>${t('Delen als webpagina (.html)')}</b><small>${t('Eén bestand waarin iemand zonder de app kan rondkijken en rondlopen')}</small></label>
          <label><input type="radio" name="k" value="png"><b>${t('Afbeelding (.png)')}</b><small>${t('Wat je nu in beeld ziet')}</small></label>
          <label><input type="radio" name="k" value="proj"><b>${t('Projectbestand (.huisplan)')}</b><small>${t('Om te bewaren of op een andere computer te openen')}</small></label></div>`
      });
      if (!v) return;
      kind = v.k;
    }
    const n = fname(P);
    if (kind === 'pdf') return pdfDialog(n);
    if (kind === 'photo') return photoDialog();
    if (kind === 'png') return saveFile(n + '.png', dataUrlBytes(shot(view.clientWidth * 2, view.clientHeight * 2)), t('Afbeelding'), 'png').then(ok => ok && toast(t('Afbeelding opgeslagen')));
    if (kind === 'proj') return saveFile(n + '.huisplan', JSON.stringify(P), t('Huisplan-project'), 'huisplan').then(ok => ok && toast(t('Project opgeslagen')));
    if (kind === 'share') return shareHtml(n);
    const g = sceneForExport();
    try { await saveFile(n + '.glb', await exportGLB(g), t('3D-model'), 'glb') && toast(t('3D-model opgeslagen')); } catch (e) { toast(t('Exporteren mislukt') + ': ' + e.message); }
  }
  // Photo mode: a nicer still than the live view (shadows always on, ambient occlusion, optional depth of field)
  async function photoDialog() {
    const v = await modal({
      title: t('Foto maken'), ok: t('Foto maken'), body: `
        <label class="fld">${t('Formaat')} <select name="size"><option value="1920x1080">Full HD (1920 × 1080)</option><option value="2560x1440" selected>2K (2560 × 1440)</option><option value="3840x2160">4K (3840 × 2160)</option></select></label>
        <label class="chk"><input type="checkbox" name="ao" checked> ${t('Zachte schaduwen in hoeken en kieren')}</label>
        <label class="chk"><input type="checkbox" name="dof"> ${t('Scherptediepte (achtergrond wazig)')}</label>
        <p class="muted">${t('De foto wordt gemaakt vanuit het huidige standpunt. Tip: Rondlopen geeft de mooiste foto\'s.')}</p>`
    });
    if (!v) return;
    toast(t('Foto wordt gemaakt…'));
    await new Promise(r => setTimeout(r, 50));
    const [w, h] = v.size.split('x').map(Number), { renderPhoto } = await import('./photo.js');
    const c = (viewMode === 'walk' ? fpCam : persp).clone(); c.aspect = w / h; c.updateProjectionMatrix();
    ray.setFromCamera(new THREE.Vector2(0, 0), c);
    const focus = ray.intersectObjects([gItems, gWalls, gRooms], true)[0]?.distance || 3;
    const prev = renderer.getSize(new THREE.Vector2()), hadShadows = renderer.shadowMap.enabled, vis = [gHelp.visible, gUnder.visible, gMeas.visible];
    const recompile = () => scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); });
    const labels = []; gRooms.traverse(o => { if (o.userData.label && o.visible) { labels.push(o); o.visible = false; } });
    gHelp.visible = gUnder.visible = gMeas.visible = mark.visible = false;
    if (!hadShadows) { renderer.shadowMap.enabled = sun.castShadow = true; scene.traverse(o => { if (o.isMesh && !o.material.transparent) o.castShadow = o.receiveShadow = true; }); recompile(); }
    sun.shadow.mapSize.set(4096, 4096); sun.shadow.map?.dispose(); sun.shadow.map = null;
    renderer.setSize(w, h, false);
    let url;
    try { url = renderPhoto({ renderer, scene, camera: c, w, h, ao: v.ao, dof: v.dof, focus }); }
    catch (e) { console.error(e); toast(t('Foto mislukt') + ': ' + e.message); }
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.map?.dispose(); sun.shadow.map = null;
    if (!hadShadows) { renderer.shadowMap.enabled = sun.castShadow = false; recompile(); }
    renderer.setSize(prev.x, prev.y, false); [gHelp.visible, gUnder.visible, gMeas.visible] = vis; mark.visible = true; labels.forEach(o => { o.visible = true; }); resize();
    if (!url) return;
    const ok = await modal({ title: t('Foto'), wide: true, ok: t('Opslaan'), body: `<img src="${url}" alt="${t('Foto')}" style="width:100%;border-radius:8px;display:block">` });
    if (ok) saveFile(fname(P) + ' foto.png', dataUrlBytes(url), t('Afbeelding'), 'png').then(r => r && toast(t('Foto opgeslagen')));
  }
  // ---------- variants ----------
  const curVar = () => P.variants.find(v => v.id === P.cur) || P.variants[0];
  function updVariants() {
    const many = P.variants.length > 1;
    $('#variant', root).innerHTML = P.variants.map(v => `<option value="${v.id}" ${v.id === P.cur ? 'selected' : ''}>${esc(v.name)}</option>`).join('')
      + `<option value="+new">+ ${t('Nieuwe variant')}</option>` + (many ? `<option value="+cmp">⇆ ${t('Vergelijken…')}</option>` : '')
      + `<option value="+ren">✎ ${t('Hernoemen…')}</option>` + (many ? `<option value="+del">✕ ${t('Variant verwijderen…')}</option>` : '');
  }
  function useVariant(id) {
    if (id === P.cur) return;
    const a = curVar(), b = P.variants.find(v => v.id === id);
    a.items = P.items; P.items = b.items || []; b.items = null; P.cur = id;
    select(null); changed('items'); updVariants();
  }
  const askName = (title, value) => modal({ title, ok: t('Opslaan'), body: `<label class="fld">${t('Naam')} <input name="n" required maxlength="40" value="${esc(value)}"></label>` }).then(v => v?.n.trim());
  async function newVariant() {
    const n = await askName(t('Nieuwe variant'), t('Indeling') + ' ' + String.fromCharCode(65 + P.variants.length));
    if (!n) return;
    const v = { id: uid(), name: n, items: JSON.parse(JSON.stringify(P.items)) }; // starts as a copy of the current layout
    P.variants.push(v); useVariant(v.id); toast(t('Variant gemaakt: pas de indeling aan, de andere blijft bewaard'));
  }
  async function renameVariant() { const n = await askName(t('Variant hernoemen'), curVar().name); if (n) { curVar().name = n; changed('none'); updVariants(); } }
  async function deleteVariant() {
    if (P.variants.length < 2 || !(await confirmBox(t('Variant verwijderen?'), `${curVar().name}: ${t('de meubels van deze indeling worden verwijderd. Je kunt dit ongedaan maken.')}`))) return;
    const gone = curVar(), next = P.variants.find(v => v !== gone);
    P.items = next.items || []; next.items = null; P.cur = next.id; P.variants = P.variants.filter(v => v !== gone);
    select(null); changed('items'); updVariants();
  }
  // two layouts from the same viewpoint, with a slider to wipe between them
  async function compareVariants() {
    const others = P.variants.filter(v => v.id !== P.cur);
    let other = others[0];
    if (others.length > 1) {
      const v = await modal({ title: t('Vergelijken met'), ok: t('Vergelijken'), body: `<label class="fld">${t('Variant')} <select name="o">${others.map(o => `<option value="${o.id}">${esc(o.name)}</option>`).join('')}</select></label>` });
      if (!v) return; other = others.find(o => o.id === v.o);
    }
    const w = 1400, h = Math.round(w * view.clientHeight / view.clientWidth), wait = () => new Promise(r => setTimeout(r, 200)); // plugins swap in models asynchronously
    const a = shot(w, h), mine = P.items;
    P.items = other.items; rebuildItems(); await wait(); const b = shot(w, h);
    P.items = mine; rebuildItems();
    await modal({
      title: `${curVar().name} ⇆ ${other.name}`, wide: true, ok: t('Sluiten'), cancel: null,
      body: `<div class="cmp"><img src="${b}" alt="${esc(other.name)}"><div class="cmp-top"><img src="${a}" alt="${esc(curVar().name)}"></div>
        <span class="cmp-l">${esc(curVar().name)}</span><span class="cmp-r">${esc(other.name)}</span></div>
        <input type="range" class="cmp-range" min="0" max="100" value="50" aria-label="${t('Schuif om te vergelijken')}">`,
      onOpen: f => { const r = f.querySelector('.cmp-range'), top = f.querySelector('.cmp-top'), u = () => { top.style.clipPath = `inset(0 ${100 - r.value}% 0 0)`; }; r.oninput = u; u(); }
    });
  }
  $('#variant', root).onchange = e => {
    const v = e.target.value; e.target.value = P.cur;
    if (v === '+new') newVariant(); else if (v === '+cmp') compareVariants(); else if (v === '+ren') renameVariant(); else if (v === '+del') deleteVariant(); else useVariant(v);
  };
  updVariants();
  const dataUrlBytes = u => Uint8Array.from(atob(u.split(',')[1]), c => c.charCodeAt(0));
  async function pdfDialog(n) {
    const o = await modal({
      title: t('PDF-instellingen'), ok: t('PDF opslaan'), wide: true, body: `<div class="grid2">
        <label class="fld">${t('Papier')} <select name="paper"><option value="a4">A4</option><option value="a3">A3</option><option value="a2">A2</option></select></label>
        <label class="fld">${t('Richting')} <select name="orient"><option value="auto">${t('Automatisch')}</option><option value="p">${t('Staand')}</option><option value="l">${t('Liggend')}</option></select></label>
        <label class="fld">${t('Schaal')} <select name="scale"><option value="fit">${t('Passend op pagina')}</option><option value="50">1:50</option><option value="100">1:100</option><option value="200">1:200</option></select></label></div>
        <div class="checks">
        <label class="chk"><input type="checkbox" name="furniture" checked> ${t('Meubels')}</label>
        <label class="chk"><input type="checkbox" name="names" checked> ${t('Namen bij meubels')}</label>
        <label class="chk"><input type="checkbox" name="labels" checked> ${t('Kamernamen en m²')}</label>
        <label class="chk"><input type="checkbox" name="dims" checked> ${t('Buitenmaten')}</label>
        <label class="chk"><input type="checkbox" name="grid"> ${t('Raster van 1 m')}</label>
        <label class="chk"><input type="checkbox" name="page3d" checked> ${t('Extra pagina met 3D-beeld')}</label></div>
        <p class="mut">${t('Bij 1:50 of 1:100 kan een groot huis buiten de pagina vallen; kies dan een groter papier of Passend.')}</p>`
    });
    if (!o) return;
    const img = o.page3d ? { url: shot(1800, 1100, '3d', 'jpeg', 0.9), w: 1800, h: 1100 } : null;
    try { await saveFile(n + '.pdf', makePdf(P, o, img), 'PDF', 'pdf') && toast(t('PDF opgeslagen')); } catch (e) { console.error(e); toast(t('PDF mislukt') + ': ' + e.message); }
  }

  // ---------- menus ----------
  const check = on => (on ? '✓' : '');
  function menuItems(k) {
    const anySel = sel || selWall || selRoom;
    return {
      file: [
        [t('Nieuw project…'), '', () => leave(onNew)],
        [t('Alle projecten'), '', () => leave(onBack)],
        [t('Opslaan'), 'Ctrl+S', () => save().then(() => toast(t('Opgeslagen')))],
        [t('Kopie opslaan als nieuw project'), '', async () => { await saveProject({ ...structuredClone(P), id: uid(), name: P.name + ' ' + t('(kopie)'), created: Date.now() }); toast(t('Kopie gemaakt')); }],
        '-', t('Importeren'),
        [t('Plattegrond…'), '', () => { setMode('plattegrond'); loadPlan(); }],
        [t('3D-model…'), '', () => { setMode('meubels'); importModelFile(); }],
        [t('3D-model van een link…'), '', () => { setMode('meubels'); importModelLink(); }],
        [t('Meubel ontwerpen…'), '', () => goDesign(null)],
        [t('Modelpakket (.zip)…'), '', importPackFile],
        '-', t('Exporteren'),
        [t('PDF…'), '', () => exportMenu('pdf')],
        [t('3D-model (.glb)'), '', () => exportMenu('glb')],
        [t('Foto (mooie render)…'), '', () => exportMenu('photo')],
        [t('Afbeelding (.png)'), '', () => exportMenu('png')],
        [t('Delen als webpagina (.html)…'), '', () => exportMenu('share')],
        [t('Projectbestand (.huisplan)'), '', () => exportMenu('proj')],
      ],
      edit: [
        [t('Ongedaan maken'), 'Ctrl+Z', undo, hi === 0],
        [t('Opnieuw'), 'Ctrl+Y', redo, hi >= hist.length - 1],
        '-',
        [t('Dupliceren'), 'Ctrl+D', duplicate, !sel],
        [t('Draaien 90°'), 'R', () => rotateSel(Math.PI / 2), !sel],
        [t('Verwijderen'), 'Del', removeSel, !anySel],
        [t('Niets selecteren'), 'Esc', () => { select(null); selectWall(null); selectRoom(null); }],
        '-',
        [t('Nieuwe variant (andere indeling)…'), '', newVariant],
        [t('Varianten vergelijken…'), '', compareVariants, P.variants.length < 2],
        '-',
        [t('Alle meubels vastzetten'), '', () => { P.items.forEach(i => { i.lock = true; }); changed('none'); select(sel); }],
        [t('Alle meubels losmaken'), '', () => { P.items.forEach(i => { i.lock = false; }); changed('none'); select(sel); }],
        [t('Alle losse meubels verwijderen…'), '', async () => { if (await confirmBox(t('Alle meubels verwijderen?'), t('Vastgezette meubels (zoals de keuken) blijven staan. Je kunt dit ongedaan maken.'))) { P.items = P.items.filter(i => i.lock); select(null); changed('items'); } }],
      ],
      view: [
        [t('3D'), '1', () => setView('3d'), false, viewMode === '3d'],
        [t('Bovenaanzicht'), '2', () => setView('top'), false, viewMode === 'top'],
        [t('Rondlopen'), '3', () => setView('walk'), false, viewMode === 'walk'],
        [t('Alles in beeld'), 'F', fit],
        '-',
        [t('Muren laag'), 'L', () => quick('low'), false, lowWalls],
        [t('Kamernamen'), '', () => quick('labels'), false, S.labels],
        [t('Plattegrond-onderlegger tonen'), '', () => { if (P.underlay) { P.underlay.show = !P.underlay.show; rebuildUnder(); scheduleSave(); } }, !P.underlay, P.underlay?.show],
        '-', t('Licht'),
        [t('Dag'), '', () => setLight('day'), false, S.light === 'day'],
        [t('Avond'), '', () => setLight('evening'), false, S.light === 'evening'],
        [t('Nacht (lampen aan)'), '', () => setLight('night'), false, S.light === 'night'],
        [t('Zon op tijd en maand'), '', () => setLight('sun'), false, S.light === 'sun'],
        '-',
        [t('Rondleiding (langzaam draaien)'), '', () => { setView('3d'); pctl.autoRotate = !pctl.autoRotate; }, false, pctl.autoRotate],
        [t('Schermafbeelding opslaan'), '', () => exportMenu('png')],
      ],
      insert: [
        [t('Meubel zoeken'), 'Ctrl+F', () => { setMode('meubels'); $('#q', side)?.focus(); }],
        '-',
        ...KINDS().map(([kd, n]) => [n, kd === 'wall' ? 'W' : '', () => { wallKind = kd; setMode('muren'); }]),
        [t('Kamer'), '', () => setMode('kamers')],
        [t('Meting'), 'M', () => setMode('meten')],
        [t('Kabel'), 'K', () => { setMode('kabels'); newCable(); }],
        '-',
        [t('3D-model…'), '', () => { setMode('meubels'); importModelFile(); }],
        [t('3D-model van een link…'), '', () => { setMode('meubels'); importModelLink(); }],
        [t('Modelpakket (.zip)…'), '', importPackFile],
      ],
      plug: [
        ...plugins.filter(p => p.enabled && !p.error).map(p => p.manifest.name),
        [t('Plugin-instellingen voor dit project…'), '', projectOptions, !hasProjectOptions()],
        '-',
        [t('Plugins zoeken…'), '', () => pluginCatalog(reloadApp)],
        [t('Plugins beheren…'), '', () => openSettings(rerender)],
      ],
      help: [
        [t('Sneltoetsen'), '?', showShortcuts],
        [t('Instellingen'), '', () => openSettings(rerender)],
        ...(isTauri ? [[t('Zoeken naar updates…'), '', () => checkUpdate()]] : []), // the web version is always up to date
        [t('Over Huisplanner'), '', showAbout],
      ],
    }[k];
  }
  let openMenu = null;
  function closeMenu() { openMenu?.remove(); openMenu = null; root.querySelectorAll('#menus button').forEach(b => b.classList.remove('on')); }
  function showMenu(btn) {
    const k = btn.dataset.menu;
    if (openMenu?.dataset.k === k) return closeMenu();
    closeMenu();
    const m = document.createElement('div'); m.className = 'dropdown'; m.dataset.k = k;
    const items = menuItems(k), acts = [];
    m.innerHTML = items.map(it => {
      if (it === '-') return '<hr>';
      if (typeof it === 'string') return `<div class="mh">${esc(it)}</div>`;
      const [label, key, , disabled, on] = it; acts.push(it[2]);
      return `<button data-i="${acts.length - 1}" ${disabled ? 'disabled' : ''}><i>${check(on)}</i><span>${esc(label)}</span><kbd>${key}</kbd></button>`;
    }).join('');
    const r = btn.getBoundingClientRect();
    m.style.left = r.left + 'px'; m.style.top = r.bottom + 2 + 'px';
    document.body.append(m); openMenu = m; btn.classList.add('on');
    m.onclick = e => { const b = e.target.closest('button[data-i]'); if (b) { closeMenu(); acts[+b.dataset.i](); } };
  }
  $('#menus', root).addEventListener('click', e => { const b = e.target.closest('button'); if (b) showMenu(b); });
  $('#menus', root).addEventListener('mouseover', e => { const b = e.target.closest('button'); if (b && openMenu && openMenu.dataset.k !== b.dataset.menu) showMenu(b); });
  const outside = e => { if (openMenu && !openMenu.contains(e.target) && !e.target.closest('#menus')) closeMenu(); };
  document.addEventListener('mousedown', outside);

  // ---------- plugin options for the whole project ----------
  function sceneHooks() { runHooks('scene', { scene, renderer, camera: persp }, null, P); }
  async function projectOptions() {
    const list = optionFields('project', P, P);
    const names = Object.fromEntries(plugins.map(p => [p.manifest.id, p.manifest.name]));
    const body = [...new Set(list.map(f => f.pid))].map(pid => `<h3>${esc(names[pid] || pid)}</h3>${fieldsHtml(list.filter(f => f.pid === pid), esc)}`).join('');
    const v = await modal({ title: t('Plugin-instellingen'), ok: t('Toepassen'), body: `<div class="popts">${body || `<p class="mut">${t('Geen instellingen.')}</p>`}</div>` });
    if (!v) return;
    for (const [name, val] of Object.entries(v)) { const [pid, key] = name.split(':'); if (key) setOpt(P, pid, key, val); }
    sceneHooks(); changed('all');
  }

  // ---------- quick settings ----------
  function quick(k) {
    if (k === 'snap') setSettings({ snap: !S.snap });
    if (k === 'labels') setSettings({ labels: !S.labels });
    if (k === 'theme') setSettings({ theme: dark() ? 'light' : 'dark' });
    if (k === 'low') { lowWalls = !lowWalls; gWalls.scale.y = gRoof.scale.y = lowWalls && viewMode !== 'walk' ? 0.35 : 1; }
    updQuick();
  }
  function updQuick() {
    const on = { snap: S.snap, labels: S.labels, low: lowWalls, theme: dark() };
    root.querySelectorAll('#quick [data-q]').forEach(b => b.classList.toggle('on', !!on[b.dataset.q]));
    $('#qlight', root).value = S.light;
  }
  function setLight(l) { setSettings({ light: l }); }
  $('#quick', root).addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (b) quick(b.dataset.q); });
  $('#qlight', root).onchange = e => setLight(e.target.value);
  $('#settings', root).onclick = () => openSettings(rerender);
  const unsub = onSettings(p => {
    if ('labels' in p || 'theme' in p) rebuildRooms();
    if ('light' in p || 'theme' in p) applyLight();
    if ('fps' in p) $('#fps', root).hidden = !S.fps;
    if ('lang' in p || 'quality' in p) { save().then(() => { close(); rerender(P, mode); }); return; }
    if (mode === 'meubels') renderSide();
    updQuick();
  });

  // ---------- top bar ----------
  const pctl = new OrbitControls(persp, el);
  pctl.maxPolarAngle = Math.PI / 2.05; pctl.minDistance = 1.5; pctl.maxDistance = 120; pctl.autoRotateSpeed = 0.8;
  const octl = new OrbitControls(ortho, el);
  octl.enableRotate = false; octl.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
  octl.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };
  octl.minZoom = 0.2; octl.maxZoom = 20; octl.screenSpacePanning = true;
  // walking: scroll or pinch zooms the view by narrowing the field of view (3D and top view zoom via OrbitControls)
  el.addEventListener('wheel', e => {
    if (viewMode !== 'walk') return;
    e.preventDefault();
    fpCam.fov = THREE.MathUtils.clamp(fpCam.fov * Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.002)), 25, 90);
    fpCam.updateProjectionMatrix();
  }, { passive: false });

  async function leave(fn) { await save(); close(); fn(); }
  $('#back', root).onclick = () => leave(onBack);
  $('#pname', root).onchange = e => { P.name = e.target.value.trim() || t('Naamloos'); scheduleSave(); };
  $('#modes', root).onclick = e => { const b = e.target.closest('button'); if (b) setMode(b.dataset.m); };
  $('#v3d', root).onclick = () => { stopDrawing(); setView('3d'); if (mode !== 'meubels' && mode !== 'meten') setMode('meubels'); };
  $('#vtop', root).onclick = () => setView('top');
  $('#vwalk', root).onclick = () => setView('walk');
  $('#undo', root).onclick = undo; $('#redo', root).onclick = redo;
  $('#exp', root).onclick = () => exportMenu();

  function key(e) {
    if (walker.active) { if (e.code === 'KeyE') toggleDoor(); else if (e.code === 'KeyM') toggleWalkMeasure(); return; }
    if (e.target.matches('input,select,textarea') || document.querySelector('.modal-bg')) return;
    const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (c && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if (c && k === 'y') { e.preventDefault(); redo(); }
    else if (c && k === 'd') { e.preventDefault(); duplicate(); }
    else if (c && k === 's') { e.preventDefault(); save().then(() => toast(t('Opgeslagen'))); }
    else if (c && k === 'f') { e.preventDefault(); setMode('meubels'); $('#q', side)?.focus(); }
    else if (c) return;
    else if (e.key === 'Escape') { closeMenu(); if (chain || roomPts.length || calib || measA || cDraw) { stopDrawing(); renderSide(); } else { select(null); selectWall(null); selectRoom(null); if (selCable) selectCable(null); } }
    else if (e.key === 'Enter' && mode === 'kamers') finishRoom();
    else if (e.key === 'Enter' && cDraw) { stopDrawing(); renderSide(); }
    else if (e.key === 'Delete' || e.key === 'Backspace') removeSel();
    else if (k === 'r' && sel) rotateSel(e.shiftKey ? Math.PI / 12 : Math.PI / 2);
    else if (k === '1') setView('3d'); else if (k === '2') setView('top'); else if (k === '3') setView('walk');
    else if (k === 'f') fit();
    else if (k === 'l') quick('low');
    else if (k === 'w') { wallKind = 'wall'; setMode('muren'); }
    else if (k === 'm') setMode('meten');
    else if (k === 'k') setMode('kabels');
    else if (e.key === '?') showShortcuts();
  }
  document.addEventListener('keydown', key);
  const ro = new ResizeObserver(resize); ro.observe(view);
  function close() {
    closeMenu(); unsub(); walker.dispose();
    document.removeEventListener('keydown', key); document.removeEventListener('mousedown', outside);
    document.removeEventListener('pointermove', onListMove); document.removeEventListener('pointerup', onListUp);
    ro.disconnect(); renderer.setAnimationLoop(null); renderer.dispose(); pctl.dispose(); octl.dispose();
  }

  // ---------- start ----------
  (async () => {
    for (const [id, md] of Object.entries(P.models)) { try { modelCache[id] = await loadModel(md); } catch (e) { console.warn('Model laden mislukt', md.name, e); } }
    try { await loadPacks(); } catch (e) { console.warn(e); }
    await document.fonts.ready;
    sceneHooks(); rebuildAll(); applyTheme(); applyLight(); updQuick(); updUndo(); $('#fps', root).hidden = !S.fps;
    fit(); setView('3d'); setMode(startMode || 'meubels');
    if (startMode === 'plattegrond' && !P.underlay) loadPlan();
    if (startMode && startMode !== 'meubels') setView('top');
    if (place && CAT[place]) addItem(place);
    const clock = new THREE.Clock(), fpsEl = $('#fps', root);
    let frames = 0, fpsT = 0;
    renderer.setAnimationLoop(() => {
      const dt = clock.getDelta();
      if (S.fps && (frames++, (fpsT += dt) >= 0.5)) { fpsEl.textContent = `${Math.round(frames / fpsT)} FPS · ${renderer.info.render.calls} draw calls · ${Math.round(renderer.info.render.triangles / 1000)}k △`; frames = fpsT = 0; }
      if (viewMode === 'walk') walker.update(dt); else ctl().update();
      if (walkMeas && measA3 && walker.active) { ray.setFromCamera(new THREE.Vector2(0, 0), fpCam); $('#walkui .whelp', root).textContent = `${t('Afstand')}: ${measurePreview() || '…'}`; }
      renderer.render(scene, cam);
    });
  })();
  // debug hooks for automated tests: world -> screen position, surface height
  const toScreen = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(cam), r = renderer.domElement.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; };
  return { save, P, debug: { scene, walker, surfaceAt, toScreen, select, get view() { return viewMode; } } };
}
