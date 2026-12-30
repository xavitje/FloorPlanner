// Own furniture designs ("Mijn meubels"): a design is a list of parts (box, rounded box, cylinder…) with sizes in metres.
// Every design is registered as a normal catalog entry 'd:<id>', so placing, previews, plugins, PDF and sharing work as for built-in furniture.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CAT, CATS, M, white, glassM, wood, oak, dark, grey, cream, metal, mirror, deco } from './catalog.js';
import { forgetThumb } from './thumbs.js';

export const DESIGN_CAT = 'Mijn meubels';
export const DESIGNS = {};

// "Mijn materialen": imported textures (photo, or a set with normal and roughness map). Parts use them as mat 'x:<id>'.
export const MYMATS = {};
const texLoader = new THREE.TextureLoader();
export function registerMaterial(d) {
  if ((MYMATS[d.id]?.data.updated || 0) > (d.updated || 0)) return;
  const tex = (url, srgb) => {
    const tx = texLoader.load(url); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 4;
    tx.repeat.setScalar(1 / (d.tile || 0.5)); if (srgb) tx.colorSpace = THREE.SRGBColorSpace; return tx;
  };
  const old = MYMATS[d.id]?.mat, m = old || new THREE.MeshStandardMaterial({ name: 'custom' }); // same object: placed parts update live
  for (const k of ['map', 'normalMap', 'roughnessMap']) m[k]?.dispose();
  Object.assign(m, { map: tex(d.diff, true), normalMap: d.nor ? tex(d.nor) : null, roughnessMap: d.roughMap ? tex(d.roughMap) : null, roughness: d.roughMap ? 1 : d.rough ?? 0.8, metalness: d.metal ? 0.7 : 0 });
  m.color.set(d.tint || '#ffffff'); // white = the photo as it is; a colour dyes neutral textures (white fabric, plaster)
  m.needsUpdate = true;
  MYMATS[d.id] = { data: d, mat: m };
}
export const mergeMaterials = list => { for (const m of Object.values(list || {})) registerMaterial(m); };
// UVs in metres, projected along the main axis of each face, so a texture keeps its real size on every part
function uvMetres(geo, s) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * s[0], y = p.getY(i) * s[1], z = p.getZ(i) * s[2], ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const [u, v] = ay >= ax && ay >= az ? [x, z] : ax >= az ? [z, y] : [x, y];
    uv[i * 2] = u; uv[i * 2 + 1] = v;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// materials a part can have; 'main' is the design's own colour (changeable per placed item, textured by plugins)
export const MATS = { main: null, wood, oak, white, cream, grey, dark, metal, glass: glassM, mirror, ...Object.fromEntries(deco.map((m, i) => ['deco' + i, m])) };
export const MAT_NAMES = { main: 'Hoofdkleur', wood: 'Hout', oak: 'Eiken', white: 'Wit', cream: 'Crème', grey: 'Grijs', dark: 'Zwart', metal: 'Metaal', glass: 'Glas', mirror: 'Spiegel', deco0: 'Terracotta', deco1: 'Blauw', deco2: 'Geel', deco3: 'Bruin', deco4: 'Groen', deco5: 'Zand', deco6: 'Nachtblauw', deco7: 'Rood' };
export const SHAPES = { box: 'Blok', rbox: 'Afgerond blok', cushion: 'Kussen', cyl: 'Cilinder', cone: 'Taps (poot)', sphere: 'Bol' };
// what kind of furniture it is: decides which built-in category plugins treat it like (fabric sofa, wooden cabinet…)
export const KINDS = { kast: ['Kast', 'Kasten'], bank: ['Bank of fauteuil', 'Banken & fauteuils'], stoel: ['Stoel of kruk', 'Stoelen & krukken'], tafel: ['Tafel', 'Tafels'], tv: ['Tv-meubel', 'Tv & elektronica'], lamp: ['Lamp', 'Verlichting'], acc: ['Accessoire', 'Decoratie'], anders: ['Anders', ''] };

