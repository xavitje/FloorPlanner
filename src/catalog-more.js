import * as THREE from 'three';
import { CAT, CATS, M, box, white, glassM, wood, oak, dark, grey, cream, metal, mirror, screen, glow, leaf, leaf2, deco, legs, groove, knob, sofa, books, bed, counter, stone } from './catalog.js';
import { EN } from './lang-en.js';

// The big catalogue. Every item is built from simple shapes so the whole app stays light.
// Flags: rs = resizable, top = snaps onto the furniture it is dropped on, lh = height of its light (glows at night).

// ---------- categories (order = order in the catalogue) ----------
const K = {
  sofa: 'Banken & fauteuils', table: 'Tafels', chair: 'Stoelen & krukken', bed: 'Slaapkamer', store: 'Kasten & opslag', book: 'Boekenkasten & planken',
  desk: 'Bureaus & werkplek', kitchen: 'Keuken', ware: 'Keukengerei', bath: 'Badkamer', light: 'Verlichting', tv: 'Tv & elektronica', plant: 'Planten',
  wall: 'Wanddecoratie', rug: 'Kleden & textiel', decor: 'Decoratie & accessoires', hobby: 'Studio & hobby', sport: 'Sport', outdoor: 'Buiten & balkon', kids: 'Kinderkamer',
};
Object.assign(EN, {
  'Banken & fauteuils': 'Sofas & armchairs', Tafels: 'Tables', 'Stoelen & krukken': 'Chairs & stools', Slaapkamer: 'Bedroom', 'Kasten & opslag': 'Cabinets & storage',
  'Boekenkasten & planken': 'Bookcases & shelves', 'Bureaus & werkplek': 'Desks & workspace', Keuken: 'Kitchen', Keukengerei: 'Kitchenware', Badkamer: 'Bathroom',
  Verlichting: 'Lighting', 'Tv & elektronica': 'TV & electronics', Planten: 'Plants', Wanddecoratie: 'Wall decor', 'Kleden & textiel': 'Rugs & textiles',
  'Decoratie & accessoires': 'Decor & accessories', 'Studio & hobby': 'Studio & hobby', Sport: 'Sport', 'Buiten & balkon': 'Outdoor & balcony', Kinderkamer: "Kids' room",
});
// existing items move into the new categories (keys stay the same, so saved projects keep working)
const MOVE = {
  sofa: 'bank hoek ubank fau poef', table: 'salon salonrond eettafel tafel rondtafel', chair: 'stoel kruk', bed: 'bed2 bed160 bed1 nacht spiegel',
  store: 'kast schuifkast rek ladekast dressoir vitrine opberg inbouwkast blok', book: 'boek wandplank vakken', desk: 'werkplek bureau hoekbureau bureaustoel ladeblok',
  kitchen: 'aanrecht spoel kook koelkast', bath: 'wc wastafel douche bad wasmachine', light: 'hanglamp vloerlamp', tv: 'tvset tv', plant: 'plantgroot plantklein',
  wall: 'schilderij', rug: 'kleed kleedgroot kleedrond', hobby: 'studio keys panelen',
};
for (const [k, keys] of Object.entries(MOVE)) for (const key of keys.split(' ')) if (CAT[key]) CAT[key].cat = K[k];
Object.assign(CAT.vloerlamp, { lh: 1.5 }); Object.assign(CAT.hanglamp, { lh: 1.5 }); Object.assign(CAT.nacht, { lh: 0.75 }); Object.assign(CAT.werkplek, { lh: 1.2 });

// ---------- helpers ----------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const rod = (p, a, b, r, mat = p.m, seg = 10) => {
  const A = V(...a), B = V(...b), d = B.clone().sub(A), L = d.length();
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, Math.max(L, 0.001), seg), mat);
  c.position.copy(A).add(B).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); p.g.add(c); return c;
};
const ell = (p, x, y, z, rx, ry, rz, mat = p.m) => { const s = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), mat); s.position.set(x, y, z); s.scale.set(rx, ry, rz); p.g.add(s); return s; };
const disc = (p, x, y, z, r, t, mat = p.m, axis = 'z', seg = 28) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, t, seg), mat); c.position.set(x, y, z); if (axis === 'z') c.rotation.x = Math.PI / 2; if (axis === 'x') c.rotation.z = Math.PI / 2; p.g.add(c); return c; };
const cone = (p, x, y1, z, r, h, mat = p.m, seg = 24) => { const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat); c.position.set(x, y1 + h / 2, z); p.g.add(c); return c; };
function sub(p, x, y, z, ry = 0, rx = 0, rz = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(rx, ry, rz, 'YXZ'); p.g.add(g);
  const q = { ...p, g };
  q.b = (x1, z1, x2, z2, y1, y2, mat = p.m) => box(x1, z1, x2, z2, y1, y2, mat, g);
  q.cy = (cx, cz, r, y1, y2, mat = p.m, r2 = r, seg = 20) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r2, Math.max(y2 - y1, 0.001), seg), mat); c.position.set(cx, (y1 + y2) / 2, cz); g.add(c); return c; };
  q.sp = (cx, cy, cz, r, mat) => { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat); s.position.set(cx, cy, cz); g.add(s); return s; };
  return q;
}
const drawers = (p, x1, x2, y1, y2, n, z = p.z) => { const h = (y2 - y1) / n; for (let i = 1; i < n; i++) p.b(x1, z, x2, z + 0.003, y1 + i * h - 0.003, y1 + i * h + 0.003, dark); for (let i = 0; i < n; i++) p.b((x1 + x2) / 2 - 0.05, z, (x1 + x2) / 2 + 0.05, z + 0.02, y1 + (i + 0.6) * h - 0.008, y1 + (i + 0.6) * h + 0.008, metal); };
const doors = (p, n, y1, y2, handles = true) => { const w = 2 * p.x / n; for (let i = 1; i < n; i++) groove(p, -p.x + i * w, y1, y2); if (handles) for (let i = 0; i < n; i++) { const a = -p.x + (i + 0.5) * w + (i % 2 ? -1 : 1) * (w / 2 - 0.05); p.b(a - 0.007, p.z, a + 0.007, p.z + 0.025, (y1 + y2) / 2 - 0.15, (y1 + y2) / 2 + 0.15, metal); } };
const pot = (p, x, z, r, h, mat = p.m) => p.cy(x, z, r, 0, h, mat, r * 0.78);
const PL = [leaf, leaf2];
const foliage = (p, x, y, z, r, n) => { for (let i = 0; i < n; i++) { const a = i * 2.4, rr = r * (0.45 + 0.35 * ((i * 7) % 5) / 4); ell(p, x + Math.cos(a) * r * 0.55, y + ((i * 3) % 4) * r * 0.18, z + Math.sin(a) * r * 0.55, rr, rr * 0.85, rr, PL[i % 2]); } };
const tvPanel = (p, cx, y0, W, H, z = 0) => { p.b(cx - W / 2, z - 0.03, cx + W / 2, z + 0.01, y0, y0 + H, dark); p.b(cx - W / 2 + 0.012, z + 0.01, cx + W / 2 - 0.012, z + 0.014, y0 + 0.012, y0 + H - 0.012, screen); };
const pendant = (p, x, z, y, r, mat, H = 2.6) => { p.cy(x, z, 0.006, y + r, H, dark); p.cy(x, z, 0.05, H - 0.02, H, dark); };
function grid(p, cols, rows, fill = []) {
  const { b, x, z, h, m } = p, T = 0.035, cw = (2 * x - T) / cols, ch = (h - T) / rows;
  for (let i = 0; i <= cols; i++) b(-x + i * cw, -z, -x + i * cw + T, z, 0, h, m);
  for (let j = 0; j <= rows; j++) b(-x, -z, x, z, j * ch, j * ch + T, m);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const k = fill[(j * cols + i) % (fill.length || 1)], cx = -x + T + i * cw, y = T + j * ch, w = cw - T;
    if (k === 1) b(cx + 0.02, -z + 0.03, cx + w - 0.02, z - 0.01, y, y + ch - 0.07, deco[(i + j * 3) % deco.length]);
    if (k === 2) books(p, cx + 0.02, cx + w - 0.02, y, -z + 0.03, z - 0.04);
    if (k === 3) { p.cy(cx + w / 2, 0, 0.06, y, y + 0.18, deco[(i + j + 2) % deco.length], 0.045); p.sp(cx + w / 2, y + 0.24, 0, 0.08, leaf2); }
  }
}
function tbl(p, { round, leg = 4, topT = 0.04, legMat = p.m, legR = 0.025, inset = 0.08 } = {}) {
  const { b, cy, x, z, h, m } = p;
  if (round) { const t = cy(0, 0, x, h - topT, h, m, x, 40); t.scale.z = z / x; } else b(-x, -z, x, z, h - topT, h, m);
  if (leg === 'ped') { cy(0, 0, 0.06, 0.03, h - topT, legMat); const f = cy(0, 0, Math.min(x, z) * 0.55, 0, 0.03, legMat, Math.min(x, z) * 0.55, 32); f.scale.z = 1; }
  else if (leg === 'u') { for (const s of [-1, 1]) { const a = s * (x - 0.12); b(a - 0.03, -z + 0.06, a + 0.03, -z + 0.12, 0, h - topT, legMat); b(a - 0.03, z - 0.12, a + 0.03, z - 0.06, 0, h - topT, legMat); b(a - 0.03, -z + 0.06, a + 0.03, z - 0.06, 0, 0.05, legMat); b(a - 0.03, -z + 0.06, a + 0.03, z - 0.06, h - topT - 0.05, h - topT, legMat); } }
  else if (leg === 'trestle') { for (const s of [-1, 1]) { const a = s * (x - 0.25); rod(p, [a, 0, -z + 0.08], [a, h - topT, 0], 0.025, legMat); rod(p, [a, 0, z - 0.08], [a, h - topT, 0], 0.025, legMat); } b(-x + 0.25, -0.02, x - 0.25, 0.02, 0.3, 0.34, legMat); }
  else if (round) { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; cy(Math.cos(a) * x * 0.62, Math.sin(a) * z * 0.62, legR, 0, h - topT, legMat); } }
  else legs(p, inset, h - topT, legR, legMat);
}
function chair(p, { arms, up = true, back = 'panel', legMat = oak } = {}) {
  const { b, x, z, h, m } = p;
  legs(p, 0.04, 0.44, 0.016, legMat);
  b(-x, -z, x, z, 0.44, up ? 0.5 : 0.47, m);
  if (back === 'panel') b(-x + 0.02, -z, x - 0.02, -z + (up ? 0.06 : 0.035), 0.5, h, m);
  if (back === 'spindle') { b(-x + 0.01, -z, x - 0.01, -z + 0.04, h - 0.08, h, legMat); for (let i = 0; i < 5; i++) rod(p, [-x + 0.06 + i * (2 * x - 0.12) / 4, 0.47, -z + 0.02], [-x + 0.06 + i * (2 * x - 0.12) / 4, h - 0.08, -z + 0.02], 0.009, legMat); for (const s of [-1, 1]) p.cy(s * (x - 0.03), -z + 0.02, 0.016, 0.44, h, legMat); }
  if (arms) for (const s of [-1, 1]) { b(s * x - (s > 0 ? 0.05 : 0), -z + 0.05, s * x + (s < 0 ? 0.05 : 0), z - 0.05, 0.64, 0.68, up ? m : legMat); p.cy(s * (x - 0.025), z - 0.08, 0.014, 0.47, 0.64, legMat); }
}
const officeBase = (p, m2 = dark) => { for (let i = 0; i < 5; i++) { const a = i * 2 * Math.PI / 5; rod(p, [0, 0.07, 0], [Math.cos(a) * 0.3, 0.05, Math.sin(a) * 0.3], 0.018, m2); p.sp(Math.cos(a) * 0.3, 0.03, Math.sin(a) * 0.3, 0.028, dark); } p.cy(0, 0, 0.03, 0.07, 0.46, metal); };
const fruitM = [M(0xd13b2f), M(0xf2a516), M(0x8bbd3c), M(0xf6d43b)];

function D(key, n, en, cat, w, d, h, c, f, o = {}) { CAT[key] = { n, cat: K[cat], w, d, h, c, f, ...o }; EN[n] = en; }

// ---------- sofas & armchairs ----------
D('bank2', 'Bank 2-zits', '2-seat sofa', 'sofa', 1.6, 0.9, 0.82, 0x8c6a5d, p => { sofa(p, 1, 1); p.b(-p.x + 0.24, -p.z + 0.24, -p.x + 0.62, -p.z + 0.36, 0.5, 0.86, deco[5]); });
D('bank4', 'Bank 4-zits', '4-seat sofa', 'sofa', 2.6, 0.95, 0.82, 0x7d8287, p => { sofa(p, 1, 1); p.b(p.x - 0.62, -p.z + 0.24, p.x - 0.24, -p.z + 0.36, 0.5, 0.86, deco[2]); });
D('chester', 'Chesterfield-bank', 'Chesterfield sofa', 'sofa', 2.1, 0.92, 0.78, 0x6b3a2a, p => {
  const { b, x, z, h, m } = p; legs(p, 0.07, 0.1, 0.025, dark);
  b(-x, -z, x, z, 0.1, 0.42, m); b(-x + 0.12, -z, x - 0.12, -z + 0.25, 0.42, h - 0.06, m); disc(p, 0, h - 0.07, -z + 0.12, 0.09, 2 * x - 0.24, m, 'x');
  for (const s of [-1, 1]) { b(s * x - (s > 0 ? 0.24 : 0), -z, s * x + (s < 0 ? 0.24 : 0), z, 0.42, h - 0.14, m); disc(p, s * (x - 0.12), h - 0.14, 0, 0.13, 2 * z, m, 'z'); }
  for (let i = 0; i < 3; i++) b(-x + 0.26 + i * (2 * x - 0.52) / 3 + 0.01, -z + 0.25, -x + 0.26 + (i + 1) * (2 * x - 0.52) / 3 - 0.01, z - 0.02, 0.42, 0.52, m);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) p.sp(-x + 0.3 + i * (2 * x - 0.6) / 7, 0.55 + j * 0.12, -z + 0.252, 0.012, dark);
});
D('slaapbank', 'Slaapbank', 'Sofa bed', 'sofa', 2.0, 0.95, 0.78, 0x3e4a5c, p => {
  const { b, x, z, h, m } = p; legs(p, 0.06, 0.18, 0.02, oak); b(-x, -z, x, z, 0.18, 0.24, oak);
  b(-x + 0.02, -z + 0.02, x - 0.02, z - 0.02, 0.24, 0.44, m); b(-x + 0.02, -z, x - 0.02, -z + 0.25, 0.44, h, m);
  b(-x + 0.2, -z + 0.27, -x + 0.65, -z + 0.4, 0.44, 0.8, deco[2]); b(x - 0.65, -z + 0.27, x - 0.2, -z + 0.4, 0.44, 0.8, deco[5]);
});
D('chaise', 'Chaise longue', 'Chaise longue', 'sofa', 1.7, 0.72, 0.85, 0xd9d2c5, p => {
  const { b, x, z, h, m } = p; legs(p, 0.07, 0.15, 0.018, dark); b(-x, -z, x, z, 0.15, 0.42, m);
  const q = sub(p, -x + 0.12, 0.42, 0, 0, 0, -0.5); q.b(-0.12, -z, 0.12, z, 0, 0.55, m);
  b(-x, -z, x * 0.3, -z + 0.1, 0.42, 0.62, m);
});
D('modulair', 'Modulaire bank', 'Modular sofa', 'sofa', 3.0, 1.05, 0.72, 0xc8bfae, p => { sofa(p, 0, 0); for (let i = 0; i < 4; i++) p.b(-p.x + 0.3 + i * 0.7, -p.z + 0.25, -p.x + 0.72 + i * 0.7, -p.z + 0.38, 0.5, 0.82, deco[[0, 5, 2, 6][i]]); });
D('lounge', 'Loungestoel', 'Lounge chair', 'sofa', 0.78, 0.85, 0.8, 0xd9d2c5, p => {
  const { b, x, z, m } = p;
  for (const s of [-1, 1]) { rod(p, [s * (x - 0.03), 0, z - 0.06], [s * (x - 0.03), 0.6, -z + 0.12], 0.02, oak); rod(p, [s * (x - 0.03), 0, -z + 0.06], [s * (x - 0.03), 0.55, z - 0.15], 0.02, oak); b(s * x - (s > 0 ? 0.05 : 0), -z + 0.15, s * x + (s < 0 ? 0.05 : 0), z - 0.08, 0.56, 0.6, oak); }
  const s1 = sub(p, 0, 0.32, 0.05, 0, -0.12); s1.b(-x + 0.06, -0.3, x - 0.06, 0.3, 0, 0.12, m);
  const s2 = sub(p, 0, 0.38, -z + 0.18, 0, 0.35); s2.b(-x + 0.06, -0.06, x - 0.06, 0.06, 0, 0.55, m);
});
D('schommel', 'Schommelstoel', 'Rocking chair', 'sofa', 0.65, 0.95, 1.05, 0x9a7550, p => {
  const { b, x, m } = p, A = 1.1, R = 1.2;
  for (const s of [-1, 1]) { const g = new THREE.TorusGeometry(R, 0.018, 6, 24, A); g.rotateZ(-Math.PI / 2 - A / 2); g.rotateY(Math.PI / 2); const t = new THREE.Mesh(g, m); t.position.set(s * (x - 0.04), R, 0); p.g.add(t); }
  for (const s of [-1, 1]) for (const zz of [-0.22, 0.2]) rod(p, [s * (x - 0.04), 0.1, zz], [s * (x - 0.04), 0.45, zz * 0.9], 0.016, m);
  b(-x + 0.03, -0.25, x - 0.03, 0.22, 0.43, 0.47, m); b(-x + 0.08, -0.2, x - 0.08, 0.18, 0.47, 0.52, deco[0]);
  const bk = sub(p, 0, 0.47, -0.24, 0, 0.18); bk.b(-x + 0.04, -0.02, x - 0.04, 0.02, 0.45, 0.55, m); for (let i = 0; i < 5; i++) bk.b(-x + 0.08 + i * (2 * x - 0.16) / 4 - 0.01, -0.012, -x + 0.08 + i * (2 * x - 0.16) / 4 + 0.01, 0.012, 0, 0.47, m);
  for (const s of [-1, 1]) b(s * (x - 0.04) - 0.03, -0.25, s * (x - 0.04) + 0.03, 0.2, 0.65, 0.68, m);
});
D('hangstoel', 'Hangstoel', 'Hanging chair', 'sofa', 1.05, 1.05, 1.95, 0xc8a77a, p => {
  const m = p.m; p.cy(0, -0.15, 0.4, 0, 0.04, dark, 0.42);
  rod(p, [0, 0.04, -0.38], [0, 1.2, -0.42], 0.035, dark); rod(p, [0, 1.2, -0.42], [0, 1.8, -0.22], 0.035, dark); rod(p, [0, 1.8, -0.22], [0, 1.9, 0.05], 0.035, dark);
  rod(p, [0, 1.9, 0.05], [0, 1.45, 0.08], 0.008, metal);
  ell(p, 0, 0.92, 0.12, 0.42, 0.55, 0.4, m); disc(p, 0, 0.88, 0.46, 0.34, 0.02, dark).scale.set(1, 1, 1.35);
  ell(p, 0, 0.62, 0.25, 0.3, 0.1, 0.25, deco[5]); ell(p, 0, 0.9, 0.0, 0.25, 0.2, 0.1, deco[0]);
});
D('zitzak', 'Zitzak', 'Bean bag', 'sofa', 0.85, 0.85, 0.75, 0x6f8f5f, p => { ell(p, 0, 0.3, 0.05, 0.42, 0.3, 0.4); ell(p, 0, 0.5, -0.2, 0.36, 0.25, 0.22); });
D('poefvk', 'Poef vierkant', 'Square pouf', 'sofa', 0.5, 0.5, 0.42, 0xe0b84a, p => { p.b(-p.x, -p.z, p.x, p.z, 0, 0.36); p.b(-p.x + 0.02, -p.z + 0.02, p.x - 0.02, p.z - 0.02, 0.36, 0.42); });
D('voetenbank', 'Voetenbank', 'Footstool', 'sofa', 0.7, 0.45, 0.42, 0x5d7a8c, p => { legs(p, 0.05, 0.15, 0.02, oak); p.b(-p.x, -p.z, p.x, p.z, 0.15, 0.42); });
D('halbank', 'Halbankje met schoenenrek', 'Hall bench with shoe rack', 'sofa', 1.0, 0.35, 0.47, 0xc8a77a, p => {
  const { b, x, z, h, m } = p; b(-x, -z, -x + 0.03, z, 0, h - 0.04, m); b(x - 0.03, -z, x, z, 0, h - 0.04, m); b(-x, -z, x, z, h - 0.04, h, m); b(-x, -z, x, z, 0.18, 0.21, m);
  for (let i = 0; i < 3; i++) { const a = -x + 0.12 + i * 0.3; b(a, -0.1, a + 0.1, 0.12, 0.21, 0.3, deco[(i * 3) % 8]); b(a + 0.12, -0.1, a + 0.22, 0.12, 0.21, 0.3, deco[(i * 3) % 8]); }
  b(-x + 0.05, -z + 0.03, x - 0.05, z - 0.03, h, h + 0.05, deco[5]);
});

