import { unzipSync, strFromU8 } from 'fflate';
import { uid } from './util.js';
import { cutOpening, openingDefaults } from './world.js';

// Floor plan import. Returns either an underlay (picture to trace over) or ready walls/rooms (Sweet Home 3D).
export const PLAN_EXT = ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'svg', 'pdf', 'dxf', 'sh3d'];

const toDataURL = (bytes, type) => new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(new Blob([bytes], { type })); });
async function imgSize(src) { const i = new Image(); i.src = src; await i.decode(); return [i.naturalWidth, i.naturalHeight, i]; }
function canvasTo(w, h, draw) {
  const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h);
  const k = c.getContext('2d'); k.fillStyle = '#fff'; k.fillRect(0, 0, c.width, c.height); draw(k);
  return c.toDataURL('image/png');
}

export async function pdfPages(bytes) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')).default;
  return pdfjs.getDocument({ data: bytes.slice() }).promise;
}
// Render one PDF page. scaleN = drawing scale (100 for 1:100) when known, so the size comes out right without calibrating.
export async function pdfUnderlay(doc, pageNo, scaleN) {
  const page = await doc.getPage(pageNo), vp1 = page.getViewport({ scale: 1 });
  const s = Math.min(4, 3000 / Math.max(vp1.width, vp1.height)), vp = page.getViewport({ scale: s });
  const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
  const k = c.getContext('2d'); k.fillStyle = '#fff'; k.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: k, viewport: vp }).promise;
  const mpp = scaleN ? (0.0254 / 72 / s) * scaleN : 0.01;
  return { src: c.toDataURL('image/png'), pw: c.width, ph: c.height, mpp, calibrated: !!scaleN };
}

async function imageUnderlay(bytes, e) {
  if (e === 'svg') {
    const src0 = await toDataURL(bytes, 'image/svg+xml'), [w, h, img] = await imgSize(src0);
    const f = Math.min(6, 3000 / Math.max(w || 1000, h || 1000));
    return { src: canvasTo((w || 1000) * f, (h || 1000) * f, k => k.drawImage(img, 0, 0, (w || 1000) * f, (h || 1000) * f)), pw: Math.round((w || 1000) * f), ph: Math.round((h || 1000) * f), mpp: 0.01 };
  }
  const src = await toDataURL(bytes, 'image/' + (e === 'jpg' ? 'jpeg' : e)), [pw, ph] = await imgSize(src);
  return { src, pw, ph, mpp: 0.01 };
}

// DXF: drawn to a picture at 1 cm per pixel, with the scale taken from the file's units ($INSUNITS).
async function dxfUnderlay(bytes) {
  const { default: DxfParser } = await import('dxf-parser');
  const dxf = new DxfParser().parseSync(strFromU8(bytes));
  const unit = { 1: 0.0254, 2: 0.3048, 4: 0.001, 5: 0.01, 6: 1, 14: 0.1 }[dxf.header?.$INSUNITS] ?? 0.001;
  const segs = [], arcs = [];
  for (const e of dxf.entities || []) {
    if (e.type === 'LINE') segs.push([e.vertices[0], e.vertices[1]]);
    else if ((e.type === 'LWPOLYLINE' || e.type === 'POLYLINE') && e.vertices?.length > 1) {
      const v = e.vertices;
      for (let i = 0; i < v.length - 1; i++) segs.push([v[i], v[i + 1]]);
      if (e.shape || e.closed) segs.push([v[v.length - 1], v[0]]);
    } else if (e.type === 'ARC' || e.type === 'CIRCLE') arcs.push(e);
  }
  const pts = [...segs.flat(), ...arcs.flatMap(a => [{ x: a.center.x - a.radius, y: a.center.y - a.radius }, { x: a.center.x + a.radius, y: a.center.y + a.radius }])];
  if (!pts.length) throw new Error('Geen lijnen gevonden in dit DXF-bestand');
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const x1 = Math.min(...xs), x2 = Math.max(...xs), y1 = Math.min(...ys), y2 = Math.max(...ys);
  let mpp = 0.01; // 1 px = 1 cm
  const wm = (x2 - x1) * unit, hm = (y2 - y1) * unit;
  if (Math.max(wm, hm) / mpp > 6000) mpp = Math.max(wm, hm) / 6000;
  const px = v => ((v - x1) * unit) / mpp + 20, py = v => ((y2 - v) * unit) / mpp + 20;
  const W = wm / mpp + 40, H = hm / mpp + 40;
  const src = canvasTo(W, H, k => {
    k.strokeStyle = '#111'; k.lineWidth = 2; k.beginPath();
    for (const [a, b] of segs) { k.moveTo(px(a.x), py(a.y)); k.lineTo(px(b.x), py(b.y)); }
    for (const a of arcs) {
      const r = (a.radius * unit) / mpp, s = a.type === 'CIRCLE' ? 0 : a.startAngle, e = a.type === 'CIRCLE' ? Math.PI * 2 : a.endAngle;
      k.moveTo(px(a.center.x) + r * Math.cos(-s), py(a.center.y) + r * Math.sin(-s));
      k.arc(px(a.center.x), py(a.center.y), r, -s, -e, true);
    }
    k.stroke();
  });
  return { src, pw: Math.round(W), ph: Math.round(H), mpp, x: x1 * unit - 20 * mpp, z: -y2 * unit - 20 * mpp, calibrated: true };
}