const unit = { cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 32), sphere: new THREE.SphereGeometry(0.5, 28, 18) };
const cones = {};
function geometry(p) {
  if (p.shape === 'box') return [new THREE.BoxGeometry(p.w, p.h, p.d), false];
  if (p.shape === 'rbox' || p.shape === 'cushion') {
    const t = Math.min(p.w, p.h, p.d), r = p.shape === 'cushion' ? t * 0.42 : Math.min(p.r ?? 0.02, t / 2 - 0.0005);
    return [new RoundedBoxGeometry(p.w, p.h, p.d, p.shape === 'cushion' ? 4 : 3, Math.max(r, 0.0005)), false];
  }
  if (p.shape === 'cone') { const k = (p.taper ?? 0.6).toFixed(2); return [cones[k] ||= new THREE.CylinderGeometry(0.5 * k, 0.5, 1, 24), true]; }
  return [unit[p.shape] || unit.cyl, true]; // unit size, scaled to the part
}
// material for a part: named shared material, or the item's main material
const matFor = (p, main) => p.mat?.startsWith('x:') ? MYMATS[p.mat.slice(2)]?.mat || main : p.mat === 'main' || !MATS[p.mat] ? main : MATS[p.mat];

// Build all parts into group g. s = scale per axis when the placed item is resized.
export function buildParts(d, g, main, s = [1, 1, 1]) {
  const out = [];
  for (const p of d.parts) {
    // shortcut: resizing scales positions and sizes per axis, which is exact for parts turned in steps of 90°; fine for furniture
    const q = { ...p, w: p.w * s[0], h: p.h * s[1], d: p.d * s[2] };
    const mat = matFor(p, main);
    let [geo, scaled] = geometry(q);
    if (mat.name === 'custom') { geo = geo.clone(); uvMetres(geo, scaled ? [q.w, q.h, q.d] : [1, 1, 1]); }
    const m = new THREE.Mesh(geo, mat);
    if (scaled) m.scale.set(q.w, q.h, q.d);
    m.position.set(p.x * s[0], p.y * s[1], p.z * s[2]);
    m.rotation.set((p.rx || 0) * Math.PI / 180, (p.ry || 0) * Math.PI / 180, (p.rz || 0) * Math.PI / 180);
    m.userData.pid = p.id;
    g.add(m); out.push(m);
  }
  return out;
}

export function registerDesign(d) {
  mergeMaterials(d.mats); // textures travel inside the design
  DESIGNS[d.id] = d;
  CAT['d:' + d.id] = {
    n: d.name, cat: DESIGN_CAT, like: KINDS[d.kind]?.[1] || '', w: d.w, d: d.d, h: d.h, c: parseInt((d.color || '#8a8a8a').slice(1), 16),
    rs: 1, top: d.top ? 1 : 0, lh: d.light ? d.h : 0, design: d.id,
    f: p => buildParts(d, p.g, p.m, [p.x * 2 / d.w, p.h / d.h, p.z * 2 / d.d]),
  };
  if (!CATS.includes(DESIGN_CAT)) CATS.unshift(DESIGN_CAT);
  forgetThumb('d:' + d.id);
}
// designs stored in a project file: newer copies win, so an edited design updates everywhere it is used
export function mergeDesigns(list) {
  for (const d of Object.values(list || {})) if (!DESIGNS[d.id] || (d.updated || 0) > (DESIGNS[d.id].updated || 0)) registerDesign(d);
}
export const usedDesigns = P => Object.fromEntries(P.items.filter(i => i.t.startsWith('d:')).map(i => i.t.slice(2)).filter(id => DESIGNS[id]).map(id => [id, DESIGNS[id]]));

// Make the design's origin the centre of its footprint on the floor and store its outer size.
export function normalize(d) {
  const g = new THREE.Group(); buildParts(d, g, M(0)); g.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(g);
  if (b.isEmpty()) { Object.assign(d, { w: 0.5, d: 0.5, h: 0.5 }); return d; }
  const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
  for (const p of d.parts) { p.x -= cx; p.y -= b.min.y; p.z -= cz; }
  const r = v => Math.round(v * 1000) / 1000;
  Object.assign(d, { w: r(b.max.x - b.min.x), h: r(b.max.y - b.min.y), d: r(b.max.z - b.min.z) });
  for (const p of d.parts) for (const k of ['x', 'y', 'z', 'w', 'h', 'd']) p[k] = r(p[k]);
  return d;
}