// ---------- tables ----------
D('eettafel6', 'Eettafel 6 personen', 'Dining table for 6', 'table', 2.0, 1.0, 0.76, 0xc8a77a, p => { tbl(p, { legMat: dark }); p.cy(0, 0, 0.07, p.h, p.h + 0.25, deco[5], 0.04); p.sp(0, p.h + 0.3, 0, 0.08, leaf2); });
D('eettafel8', 'Eettafel 8 personen', 'Dining table for 8', 'table', 2.4, 1.0, 0.76, 0x9a7550, p => tbl(p, { leg: 'trestle', topT: 0.05 }));
D('boomstam', 'Boomstamtafel', 'Live-edge dining table', 'table', 2.2, 1.0, 0.76, 0x8a5a3a, p => tbl(p, { leg: 'u', topT: 0.06, legMat: dark }));
D('ovaal', 'Ovale eettafel', 'Oval dining table', 'table', 1.8, 1.0, 0.75, 0xefe9df, p => tbl(p, { round: 1, leg: 'ped', legMat: p.m }));
D('bartafel', 'Bartafel', 'Bar table', 'table', 1.2, 0.6, 1.05, 0x7a5a3c, p => { tbl(p, { legMat: dark, legR: 0.02 }); p.b(-p.x + 0.08, -p.z + 0.08, p.x - 0.08, -p.z + 0.1, 0.25, 0.27, dark); p.b(-p.x + 0.08, p.z - 0.1, p.x - 0.08, p.z - 0.08, 0.25, 0.27, dark); });
D('bijzet', 'Bijzettafel rond', 'Round side table', 'table', 0.45, 0.45, 0.52, 0x2a2a2a, p => { tbl(p, { round: 1, leg: 'ped' }); p.cy(0.05, 0, 0.05, p.h, p.h + 0.15, deco[0], 0.03); });
D('bijzetvk', 'Bijzettafel vierkant', 'Square side table', 'table', 0.5, 0.5, 0.52, 0xc8a77a, p => { tbl(p, { legR: 0.018 }); p.b(-p.x + 0.04, -p.z + 0.04, p.x - 0.04, p.z - 0.04, 0.15, 0.17); books(p, -0.15, 0.1, 0.17, -0.12, 0.12); });
D('salonglas', 'Glazen salontafel', 'Glass coffee table', 'table', 1.2, 0.6, 0.4, 0x2a2a2a, p => {
  const { b, x, z, h, m } = p; b(-x, -z, x, z, h - 0.015, h, glassM); for (const s of [-1, 1]) { b(s * (x - 0.03) - 0.015, -z, s * (x - 0.03) + 0.015, z, 0, 0.02, m); b(s * (x - 0.03) - 0.015, -z, s * (x - 0.03) + 0.015, z, h - 0.035, h - 0.015, m); b(s * (x - 0.03) - 0.015, -z, s * (x - 0.03) + 0.015, -z + 0.03, 0, h - 0.015, m); b(s * (x - 0.03) - 0.015, z - 0.03, s * (x - 0.03) + 0.015, z, 0, h - 0.015, m); }
  books(p, -0.3, 0.0, h, -0.1, 0.12);
});
D('salonset', 'Salontafels set (2)', 'Nesting coffee tables (2)', 'table', 1.15, 0.75, 0.42, 0x9a7550, p => {
  const a = sub(p, -0.2, 0, 0); a.cy(0, 0, 0.37, 0.4, 0.42); for (let i = 0; i < 3; i++) a.cy(Math.cos(i * 2.1) * 0.25, Math.sin(i * 2.1) * 0.25, 0.015, 0, 0.4, dark);
  const bb = sub(p, 0.33, 0, 0.12); bb.cy(0, 0, 0.25, 0.33, 0.35, deco[5]); for (let i = 0; i < 3; i++) bb.cy(Math.cos(i * 2.1 + 1) * 0.17, Math.sin(i * 2.1 + 1) * 0.17, 0.012, 0, 0.33, dark);
});
D('console', 'Sidetable', 'Console table', 'table', 1.2, 0.35, 0.8, 0x2a2a2a, p => { tbl(p, { legR: 0.015, inset: 0.03, topT: 0.03 }); p.b(-p.x + 0.03, -p.z + 0.03, p.x - 0.03, p.z - 0.03, 0.2, 0.22, oak); p.cy(-0.35, 0, 0.06, p.h, p.h + 0.3, deco[1], 0.04); books(p, 0.1, 0.4, p.h, -0.1, 0.1); });
D('kaptafel', 'Kaptafel met spiegel', 'Dressing table with mirror', 'bed', 1.0, 0.45, 1.55, 0xefe9df, p => {
  const { b, x, z, m } = p; tbl({ ...p, h: 0.76 }, { legR: 0.018, legMat: oak }); b(-x + 0.05, -z + 0.03, x - 0.05, z, 0.62, 0.72, m); drawers(p, -x + 0.05, x - 0.05, 0.62, 0.72, 1);
  disc(p, 0, 1.18, -z + 0.03, 0.34, 0.02, oak); disc(p, 0, 1.18, -z + 0.045, 0.31, 0.01, mirror);
  p.cy(0.3, 0, 0.04, 0.76, 0.86, deco[0], 0.03); p.cy(0.38, 0.05, 0.03, 0.76, 0.82, deco[2], 0.02);
});

// ---------- chairs & stools ----------
D('stoelhout', 'Houten spijlenstoel', 'Wooden spindle chair', 'chair', 0.46, 0.5, 0.92, 0x9a7550, p => chair(p, { up: false, back: 'spindle', legMat: p.m }));
D('stoelgest', 'Gestoffeerde stoel', 'Upholstered chair', 'chair', 0.5, 0.56, 0.92, 0x6f8f5f, p => chair(p, { legMat: dark }));
D('kuipstoel', 'Kuipstoel', 'Shell chair', 'chair', 0.5, 0.52, 0.82, 0xefe9df, p => {
  const { m } = p; for (const [a, e] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rod(p, [a * 0.22, 0, e * 0.22], [a * 0.15, 0.42, e * 0.15], 0.014, oak);
  ell(p, 0, 0.45, 0.02, 0.24, 0.05, 0.23, m); const s = sub(p, 0, 0.45, -0.18, 0, 0.25); s.b(-0.23, -0.03, 0.23, 0.03, 0, 0.36, m);
});
D('armstoel', 'Eetkamerstoel met armleuning', 'Dining armchair', 'chair', 0.58, 0.58, 0.85, 0x5d7a8c, p => chair(p, { arms: 1, legMat: dark }));
D('eetbank', 'Eetbank', 'Dining bench', 'chair', 1.6, 0.38, 0.46, 0xc8a77a, p => tbl(p, { topT: 0.05, legR: 0.025, inset: 0.1, legMat: dark }));
D('kruklaag', 'Kruk', 'Stool', 'chair', 0.38, 0.38, 0.46, 0xc8a77a, p => { p.cy(0, 0, 0.19, 0.42, 0.46); for (let i = 0; i < 3; i++) rod(p, [Math.cos(i * 2.1) * 0.18, 0, Math.sin(i * 2.1) * 0.18], [Math.cos(i * 2.1) * 0.12, 0.42, Math.sin(i * 2.1) * 0.12], 0.015); });
D('barkruk2', 'Barkruk met rugleuning', 'Bar stool with back', 'chair', 0.45, 0.45, 1.02, 0x8c6a5d, p => {
  const { b, x, z, m } = p; legs(p, 0.04, 0.72, 0.014, dark); b(-x, -z, x, z, 0.72, 0.78, m); b(-x + 0.02, -z, x - 0.02, -z + 0.04, 0.85, 1.02, m);
  for (const s of [-1, 1]) p.cy(s * (x - 0.04), -z + 0.02, 0.012, 0.78, 0.9, dark); b(-x + 0.04, z - 0.06, x - 0.04, z - 0.04, 0.3, 0.32, dark);
});
D('klapstoel', 'Klapstoel', 'Folding chair', 'chair', 0.45, 0.5, 0.82, 0x2a2a2a, p => {
  const m = p.m; for (const s of [-1, 1]) { rod(p, [s * 0.2, 0, 0.22], [s * 0.2, 0.82, -0.2], 0.012, m); rod(p, [s * 0.2, 0, -0.22], [s * 0.2, 0.45, 0.12], 0.012, m); }
  p.b(-0.2, -0.18, 0.2, 0.18, 0.44, 0.46, oak); const s = sub(p, 0, 0.62, -0.14, 0, 0.45); s.b(-0.2, -0.01, 0.2, 0.01, 0, 0.16, oak);
});
D('gamestoel', 'Gamestoel', 'Gaming chair', 'chair', 0.7, 0.7, 1.35, 0xb33b3b, p => {
  const { b, m } = p; officeBase(p); b(-0.27, -0.25, 0.27, 0.27, 0.46, 0.56, dark); b(-0.2, -0.22, 0.2, 0.25, 0.56, 0.58, m);
  const s = sub(p, 0, 0.56, -0.26, 0, 0.12); s.b(-0.27, -0.06, 0.27, 0.06, 0, 0.78, dark); s.b(-0.15, 0.06, 0.15, 0.065, 0.05, 0.6, m); s.b(-0.32, -0.04, -0.24, 0.1, 0.25, 0.65, dark); s.b(0.24, -0.04, 0.32, 0.1, 0.25, 0.65, dark); s.b(-0.12, 0.06, 0.12, 0.13, 0.6, 0.72, m);
  for (const sx of [-1, 1]) { b(sx * 0.3 - 0.025, -0.08, sx * 0.3 + 0.025, -0.03, 0.56, 0.74, dark); b(sx * 0.3 - 0.04, -0.16, sx * 0.3 + 0.04, 0.12, 0.74, 0.77, dark); }
});
D('opstap', 'Opstapje', 'Step stool', 'chair', 0.45, 0.4, 0.5, 0xefe9df, p => { const { b, x, z, m } = p; b(-x, -z, x, 0, 0, 0.5, m); b(-x, 0, x, z, 0, 0.25, m); });

// ---------- bedroom ----------
D('bed180', 'Bed 180', 'Bed 180', 'bed', 1.8, 2.05, 0.55, 0xd9d2c5, p => bed(p, 2));
function boxspring(p) {
  const { b, x, z, m } = p; legs(p, 0.08, 0.1, 0.03, dark);
  b(-x, -z + 0.1, x, z, 0.1, 0.45, m); b(-x + 0.02, -z + 0.12, x - 0.02, z - 0.02, 0.45, 0.68, cream); b(-x + 0.02, -z + 0.12, x - 0.02, z - 0.02, 0.68, 0.74, white);
  b(-x - 0.03, -z, x + 0.03, -z + 0.1, 0.1, 1.25, m); for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) p.sp(-x + 0.15 + i * (2 * x - 0.3) / 5, 0.8 + j * 0.15, -z + 0.102, 0.014, dark);
  b(-x - 0.01, -z + 0.75, x + 0.01, z + 0.01, 0.5, 0.78, deco[5]); for (let i = 0; i < 2; i++) b(-x + 0.1 + i * x, -z + 0.15, -x + x * (i + 1) - 0.05, -z + 0.5, 0.74, 0.86, white);
  b(-x - 0.01, z - 0.45, x + 0.01, z - 0.15, 0.78, 0.8, deco[6]);
}
D('boxspring160', 'Boxspring 160', 'Box-spring bed 160', 'bed', 1.6, 2.1, 0.78, 0x7d8287, boxspring);
D('boxspring180', 'Boxspring 180', 'Box-spring bed 180', 'bed', 1.8, 2.1, 0.78, 0x3e4a5c, boxspring);
D('futon', 'Futonbed 140', 'Futon bed 140', 'bed', 1.45, 2.05, 0.35, 0xefe9df, p => { const { b, x, z, m } = p; b(-x, -z, x, z, 0.04, 0.14, oak); b(-x + 0.03, -z + 0.03, x - 0.03, z - 0.03, 0.14, 0.3, m); for (let i = 0; i < 2; i++) b(-x + 0.1 + i * x, -z + 0.06, -x + x * (i + 1) - 0.05, -z + 0.45, 0.3, 0.4, white); b(-x, z - 0.8, x, z - 0.02, 0.3, 0.34, deco[0]); });
D('hemelbed', 'Hemelbed', 'Four-poster bed', 'bed', 1.7, 2.15, 2.2, 0xefe9df, p => { const { x, z } = p; bed({ ...p, z: z - 0.03 }, 2); for (const a of [-1, 1]) for (const e of [-1, 1]) p.cy(a * (x - 0.03), e * (z - 0.03), 0.03, 0, 2.2, oak); for (const e of [-1, 1]) p.b(-x, e * (z - 0.03) - 0.025, x, e * (z - 0.03) + 0.025, 2.15, 2.2, oak); for (const a of [-1, 1]) p.b(a * (x - 0.03) - 0.025, -z, a * (x - 0.03) + 0.025, z, 2.15, 2.2, oak); });
D('daybed', 'Daybed', 'Daybed', 'bed', 0.98, 2.05, 0.85, 0xefe9df, p => { const { b, x, z, m } = p; legs(p, 0.05, 0.15, 0.025, oak); b(-x, -z, x, z, 0.15, 0.3, m); b(-x + 0.03, -z + 0.05, x - 0.03, z - 0.05, 0.3, 0.48, cream); b(-x, -z, -x + 0.05, z, 0.3, p.h, m); b(-x, -z, x, -z + 0.05, 0.3, p.h, m); b(-x, z - 0.05, x, z, 0.3, p.h, m); for (let i = 0; i < 3; i++) b(-x + 0.06, -z + 0.2 + i * 0.6, -x + 0.2, -z + 0.7 + i * 0.6, 0.48, 0.82, deco[[0, 5, 2][i]]); });
D('hoogslaper', 'Hoogslaper', 'Loft bed', 'kids', 1.0, 2.05, 1.9, 0xefe9df, p => {
  const { b, x, z, m } = p; for (const a of [-1, 1]) for (const e of [-1, 1]) b(a * (x - 0.03) - 0.03, e * (z - 0.03) - 0.03, a * (x - 0.03) + 0.03, e * (z - 0.03) + 0.03, 0, 1.9, m);
  b(-x, -z, x, z, 1.3, 1.38, m); b(-x + 0.04, -z + 0.04, x - 0.04, z - 0.04, 1.38, 1.52, cream); b(-x + 0.05, -z + 0.06, x - 0.05, -z + 0.45, 1.52, 1.62, white); b(-x + 0.02, -z + 0.5, x - 0.02, z - 0.03, 1.52, 1.56, deco[1]);
  for (const e of [-1, 1]) b(-x, e * (z - 0.03) - 0.02, x, e * (z - 0.03) + 0.02, 1.7, 1.75, m); b(-x - 0.02, -z, -x + 0.02, z, 1.7, 1.75, m); b(x - 0.02, -z, x + 0.02, z - 0.6, 1.7, 1.75, m);
  for (const zz of [z - 0.55, z - 0.1]) b(x - 0.02, zz - 0.02, x + 0.04, zz + 0.02, 0, 1.75, m); for (let i = 1; i < 6; i++) b(x, z - 0.55, x + 0.04, z - 0.1, i * 0.3 - 0.015, i * 0.3 + 0.015, m);
});
D('stapelbed', 'Stapelbed', 'Bunk bed', 'kids', 1.0, 2.05, 1.65, 0xc8a77a, p => {
  const { b, x, z, m } = p; for (const a of [-1, 1]) for (const e of [-1, 1]) b(a * (x - 0.03) - 0.03, e * (z - 0.03) - 0.03, a * (x - 0.03) + 0.03, e * (z - 0.03) + 0.03, 0, 1.65, m);
  for (const [y, c] of [[0.25, deco[1]], [1.12, deco[4]]]) { b(-x, -z, x, z, y, y + 0.06, m); b(-x + 0.04, -z + 0.04, x - 0.04, z - 0.04, y + 0.06, y + 0.2, cream); b(-x + 0.05, -z + 0.06, x - 0.05, -z + 0.42, y + 0.2, y + 0.3, white); b(-x + 0.02, -z + 0.48, x - 0.02, z - 0.03, y + 0.2, y + 0.24, c); }
  for (const e of [-1, 1]) b(-x, e * (z - 0.03) - 0.02, x, e * (z - 0.03) + 0.02, 1.45, 1.5, m); b(-x - 0.02, -z, -x + 0.02, z, 1.45, 1.5, m);
  for (let i = 1; i < 5; i++) b(x, z - 0.5, x + 0.04, z - 0.12, i * 0.3 - 0.015, i * 0.3 + 0.015, m); for (const zz of [z - 0.5, z - 0.12]) b(x, zz - 0.02, x + 0.04, zz + 0.02, 0, 1.6, m);
});
D('kinderbed', 'Kinderbed', 'Toddler bed', 'kids', 0.78, 1.48, 0.62, 0xefe9df, p => { const { b, x, z, m } = p; bed({ ...p, h: 0.4 }, 1); b(-x, -z, x, -z + 0.04, 0, 0.62, m); b(-x, z - 0.04, x, z, 0, 0.5, m); b(x - 0.04, -z, x, -z + 0.6, 0.35, 0.55, m); });
D('ledikant', 'Ledikant (babybed)', 'Cot', 'kids', 0.66, 1.26, 0.95, 0xefe9df, p => {
  const { b, x, z, m } = p; for (const a of [-1, 1]) for (const e of [-1, 1]) b(a * (x - 0.025) - 0.025, e * (z - 0.025) - 0.025, a * (x - 0.025) + 0.025, e * (z - 0.025) + 0.025, 0, 0.95, m);
  b(-x + 0.03, -z + 0.03, x - 0.03, z - 0.03, 0.3, 0.4, cream); b(-x + 0.05, -z + 0.4, x - 0.05, z - 0.05, 0.4, 0.43, deco[1]);
  for (const e of [-1, 1]) { b(-x, e * (z - 0.025) - 0.02, x, e * (z - 0.025) + 0.02, 0.88, 0.93, m); for (let i = 1; i < 8; i++) p.cy(-x + i * 2 * x / 8, e * (z - 0.025), 0.01, 0.3, 0.88, m); }
  for (const a of [-1, 1]) { b(a * (x - 0.025) - 0.02, -z, a * (x - 0.025) + 0.02, z, 0.88, 0.93, m); for (let i = 1; i < 14; i++) p.cy(a * (x - 0.025), -z + i * 2 * z / 14, 0.01, 0.3, 0.88, m); }
});
D('nachtzwevend', 'Nachtkastje zwevend', 'Floating bedside table', 'bed', 0.45, 0.32, 0.55, 0x9a7550, p => { p.b(-p.x, -p.z, p.x, p.z, 0.35, 0.55); drawers(p, -p.x, p.x, 0.35, 0.55, 1); p.cy(0.12, -0.02, 0.05, 0.55, 0.57, dark); p.cy(0.12, -0.02, 0.008, 0.57, 0.75, dark); p.cy(0.12, -0.02, 0.06, 0.72, 0.82, glow, 0.08); }, { lh: 0.75 });
D('nachtrond', 'Nachtkastje rond', 'Round bedside table', 'bed', 0.42, 0.42, 0.52, 0xefe9df, p => { tbl(p, { round: 1, legMat: oak, legR: 0.012 }); p.cy(0, 0, p.x * 0.8, 0.25, 0.27); books(p, -0.12, 0.05, p.h, -0.08, 0.08); });
D('nachtopen', 'Nachtkastje met open vak', 'Bedside table with open shelf', 'bed', 0.5, 0.4, 0.55, 0x2a2a2a, p => { const { b, x, z, h, m } = p; legs(p, 0.03, 0.08, 0.012, oak); b(-x, -z, x, z, 0.08, 0.1, m); b(-x, -z, x, z, h - 0.2, h, m); b(-x, -z, -x + 0.02, z, 0.1, h - 0.2, m); b(x - 0.02, -z, x, z, 0.1, h - 0.2, m); b(-x, -z, x, -z + 0.02, 0.1, h - 0.2, m); drawers(p, -x, x, h - 0.2, h, 1); books(p, -x + 0.04, x - 0.15, 0.1, -z + 0.04, z - 0.04); });
D('passpiegel', 'Passpiegel breed', 'Wide floor mirror', 'bed', 0.8, 0.05, 1.9, 0xc8a77a, p => { const s = sub(p, 0, 0, 0, 0, -0.08); s.b(-p.x, -0.025, p.x, 0.025, 0, p.h, p.m); s.b(-p.x + 0.04, 0.025, p.x - 0.04, 0.03, 0.04, p.h - 0.04, mirror); });

