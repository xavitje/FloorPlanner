import * as THREE from 'three';
import { M, box, glassM, CAT, build } from './catalog.js';
import { polyArea, polyCentroid, fmtM2, uid } from './util.js';
import { t } from './i18n.js';

const wallM = M(0xf3f0e8), capM = M(0x2a2a2a), doorM = M(0x8a7a66), frameM = M(0xf7f7f5), leafM = M(0xece6da), sillM = M(0xd9d6cf);
const handleM = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.7, roughness: 0.3 });
Object.assign(wallM, { name: 'wall' }); Object.assign(capM, { name: 'wallcap' }); Object.assign(doorM, { name: 'threshold' }); Object.assign(frameM, { name: 'frame' }); Object.assign(leafM, { name: 'doorleaf' }); Object.assign(sillM, { name: 'sill' });
const wallMats = [wallM, wallM, capM, wallM, wallM, wallM];

// Wall kinds: wall | window | door | opening | glassdoor.
// Optional per-segment: sill, head (m), open (degrees, doors), hinge 'a'|'b', side 1|-1, cap (extend ends by th/2).
export const OPEN_KINDS = ['window', 'door', 'opening', 'glassdoor'];
export const blocks = w => w.kind === 'wall' || w.kind === 'window' || w.kind === 'glassdoor';
export function openingDefaults(kind) {
  if (kind === 'window') return { sill: 0.9, head: 2.2 };
  if (kind === 'door') return { head: 2.1, open: 70, hinge: 'a', side: 1 };
  if (kind === 'glassdoor') return { head: 2.2 };
  if (kind === 'opening') return { head: 2.1 };
  return {};
}

function panes(g, X, y1, y2, z, width) {
  // window/glass-door frame with vertical bars roughly every `width` metres
  const n = Math.max(1, Math.round((2 * X) / width));
  box(-X, -z, X, z, y1, y1 + 0.05, frameM, g); box(-X, -z, X, z, y2 - 0.05, y2, frameM, g);
  for (let i = 0; i <= n; i++) { const a = -X + (2 * X) * (i / n); box(a - 0.03, -z, a + 0.03, z, y1, y2, frameM, g); }
  box(-X, -0.008, X, 0.008, y1 + 0.05, y2 - 0.05, glassM, g);
}

export function wallMesh(w, H) {
  const g = new THREE.Group(), dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1];
  const X = (Math.hypot(dx, dz) + (w.cap ? w.th : 0)) / 2, T = w.th / 2;
  const d = { ...openingDefaults(w.kind), ...w };
  const head = Math.min(d.head ?? 2.1, H - 0.05);
  g.position.set((w.a[0] + w.b[0]) / 2, 0, (w.a[1] + w.b[1]) / 2);
  g.rotation.y = -Math.atan2(dz, dx);
  if (w.kind === 'window') {
    const sill = Math.min(d.sill, head - 0.2);
    if (sill > 0) box(-X, -T, X, T, 0, sill, wallM, g);
    box(-X, -T, X, T, head, H, wallMats, g);
    box(-X - 0.03, -T - 0.04, X + 0.03, T + 0.04, sill - 0.03, sill, sillM, g);
    panes(g, X, sill, head, 0.04, 1.0);
  } else if (w.kind === 'glassdoor') {
    box(-X, -T, X, T, head, H, wallMats, g);
    box(-X, -T, X, T, 0, 0.01, sillM, g);
    panes(g, X, 0, head, 0.04, 0.9);
  } else if (w.kind === 'door' || w.kind === 'opening') {
    box(-X, -T, X, T, head, H, wallMats, g);
    box(-X, -T, X, T, 0, 0.004, doorM, g);
    if (w.kind === 'door' && X > 0.15) {
      const f = T + 0.012;
      box(-X, -f, -X + 0.045, f, 0, head, frameM, g); box(X - 0.045, -f, X, f, 0, head, frameM, g); box(-X, -f, X, f, head - 0.045, head, frameM, g);
      const dir = d.hinge === 'b' ? -1 : 1, s = d.side === -1 ? -1 : 1, Lw = 2 * X - 0.1;
      const pivot = new THREE.Group();
      pivot.position.set(dir === 1 ? -X + 0.05 : X - 0.05, 0, s * (T - 0.025));
      pivot.rotation.y = -s * dir * THREE.MathUtils.degToRad(d.open);
      g.add(pivot);
      const x1 = Math.min(0, dir * Lw), x2 = Math.max(0, dir * Lw);
      box(x1, -0.02, x2, 0.02, 0.01, head - 0.05, leafM, pivot);
      for (const zz of [-1, 1]) box(dir * (Lw - 0.1) - 0.06, zz * 0.02, dir * (Lw - 0.1) + 0.06, zz * 0.045, 1.02, 1.05, handleM, pivot);
      pivot.traverse(o => { o.userData.door = true; });
    }
  } else box(-X, -T, X, T, 0, H, wallMats, g);
  g.traverse(o => { o.userData.wid = w.id; });
  return g;
}