// ---------- templates: sliders that generate the parts ----------
let n = 0;
const P = (shape, x1, y1, z1, x2, y2, z2, mat = 'main', extra = {}) =>
  ({ id: 'p' + (++n).toString(36) + Math.random().toString(36).slice(2, 5), shape, x: (x1 + x2) / 2, y: (y1 + y2) / 2, z: (z1 + z2) / 2, w: Math.abs(x2 - x1), h: Math.abs(y2 - y1), d: Math.abs(z2 - z1), mat, ...extra });
const leg = (x, z, y2, r, mat, taper = 0.7) => P('cone', x - r, 0, z - r, x + r, y2, z + r, mat, { taper });
const handle = (kind, x, y, z, vertical) => kind === 'knop' ? P('sphere', x - 0.015, y - 0.015, z, x + 0.015, y + 0.015, z + 0.025, 'metal')
  : kind === 'staaf' ? (vertical ? P('box', x - 0.006, y - 0.07, z, x + 0.006, y + 0.07, z + 0.022, 'metal') : P('box', x - 0.07, y - 0.006, z, x + 0.07, y + 0.006, z + 0.022, 'metal')) : null;
const range = (key, label, min, max, step, def, unit = 'cm') => ({ key, label, type: 'range', min, max, step, def, unit });
const pick = (key, label, options, def) => ({ key, label, type: 'select', options, def });
const LEGS = [['hout', 'Houten poten'], ['zwart', 'Zwarte poten'], ['metaal', 'Metalen poten'], ['plint', 'Plint'], ['geen', 'Geen']];
const legMat = v => ({ hout: 'oak', zwart: 'dark', metaal: 'metal' }[v] || 'dark');