// ---------- cabinets & storage ----------
const wardrobe = (n, mir) => p => { const { b, x, z, h, m } = p; b(-x, -z, x, z, 0.06, h, m); b(-x + 0.01, -z, x - 0.01, z - 0.01, 0, 0.06, dark); doors(p, n, 0.06, h); if (mir) b(-x / n + 0.04, z, x / n - 0.04, z + 0.005, 0.2, h - 0.2, mirror); };
D('kast3', 'Kledingkast 3-deurs', '3-door wardrobe', 'store', 1.5, 0.6, 2.0, 0xefe9df, wardrobe(3));
D('kast4', 'Kledingkast 4-deurs', '4-door wardrobe', 'store', 2.0, 0.6, 2.2, 0xd9d2c5, wardrobe(4));
D('spiegelkast3', 'Kledingkast met spiegel', 'Wardrobe with mirror', 'store', 1.5, 0.6, 2.1, 0x9a7550, wardrobe(3, 1));
D('kapstok', 'Kapstok staand', 'Coat stand', 'store', 0.5, 0.5, 1.8, 0x2a2a2a, p => { p.cy(0, 0, 0.22, 0, 0.03); p.cy(0, 0, 0.02, 0.03, 1.8); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; rod(p, [0, 1.65, 0], [Math.cos(a) * 0.14, 1.72, Math.sin(a) * 0.14], 0.01); } ell(p, 0.1, 1.25, 0, 0.12, 0.38, 0.1, deco[6]); ell(p, -0.08, 1.35, 0.06, 0.1, 0.28, 0.08, deco[0]); });
D('wandkapstok', 'Wandkapstok met hoedenplank', 'Wall coat rack with shelf', 'store', 0.9, 0.3, 1.9, 0xc8a77a, p => { const { b, x, z, m } = p; b(-x, -z, x, -z + 0.02, 1.55, 1.7, m); b(-x, -z, x, z, 1.75, 1.78, m); for (let i = 0; i < 5; i++) { const a = -x + 0.1 + i * (2 * x - 0.2) / 4; rod(p, [a, 1.6, -z + 0.02], [a, 1.65, -z + 0.1], 0.01, dark); } ell(p, -0.25, 1.2, -z + 0.12, 0.15, 0.4, 0.09, deco[1]); ell(p, 0.15, 1.25, -z + 0.12, 0.14, 0.35, 0.09, deco[3]); p.cy(0.3, 0, 0.12, 1.78, 1.86, dark, 0.15); });
D('schoenenkast', 'Schoenenkast', 'Shoe cabinet', 'store', 0.8, 0.3, 1.0, 0xefe9df, p => { const { b, x, z, h, m } = p; b(-x, -z, x, z, 0.05, h, m); b(-x + 0.01, -z, x - 0.01, z - 0.01, 0, 0.05, dark); for (let i = 1; i < 3; i++) b(-x, z, x, z + 0.003, 0.05 + i * (h - 0.05) / 3 - 0.003, 0.05 + i * (h - 0.05) / 3 + 0.003, dark); for (let i = 0; i < 3; i++) p.b(-0.1, z, 0.1, z + 0.02, 0.05 + (i + 1) * (h - 0.05) / 3 - 0.04, 0.05 + (i + 1) * (h - 0.05) / 3 - 0.03, metal); });
D('commode', 'Commode', 'Chest of drawers wide', 'store', 1.2, 0.5, 0.85, 0x9a7550, p => { const { b, x, z, h, m } = p; legs(p, 0.04, 0.1, 0.018, dark); b(-x, -z, x, z, 0.1, h, m); groove(p, 0, 0.1, h); drawers(p, -x, 0, 0.1, h, 3); drawers(p, 0, x, 0.1, h, 3); p.cy(-0.35, 0, 0.06, h, h + 0.3, deco[1], 0.04); });
D('ladehoog', 'Hoge ladekast', 'Tall chest of drawers', 'store', 0.6, 0.45, 1.3, 0xefe9df, p => { const { b, x, z, h, m } = p; legs(p, 0.03, 0.08, 0.015, oak); b(-x, -z, x, z, 0.08, h, m); drawers(p, -x, x, 0.08, h, 6); });
D('highboard', 'Highboard', 'Highboard', 'store', 1.0, 0.45, 1.4, 0x3e4a5c, p => { const { b, x, z, h, m } = p; legs(p, 0.04, 0.15, 0.018, oak); b(-x, -z, x, z, 0.15, h, m); groove(p, 0, 0.15, 0.85); b(-x + 0.03, z - 0.01, x - 0.03, z, 0.88, h - 0.03, glassM); b(-x, -z, x, z, 0.85, 0.88, m); for (let i = 0; i < 3; i++) p.cy(-0.3 + i * 0.3, 0, 0.05, 0.88, 1.05 + i * 0.05, deco[i + 2], 0.04); doors(p, 2, 0.15, 0.85); });
D('wandkast', 'Zwevende wandkast', 'Floating wall cabinet', 'store', 1.6, 0.35, 0.75, 0x2a2a2a, p => { const { b, x, z, m } = p; b(-x, -z, x, z, 0.35, 0.75, m); for (const i of [1, 2]) groove(p, -x + i * 2 * x / 3, 0.36, 0.74); });
D('kist', 'Opbergkist', 'Storage chest', 'store', 1.0, 0.45, 0.48, 0x8a5a3a, p => { const { b, x, z, h, m } = p; b(-x, -z, x, z, 0, h - 0.08, m); b(-x - 0.01, -z - 0.01, x + 0.01, z + 0.01, h - 0.08, h, m); b(-x, z, x, z + 0.004, h - 0.085, h - 0.078, dark); for (const s of [-1, 1]) b(s * x - 0.03, z, s * x + 0.03, z + 0.01, 0, h, metal); b(-0.04, z, 0.04, z + 0.02, h - 0.14, h - 0.08, metal); });
D('manden', 'Opbergmanden (3)', 'Storage baskets (3)', 'store', 1.05, 0.35, 0.3, 0xc8a77a, p => { for (let i = 0; i < 3; i++) { const a = -0.35 + i * 0.35; p.b(a - 0.16, -0.16, a + 0.16, 0.16, 0, 0.28); p.b(a - 0.05, 0.16, a + 0.05, 0.17, 0.2, 0.24, dark); } });
D('stelling', 'Stellingkast metaal', 'Metal shelving unit', 'store', 0.9, 0.4, 1.8, 0x2a2a2a, p => { const { b, x, z, h, m } = p; for (const a of [-1, 1]) for (const e of [-1, 1]) b(a * x - (a > 0 ? 0.03 : 0), e * z - (e > 0 ? 0.03 : 0), a * x + (a < 0 ? 0.03 : 0), e * z + (e < 0 ? 0.03 : 0), 0, h, m); for (let i = 0; i < 5; i++) { const y = 0.08 + i * (h - 0.1) / 4; b(-x, -z, x, z, y, y + 0.02, m); if (i < 4) { b(-x + 0.05, -z + 0.03, -x + 0.4, z - 0.03, y + 0.02, y + 0.25, deco[(i * 3) % 8]); books(p, 0.0, x - 0.05, y + 0.02, -z + 0.05, z - 0.05); } } });
D('archief', 'Archiefkast', 'Filing cabinet', 'store', 0.47, 0.62, 1.32, 0x7d8287, p => { p.b(-p.x, -p.z, p.x, p.z, 0, p.h); drawers(p, -p.x, p.x, 0, p.h, 4); });
D('vakken24', 'Vakkenkast 2×4', 'Cube shelf 2×4', 'book', 0.77, 0.39, 1.47, 0xefe9df, p => grid(p, 2, 4, [2, 1, 3, 2, 1, 2, 0, 3]));
D('vakken41', 'Vakkenkast laag 4×1', 'Low cube shelf 4×1', 'book', 1.47, 0.39, 0.42, 0x9a7550, p => grid(p, 4, 1, [1, 2, 3, 1]));
D('vakken22', 'Vakkenkast 2×2', 'Cube shelf 2×2', 'book', 0.77, 0.39, 0.77, 0x2a2a2a, p => grid(p, 2, 2, [2, 3, 1, 2]));

// ---------- bookcases & shelves ----------
const bookcase = p => { const { b, x, z, h, m } = p, n = Math.max(3, Math.round(h / 0.38)); b(-x, -z, -x + 0.025, z, 0, h, m); b(x - 0.025, -z, x, z, 0, h, m); b(-x, -z, x, -z + 0.012, 0, h, m); const cols = Math.max(1, Math.round(2 * x / 0.8)); for (let c = 1; c < cols; c++) b(-x + c * 2 * x / cols - 0.0125, -z, -x + c * 2 * x / cols + 0.0125, z, 0, h, m); for (let i = 0; i <= n; i++) { const y = i * (h - 0.025) / n; b(-x, -z, x, z, y, y + 0.025, m); if (i < n) for (let c = 0; c < cols; c++) books(p, -x + c * 2 * x / cols + 0.03, -x + (c + 1) * 2 * x / cols - 0.03, y + 0.025, -z + 0.02, z - 0.03); } };
D('boekbreed', 'Boekenkast breed', 'Wide bookcase', 'book', 1.6, 0.3, 2.0, 0x2a2a2a, bookcase);
D('boeklaag', 'Lage boekenkast', 'Low bookcase', 'book', 1.2, 0.3, 0.8, 0xc8a77a, bookcase);
D('boekenwand', 'Boekenwand', 'Bookcase wall', 'book', 2.4, 0.35, 2.4, 0xefe9df, bookcase, { rs: 1 });
D('ladderkast', 'Ladderkast', 'Ladder shelf', 'book', 0.7, 0.42, 1.8, 0xc8a77a, p => { const { b, x, m } = p; for (const s of [-1, 1]) { rod(p, [s * (x - 0.02), 0, 0.2], [s * (x - 0.02), 1.8, -0.2], 0.018, m); rod(p, [s * (x - 0.02), 0, -0.2], [s * (x - 0.02), 1.8, -0.2], 0.018, m); } for (let i = 0; i < 4; i++) { const y = 0.25 + i * 0.42, d = 0.38 - i * 0.08; b(-x + 0.02, -0.2, x - 0.02, -0.2 + d, y, y + 0.02, m); books(p, -x + 0.06, x - 0.06, y + 0.02, -0.18, -0.2 + d - 0.03); } });
D('trapkast', 'Trapkast', 'Step shelf', 'book', 1.1, 0.33, 1.1, 0xefe9df, p => { const { b, z, m } = p, s = 0.367; for (let c = 0; c < 3; c++) for (let r = 0; r < 3 - c; r++) { const x0 = -0.55 + c * s, y0 = r * s; b(x0, -z, x0 + s, z, y0, y0 + 0.02, m); b(x0, -z, x0 + s, z, y0 + s - 0.02, y0 + s, m); b(x0, -z, x0 + 0.02, z, y0, y0 + s, m); b(x0 + s - 0.02, -z, x0 + s, z, y0, y0 + s, m); if ((c + r) % 2) books(p, x0 + 0.03, x0 + s - 0.03, y0 + 0.02, -z + 0.03, z - 0.03); else p.cy(x0 + s / 2, 0, 0.06, y0 + 0.02, y0 + 0.2, deco[(c + r * 2) % 8], 0.045); } });
D('wandplanken', 'Wandplanken (3)', 'Wall shelves (3)', 'book', 0.8, 0.22, 1.9, 0x2a2a2a, p => { const { b, x, z, m } = p; for (const [i, y] of [1.1, 1.4, 1.7].entries()) { b(-x, -z, x, z, y, y + 0.025, m); if (i === 1) { p.cy(-0.2, 0, 0.06, y + 0.025, y + 0.2, deco[0], 0.045); p.sp(-0.2, y + 0.27, 0, 0.09, leaf2); books(p, 0.0, x - 0.05, y + 0.025, -z + 0.02, z - 0.03); } else books(p, -x + 0.05, i ? 0.1 : x - 0.05, y + 0.025, -z + 0.02, z - 0.03); } });
D('zwevend', 'Zwevende plank', 'Floating shelf', 'book', 0.6, 0.2, 1.5, 0xc8a77a, p => { p.b(-p.x, -p.z, p.x, p.z, 1.45, 1.49); books(p, -p.x + 0.05, 0.05, 1.49, -0.08, 0.08); p.cy(0.18, 0, 0.05, 1.49, 1.62, deco[5], 0.04); p.sp(0.18, 1.68, 0, 0.07, leaf); });
D('tijdschrift', 'Tijdschriftenrek', 'Magazine rack', 'book', 0.4, 0.3, 0.75, 0x2a2a2a, p => { const { x, m } = p; for (const s of [-1, 1]) { rod(p, [s * x, 0, -0.12], [s * x, 0.75, -0.12], 0.008, m); rod(p, [s * x, 0, 0.12], [s * x, 0.4, 0.12], 0.008, m); } for (let i = 0; i < 4; i++) p.b(-x + 0.03, -0.1 + i * 0.05, x - 0.03, -0.09 + i * 0.05, 0.05, 0.35 + i * 0.07, deco[i * 2]); });