// Cut a window/door into the wall it lies on. Returns true when a wall was split.
export function cutOpening(walls, a, b, kind, extra = {}) {
  for (const w of walls) {
    if (w.kind !== 'wall') continue;
    const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], L2 = dx * dx + dz * dz, L = Math.sqrt(L2);
    if (L < 0.01) continue;
    const prm = p => ((p[0] - w.a[0]) * dx + (p[1] - w.a[1]) * dz) / L2;
    const off = p => Math.abs((p[0] - w.a[0]) * dz - (p[1] - w.a[1]) * dx) / L;
    if (off(a) > w.th / 2 + 0.08 || off(b) > w.th / 2 + 0.08) continue;
    let [t1, t2] = [prm(a), prm(b)].sort((x, y) => x - y);
    if (t2 < 0 || t1 > 1 || (t2 - t1) * L < 0.05) continue;
    t1 = Math.max(0, t1); t2 = Math.min(1, t2);
    const at = t => [+(w.a[0] + dx * t).toFixed(3), +(w.a[1] + dz * t).toFixed(3)], parts = [];
    if (t1 * L > 0.02) parts.push({ id: uid(), a: w.a, b: at(t1), th: w.th, kind: 'wall' });
    parts.push({ id: uid(), a: at(t1), b: at(t2), th: w.th, kind, ...openingDefaults(kind), ...extra });
    if ((1 - t2) * L > 0.02) parts.push({ id: uid(), a: at(t2), b: w.b, th: w.th, kind: 'wall' });
    walls.splice(walls.indexOf(w), 1, ...parts);
    return true;
  }
  return false;
}

export function roomMesh(r) {
  const s = new THREE.Shape(r.pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geo = new THREE.ShapeGeometry(s);
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, Object.assign(M(r.color), { name: 'floor' }));
  m.userData.rid = r.id;
  return m;
}

export function roomLabel(r, dark) {
  const area = polyArea(r.pts), [x, z] = polyCentroid(r.pts);
  const c = document.createElement('canvas');
  c.width = 384; c.height = 144;
  const k = c.getContext('2d');
  k.fillStyle = dark ? '#f2f2f2' : '#1d2329'; k.textAlign = 'center';
  k.font = '700 54px Figtree, sans-serif'; k.fillText(r.name, 192, 62, 370);
  k.font = '44px Figtree, sans-serif'; k.fillText(fmtM2(area), 192, 118);
  const w = Math.max(0.7, Math.min(1.6, Math.sqrt(area) * 0.55));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 144 / 384), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.006, z);
  m.userData.label = true;
  return m;
}

export function underlayMesh(u) {
  const W = u.pw * u.mpp, H = u.ph * u.mpp;
  const tex = new THREE.TextureLoader().load(u.src);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: u.opacity ?? 0.6, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(u.x + W / 2, 0.02, u.z + H / 2);
  m.renderOrder = 2;
  return m;
}

// Size of an item (respects per-item overrides).
export function itemSize(it, models) {
  const base = it.t.startsWith('m:') ? models[it.t.slice(2)] : CAT[it.t];
  return { w: it.w || base?.w || 0.5, d: it.d || base?.d || 0.5, h: it.h || base?.h || 0.5 };
}
export const itemName = (it, models) => (it.t.startsWith('m:') ? models[it.t.slice(2)]?.name || t('Model') : t(CAT[it.t]?.n || it.t));

// modelCache: id -> THREE.Object3D, normalised to sit centred on the floor at its natural size.
export function itemMesh(it, models, modelCache) {
  let g;
  if (it.t.startsWith('m:')) {
    const id = it.t.slice(2), md = models[id], tpl = modelCache[id];
    g = new THREE.Group();
    if (tpl && md) {
      const c = tpl.clone(true);
      c.scale.multiply(new THREE.Vector3((it.w || md.w) / md.w, (it.h || md.h) / md.h, (it.d || md.d) / md.d));
      g.add(c);
    } else box(-0.25, -0.25, 0.25, 0.25, 0, 0.5, M(0xff00ff), g); // missing model placeholder
  } else if (CAT[it.t]) {
    g = build(it.t, it.col, CAT[it.t].rs ? { w: it.w, d: it.d, h: it.h } : null);
  } else return null;
  g.position.set(it.x, it.y || 0, it.z);
  g.rotation.y = it.r || 0;
  g.userData.iid = it.id;
  return g;
}