// Sweet Home 3D (.sh3d, version 5.3+ contains Home.xml): walls, rooms, doors/windows and furniture as blocks.
function sh3dProject(bytes) {
  const files = unzipSync(bytes, { filter: f => f.name === 'Home.xml' });
  if (!files['Home.xml']) throw new Error('Dit .sh3d-bestand is te oud (geen Home.xml). Sla het opnieuw op met Sweet Home 3D 5.3 of nieuwer.');
  const doc = new DOMParser().parseFromString(strFromU8(files['Home.xml']), 'application/xml');
  const n = (el, a, d = 0) => (el.hasAttribute(a) ? +el.getAttribute(a) / 100 : d); // cm -> m
  const walls = [...doc.querySelectorAll('wall')].map(w => ({ id: uid(), a: [n(w, 'xStart'), n(w, 'yStart')], b: [n(w, 'xEnd'), n(w, 'yEnd')], th: n(w, 'thickness', 0.1) || 0.1, kind: 'wall', cap: true }));
  const wallH = +[...doc.querySelectorAll('wall')].map(w => n(w, 'height')).find(Boolean) || 2.6;
  const colors = ['#e2d6b8', '#c6ddb0', '#a9bfd9', '#e9e1cc', '#c9b8a2', '#d6d6d6'];
  const rooms = [...doc.querySelectorAll('room')].map((r, i) => ({ id: uid(), name: r.getAttribute('name') || '', color: colors[i % colors.length], pts: [...r.querySelectorAll('point')].map(p => [n(p, 'x'), n(p, 'y')]) })).filter(r => r.pts.length > 2);
  const items = [];
  for (const d of doc.querySelectorAll('doorOrWindow')) {
    const c = [n(d, 'x'), n(d, 'y')], a = +(d.getAttribute('angle') || 0), w = n(d, 'width', 0.8), el = n(d, 'elevation'), h = n(d, 'height', 2);
    const name = (d.getAttribute('name') || '').toLowerCase();
    const kind = el < 0.1 && h > 1.7 ? (/glas|glass|slid|schuif|french|balkon|terras/.test(name) ? 'glassdoor' : 'door') : 'window';
    const p1 = [c[0] - Math.cos(a) * w / 2, c[1] - Math.sin(a) * w / 2], p2 = [c[0] + Math.cos(a) * w / 2, c[1] + Math.sin(a) * w / 2];
    const extra = kind === 'window' ? { sill: el, head: el + h } : { head: Math.min(h, wallH - 0.05) };
    if (!cutOpening(walls, p1, p2, kind, extra)) walls.push({ id: uid(), a: p1, b: p2, th: n(d, 'depth', 0.1), kind, ...openingDefaults(kind), ...extra });
  }
  for (const f of doc.querySelectorAll('pieceOfFurniture')) {
    if (f.getAttribute('visible') === 'false') continue;
    items.push({ id: uid(), t: 'blok', x: n(f, 'x'), z: n(f, 'y'), r: -(+(f.getAttribute('angle') || 0)), w: n(f, 'width', 0.5), d: n(f, 'depth', 0.5), h: n(f, 'height', 0.5), label: f.getAttribute('name') || undefined });
  }
  if (!walls.length && !rooms.length) throw new Error('Geen muren of kamers gevonden');
  return { walls, rooms, items, wallH };
}

export async function readPlan(name, bytes) {
  const e = name.split('.').pop().toLowerCase();
  if (e === 'sh3d') return { kind: 'project', data: sh3dProject(bytes) };
  if (e === 'dxf') return { kind: 'underlay', u: await dxfUnderlay(bytes) };
  if (e === 'pdf') return { kind: 'pdf', doc: await pdfPages(bytes) };
  if (PLAN_EXT.includes(e)) return { kind: 'underlay', u: await imageUnderlay(bytes, e) };
  throw new Error('Dit bestandstype wordt niet ondersteund');
}