// ---------- desks ----------
D('bureaulades', 'Bureau met lades', 'Desk with drawers', 'desk', 1.4, 0.7, 0.75, 0xefe9df, p => { const { b, x, z, h, m } = p; b(-x, -z, x, z, h - 0.03, h, m); b(x - 0.42, -z + 0.03, x - 0.02, z - 0.02, 0, h - 0.03, m); drawers(p, x - 0.42, x - 0.02, 0, h - 0.03, 3, z - 0.02); b(-x + 0.02, -z + 0.03, -x + 0.05, z - 0.02, 0, h - 0.03, m); });
D('zitsta', 'Zit-stabureau', 'Standing desk', 'desk', 1.6, 0.8, 0.75, 0x9a7550, p => { const { b, x, z, h, m } = p; b(-x, -z, x, z, h - 0.03, h, m); for (const s of [-1, 1]) { const a = s * (x - 0.2); b(a - 0.035, -0.03, a + 0.035, 0.03, 0.04, h - 0.03, dark); b(a - 0.04, -z + 0.05, a + 0.04, z - 0.05, 0, 0.04, dark); b(a - 0.03, -z + 0.08, a + 0.03, z - 0.08, h - 0.07, h - 0.03, dark); } b(-x + 0.2, -0.02, x - 0.2, 0.02, h - 0.08, h - 0.04, dark); b(x - 0.25, z - 0.01, x - 0.12, z + 0.02, h - 0.045, h - 0.03, dark); }, { rs: 1 });
D('secretaire', 'Secretaire', 'Secretary desk', 'desk', 0.9, 0.45, 1.05, 0x8a5a3a, p => { const { b, x, z, h, m } = p; legs(p, 0.04, 0.2, 0.018, m); b(-x, -z, x, z, 0.2, h, m); drawers(p, -x, x, 0.2, 0.6, 2); const s = sub(p, 0, 0.62, z, 0, -0.3); s.b(-x + 0.01, -0.02, x - 0.01, 0.0, 0, h - 0.64, m); });
D('gamingbureau', 'Gamingbureau', 'Gaming desk', 'desk', 1.6, 0.7, 0.75, 0x2a2a2a, p => {
  const { b, x, z, h, m } = p, rgb = new THREE.MeshStandardMaterial({ color: 0x8a2be2, emissive: 0x8a2be2, emissiveIntensity: 1 });
  b(-x, -z, x, z, h - 0.03, h, m); b(-x, z - 0.005, x, z, h - 0.035, h - 0.03, rgb); for (const s of [-1, 1]) { rod(p, [s * (x - 0.15), 0, -z + 0.1], [s * (x - 0.15), h - 0.03, z - 0.15], 0.03, dark); rod(p, [s * (x - 0.15), 0, z - 0.1], [s * (x - 0.15), h - 0.03, -z + 0.15], 0.03, dark); }
  for (const [cx, a] of [[-0.33, 0.25], [0.33, -0.25]]) { const q = sub(p, cx, h, -z + 0.2, a); q.b(-0.1, -0.08, 0.1, 0.06, 0, 0.01, dark); q.b(-0.02, -0.06, 0.02, -0.03, 0, 0.3, dark); q.b(-0.31, -0.04, 0.31, -0.01, 0.1, 0.47, dark); q.b(-0.3, -0.01, 0.3, -0.007, 0.11, 0.46, screen); }
  b(-0.25, 0.05, 0.25, 0.2, h, h + 0.025, dark); b(-0.24, 0.06, 0.24, 0.19, h + 0.025, h + 0.028, rgb); b(0.35, 0.05, 0.42, 0.16, h, h + 0.03, dark); b(-0.5, -0.05, 0.5, 0.3, h, h + 0.003, grey);
}, { lh: 0.8 });
D('wandbureau', 'Wandbureau', 'Wall-mounted desk', 'desk', 0.8, 0.4, 0.75, 0xefe9df, p => { const { b, x, z, h, m } = p; b(-x, -z, x, -z + 0.02, h - 0.03, 1.4, m); b(-x, -z, x, z, h - 0.03, h, m); b(-x, -z, x, -z + 0.15, 1.38, 1.4, m); b(-x, -z + 0.02, x, -z + 0.15, 1.2, 1.22, m); books(p, -x + 0.05, 0, 1.22, -z + 0.03, -z + 0.13); });
D('prikbord', 'Prikbord', 'Pinboard', 'desk', 0.9, 0.03, 1.7, 0xc8a77a, p => { const { b, x, z } = p; b(-x, -z, x, z, 1.1, 1.7, M(0xb8895a)); for (let i = 0; i < 9; i++) b(-x + 0.08 + (i % 3) * 0.27, z, -x + 0.22 + (i % 3) * 0.27, z + 0.004, 1.18 + Math.floor(i / 3) * 0.17, 1.3 + Math.floor(i / 3) * 0.17, [white, deco[2], deco[1]][i % 3]); });
D('whiteboard', 'Whiteboard', 'Whiteboard', 'desk', 1.2, 0.03, 1.9, 0xa3a9ae, p => { const { b, x, z } = p; b(-x, -z, x, z, 1.0, 1.9, p.m); b(-x + 0.02, z, x - 0.02, z + 0.004, 1.02, 1.88, white); b(-x + 0.1, z + 0.004, -x + 0.6, z + 0.006, 1.6, 1.61, deco[1]); b(-x + 0.1, z + 0.004, -x + 0.45, z + 0.006, 1.5, 1.51, deco[7]); b(-x + 0.1, z, x - 0.1, z + 0.05, 1.0, 1.02, p.m); });
D('monitor', 'Monitor 27"', 'Monitor 27"', 'desk', 0.62, 0.2, 0.5, 0x2a2a2a, p => { p.b(-0.12, -0.1, 0.12, 0.06, 0, 0.012, dark); p.b(-0.025, -0.08, 0.025, -0.05, 0, 0.3, dark); tvPanel(p, 0, 0.12, 0.62, 0.37, -0.04); }, { top: 1 });
D('ultrawide', 'Ultrawide monitor 34"', 'Ultrawide monitor 34"', 'desk', 0.82, 0.22, 0.48, 0x2a2a2a, p => { p.b(-0.15, -0.1, 0.15, 0.08, 0, 0.012, dark); p.b(-0.025, -0.08, 0.025, -0.05, 0, 0.3, dark); for (const s of [-1, 1]) { const q = sub(p, s * 0.205, 0, -0.04, -s * 0.18); q.b(-0.205, -0.02, 0.205, 0.01, 0.12, 0.48, dark); q.b(-0.2, 0.01, 0.2, 0.014, 0.13, 0.47, screen); } }, { top: 1 });
D('laptop', 'Laptop', 'Laptop', 'desk', 0.34, 0.24, 0.24, 0xa3a9ae, p => { p.b(-0.17, -0.11, 0.17, 0.12, 0, 0.015); p.b(-0.15, -0.02, 0.15, 0.1, 0.015, 0.017, dark); const s = sub(p, 0, 0.015, -0.11, 0, -0.25); s.b(-0.17, 0, 0.17, 0.008, 0, 0.23); s.b(-0.155, 0.008, 0.155, 0.01, 0.01, 0.215, screen); }, { top: 1 });
D('printer', 'Printer', 'Printer', 'desk', 0.45, 0.36, 0.22, 0xefe9df, p => { p.b(-p.x, -p.z, p.x, p.z, 0, 0.18); p.b(-0.15, p.z - 0.02, 0.15, p.z + 0.1, 0.06, 0.07, white); p.b(-0.18, -p.z + 0.02, 0.18, -p.z + 0.12, 0.18, 0.22, grey); }, { top: 1 });
D('bureaulamp', 'Bureaulamp', 'Desk lamp', 'light', 0.2, 0.25, 0.5, 0x2a2a2a, p => { p.cy(0, -0.05, 0.08, 0, 0.02); rod(p, [0, 0.02, -0.05], [0, 0.32, -0.12], 0.008); rod(p, [0, 0.32, -0.12], [0, 0.45, 0.06], 0.008); const s = sub(p, 0, 0.45, 0.06, 0, 0.6); s.cy(0, 0, 0.03, -0.02, 0.0, p.m, 0.07); s.cy(0, 0, 0.05, -0.03, -0.02, glow); }, { top: 1, lh: 0.4 });
D('pctoren', 'Pc-toren', 'PC tower', 'desk', 0.22, 0.48, 0.48, 0x2a2a2a, p => { const { b, x, z, h, m } = p, rgb = new THREE.MeshStandardMaterial({ color: 0x00c8ff, emissive: 0x00c8ff, emissiveIntensity: 0.8 }); b(-x, -z, x, z, 0.02, h, m); b(x, -z + 0.03, x + 0.004, z - 0.03, 0.05, h - 0.03, glassM); for (let i = 0; i < 3; i++) disc(p, x - 0.03, 0.12 + i * 0.13, z - 0.03, 0.05, 0.01, rgb, 'x'); b(-0.02, z, 0.02, z + 0.004, 0.4, 0.44, rgb); });
D('prullenbak', 'Prullenbak', 'Waste bin', 'desk', 0.3, 0.3, 0.45, 0x7d8287, p => p.cy(0, 0, 0.15, 0, 0.45, p.m, 0.12));

// ---------- kitchen ----------
D('usfridge', 'Amerikaanse koelkast', 'American fridge freezer', 'kitchen', 0.9, 0.72, 1.8, 0xa3a9ae, p => { const { b, x, z, h, m } = p; b(-x, -z, x, z, 0, h, metal); groove(p, 0, 0, h); for (const s of [-1, 1]) b(s * 0.05 - 0.01, z, s * 0.05 + 0.01, z + 0.04, 0.6, 1.4, dark); b(-x + 0.08, z, -x + 0.3, z + 0.005, 1.0, 1.35, dark); });
D('vaatwasser', 'Vaatwasser', 'Dishwasher', 'kitchen', 0.6, 0.6, 0.85, 0xefe9df, p => { const { b, x, z, h, m } = p; b(-x, -z, x, z, 0, h, m); b(-x, z, x, z + 0.005, h - 0.1, h - 0.02, dark); b(-0.15, z, 0.15, z + 0.03, h - 0.16, h - 0.13, metal); });
D('ovenkast', 'Hoge kast met oven', 'Tall unit with oven', 'kitchen', 0.6, 0.6, 2.2, 0xefe9df, p => { const { b, x, z, h, m } = p; b(-x, -z, x, z, 0.1, h, m); b(-x + 0.01, -z, x - 0.01, z - 0.01, 0, 0.1, dark); b(-x + 0.02, z, x - 0.02, z + 0.005, 0.85, 1.45, dark); b(-x + 0.06, z + 0.005, x - 0.06, z + 0.008, 0.9, 1.3, glassM); b(-x + 0.02, z, x - 0.02, z + 0.005, 1.5, 1.88, dark); b(-x + 0.06, z + 0.005, x - 0.2, z + 0.008, 1.54, 1.84, glassM); b(-0.2, z, 0.2, z + 0.03, 1.35, 1.37, metal); for (const [y1, y2] of [[0.1, 0.83], [1.9, h]]) { b(-x, z, x, z + 0.003, y1 - 0.003, y1, dark); p.b(-0.1, z, 0.1, z + 0.02, y2 - 0.07, y2 - 0.055, metal); } });
D('hogekast', 'Hoge keukenkast', 'Tall kitchen cabinet', 'kitchen', 0.6, 0.6, 2.2, 0xefe9df, p => { const { b, x, z, h, m } = p; b(-x, -z, x, z, 0.1, h, m); b(-x + 0.01, -z, x - 0.01, z - 0.01, 0, 0.1, dark); b(-x, z, x, z + 0.003, 1.3, 1.306, dark); b(x - 0.06, z, x - 0.045, z + 0.03, 0.9, 1.2, metal); b(x - 0.06, z, x - 0.045, z + 0.03, 1.4, 1.7, metal); });
D('bovenkast', 'Bovenkasten', 'Wall cabinets', 'kitchen', 1.2, 0.35, 0.7, 0xefe9df, p => { const { b, x, z, h, m } = p, y = 1.45; b(-x, -z, x, z, y, y + h, m); const n = Math.max(1, Math.round(2 * x / 0.6)), w = 2 * x / n; for (let i = 1; i < n; i++) groove({ ...p, b }, -x + i * w, y, y + h); for (let i = 0; i < n; i++) b(-x + i * w + w / 2 - 0.08, z, -x + i * w + w / 2 + 0.08, z + 0.02, y + 0.03, y + 0.045, metal); }, { rs: 1 });
D('afzuigkap', 'Afzuigkap', 'Cooker hood', 'kitchen', 0.6, 0.5, 2.6, 0xa3a9ae, p => { const { b, z } = p; b(-0.3, -z, 0.3, z, 1.55, 1.6, metal); b(-0.22, -z, 0.22, z - 0.12, 1.6, 1.72, metal); b(-0.12, -z, 0.12, -z + 0.22, 1.72, 2.6, metal); b(-0.27, -z + 0.03, 0.27, z - 0.03, 1.549, 1.55, glow); }, { lh: 1.5 });
D('kookeiland', 'Kookeiland', 'Kitchen island', 'kitchen', 2.0, 1.0, 0.9, 0x3e4a5c, p => { const { b, x, z, h, m } = p; b(-x + 0.02, -z + 0.25, x - 0.02, z - 0.06, 0, 0.1, dark); b(-x, -z + 0.3, x, z - 0.02, 0.1, h - 0.04, m); b(-x - 0.02, -z, x + 0.02, z, h - 0.04, h, stone); for (let a = -x + 0.6; a < x - 0.05; a += 0.6) groove(p, a, 0.12, h - 0.06); b(-0.3, -0.25, 0.3, 0.25, h, h + 0.008, dark); for (const [a, e] of [[-0.14, -0.12], [0.14, -0.12], [-0.14, 0.12], [0.14, 0.12]]) p.cy(a, e, 0.08, h + 0.008, h + 0.01, grey); }, { rs: 1 });
D('keukenblok', 'Keukenblok compleet', 'Complete kitchen run', 'kitchen', 3.0, 0.62, 0.9, 0xefe9df, p => { const { b, x, z, h } = p; counter(p); const s = -x + 0.6; b(s - 0.25, -z + 0.08, s + 0.25, z - 0.1, h, h + 0.005, metal); b(s - 0.22, -z + 0.11, s + 0.22, z - 0.13, h + 0.005, h + 0.006, dark); p.cy(s, -z + 0.07, 0.015, h, h + 0.3, metal); const k = x - 0.7; b(k - 0.3, -z + 0.05, k + 0.3, z - 0.05, h, h + 0.008, dark); for (const [a, e] of [[-0.14, -0.12], [0.14, -0.12], [-0.14, 0.12], [0.14, 0.12]]) p.cy(k + a, e, 0.08, h + 0.008, h + 0.01, grey); }, { rs: 1 });
D('vriezer', 'Vriezer', 'Freezer', 'kitchen', 0.6, 0.62, 1.45, 0xf5f5f5, p => { const { b, x, z, h, m } = p; b(-x, -z, x, z, 0, h, m); b(x - 0.06, z, x - 0.04, z + 0.03, 0.9, 1.25, metal); });
D('pedaalemmer', 'Pedaalemmer', 'Pedal bin', 'kitchen', 0.35, 0.3, 0.65, 0xa3a9ae, p => { p.b(-p.x, -p.z, p.x, p.z, 0, 0.6, metal); p.b(-p.x + 0.01, -p.z + 0.01, p.x - 0.01, p.z - 0.01, 0.6, 0.65, dark); p.b(-0.06, p.z, 0.06, p.z + 0.06, 0, 0.02, dark); });
D('wijnrek', 'Wijnrek', 'Wine rack', 'kitchen', 0.6, 0.3, 0.9, 0x9a7550, p => { const { b, x, z, h, m } = p; b(-x, -z, -x + 0.02, z, 0, h, m); b(x - 0.02, -z, x, z, 0, h, m); b(-x, -z, x, z, h - 0.02, h, m); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const bt = disc(p, -x + 0.1 + c * 0.13, 0.12 + r * 0.2, 0, 0.035, 2 * z - 0.02, (r + c) % 3 ? M(0x2f4a2a) : M(0x5a1a22)); } });