export const TEMPLATES = {
  kast: {
    name: 'Kast', kind: 'kast', color: '#e8e2d6',
    params: [range('w', 'Breedte', 40, 240, 1, 100), range('h', 'Hoogte', 40, 240, 1, 180), range('d', 'Diepte', 25, 65, 1, 40),
      range('shelves', 'Planken', 0, 8, 1, 3, ''), pick('doors', 'Deuren', [['0', 'Open kast'], ['1', '1 deur'], ['2', '2 deuren']], '2'),
      range('drawers', 'Lades', 0, 4, 1, 0, ''), pick('base', 'Onderkant', LEGS, 'plint'), pick('grip', 'Handgrepen', [['staaf', 'Staaf'], ['knop', 'Knop'], ['geen', 'Geen (push)']], 'staaf')],
    make(o) {
      const W = o.w / 100, H = o.h / 100, D = o.d / 100, x = W / 2, z = D / 2, t = 0.018, parts = [];
      const base = o.base === 'geen' ? 0 : o.base === 'plint' ? 0.08 : 0.12;
      if (o.base === 'plint') parts.push(P('box', -x + 0.02, 0, -z + 0.02, x - 0.02, base, z - 0.03, 'main'));
      else if (base) for (const a of [-1, 1]) for (const e of [-1, 1]) parts.push(leg(a * (x - 0.05), e * (z - 0.05), base, 0.018, legMat(o.base)));
      parts.push(P('box', -x, base, -z, -x + t, H, z), P('box', x - t, base, -z, x, H, z), P('box', -x + t, H - t, -z, x - t, H, z), P('box', -x + t, base, -z, x - t, base + t, z), P('box', -x + t, base + t, -z, x - t, H - t, -z + 0.006));
      const dh = 0.18, top0 = base + t + o.drawers * dh; // drawers at the bottom, doors/shelves above
      for (let i = 0; i < o.drawers; i++) {
        const y1 = base + t + i * dh + 0.002, y2 = y1 + dh - 0.004;
        parts.push(P('box', -x + t + 0.002, y1, z - 0.002, x - t - 0.002, y2, z + 0.016));
        if (o.grip !== 'geen') parts.push(handle(o.grip, 0, y2 - 0.04, z + 0.016));
      }
      if (o.drawers) parts.push(P('box', -x + t, top0 - t / 2, -z, x - t, top0 + t / 2, z - 0.02));
      for (let i = 1; i <= o.shelves; i++) { const y = top0 + (H - t - top0) * i / (o.shelves + 1); parts.push(P('box', -x + t, y - t / 2, -z + 0.006, x - t, y + t / 2, z - 0.025)); }
      const nd = +o.doors;
      for (let i = 0; i < nd; i++) {
        const a = -x + t + i * (W - 2 * t) / nd + 0.002, b2 = -x + t + (i + 1) * (W - 2 * t) / nd - 0.002;
        parts.push(P('box', a, top0 + 0.002, z - 0.002, b2, H - t - 0.002, z + 0.016));
        if (o.grip !== 'geen') parts.push(handle(o.grip, nd === 2 ? (i ? a + 0.04 : b2 - 0.04) : b2 - 0.04, Math.min(top0 + 1.0, (top0 + H) / 2), z + 0.016, true));
      }
      return parts.filter(Boolean);
    },
  },
  bank: {
    name: 'Bank', kind: 'bank', color: '#6d7b6a',
    params: [range('w', 'Breedte', 120, 340, 5, 220), range('d', 'Diepte', 80, 120, 1, 95), range('h', 'Hoogte', 70, 100, 1, 82),
      pick('arms', 'Armleuningen', [['beide', 'Beide'], ['links', 'Alleen links'], ['rechts', 'Alleen rechts'], ['geen', 'Geen']], 'beide'),
      range('armw', 'Dikte armleuning', 8, 30, 1, 18), pick('chaise', 'Chaise longue', [['geen', 'Geen'], ['links', 'Links'], ['rechts', 'Rechts']], 'geen'),
      range('pillows', 'Sierkussens', 0, 4, 1, 2, ''), pick('legs', 'Poten', LEGS.filter(l => l[0] !== 'plint'), 'zwart')],
    // same build-up as the catalog sofas (base, frame, seat 38–50 cm, back cushions from 50 cm) so plugins style it as a sofa
    make(o) {
      const W = o.w / 100, D = o.d / 100, H = o.h / 100, x = W / 2, z = D / 2, A = o.armw / 100, parts = [], CH = 0.95;
      const zc = o.chaise === 'geen' ? z : z + CH; // chaise sticks out to the front
      const legY = o.legs === 'geen' ? 0 : 0.1;
      if (legY) for (const [lx, lz] of [[-x + 0.08, -z + 0.08], [x - 0.08, -z + 0.08], [-x + 0.08, zc - 0.08], [x - 0.08, zc - 0.08]]) parts.push(leg(lx, lz, legY, 0.02, legMat(o.legs)));
      parts.push(P('box', -x, legY, -z, x, 0.38, z));
      if (o.chaise !== 'geen') { const cx = o.chaise === 'links' ? -x : x - CH; parts.push(P('box', cx, legY, z, cx + CH, 0.38, zc)); }
      parts.push(P('box', -x, 0.38, -z, x, H, -z + 0.22));
      const L = o.arms === 'beide' || o.arms === 'links', R = o.arms === 'beide' || o.arms === 'rechts';
      if (L) parts.push(P('box', -x, 0.38, -z + 0.22, -x + A, 0.62, o.chaise === 'links' ? zc : z));
      if (R) parts.push(P('box', x - A, 0.38, -z + 0.22, x, 0.62, o.chaise === 'rechts' ? zc : z));
      const l = -x + (L ? A : 0), r = x - (R ? A : 0), nS = Math.max(1, Math.round((r - l) / 0.65)), s = (r - l) / nS;
      for (let i = 0; i < nS; i++) {
        const a = l + i * s, front = (o.chaise === 'links' && i === 0) || (o.chaise === 'rechts' && i === nS - 1) ? zc : z;
        parts.push(P('box', a + 0.01, 0.38, -z + 0.22, a + s - 0.01, 0.5, front - 0.02), P('box', a + 0.03, 0.5, -z + 0.22, a + s - 0.03, H - 0.03, -z + 0.4));
      }
      const deco = ['deco2', 'deco0', 'deco6', 'deco4'];
      for (let i = 0; i < o.pillows; i++) { const a = i % 2 ? r - 0.47 - Math.floor(i / 2) * 0.5 : l + 0.05 + Math.floor(i / 2) * 0.5; parts.push(P('box', a, 0.5, -z + 0.26, a + 0.42, 0.9, -z + 0.38, deco[i])); }
      return parts;
    },
  },
  stoel: {
    name: 'Stoel', kind: 'stoel', color: '#8c6a5d',
    params: [range('w', 'Breedte', 35, 70, 1, 46), range('d', 'Diepte', 35, 70, 1, 50), range('seat', 'Zithoogte', 30, 85, 1, 46),
      pick('back', 'Rugleuning', [['hoog', 'Hoog'], ['laag', 'Laag'], ['geen', 'Geen (kruk)']], 'hoog'), pick('arms', 'Armleuningen', [['nee', 'Nee'], ['ja', 'Ja']], 'nee'),
      pick('seatm', 'Zitting', [['main', 'Gestoffeerd (hoofdkleur)'], ['oak', 'Eiken'], ['wood', 'Hout'], ['dark', 'Zwart']], 'main'), pick('legs', 'Poten', LEGS.filter(l => !['plint', 'geen'].includes(l[0])), 'hout')],
    make(o) {
      const W = o.w / 100, D = o.d / 100, S = o.seat / 100, x = W / 2, z = D / 2, parts = [], lm = legMat(o.legs), soft = o.seatm === 'main';
      for (const a of [-1, 1]) for (const e of [-1, 1]) parts.push(leg(a * (x - 0.03), e * (z - 0.03), S - 0.04, 0.016, lm, 0.75));
      parts.push(P(soft ? 'rbox' : 'box', -x, S - 0.04, -z, x, S + (soft ? 0.03 : 0), z, o.seatm, { r: 0.02 }));
      if (o.back !== 'geen') {
        const top = S + (o.back === 'hoog' ? 0.42 : 0.22);
        for (const a of [-1, 1]) parts.push(P('box', a * (x - 0.03) - 0.016, S, -z + 0.01, a * (x - 0.03) + 0.016, top, -z + 0.04, lm));
        parts.push(P(soft ? 'rbox' : 'box', -x + 0.01, top - (o.back === 'hoog' ? 0.22 : 0.14), -z, x - 0.01, top, -z + 0.04, o.seatm, { r: 0.015 }));
      }
      if (o.arms === 'ja') for (const a of [-1, 1]) {
        parts.push(P('box', a * x - 0.02, S + 0.2, -z + 0.03, a * x + 0.02, S + 0.23, z - 0.03, lm));
        parts.push(P('box', a * x - 0.012, S, z - 0.07, a * x + 0.012, S + 0.2, z - 0.045, lm));
      }
      return parts;
    },
  },
  tafel: {
    name: 'Tafel', kind: 'tafel', color: '#c8a77a',
    params: [pick('shape', 'Vorm', [['rect', 'Rechthoekig'], ['round', 'Rond'], ['oval', 'Ovaal']], 'rect'), range('w', 'Lengte', 40, 300, 1, 160), range('d', 'Breedte', 40, 140, 1, 90),
      range('h', 'Hoogte', 30, 110, 1, 75), range('top', 'Dikte blad', 2, 8, 0.5, 3), pick('base', 'Onderstel', [['legs', '4 poten'], ['center', 'Middenpoot'], ['sled', 'Sledepoten']], 'legs'),
      pick('legm', 'Kleur onderstel', [['dark', 'Zwart'], ['oak', 'Eiken'], ['metal', 'Metaal'], ['main', 'Zelfde als blad']], 'dark')],
    make(o) {
      const W = o.w / 100, D = o.shape === 'round' ? W : o.d / 100, H = o.h / 100, T = o.top / 100, x = W / 2, z = D / 2, parts = [], m = o.legm;
      parts.push(o.shape === 'rect' ? P('rbox', -x, H - T, -z, x, H, z, 'main', { r: 0.004 }) : P('cyl', -x, H - T, -z, x, H, z, 'main'));
      if (o.base === 'center') { parts.push(P('cyl', -0.05, 0.03, -0.05, 0.05, H - T, 0.05, m), P('cyl', -Math.min(x, z) * 0.55, 0, -Math.min(x, z) * 0.55, Math.min(x, z) * 0.55, 0.03, Math.min(x, z) * 0.55, m)); }
      else if (o.base === 'sled') for (const a of [-1, 1]) {
        const lx = a * (x - 0.15);
        parts.push(P('box', lx - 0.02, 0, -z + 0.08, lx + 0.02, 0.03, z - 0.08, m), P('box', lx - 0.02, H - T - 0.03, -z + 0.08, lx + 0.02, H - T, z - 0.08, m));
        for (const e of [-1, 1]) parts.push(P('box', lx - 0.02, 0.03, e * (z - 0.1) - 0.02, lx + 0.02, H - T - 0.03, e * (z - 0.1) + 0.02, m));
      } else {
        const ix = o.shape === 'rect' ? x - 0.06 : x * 0.62, iz = o.shape === 'rect' ? z - 0.06 : z * 0.62;
        for (const a of [-1, 1]) for (const e of [-1, 1]) parts.push(leg(a * ix, e * iz, H - T, 0.025, m, 0.8));
      }
      return parts;
    },
  },
  tv: {
    name: 'Tv-meubel', kind: 'tv', color: '#c8a77a',
    params: [range('w', 'Breedte', 80, 260, 1, 180), range('h', 'Hoogte', 30, 80, 1, 50), range('d', 'Diepte', 30, 55, 1, 42), range('cells', 'Vakken', 1, 5, 1, 3, ''),
      pick('front', 'Voorkant', [['slats', 'Lamellen'], ['doors', 'Dichte deuren'], ['open', 'Open']], 'slats'), pick('base', 'Onderkant', LEGS, 'zwart')],
    make(o) {
      const W = o.w / 100, H = o.h / 100, D = o.d / 100, x = W / 2, z = D / 2, t = 0.018, parts = [];
      const base = o.base === 'geen' ? 0 : o.base === 'plint' ? 0.06 : 0.14;
      if (o.base === 'plint') parts.push(P('box', -x + 0.02, 0, -z + 0.02, x - 0.02, base, z - 0.03, 'main'));
      else if (base) for (const a of [-1, 1]) for (const e of [-1, 1]) parts.push(leg(a * (x - 0.06), e * (z - 0.06), base, 0.015, legMat(o.base), 0.6));
      parts.push(P('box', -x, base, -z, x, base + t, z), P('box', -x, base + H - t, -z, x, base + H, z), P('box', -x, base + t, -z, -x + t, base + H - t, z), P('box', x - t, base + t, -z, x, base + H - t, z), P('box', -x + t, base + t, -z, x - t, base + H - t, -z + 0.006));
      const cw = (W - 2 * t) / o.cells;
      for (let i = 1; i < o.cells; i++) { const a = -x + t + i * cw; parts.push(P('box', a - t / 2, base + t, -z + 0.006, a + t / 2, base + H - t, z - 0.02)); }
      if (o.front !== 'open') for (let i = 0; i < o.cells; i++) {
        const a = -x + t + i * cw + 0.002, b2 = a + cw - 0.004, y1 = base + t + 0.002, y2 = base + H - t - 0.002;
        if (o.front === 'doors') parts.push(P('box', a, y1, z - 0.002, b2, y2, z + 0.016));
        else for (let s = a + 0.012; s < b2 - 0.01; s += 0.03) parts.push(P('box', s, y1, z - 0.002, s + 0.018, y2, z + 0.016));
      }
      return parts;
    },
  },
  leeg: { name: 'Mijn meubel', kind: 'anders', color: '#8a8a8a', params: [], make: () => [P('rbox', -0.25, 0, -0.2, 0.25, 0.4, 0.2, 'main', { r: 0.02 })] },
};

export const newPart = (shape, at = [0, 0.25, 0]) => {
  const p = P(shape, -0.15, 0, -0.15, 0.15, 0.3, 0.15, shape === 'cone' || shape === 'cyl' ? 'oak' : 'main', shape === 'cone' ? { taper: 0.6 } : shape === 'rbox' ? { r: 0.02 } : {});
  if (shape === 'cone') Object.assign(p, { w: 0.04, d: 0.04, h: 0.4 });
  p.x = at[0]; p.y = at[1] + p.h / 2; p.z = at[2];
  return p;
};
export function fromTemplate(key, params) {
  const T = TEMPLATES[key], o = Object.fromEntries(T.params.map(q => [q.key, params?.[q.key] ?? q.def]));
  return { tpl: key, params: o, parts: T.make(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, isNaN(+v) || v === '' ? v : +v]))) };
}