// ---------- kitchenware (small, sits on counters) ----------
const W = (key, n, en, w, d, h, c, f) => D(key, n, en, 'ware', w, d, h, c, f, { top: 1 });
W('waterkoker', 'Waterkoker', 'Kettle', 0.2, 0.16, 0.25, 0xefe9df, p => { p.cy(0, 0, 0.09, 0, 0.02, dark); p.cy(0, 0, 0.075, 0.02, 0.22, p.m, 0.085); p.b(-0.025, -0.11, 0.025, -0.07, 0.08, 0.22, p.m); p.cy(0, 0, 0.04, 0.22, 0.24, dark); });
W('espresso', 'Espressomachine', 'Espresso machine', 0.3, 0.36, 0.38, 0xa3a9ae, p => { const { b, z } = p; b(-0.15, -z, 0.15, z, 0, 0.04, metal); b(-0.15, -z, 0.15, -z + 0.18, 0.04, 0.38, metal); b(-0.15, -z, 0.15, z - 0.04, 0.32, 0.38, metal); p.cy(0, 0.02, 0.035, 0.22, 0.26, dark); rod(p, [0, 0.24, 0.02], [0, 0.24, 0.12], 0.01, dark); p.cy(0, 0.05, 0.03, 0.04, 0.1, white, 0.025); b(-0.13, -z + 0.18, 0.13, -z + 0.181, 0.28, 0.31, screen); });
W('koffiezet', 'Koffiezetapparaat', 'Coffee maker', 0.25, 0.22, 0.36, 0x2a2a2a, p => { const { b, z } = p; b(-0.12, -z, 0.12, z, 0, 0.03); b(-0.12, -z, 0.12, -z + 0.08, 0.03, 0.36); b(-0.12, -z, 0.12, z, 0.3, 0.36); p.cy(0, 0.03, 0.07, 0.03, 0.17, glassM, 0.075); p.cy(0, 0.03, 0.068, 0.03, 0.1, M(0x3a2010), 0.07); });
W('broodrooster', 'Broodrooster', 'Toaster', 0.28, 0.16, 0.2, 0xb33b3b, p => { p.b(-0.14, -0.08, 0.14, 0.08, 0, 0.18); for (const s of [-1, 1]) p.b(-0.1, s * 0.03 - 0.012, 0.1, s * 0.03 + 0.012, 0.18, 0.181, dark); p.b(0.14, -0.01, 0.15, 0.01, 0.1, 0.14, dark); });
W('magnetron', 'Magnetron', 'Microwave', 0.5, 0.38, 0.3, 0x2a2a2a, p => { const { b, x, z } = p; b(-x, -z, x, z, 0, 0.3); b(-x + 0.02, z, x - 0.14, z + 0.005, 0.03, 0.27, glassM); b(x - 0.12, z, x - 0.02, z + 0.005, 0.18, 0.24, screen); });
W('airfryer', 'Airfryer', 'Air fryer', 0.3, 0.36, 0.32, 0x2a2a2a, p => { p.cy(0, 0, 0.15, 0, 0.32, p.m, 0.14); p.b(-0.05, 0.13, 0.05, 0.19, 0.1, 0.15, dark); p.b(-0.06, 0.1, 0.06, 0.15, 0.25, 0.3, screen); });
W('blender', 'Blender', 'Blender', 0.15, 0.15, 0.42, 0xefe9df, p => { p.b(-0.075, -0.075, 0.075, 0.075, 0, 0.12); p.cy(0, 0, 0.07, 0.12, 0.38, glassM, 0.05); p.cy(0, 0, 0.072, 0.38, 0.41, dark); });
W('keukenmachine', 'Keukenmachine', 'Stand mixer', 0.36, 0.22, 0.36, 0xb33b3b, p => { const { b } = p; b(-0.16, -0.1, 0.12, 0.1, 0, 0.05); b(-0.16, -0.08, -0.06, 0.08, 0.05, 0.3); ell(p, 0.02, 0.3, 0, 0.15, 0.06, 0.08); p.cy(0.06, 0, 0.09, 0.05, 0.2, metal, 0.06); });
W('koekenpan', 'Koekenpan', 'Frying pan', 0.48, 0.28, 0.06, 0x2a2a2a, p => { p.cy(-0.1, 0, 0.14, 0, 0.05, p.m, 0.12); p.cy(-0.1, 0, 0.125, 0.012, 0.014, M(0x444444)); p.b(0.04, -0.015, 0.24, 0.015, 0.035, 0.05, dark); });
W('kookpan', 'Kookpan', 'Saucepan', 0.32, 0.24, 0.2, 0xa3a9ae, p => { p.cy(0, 0, 0.11, 0, 0.16, metal); p.cy(0, 0, 0.112, 0.16, 0.17, glassM); p.sp(0, 0.18, 0, 0.015, dark); for (const s of [-1, 1]) p.b(s * 0.11, -0.02, s * 0.15, 0.02, 0.13, 0.145, dark); });
W('pannenset', 'Pannen op het fornuis', 'Pans on the hob', 0.55, 0.5, 0.2, 0xa3a9ae, p => { p.cy(-0.14, -0.12, 0.1, 0, 0.16, metal); p.cy(0.14, 0.12, 0.12, 0, 0.05, dark, 0.11); p.b(0.24, 0.1, 0.27, 0.14, 0.03, 0.045, dark); p.cy(0.14, -0.12, 0.08, 0, 0.12, deco[7]); p.cy(0.14, -0.12, 0.082, 0.12, 0.135, deco[7]); });
W('snijplank', 'Snijplank met mes', 'Cutting board with knife', 0.4, 0.28, 0.04, 0xc8a77a, p => { p.b(-0.2, -0.13, 0.2, 0.13, 0, 0.025); p.b(-0.15, 0.0, 0.08, 0.025, 0.025, 0.028, metal); p.b(0.08, 0.002, 0.18, 0.023, 0.025, 0.04, dark); p.sp(-0.08, 0.045, -0.06, 0.04, fruitM[2]); });
W('messenblok', 'Messenblok', 'Knife block', 0.14, 0.12, 0.32, 0x2a2a2a, p => { const s = sub(p, 0, 0, 0, 0, -0.25); s.b(-0.07, -0.06, 0.07, 0.06, 0, 0.22); for (let i = 0; i < 4; i++) s.b(-0.05 + i * 0.033, -0.02, -0.04 + i * 0.033, 0.02, 0.22, 0.31, dark); });
W('fruitschaal', 'Fruitschaal', 'Fruit bowl', 0.3, 0.3, 0.15, 0xefe9df, p => { p.cy(0, 0, 0.15, 0.02, 0.08, p.m, 0.08); for (let i = 0; i < 6; i++) p.sp(Math.cos(i) * 0.07, 0.09 + (i % 2) * 0.03, Math.sin(i) * 0.07, 0.04, fruitM[i % 4]); });
W('keukenrol', 'Keukenrolhouder', 'Paper towel holder', 0.15, 0.15, 0.33, 0xefe9df, p => { p.cy(0, 0, 0.07, 0, 0.01, dark); p.cy(0, 0, 0.006, 0, 0.33, metal); p.cy(0, 0, 0.06, 0.02, 0.3, white); });
W('kruidenrek', 'Kruidenrekje', 'Spice rack', 0.4, 0.1, 0.25, 0xc8a77a, p => { const { b, m } = p; b(-0.2, -0.05, 0.2, 0.05, 0, 0.015, m); b(-0.2, -0.05, 0.2, -0.04, 0, 0.25, m); b(-0.2, -0.05, 0.2, 0.05, 0.12, 0.135, m); for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { p.cy(-0.17 + i * 0.068, 0.0, 0.022, 0.015 + r * 0.12, 0.09 + r * 0.12, glassM); p.cy(-0.17 + i * 0.068, 0.0, 0.023, 0.09 + r * 0.12, 0.1 + r * 0.12, deco[(i + r) % 8]); } });
W('afwasrek', 'Afdruiprek', 'Dish rack', 0.45, 0.32, 0.18, 0xa3a9ae, p => { p.b(-0.22, -0.16, 0.22, 0.16, 0, 0.02, metal); for (let i = 0; i < 5; i++) disc(p, -0.15 + i * 0.05, 0.12, -0.02, 0.1, 0.01, white, 'x'); p.cy(0.15, 0.05, 0.035, 0.02, 0.14, glassM); });
W('borden', 'Stapel borden', 'Stack of plates', 0.27, 0.27, 0.1, 0xf2f2f2, p => { for (let i = 0; i < 6; i++) { p.cy(0, 0, 0.13, i * 0.015, i * 0.015 + 0.013, p.m, 0.11); p.cy(0, 0, 0.131, i * 0.015 + 0.011, i * 0.015 + 0.013, deco[1], 0.125); } });
W('glazen', 'Glazen (4)', 'Glasses (4)', 0.2, 0.2, 0.12, 0x9fd3ef, p => { for (let i = 0; i < 4; i++) p.cy((i % 2) * 0.08 - 0.04, Math.floor(i / 2) * 0.08 - 0.04, 0.035, 0, 0.12, glassM, 0.03); });
W('wijnfles', 'Wijnfles met glazen', 'Wine bottle and glasses', 0.25, 0.15, 0.33, 0x2f4a2a, p => { p.cy(-0.06, 0, 0.037, 0, 0.22); p.cy(-0.06, 0, 0.014, 0.22, 0.32, p.m, 0.035); for (const s of [0.04, 0.1]) { p.cy(s, 0.02, 0.03, 0, 0.005, glassM); p.cy(s, 0.02, 0.004, 0.005, 0.1, glassM); p.cy(s, 0.02, 0.04, 0.1, 0.18, glassM, 0.025); } });
W('theepot', 'Theepot met kopjes', 'Teapot with cups', 0.3, 0.18, 0.18, 0xefe9df, p => { ell(p, -0.05, 0.07, 0, 0.08, 0.07, 0.08); rod(p, [0.02, 0.06, 0], [0.07, 0.12, 0], 0.012); p.sp(-0.05, 0.15, 0, 0.015, p.m); for (const s of [0.1, 0.13]) p.cy(s, s === 0.1 ? -0.05 : 0.05, 0.03, 0, 0.05, p.m, 0.022); });

// ---------- bathroom ----------
D('hangtoilet', 'Hangtoilet', 'Wall-hung toilet', 'bath', 0.36, 0.55, 0.42, 0xfafafa, p => { const { b, z, m } = p; b(-0.18, -z, 0.18, -z + 0.1, 0.25, 0.42, m); const c = p.cy(0, 0.05, 0.17, 0.25, 0.4, m, 0.14); c.scale.z = 1.25; b(-0.12, -z, 0.12, -z + 0.01, 0.95, 1.1, white); b(-0.04, -z + 0.01, 0.04, -z + 0.012, 1.0, 1.05, grey); });
D('dubbelwastafel', 'Dubbele wastafel', 'Double vanity', 'bath', 1.2, 0.46, 0.9, 0x9a7550, p => { const { b, x, z, h, m } = p; b(-x, -z, x, z, 0.3, h - 0.12, m); drawers(p, -x, 0, 0.3, h - 0.12, 2); drawers(p, 0, x, 0.3, h - 0.12, 2); b(-x, -z, x, z, h - 0.12, h, white); for (const s of [-1, 1]) { b(s * 0.3 - 0.2, -z + 0.08, s * 0.3 + 0.2, z - 0.06, h, h + 0.002, M(0xdfe6ea)); p.cy(s * 0.3, -z + 0.05, 0.015, h, h + 0.18, metal); } b(-x + 0.05, -z, x - 0.05, -z + 0.02, h + 0.3, h + 0.9, mirror); });
D('badkamerkast', 'Hoge badkamerkast', 'Tall bathroom cabinet', 'bath', 0.35, 0.3, 1.7, 0xefe9df, p => { const { b, x, z, h, m } = p; b(-x, -z, x, z, 0.15, h, m); b(x - 0.05, z, x - 0.035, z + 0.025, 0.8, 1.1, metal); });
D('spiegelkastje', 'Spiegelkast', 'Mirror cabinet', 'bath', 0.8, 0.15, 1.9, 0xfafafa, p => { const { b, x, z } = p; b(-x, -z, x, z, 1.2, 1.9, p.m); groove(p, 0, 1.2, 1.9); b(-x + 0.01, z, x - 0.01, z + 0.004, 1.21, 1.89, mirror); b(-x, z - 0.02, x, z, 1.17, 1.2, glow); }, { lh: 1.3 });
D('handdoekradiator', 'Handdoekradiator', 'Towel radiator', 'bath', 0.5, 0.08, 1.5, 0xfafafa, p => { const { x } = p; for (const s of [-1, 1]) rod(p, [s * (x - 0.02), 0.3, 0], [s * (x - 0.02), 1.5, 0], 0.015); for (let i = 0; i < 12; i++) rod(p, [-x + 0.02, 0.35 + i * 0.1, 0], [x - 0.02, 0.35 + i * 0.1, 0], 0.01); p.b(-x + 0.04, -0.03, x - 0.04, 0.03, 0.9, 1.25, deco[1]); });
D('vrijbad', 'Vrijstaand bad', 'Freestanding bathtub', 'bath', 1.7, 0.8, 0.6, 0xfafafa, p => { const { x, z, h, m } = p; const c = p.cy(0, 0, 1, 0, h, m, 0.85, 40); c.scale.set(x, 1, z); const i = p.cy(0, 0, 1, h - 0.005, h + 0.001, M(0xbfd8e6), 1, 40); i.scale.set(x - 0.06, 1, z - 0.06); p.cy(-x + 0.1, 0, 0.012, 0, h + 0.3, metal); rod(p, [-x + 0.1, h + 0.3, 0], [-x + 0.22, h + 0.25, 0], 0.012, metal); });
D('inloopdouche', 'Inloopdouche', 'Walk-in shower', 'bath', 1.2, 0.9, 2.1, 0x2a2a2a, p => { const { b, x, z, h, m } = p; b(-x, -z, x, z, 0, 0.02, M(0xd9d6cf)); b(-x, z - 0.04, 0.2, z - 0.02, 0.02, 2.0, glassM); b(-x, z - 0.045, 0.2, z - 0.015, 1.98, 2.0, m); b(0.18, z - 0.045, 0.21, z - 0.015, 0.02, 2.0, m); p.cy(x - 0.3, -z + 0.03, 0.012, 0.02, h, m); rod(p, [x - 0.3, h, -z + 0.03], [x - 0.3, h, -z + 0.3], 0.012, m); p.cy(x - 0.3, -z + 0.3, 0.12, h - 0.02, h - 0.01, m); });
D('wasmand', 'Wasmand', 'Laundry basket', 'bath', 0.42, 0.35, 0.6, 0xc8a77a, p => { p.b(-p.x, -p.z, p.x, p.z, 0, 0.56); p.b(-p.x - 0.005, -p.z - 0.005, p.x + 0.005, p.z + 0.005, 0.56, 0.6, dark); });
D('handdoekrek', 'Handdoekrek staand', 'Towel stand', 'bath', 0.5, 0.3, 0.9, 0x2a2a2a, p => { const { x, m } = p; for (const s of [-1, 1]) { rod(p, [s * x, 0, -0.12], [s * x, 0.9, -0.12], 0.01); rod(p, [s * x, 0, 0.12], [s * x, 0.9, 0.12], 0.01); } for (const zz of [-0.12, 0.12]) rod(p, [-x, 0.88, zz], [x, 0.88, zz], 0.01); p.b(-x + 0.03, -0.14, x - 0.03, -0.1, 0.45, 0.9, deco[5]); p.b(-x + 0.03, 0.1, x - 0.03, 0.14, 0.55, 0.9, deco[1]); });
D('badmat', 'Badmat', 'Bath mat', 'bath', 0.6, 0.4, 0.015, 0x9fb3c8, p => p.b(-p.x, -p.z, p.x, p.z, 0, p.h));
D('droger', 'Droger', 'Tumble dryer', 'bath', 0.6, 0.6, 0.85, 0xf5f5f5, p => { const { b, x, z, h, m } = p; b(-x, -z, x, z, 0, h, m); disc(p, 0, 0.42, z, 0.2, 0.02, dark); disc(p, 0, 0.42, z + 0.01, 0.16, 0.01, glassM); b(-x + 0.04, z, -x + 0.25, z + 0.004, h - 0.1, h - 0.04, grey); });

// ---------- lighting ----------
D('booglamp', 'Booglamp', 'Arc floor lamp', 'light', 1.6, 0.45, 2.0, 0x2a2a2a, p => { const { m } = p; p.b(-0.78, -0.18, -0.42, 0.18, 0, 0.08, M(0xefefef)); const pts = [[-0.6, 0.08], [-0.6, 1.2], [-0.45, 1.75], [-0.1, 2.0], [0.3, 1.98], [0.55, 1.85], [0.6, 1.75]]; for (let i = 0; i < pts.length - 1; i++) rod(p, [pts[i][0], pts[i][1], 0], [pts[i + 1][0], pts[i + 1][1], 0], 0.015); p.cy(0.6, 0, 0.06, 1.55, 1.75, m, 0.24); p.sp(0.6, 1.58, 0, 0.05, glow); }, { lh: 1.5 });
D('leeslamp', 'Leeslamp', 'Reading lamp', 'light', 0.32, 0.32, 1.4, 0x2a2a2a, p => { p.cy(0, 0, 0.15, 0, 0.03); p.cy(0, 0, 0.012, 0.03, 1.2); rod(p, [0, 1.2, 0], [0, 1.32, 0.15], 0.012); const s = sub(p, 0, 1.32, 0.15, 0, 0.7); s.cy(0, 0, 0.04, -0.12, 0, p.m, 0.09); s.cy(0, 0, 0.08, -0.125, -0.115, glow); }, { lh: 1.3 });
D('tafellamp', 'Tafellamp', 'Table lamp', 'light', 0.3, 0.3, 0.52, 0xefe9df, p => { p.cy(0, 0, 0.08, 0, 0.22, deco[0], 0.1); p.cy(0, 0, 0.01, 0.22, 0.3, metal); p.cy(0, 0, 0.11, 0.3, 0.52, p.m, 0.15); }, { top: 1, lh: 0.4 });
D('hanglampbol', 'Hanglamp bol', 'Globe pendant', 'light', 0.4, 0.4, 2.6, 0xfafafa, p => { pendant(p, 0, 0, 1.6, 0.2); ell(p, 0, 1.6, 0, 0.2, 0.2, 0.2, glow); }, { lh: 1.6 });
D('hanglamptrio', 'Hanglampen trio', 'Pendant trio', 'light', 1.2, 0.3, 2.6, 0x2a2a2a, p => { p.b(-0.6, -0.04, 0.6, 0.04, 2.57, 2.6, dark); for (const a of [-0.4, 0, 0.4]) { p.cy(a, 0, 0.006, 1.65, 2.57, dark); p.cy(a, 0, 0.04, 1.5, 1.65, p.m, 0.14); p.sp(a, 1.52, 0, 0.04, glow); } }, { lh: 1.5 });
D('kroonluchter', 'Kroonluchter', 'Chandelier', 'light', 0.7, 0.7, 2.6, 0xe0b84a, p => { pendant(p, 0, 0, 1.95, 0.05); p.cy(0, 0, 0.03, 1.8, 2.0, p.m); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = Math.cos(a) * 0.3, z = Math.sin(a) * 0.3; rod(p, [0, 1.82, 0], [x, 1.85, z], 0.008); p.cy(x, z, 0.02, 1.85, 1.88); p.cy(x, z, 0.012, 1.88, 1.96, white); p.sp(x, 1.98, z, 0.015, glow); } }, { lh: 1.85 });
D('wandlamp', 'Wandlamp', 'Wall lamp', 'light', 0.2, 0.2, 1.85, 0x2a2a2a, p => { p.b(-0.05, -0.1, 0.05, -0.09, 1.6, 1.75); rod(p, [0, 1.68, -0.09], [0, 1.68, 0.02], 0.01); p.cy(0, 0.04, 0.05, 1.6, 1.78, glow, 0.07); }, { lh: 1.7 });
D('plafondlamp', 'Plafondlamp', 'Ceiling light', 'light', 0.45, 0.45, 2.6, 0xfafafa, p => { p.cy(0, 0, 0.22, 2.52, 2.6, glow, 0.2); }, { lh: 2.4 });
D('papierlamp', 'Papieren hanglamp', 'Paper pendant', 'light', 0.55, 0.55, 2.6, 0xefe9df, p => { pendant(p, 0, 0, 1.8, 0.27); ell(p, 0, 1.8, 0, 0.27, 0.25, 0.27, glow); }, { lh: 1.8 });
D('uplighter', 'Uplighter', 'Uplighter floor lamp', 'light', 0.35, 0.35, 1.8, 0xa3a9ae, p => { p.cy(0, 0, 0.15, 0, 0.03); p.cy(0, 0, 0.012, 0.03, 1.65, p.m); p.cy(0, 0, 0.17, 1.65, 1.8, p.m, 0.04); p.cy(0, 0, 0.15, 1.795, 1.8, glow); }, { lh: 1.7 });
D('lavalamp', 'Lavalamp', 'Lava lamp', 'light', 0.12, 0.12, 0.4, 0xb33b3b, p => { p.cy(0, 0, 0.05, 0, 0.12, metal, 0.06); const lava = new THREE.MeshStandardMaterial({ color: 0xff5a3c, emissive: 0xff3b1c, emissiveIntensity: 0.8, transparent: true, opacity: 0.85 }); p.cy(0, 0, 0.025, 0.12, 0.35, lava, 0.045); p.cy(0, 0, 0.025, 0.35, 0.4, metal, 0.025); }, { top: 1, lh: 0.25 });
D('kaarsen', 'Kaarsen (3)', 'Candles (3)', 'light', 0.22, 0.12, 0.26, 0xefe9df, p => { for (const [i, hh] of [0.12, 0.2, 0.16].entries()) { p.cy(-0.07 + i * 0.07, 0, 0.025, 0, hh); p.sp(-0.07 + i * 0.07, hh + 0.02, 0, 0.012, glow); } }, { top: 1, lh: 0.2 });
D('lantaarn', 'Lantaarn', 'Lantern', 'light', 0.25, 0.25, 0.5, 0x2a2a2a, p => { const { b, m } = p; b(-0.12, -0.12, 0.12, 0.12, 0, 0.03); b(-0.12, -0.12, 0.12, 0.12, 0.4, 0.43); for (const a of [-1, 1]) for (const e of [-1, 1]) b(a * 0.12 - (a > 0 ? 0.015 : 0), e * 0.12 - (e > 0 ? 0.015 : 0), a * 0.12 + (a < 0 ? 0.015 : 0), e * 0.12 + (e < 0 ? 0.015 : 0), 0.03, 0.4); b(-0.11, -0.11, 0.11, 0.11, 0.03, 0.4, glassM); p.cy(0, 0, 0.04, 0.03, 0.15, white); p.sp(0, 0.17, 0, 0.015, glow); p.cy(0, 0, 0.06, 0.43, 0.5, m, 0.12, 4); }, { lh: 0.2 });

// ---------- TV & electronics ----------
const tvOnStand = (inch, Wd, Ht) => D('tv' + inch, `Tv ${inch}"`, `TV ${inch}"`, 'tv', Wd, 0.25, Ht + 0.07, 0x2a2a2a, p => { for (const s of [-1, 1]) { p.b(s * Wd * 0.35 - 0.03, -0.1, s * Wd * 0.35 + 0.03, 0.1, 0, 0.012, dark); p.b(s * Wd * 0.35 - 0.012, -0.02, s * Wd * 0.35 + 0.012, 0.0, 0.0, 0.09, dark); } tvPanel(p, 0, 0.07, Wd, Ht, -0.02); }, { top: 1 });
tvOnStand(43, 0.97, 0.56); tvOnStand(55, 1.23, 0.71); tvOnStand(65, 1.45, 0.83); tvOnStand(75, 1.67, 0.96);
D('tvwand', 'Tv aan de muur 65"', 'Wall-mounted TV 65"', 'tv', 1.45, 0.06, 1.85, 0x2a2a2a, p => tvPanel(p, 0, 1.0, 1.45, 0.83, -0.0));
D('beamer', 'Beamer', 'Projector', 'tv', 0.3, 0.25, 0.12, 0xefe9df, p => { p.b(-0.15, -0.12, 0.15, 0.12, 0.01, 0.11); disc(p, -0.06, 0.06, 0.12, 0.04, 0.02, dark); for (const s of [-1, 1]) p.cy(s * 0.12, 0, 0.012, 0, 0.01, dark); }, { top: 1 });
D('projectiescherm', 'Projectiescherm', 'Projection screen', 'tv', 2.2, 0.06, 2.4, 0x2a2a2a, p => { p.b(-1.12, -0.03, 1.12, 0.03, 2.3, 2.4); p.b(-1.05, -0.005, 1.05, 0.005, 0.95, 2.3, white); p.b(-1.05, -0.006, 1.05, 0.006, 0.93, 0.96, dark); });
D('soundbar', 'Soundbar', 'Soundbar', 'tv', 1.0, 0.1, 0.07, 0x2a2a2a, p => { p.b(-0.5, -0.05, 0.5, 0.05, 0, 0.065); p.b(-0.48, 0.05, 0.48, 0.052, 0.01, 0.055, grey); }, { top: 1 });
D('vloerspeakers', 'Vloerspeakers (2)', 'Floor-standing speakers (2)', 'tv', 2.0, 0.3, 1.05, 0x2a2a2a, p => { for (const s of [-1, 1]) { const a = s * 0.88; p.b(a - 0.11, -0.14, a + 0.11, 0.14, 0, 1.05); for (const [y, r] of [[0.95, 0.03], [0.78, 0.07], [0.55, 0.08], [0.32, 0.08]]) disc(p, a, y, 0.14, r, 0.01, grey); } });
D('hifi', 'Hifi-set', 'Hi-fi system', 'tv', 0.45, 0.35, 0.3, 0x2a2a2a, p => { for (let i = 0; i < 3; i++) { p.b(-0.22, -0.17, 0.22, 0.17, i * 0.1, i * 0.1 + 0.09); p.b(-0.2, 0.17, -0.05, 0.172, i * 0.1 + 0.03, i * 0.1 + 0.06, screen); disc(p, 0.12, i * 0.1 + 0.045, 0.17, 0.025, 0.02, metal); } }, { top: 1 });
D('platenspeler', 'Platenspeler', 'Record player', 'tv', 0.45, 0.35, 0.15, 0x9a7550, p => { p.b(-0.22, -0.17, 0.22, 0.17, 0, 0.08); p.cy(-0.04, 0, 0.15, 0.08, 0.09, dark); p.cy(-0.04, 0, 0.04, 0.09, 0.092, deco[7]); rod(p, [0.17, 0.1, -0.12], [0.06, 0.1, 0.06], 0.006, metal); p.b(-0.22, -0.17, 0.22, 0.17, 0.08, 0.15, glassM); }, { top: 1 });
D('spelcomputer', 'Spelcomputer', 'Games console', 'tv', 0.32, 0.26, 0.1, 0xfafafa, p => { p.b(-0.14, -0.12, 0.14, 0.12, 0, 0.07); p.b(-0.14, -0.12, 0.14, 0.12, 0.07, 0.075, dark); ell(p, 0.0, 0.085, 0.16, 0.08, 0.015, 0.04, dark); }, { top: 1 });
D('router', 'Router', 'Router', 'tv', 0.22, 0.14, 0.2, 0x2a2a2a, p => { p.b(-0.11, -0.07, 0.11, 0.07, 0, 0.03); for (const s of [-0.08, 0, 0.08]) rod(p, [s, 0.03, -0.06], [s * 1.3, 0.2, -0.07], 0.005); p.b(-0.08, 0.07, 0.08, 0.071, 0.01, 0.02, M(0x30ff60)); }, { top: 1 });
D('smartspeaker', 'Slimme speaker', 'Smart speaker', 'tv', 0.1, 0.1, 0.15, 0x7d8287, p => { p.cy(0, 0, 0.05, 0, 0.14); p.cy(0, 0, 0.04, 0.14, 0.145, M(0x3db0ff)); }, { top: 1 });
D('robotstofzuiger', 'Robotstofzuiger', 'Robot vacuum', 'tv', 0.35, 0.35, 0.09, 0x2a2a2a, p => { p.cy(0, 0, 0.175, 0, 0.08); p.cy(0, 0, 0.04, 0.08, 0.09, grey); });
D('ventilator', 'Staande ventilator', 'Pedestal fan', 'tv', 0.45, 0.35, 1.3, 0xfafafa, p => { p.cy(0, 0, 0.18, 0, 0.03); p.cy(0, 0, 0.015, 0.03, 1.05); p.b(-0.06, -0.08, 0.06, 0.04, 1.03, 1.12); disc(p, 0, 1.1, 0.06, 0.2, 0.06, glassM); disc(p, 0, 1.1, 0.06, 0.05, 0.07, p.m); });
D('airco', 'Airco-unit', 'Air conditioner', 'tv', 0.85, 0.25, 2.45, 0xfafafa, p => { p.b(-0.42, -0.12, 0.42, 0.12, 2.1, 2.4); p.b(-0.38, 0.12, 0.38, 0.122, 2.12, 2.16, grey); });
D('radiator', 'Radiator', 'Radiator', 'tv', 1.0, 0.1, 0.7, 0xfafafa, p => { for (let i = 0; i < 16; i++) p.b(-0.5 + i * 0.0625, -0.04, -0.5 + i * 0.0625 + 0.05, 0.04, 0.12, 0.7); });
D('elektrohaard', 'Elektrische haard', 'Electric fireplace', 'tv', 1.0, 0.3, 0.6, 0x2a2a2a, p => { const fire = new THREE.MeshStandardMaterial({ color: 0xff8a2a, emissive: 0xff6a00, emissiveIntensity: 1 }); p.b(-0.5, -0.15, 0.5, 0.15, 0, 0.6); p.b(-0.44, 0.149, 0.44, 0.151, 0.08, 0.5, glassM); for (let i = 0; i < 7; i++) cone(p, -0.36 + i * 0.12, 0.1, 0.12, 0.04, 0.12 + (i % 3) * 0.06, fire, 8); }, { lh: 0.3 });
D('openhaard', 'Open haard', 'Fireplace', 'tv', 1.4, 0.45, 1.15, 0xefe9df, p => { const { b, x, z, m } = p, fire = new THREE.MeshStandardMaterial({ color: 0xff8a2a, emissive: 0xff6a00, emissiveIntensity: 1 }); b(-x, -z, -x + 0.3, z, 0, 1.05, m); b(x - 0.3, -z, x, z, 0, 1.05, m); b(-x, -z, x, z, 0.75, 1.05, m); b(-x - 0.05, -z, x + 0.05, z + 0.05, 1.05, 1.12, m); b(-x + 0.3, -z, x - 0.3, z - 0.05, 0, 0.75, dark); b(-x - 0.05, -z, x + 0.05, z + 0.15, 0, 0.04, stone); for (let i = 0; i < 3; i++) disc(p, -0.2 + i * 0.2, 0.08, 0, 0.04, 0.4, wood, 'z'); for (let i = 0; i < 5; i++) cone(p, -0.25 + i * 0.12, 0.08, 0.05, 0.05, 0.15 + (i % 2) * 0.1, fire, 8); p.cy(-0.4, 0, 0.05, 1.12, 1.3, deco[0], 0.04); p.cy(0.45, 0, 0.03, 1.12, 1.27, white); }, { lh: 0.4 });
D('gamepc', 'Gaming-pc (RGB)', 'Gaming PC (RGB)', 'tv', 0.24, 0.48, 0.5, 0x2a2a2a, p => { const { b, x, z, h, m } = p, rgb = new THREE.MeshStandardMaterial({ color: 0xff2bd6, emissive: 0xff2bd6, emissiveIntensity: 0.9 }); b(-x, -z, x, z, 0.02, h, m); b(x, -z + 0.03, x + 0.004, z - 0.03, 0.05, h - 0.03, glassM); for (let i = 0; i < 3; i++) disc(p, x - 0.03, 0.12 + i * 0.13, z - 0.04, 0.055, 0.01, rgb, 'x'); b(-x + 0.03, -z + 0.05, x - 0.03, -z + 0.25, 0.25, 0.3, rgb); }, { top: 1, lh: 0.3 });

// ---------- plants ----------
D('monstera', 'Monstera', 'Monstera', 'plant', 0.75, 0.75, 1.2, 0xefe9df, p => { pot(p, 0, 0, 0.18, 0.35); for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 0.12 + (i % 3) * 0.08, y = 0.6 + (i % 4) * 0.15; rod(p, [0, 0.35, 0], [Math.cos(a) * r, y, Math.sin(a) * r], 0.008, leaf); ell(p, Math.cos(a) * (r + 0.08), y + 0.02, Math.sin(a) * (r + 0.08), 0.13, 0.02, 0.1, PL[i % 2]).rotation.set(0.3, -a, 0.4); } });
D('olijfboom', 'Olijfboom', 'Olive tree', 'plant', 0.6, 0.6, 1.8, 0xd9cfc0, p => { pot(p, 0, 0, 0.22, 0.45); rod(p, [0, 0.45, 0], [0.04, 1.2, 0.02], 0.035, wood); foliage(p, 0.03, 1.25, 0.02, 0.32, 10); });
D('cactus', 'Cactus', 'Cactus', 'plant', 0.3, 0.3, 0.95, 0xc4826a, p => { pot(p, 0, 0, 0.12, 0.22); p.cy(0, 0, 0.06, 0.22, 0.9, leaf); p.sp(0, 0.9, 0, 0.06, leaf); rod(p, [0, 0.5, 0], [0.12, 0.55, 0], 0.035, leaf); p.cy(0.12, 0, 0.035, 0.55, 0.72, leaf); p.sp(0.12, 0.72, 0, 0.035, leaf); rod(p, [0, 0.6, 0], [-0.1, 0.62, 0], 0.03, leaf); p.cy(-0.1, 0, 0.03, 0.62, 0.78, leaf); });
D('vetplanten', 'Vetplantjes (3)', 'Succulents (3)', 'plant', 0.32, 0.12, 0.13, 0xefe9df, p => { for (let i = 0; i < 3; i++) { p.cy(-0.1 + i * 0.1, 0, 0.04, 0, 0.07, p.m, 0.035); for (let j = 0; j < 5; j++) ell(p, -0.1 + i * 0.1 + Math.cos(j * 1.3) * 0.02, 0.09, Math.sin(j * 1.3) * 0.02, 0.022, 0.03, 0.012, M([0x8fb89a, 0x6f9f7a, 0xa8c49a][i])); } }, { top: 1 });
D('hangplant', 'Hangplant', 'Hanging plant', 'plant', 0.4, 0.4, 2.6, 0xefe9df, p => { p.cy(0, 0, 0.004, 2.0, 2.6, dark); p.cy(0, 0, 0.12, 1.85, 2.0, p.m, 0.1); for (let i = 0; i < 8; i++) { const a = i * 0.8; for (let j = 0; j < 4; j++) p.sp(Math.cos(a) * (0.12 + j * 0.02), 1.95 - j * 0.12, Math.sin(a) * (0.12 + j * 0.02), 0.05, PL[(i + j) % 2]); } });
D('palm', 'Palm', 'Palm', 'plant', 0.9, 0.9, 1.9, 0xd9cfc0, p => { pot(p, 0, 0, 0.2, 0.4); for (let i = 0; i < 3; i++) rod(p, [0, 0.4, 0], [(i - 1) * 0.08, 1.1 + i * 0.12, (i % 2) * 0.05], 0.02, wood); for (let i = 0; i < 10; i++) { const a = i * 0.63; const s = sub(p, Math.cos(a) * 0.15, 1.25 + (i % 3) * 0.12, Math.sin(a) * 0.15, -a, 0, 0.6); s.b(0, -0.06, 0.45, 0.06, -0.01, 0.01, PL[i % 2]); } });
D('ficus', 'Vijgenboom', 'Fiddle-leaf fig', 'plant', 0.6, 0.6, 1.9, 0xefe9df, p => { pot(p, 0, 0, 0.2, 0.42); rod(p, [0, 0.42, 0], [0, 1.6, 0], 0.025, wood); for (let i = 0; i < 18; i++) { const a = i * 2.4, y = 0.8 + i * 0.06; ell(p, Math.cos(a) * 0.14, y, Math.sin(a) * 0.14, 0.09, 0.12, 0.02, PL[i % 2]).rotation.y = -a; } });
D('bloemen', 'Bloemen in vaas', 'Flowers in a vase', 'plant', 0.22, 0.22, 0.48, 0x9fd3ef, p => { p.cy(0, 0, 0.06, 0, 0.22, glassM, 0.05); for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 0.04 + (i % 3) * 0.02; rod(p, [0, 0.05, 0], [Math.cos(a) * r, 0.35 + (i % 4) * 0.03, Math.sin(a) * r], 0.004, leaf); p.sp(Math.cos(a) * r, 0.37 + (i % 4) * 0.03, Math.sin(a) * r, 0.03, [deco[7], deco[2], white, deco[0]][i % 4]); } }, { top: 1 });
D('plantenrek', 'Plantenrek', 'Plant stand', 'plant', 0.6, 0.3, 1.2, 0x2a2a2a, p => { const { b, x, z, m } = p; for (const a of [-1, 1]) for (const e of [-1, 1]) rod(p, [a * (x - 0.02), 0, e * (z - 0.02)], [a * (x - 0.02), 1.2, e * (z - 0.02)], 0.01); for (const [i, y] of [0.3, 0.7, 1.1].entries()) { b(-x, -z, x, z, y, y + 0.02, oak); for (let j = 0; j < 2; j++) { pot({ ...p, cy: (cx, cz, r, y1, y2, mat, r2) => p.cy(cx, cz, r, y + 0.02 + y1, y + 0.02 + y2, mat, r2) }, -0.14 + j * 0.28, 0, 0.07, 0.12, deco[(i + j * 3) % 8]); foliage(p, -0.14 + j * 0.28, y + 0.2, 0, 0.1, 4); } } });
D('vrouwentong', 'Vrouwentong', 'Snake plant', 'plant', 0.35, 0.35, 0.95, 0x2a2a2a, p => { pot(p, 0, 0, 0.14, 0.28); for (let i = 0; i < 8; i++) { const a = i * 0.8, s = sub(p, Math.cos(a) * 0.05, 0.28, Math.sin(a) * 0.05, -a, 0, 0.08 * (i % 3 - 1)); s.b(-0.03, -0.005, 0.03, 0.005, 0, 0.45 + (i % 4) * 0.06, PL[i % 2]); } });
D('kruiden', 'Kruidenpotjes', 'Herb pots', 'plant', 0.42, 0.12, 0.22, 0xc4826a, p => { for (let i = 0; i < 3; i++) { p.cy(-0.14 + i * 0.14, 0, 0.05, 0, 0.1, p.m, 0.04); foliage(p, -0.14 + i * 0.14, 0.14, 0, 0.06, 4); } }, { top: 1 });
D('bonsai', 'Bonsai', 'Bonsai', 'plant', 0.3, 0.2, 0.35, 0x2a2a2a, p => { p.b(-0.15, -0.09, 0.15, 0.09, 0, 0.06); rod(p, [0, 0.06, 0], [0.04, 0.18, 0], 0.015, wood); rod(p, [0.04, 0.18, 0], [-0.06, 0.24, 0], 0.01, wood); foliage(p, 0.02, 0.24, 0, 0.09, 6); }, { top: 1 });

// ---------- wall decor (hangs at its own height) ----------
const frame = (p, x1, x2, y1, y2, art, z = p.z) => { p.b(x1, -p.z, x2, z, y1, y2, dark); p.b(x1 + 0.025, z, x2 - 0.025, z + 0.004, y1 + 0.025, y2 - 0.025, art); };
D('schilderijgroot', 'Schilderij groot', 'Large painting', 'wall', 1.4, 0.04, 2.0, 0x5d7a8c, p => { frame(p, -0.7, 0.7, 1.1, 2.0, cream); p.b(-0.6, p.z + 0.004, 0.0, p.z + 0.008, 1.2, 1.9, p.m); p.b(-0.1, p.z + 0.004, 0.6, p.z + 0.009, 1.45, 1.8, deco[0]); p.b(0.15, p.z + 0.004, 0.45, p.z + 0.01, 1.2, 1.35, deco[2]); });
D('schilderijstaand', 'Schilderij staand', 'Portrait painting', 'wall', 0.6, 0.04, 1.9, 0x6f8f5f, p => { frame(p, -0.3, 0.3, 1.1, 1.9, cream); ell(p, 0, 1.5, p.z + 0.006, 0.18, 0.25, 0.004, p.m); });
D('posters', 'Posters (3)', 'Posters (3)', 'wall', 1.6, 0.03, 1.85, 0xe0b84a, p => { for (let i = 0; i < 3; i++) { const a = -0.75 + i * 0.52; frame(p, a, a + 0.46, 1.25, 1.85, [p.m, deco[1], deco[0]][i]); } });
D('fotowand', 'Fotowand', 'Gallery wall', 'wall', 1.4, 0.03, 1.95, 0x2a2a2a, p => { for (const [a, b2, c, d2, i] of [[-0.7, -0.3, 1.45, 1.95, 0], [-0.25, 0.15, 1.6, 1.95, 1], [0.2, 0.7, 1.4, 1.95, 2], [-0.7, -0.4, 1.1, 1.4, 3], [-0.35, 0.15, 1.1, 1.55, 4], [0.2, 0.45, 1.1, 1.35, 5], [0.5, 0.7, 1.1, 1.35, 6]]) frame(p, a, b2, c, d2, deco[i]); });
D('spiegelrond', 'Spiegel rond', 'Round mirror', 'wall', 0.8, 0.04, 2.0, 0xe0b84a, p => { disc(p, 0, 1.6, 0, 0.4, 0.03); disc(p, 0, 1.6, 0.012, 0.37, 0.01, mirror); });
D('wandspiegel', 'Wandspiegel', 'Wall mirror', 'wall', 0.6, 0.03, 1.9, 0x2a2a2a, p => { p.b(-0.3, -p.z, 0.3, p.z, 1.0, 1.9); p.b(-0.28, p.z, 0.28, p.z + 0.004, 1.02, 1.88, mirror); });
D('wandklok', 'Wandklok', 'Wall clock', 'wall', 0.4, 0.04, 2.1, 0x2a2a2a, p => { disc(p, 0, 1.9, 0, 0.2, 0.04); disc(p, 0, 1.9, 0.012, 0.18, 0.02, white); p.b(-0.004, 0.024, 0.004, 0.028, 1.9, 2.02, dark); p.b(0, 0.024, 0.09, 0.028, 1.896, 1.904, dark); });
D('wandkleed', 'Wandkleed', 'Wall tapestry', 'wall', 1.0, 0.03, 2.15, 0xc4826a, p => { rod(p, [-0.55, 2.12, 0], [0.55, 2.12, 0], 0.012, wood); p.b(-0.5, -0.01, 0.5, 0.01, 1.1, 2.1, cream); for (let i = 0; i < 6; i++) p.b(-0.5, 0.01, 0.5, 0.013, 1.2 + i * 0.15, 1.25 + i * 0.15, [p.m, deco[2], deco[6]][i % 3]); });
D('macrame', 'Macramé', 'Macramé wall hanging', 'wall', 0.5, 0.03, 2.05, 0xefe9df, p => { rod(p, [-0.28, 2.0, 0], [0.28, 2.0, 0], 0.012, wood); for (let i = 0; i < 9; i++) { const a = -0.22 + i * 0.055; p.b(a - 0.008, -0.008, a + 0.008, 0.008, 1.25 + Math.abs(i - 4) * 0.06, 2.0); } p.b(-0.24, -0.01, 0.24, 0.01, 1.7, 1.78); });
D('neon', 'Neonbord', 'Neon sign', 'wall', 0.8, 0.03, 1.95, 0xff2bd6, p => { const n = new THREE.MeshStandardMaterial({ color: p.m.color, emissive: p.m.color, emissiveIntensity: 1.2 }); const g = new THREE.TorusGeometry(0.22, 0.012, 8, 32, Math.PI * 1.5); const t = new THREE.Mesh(g, n); t.position.set(-0.12, 1.65, 0.02); p.g.add(t); p.b(0.15, 0.01, 0.17, 0.03, 1.45, 1.85, n); p.b(0.15, 0.01, 0.38, 0.03, 1.45, 1.47, n); p.b(-0.4, -0.015, 0.4, -0.005, 1.35, 1.95, glassM); }, { lh: 1.6 });

// ---------- rugs & textiles ----------
D('loper', 'Loper', 'Runner rug', 'rug', 0.8, 2.5, 0.012, 0x3e4a5c, p => { p.b(-p.x, -p.z, p.x, p.z, 0, p.h); p.b(-p.x + 0.06, -p.z + 0.06, p.x - 0.06, p.z - 0.06, p.h, p.h + 0.002, deco[5]); });
D('kleedklein', 'Kleed rond klein', 'Small round rug', 'rug', 1.0, 1.0, 0.012, 0xe0b84a, p => p.cy(0, 0, p.x, 0, p.h, p.m, p.x, 40));
D('hoogpolig', 'Hoogpolig kleed', 'Shag rug', 'rug', 2.0, 3.0, 0.03, 0xd9d2c5, p => p.b(-p.x, -p.z, p.x, p.z, 0, p.h));
D('berber', 'Berberkleed', 'Berber rug', 'rug', 1.6, 2.3, 0.015, 0xefe9df, p => { p.b(-p.x, -p.z, p.x, p.z, 0, p.h); for (let i = 0; i < 6; i++) { const z0 = -p.z + 0.25 + i * 0.36; const s = sub(p, 0, p.h, z0, Math.PI / 4); s.b(-0.1, -0.1, 0.1, 0.1, 0, 0.002, dark); } for (const s of [-1, 1]) p.b(-p.x, s * p.z - 0.02, p.x, s * p.z + 0.02, p.h, p.h + 0.002, dark); });
D('deurmat', 'Deurmat', 'Doormat', 'rug', 0.6, 0.4, 0.015, 0x8a5a3a, p => p.b(-p.x, -p.z, p.x, p.z, 0, p.h));
D('gordijnen', 'Gordijnen', 'Curtains', 'rug', 2.0, 0.12, 2.5, 0xd9d2c5, p => { const { x, h, m } = p; rod(p, [-x - 0.05, h - 0.03, 0], [x + 0.05, h - 0.03, 0], 0.012, dark); for (const s of [-1, 1]) { const w = x * 0.42; for (let i = 0; i < 8; i++) { const cx = s * (x - w) + (i / 7 - 0.5) * 2 * w * 0.9; p.cy(cx, (i % 2) * 0.03, 0.035, 0.01, h - 0.05, m); } } }, { rs: 1 });
D('plaid', 'Plaid', 'Throw blanket', 'rug', 0.6, 0.4, 0.06, 0x8c6a5d, p => { p.b(-0.3, -0.2, 0.3, 0.2, 0, 0.05); p.b(-0.3, 0.19, 0.3, 0.205, 0, 0.05, deco[5]); }, { top: 1 });
D('kussens', 'Sierkussens (3)', 'Cushions (3)', 'rug', 1.1, 0.22, 0.42, 0xe0b84a, p => { for (let i = 0; i < 3; i++) { const s = sub(p, -0.38 + i * 0.38, 0, 0, 0, -0.15, (i - 1) * 0.1); s.b(-0.2, -0.06, 0.2, 0.06, 0, 0.4, [p.m, deco[5], deco[0]][i]); } }, { top: 1 });

// ---------- decor & accessories ----------
D('vaas', 'Vaas', 'Vase', 'decor', 0.16, 0.16, 0.36, 0x5d7a8c, p => { p.cy(0, 0, 0.05, 0, 0.04, p.m, 0.05); ell(p, 0, 0.14, 0, 0.08, 0.11, 0.08); p.cy(0, 0, 0.035, 0.22, 0.36, p.m, 0.045); }, { top: 1 });
D('vazen', 'Vazen (3)', 'Vases (3)', 'decor', 0.35, 0.14, 0.4, 0xefe9df, p => { p.cy(-0.12, 0, 0.05, 0, 0.4, p.m, 0.06); ell(p, 0.02, 0.1, 0, 0.07, 0.1, 0.07, deco[0]); p.cy(0.13, 0, 0.04, 0, 0.22, deco[6], 0.05); }, { top: 1 });
D('boekenstapel', 'Boekenstapel', 'Stack of books', 'decor', 0.28, 0.2, 0.16, 0x5d7a8c, p => { for (let i = 0; i < 4; i++) { const s = sub(p, (i % 2) * 0.01, i * 0.035, 0, (i - 1.5) * 0.12); s.b(-0.13 + i * 0.01, -0.09, 0.13 - i * 0.01, 0.09, 0, 0.033, deco[(i * 3) % 8]); } p.sp(0.0, 0.16, 0.0, 0.02, metal); }, { top: 1 });
D('fotolijst', 'Fotolijstje', 'Photo frame', 'decor', 0.16, 0.06, 0.21, 0x2a2a2a, p => { const s = sub(p, 0, 0, 0, 0, -0.15); s.b(-0.08, -0.01, 0.08, 0.01, 0, 0.2); s.b(-0.065, 0.01, 0.065, 0.012, 0.02, 0.18, deco[(1)]); }, { top: 1 });
D('decoschaal', 'Decoratieschaal', 'Decorative bowl', 'decor', 0.32, 0.32, 0.1, 0x2a2a2a, p => { p.cy(0, 0, 0.16, 0.0, 0.08, p.m, 0.08); for (let i = 0; i < 4; i++) p.sp(Math.cos(i * 1.6) * 0.06, 0.08, Math.sin(i * 1.6) * 0.06, 0.03, [deco[5], deco[0], metal, deco[2]][i]); }, { top: 1 });
D('beeldje', 'Beeldje', 'Sculpture', 'decor', 0.14, 0.14, 0.32, 0xefe9df, p => { p.b(-0.06, -0.06, 0.06, 0.06, 0, 0.04, dark); ell(p, 0, 0.14, 0, 0.04, 0.1, 0.035); p.sp(0, 0.27, 0, 0.04, p.m); }, { top: 1 });
D('wereldbol', 'Wereldbol', 'Globe', 'decor', 0.3, 0.3, 0.45, 0x5d7a8c, p => { p.cy(0, 0, 0.08, 0, 0.02, oak); p.cy(0, 0, 0.012, 0.02, 0.12, oak); const s = ell(p, 0, 0.28, 0, 0.14, 0.14, 0.14); ell(p, 0.05, 0.32, 0.1, 0.06, 0.05, 0.05, leaf2); ell(p, -0.08, 0.24, 0.08, 0.05, 0.06, 0.05, leaf2); const r = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.006, 6, 32, Math.PI), metal); r.position.set(0, 0.28, 0); r.rotation.z = Math.PI / 2; p.g.add(r); void s; }, { top: 1 });
D('staandeklok', 'Staande klok', 'Grandfather clock', 'decor', 0.5, 0.3, 2.0, 0x8a5a3a, p => { const { b, x, z, m } = p; b(-x, -z, x, z, 0, 0.3, m); b(-x + 0.05, -z + 0.03, x - 0.05, z - 0.03, 0.3, 1.45, m); b(-x + 0.08, z - 0.03, x - 0.08, z - 0.025, 0.4, 1.35, glassM); p.cy(0, 0, 0.006, 0.6, 1.3, M(0xe0b84a)); disc(p, 0, 0.6, 0, 0.06, 0.01, M(0xe0b84a)); b(-x, -z, x, z, 1.45, 2.0, m); disc(p, 0, 1.72, z, 0.17, 0.01, white); b(-x - 0.02, -z - 0.02, x + 0.02, z + 0.02, 1.95, 2.0, m); });
D('paraplubak', 'Paraplubak', 'Umbrella stand', 'decor', 0.28, 0.28, 0.6, 0x2a2a2a, p => { p.cy(0, 0, 0.13, 0, 0.5, p.m, 0.12); rod(p, [0.04, 0.4, 0], [0.06, 0.85, 0.02], 0.01, deco[7]); rod(p, [-0.04, 0.4, 0.02], [-0.05, 0.8, 0.03], 0.01, deco[1]); });
D('dienblad', 'Dienblad met decoratie', 'Tray with decor', 'decor', 0.4, 0.28, 0.18, 0xc8a77a, p => { p.b(-0.2, -0.14, 0.2, 0.14, 0, 0.015); p.cy(-0.1, 0, 0.04, 0.015, 0.15, white); p.sp(-0.1, 0.17, 0, 0.012, glow); books(p, 0.0, 0.17, 0.015, -0.1, 0.1); }, { top: 1 });
D('schaakbord', 'Schaakbord', 'Chess board', 'decor', 0.4, 0.4, 0.08, 0x9a7550, p => { p.b(-0.2, -0.2, 0.2, 0.2, 0, 0.02); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) p.b(-0.18 + i * 0.045, -0.18 + j * 0.045, -0.135 + i * 0.045, -0.135 + j * 0.045, 0.02, 0.021, cream); for (let i = 0; i < 8; i++) { p.cy(-0.157 + i * 0.045, -0.157, 0.012, 0.02, 0.06, white); p.cy(-0.157 + i * 0.045, 0.157, 0.012, 0.02, 0.06, dark); } }, { top: 1 });

// ---------- studio & hobby ----------
D('piano', 'Piano', 'Upright piano', 'hobby', 1.5, 0.6, 1.25, 0x2a2a2a, p => { const { b, x, z, h, m } = p; b(-x, -z, x, -z + 0.35, 0, h, m); b(-x, -z, -x + 0.06, z, 0, 0.75, m); b(x - 0.06, -z, x, z, 0, 0.75, m); b(-x, -z, x, z - 0.15, 0.68, 0.72, m); b(-x + 0.08, -z + 0.35, x - 0.08, z - 0.05, 0.72, 0.74, cream); for (let i = 0; i < 36; i++) b(-x + 0.1 + i * 0.037, -z + 0.35, -x + 0.115 + i * 0.037, -z + 0.45, 0.74, 0.755, dark); b(-x + 0.1, -z + 0.35, x - 0.1, -z + 0.4, 0.95, 1.1, m); b(-0.3, -z + 0.35, 0.3, -z + 0.37, 0.9, 1.15, cream); });
D('vleugel', 'Vleugel', 'Grand piano', 'hobby', 1.5, 1.9, 1.0, 0x2a2a2a, p => { const { b, x, z, m } = p; const sh = new THREE.Shape(); sh.moveTo(-x, z); sh.lineTo(x, z); sh.lineTo(x, -0.2); sh.quadraticCurveTo(x - 0.1, -z, 0.1, -z); sh.quadraticCurveTo(-x, -z + 0.2, -x, 0); sh.lineTo(-x, z); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false }); g.rotateX(Math.PI / 2); const body = new THREE.Mesh(g, m); body.position.y = 0.98; p.g.add(body); for (const [a, e] of [[-x + 0.12, z - 0.15], [x - 0.12, z - 0.15], [0, -z + 0.4]]) p.cy(a, e, 0.05, 0, 0.68, m); b(-x + 0.05, z, x - 0.05, z + 0.12, 0.7, 0.72, cream); for (let i = 0; i < 36; i++) b(-x + 0.08 + i * 0.038, z, -x + 0.095 + i * 0.038, z + 0.08, 0.72, 0.735, dark); const lid = sub(p, -x, 0.98, 0, 0, 0, -0.5); lid.b(0, -z + 0.2, 0.02, z - 0.1, 0, 0.9, m); });
D('gitaar', 'Gitaar op standaard', 'Guitar on stand', 'hobby', 0.42, 0.4, 1.02, 0xc8a77a, p => { for (const s of [-1, 1]) rod(p, [s * 0.15, 0, 0.15], [0, 0.2, -0.05], 0.008, dark); rod(p, [0, 0, -0.18], [0, 0.65, -0.12], 0.008, dark); const g = sub(p, 0, 0.12, 0, 0, -0.15); ell(g, 0, 0.18, 0, 0.17, 0.17, 0.05, p.m); ell(g, 0, 0.42, 0, 0.13, 0.12, 0.05, p.m); disc(g, 0, 0.32, 0.05, 0.045, 0.005, dark); g.b(-0.025, -0.02, 0.025, 0.02, 0.5, 0.88, wood); g.b(-0.04, -0.02, 0.04, 0.02, 0.88, 0.98, dark); });
D('versterker', 'Gitaarversterker', 'Guitar amp', 'hobby', 0.5, 0.26, 0.45, 0x2a2a2a, p => { p.b(-0.25, -0.13, 0.25, 0.13, 0, 0.45); p.b(-0.22, 0.13, 0.22, 0.132, 0.04, 0.34, grey); p.b(-0.22, 0.13, 0.22, 0.132, 0.36, 0.42, M(0xe0b84a)); });
D('drumstel', 'Drumstel', 'Drum kit', 'hobby', 1.6, 1.3, 1.25, 0xb33b3b, p => {
  const { m } = p; disc(p, 0, 0.28, 0.2, 0.28, 0.4, m); disc(p, 0, 0.28, 0.41, 0.26, 0.01, white);
  const drum = (x, y, z, r, d) => { p.cy(x, z, 0.012, 0, y, metal); p.cy(x, z, r, y, y + d, m); p.cy(x, z, r - 0.01, y + d, y + d + 0.005, white); };
  drum(-0.45, 0.5, 0.35, 0.18, 0.14); drum(-0.18, 0.72, 0.05, 0.14, 0.18); drum(0.18, 0.72, 0.05, 0.15, 0.18); drum(0.5, 0.42, 0.25, 0.22, 0.25);
  for (const [x, z, y] of [[-0.7, 0.1, 1.05], [0.7, -0.1, 1.15], [-0.55, 0.55, 0.85]]) { p.cy(x, z, 0.01, 0, y, metal); p.cy(x, z, 0.23, y, y + 0.006, M(0xd4a83a), 0.2); }
  p.cy(0.05, 0.7, 0.16, 0.48, 0.55, dark); p.cy(0.05, 0.7, 0.015, 0, 0.48, metal);
});
D('microfoon', 'Microfoon op standaard', 'Microphone stand', 'hobby', 0.4, 0.4, 1.6, 0x2a2a2a, p => { for (let i = 0; i < 3; i++) rod(p, [0, 0.15, 0], [Math.cos(i * 2.1) * 0.2, 0, Math.sin(i * 2.1) * 0.2], 0.008); p.cy(0, 0, 0.01, 0.15, 1.35); rod(p, [0, 1.35, 0], [0, 1.5, 0.15], 0.008); p.cy(0, 0.17, 0.025, 1.5, 1.58, grey); p.sp(0, 1.6, 0.17, 0.03, grey); });
D('djtafel', 'DJ-tafel', 'DJ booth', 'hobby', 1.2, 0.6, 1.0, 0x2a2a2a, p => { const { b, x, z, m } = p; b(-x, -z, x, z, 0, 0.92, m); b(-x, z, x, z + 0.003, 0.2, 0.8, M(0x8a2be2)); for (const s of [-1, 1]) { b(s * 0.38 - 0.18, -0.2, s * 0.38 + 0.18, 0.2, 0.92, 0.97, dark); p.cy(s * 0.38, 0, 0.14, 0.97, 0.98, grey); } b(-0.13, -0.18, 0.13, 0.18, 0.92, 0.98, dark); for (let i = 0; i < 4; i++) b(-0.1 + i * 0.06, -0.1, -0.08 + i * 0.06, 0.1, 0.98, 0.99, screen); });
D('ezel', 'Schildersezel', 'Easel', 'hobby', 0.65, 0.6, 1.75, 0x9a7550, p => { const { m } = p; rod(p, [-0.28, 0, 0.15], [0, 1.75, 0.0], 0.016); rod(p, [0.28, 0, 0.15], [0, 1.75, 0.0], 0.016); rod(p, [0, 0, -0.3], [0, 1.6, 0.0], 0.016); p.b(-0.3, 0.1, 0.3, 0.18, 0.68, 0.71, m); const c = sub(p, 0, 0.71, 0.13, 0, -0.1); c.b(-0.28, -0.015, 0.28, 0.015, 0, 0.7, white); c.b(-0.22, 0.015, 0.1, 0.018, 0.3, 0.6, deco[1]); c.b(0.0, 0.015, 0.22, 0.019, 0.1, 0.35, deco[0]); });
D('naaimachine', 'Naaimachine', 'Sewing machine', 'hobby', 0.42, 0.2, 0.3, 0xfafafa, p => { const { b } = p; b(-0.21, -0.09, 0.21, 0.09, 0, 0.06); b(0.08, -0.07, 0.19, 0.07, 0.06, 0.28); b(-0.17, -0.06, 0.19, 0.06, 0.2, 0.29); b(-0.16, -0.03, -0.12, 0.03, 0.1, 0.2); disc(p, 0.2, 0.22, 0, 0.05, 0.02, grey, 'x'); }, { top: 1 });

// ---------- sport ----------
D('hometrainer', 'Hometrainer', 'Exercise bike', 'sport', 0.5, 1.0, 1.2, 0x2a2a2a, p => { const { b, m } = p; b(-0.25, -0.45, 0.25, -0.4, 0, 0.05); b(-0.25, 0.4, 0.25, 0.45, 0, 0.05); rod(p, [0, 0.05, 0.42], [0, 0.6, 0.15], 0.03); rod(p, [0, 0.05, -0.42], [0, 0.85, -0.2], 0.03); b(-0.12, -0.32, 0.12, -0.12, 0.85, 0.9, dark); disc(p, 0, 0.3, 0.25, 0.18, 0.06, grey, 'x'); rod(p, [0, 0.6, 0.15], [0, 1.15, 0.3], 0.025); b(-0.25, 0.28, 0.25, 0.32, 1.15, 1.18); b(-0.08, 0.3, 0.08, 0.32, 1.18, 1.26, screen); });
D('loopband', 'Loopband', 'Treadmill', 'sport', 0.8, 1.8, 1.4, 0x2a2a2a, p => { const { b, x, z, m } = p; b(-x, -z, x, z - 0.2, 0, 0.18); b(-x + 0.1, -z + 0.05, x - 0.1, z - 0.25, 0.18, 0.19, dark); for (const s of [-1, 1]) rod(p, [s * (x - 0.05), 0.18, z - 0.3], [s * (x - 0.05), 1.3, z - 0.05], 0.025); b(-x, z - 0.2, x, z, 1.25, 1.35); b(-0.2, z - 0.18, 0.2, z - 0.1, 1.35, 1.4, screen); });
D('halterbank', 'Halterbank met rek', 'Weight bench with rack', 'sport', 1.2, 1.5, 1.25, 0x2a2a2a, p => { const { b } = p; b(-0.15, -0.6, 0.15, 0.5, 0.42, 0.5, deco[7]); for (const s of [-0.5, 0.4]) b(-0.2, s - 0.03, 0.2, s + 0.03, 0, 0.42, dark); for (const s of [-1, 1]) { b(s * 0.45 - 0.03, -0.7, s * 0.45 + 0.03, -0.64, 0, 1.25, dark); b(s * 0.45 - 0.08, -0.72, s * 0.45 + 0.08, -0.4, 0, 0.04, dark); } rod(p, [-0.6, 1.15, -0.67], [0.6, 1.15, -0.67], 0.014, metal); for (const s of [-1, 1]) disc(p, s * 0.53, 1.15, -0.67, 0.2, 0.04, dark, 'x'); });
D('dumbbells', 'Dumbbellrek', 'Dumbbell rack', 'sport', 0.8, 0.35, 0.8, 0x2a2a2a, p => { const { b } = p; for (const s of [-1, 1]) b(s * 0.38 - 0.02, -0.15, s * 0.38 + 0.02, 0.15, 0, 0.8); for (const [i, y] of [0.3, 0.55, 0.78].entries()) { const s = sub(p, 0, y, 0, 0, 0.35); s.b(-0.38, -0.12, 0.38, 0.12, -0.02, 0); for (let j = 0; j < 4; j++) { const a = -0.28 + j * 0.19; disc(p, a - 0.05, y + 0.06, 0, 0.04 + i * 0.008, 0.03, dark, 'x'); disc(p, a + 0.05, y + 0.06, 0, 0.04 + i * 0.008, 0.03, dark, 'x'); rod(p, [a - 0.05, y + 0.06, 0], [a + 0.05, y + 0.06, 0], 0.012, metal); } } });
D('yogamat', 'Yogamat', 'Yoga mat', 'sport', 0.6, 1.8, 0.01, 0x6f8f5f, p => p.b(-p.x, -p.z, p.x, p.z, 0, p.h));
D('bokszak', 'Bokszak', 'Punching bag', 'sport', 0.4, 0.4, 2.6, 0xb33b3b, p => { p.cy(0, 0, 0.004, 1.85, 2.6, metal); p.cy(0, 0, 0.18, 0.75, 1.85); p.cy(0, 0, 0.182, 1.75, 1.8, dark); });

// ---------- outdoor ----------
D('bistroset', 'Bistroset', 'Bistro set', 'outdoor', 1.3, 0.7, 0.9, 0x2a2a2a, p => { const t = sub(p, 0, 0, 0); t.cy(0, 0, 0.3, 0.71, 0.73); t.cy(0, 0, 0.015, 0, 0.71); t.cy(0, 0, 0.2, 0, 0.02); for (const s of [-1, 1]) { const c = sub(p, s * 0.48, 0, 0, -s * Math.PI / 2); chair({ ...c, x: 0.2, z: 0.21, h: 0.9 }, { up: false, legMat: dark }); } });
D('ligbed', 'Ligbed', 'Sun lounger', 'outdoor', 0.7, 1.9, 0.75, 0x9a7550, p => { const { b, x, z, m } = p; legs(p, 0.05, 0.3, 0.02, m); b(-x, -z + 0.6, x, z, 0.3, 0.35, m); b(-x + 0.03, -z + 0.6, x - 0.03, z - 0.03, 0.35, 0.4, white); const s = sub(p, 0, 0.32, -z + 0.62, 0, 0.75); s.b(-x, -0.6, x, 0, 0, 0.05, m); s.b(-x + 0.03, -0.58, x - 0.03, 0, 0.05, 0.09, white); });
D('parasol', 'Parasol', 'Parasol', 'outdoor', 2.2, 2.2, 2.4, 0xefe9df, p => { p.b(-0.25, -0.25, 0.25, 0.25, 0, 0.08, stone); p.cy(0, 0, 0.02, 0.08, 2.35, wood); cone(p, 0, 2.0, 0, 1.1, 0.4, p.m, 8); });
D('plantenbak', 'Plantenbak', 'Planter box', 'outdoor', 1.0, 0.4, 0.45, 0x8a5a3a, p => { p.b(-p.x, -p.z, p.x, p.z, 0, 0.4); p.b(-p.x + 0.02, -p.z + 0.02, p.x - 0.02, p.z - 0.02, 0.4, 0.41, M(0x4a3524)); for (let i = 0; i < 4; i++) foliage(p, -0.36 + i * 0.24, 0.55, 0, 0.13, 4); });
D('bbq', 'Barbecue', 'Barbecue', 'outdoor', 0.6, 0.6, 1.0, 0x2a2a2a, p => { for (let i = 0; i < 3; i++) rod(p, [Math.cos(i * 2.1) * 0.25, 0, Math.sin(i * 2.1) * 0.25], [Math.cos(i * 2.1) * 0.15, 0.6, Math.sin(i * 2.1) * 0.15], 0.012, metal); ell(p, 0, 0.75, 0, 0.28, 0.2, 0.28); p.cy(0, 0, 0.02, 0.94, 0.99, dark); });
D('loungebuiten', 'Loungebank buiten', 'Outdoor lounge sofa', 'outdoor', 1.8, 0.8, 0.72, 0x8c6a5d, p => { sofa(p, 1, 1); p.b(-p.x + 0.25, -p.z + 0.24, -p.x + 0.6, -p.z + 0.36, 0.5, 0.82, white); p.b(p.x - 0.6, -p.z + 0.24, p.x - 0.25, -p.z + 0.36, 0.5, 0.82, deco[2]); });

// ---------- kids ----------
D('speelgoedkist', 'Speelgoedkist', 'Toy chest', 'kids', 0.7, 0.4, 0.45, 0x5d7a8c, p => { p.b(-p.x, -p.z, p.x, p.z, 0, 0.42); p.b(-p.x - 0.01, -p.z - 0.01, p.x + 0.01, p.z + 0.01, 0.42, 0.45, white); p.sp(-0.15, 0.5, 0.05, 0.06, deco[7]); p.b(0.05, -0.05, 0.17, 0.07, 0.45, 0.57, deco[2]); });
D('kindertafel', 'Kindertafel met stoeltjes', "Kids' table with chairs", 'kids', 1.0, 0.95, 0.52, 0xe0b84a, p => { const t = sub(p, 0, 0, 0); tbl({ ...t, x: 0.3, z: 0.25, h: 0.48, m: p.m }, { legMat: white, legR: 0.02, inset: 0.04 }); for (const s of [-1, 1]) { const c = sub(p, 0, 0, s * 0.37, s > 0 ? Math.PI : 0); chair({ ...c, x: 0.14, z: 0.13, h: 0.55, m: s > 0 ? deco[1] : deco[7] }, { up: false, legMat: white }); } });
D('aankleedcommode', 'Commode met aankleedkussen', 'Changing table', 'kids', 0.9, 0.55, 0.95, 0xefe9df, p => { const { b, x, z, m } = p; legs(p, 0.04, 0.08, 0.018, oak); b(-x, -z, x, z, 0.08, 0.88, m); drawers(p, -x, x, 0.08, 0.88, 3); b(-x + 0.02, -z + 0.02, x - 0.02, z - 0.02, 0.88, 0.95, deco[1]); });
D('speeltent', 'Speeltent', 'Play tent', 'kids', 1.2, 1.2, 1.6, 0xefe9df, p => { const c = cone(p, 0, 0, 0, 0.6, 1.5, p.m, 5); c.material = p.m; for (let i = 0; i < 5; i++) { const a = i * 2 * Math.PI / 5; rod(p, [Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62], [-Math.cos(a) * 0.08, 1.65, -Math.sin(a) * 0.08], 0.012, wood); } p.cy(0, 0.45, 0.25, 0, 0.01, deco[2]); });

// ---------- final order of categories ----------
CATS.splice(0, CATS.length, ...Object.values(K).filter(c => Object.values(CAT).some(i => i.cat === c)));
