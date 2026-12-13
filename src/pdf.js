import { jsPDF } from 'jspdf';
import { CAT } from './catalog.js';
import { itemSize, itemName } from './world.js';
import { t, locale } from './i18n.js';
import { polyArea, polyCentroid, fmtM, fmtM2 } from './util.js';

const rgb = h => { const n = parseInt(String(h).replace('#', ''), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const hex = c => typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : c;
const mix = (c, f) => rgb(hex(c)).map(v => Math.round(v + (255 - v) * f));

export function wallCorners(w) {
  const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], L = Math.hypot(dx, dz) || 1;
  const ux = dx / L, uz = dz / L, nx = -uz * w.th / 2, nz = ux * w.th / 2, e = w.cap ? w.th / 2 : 0;
  const a = [w.a[0] - ux * e, w.a[1] - uz * e], b = [w.b[0] + ux * e, w.b[1] + uz * e];
  return [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]];
}
export function itemCorners(it, s) {
  const c = Math.cos(it.r || 0), n = Math.sin(it.r || 0);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const lx = a * s.w / 2, lz = b * s.d / 2; return [it.x + lx * c + lz * n, it.z - lx * n + lz * c]; });
}
export function bounds(p) {
  const pts = [...p.walls.flatMap(wallCorners), ...p.rooms.flatMap(r => r.pts)];
  if (!pts.length) pts.push(...p.items.flatMap(it => itemCorners(it, itemSize(it, p.models))));
  if (!pts.length) return { x1: 0, z1: 0, x2: 5, z2: 5 };
  const xs = pts.map(q => q[0]), zs = pts.map(q => q[1]);
  return { x1: Math.min(...xs), z1: Math.min(...zs), x2: Math.max(...xs), z2: Math.max(...zs) };
}

// opts: {paper, orient, scale ('fit'|'50'|'100'|'200'), furniture, names, labels, dims, grid, page3d}
export function makePdf(p, o, img3d) {
  const bb = bounds(p), bw = bb.x2 - bb.x1, bh = bb.z2 - bb.z1;
  const orient = o.orient === 'auto' ? (bw > bh ? 'l' : 'p') : o.orient;
  const doc = new jsPDF({ orientation: orient, unit: 'mm', format: o.paper });
  const PW = doc.internal.pageSize.getWidth(), PH = doc.internal.pageSize.getHeight();
  const mL = 18, mT = 28, mR = 12, mB = 18, aw = PW - mL - mR, ah = PH - mT - mB;
  const k = o.scale === 'fit' ? Math.min(aw / bw, ah / bh) : 1000 / +o.scale; // mm per metre
  const ox = mL + (aw - bw * k) / 2, oy = mT + (ah - bh * k) / 2;
  const X = x => ox + (x - bb.x1) * k, Y = z => oy + (z - bb.z1) * k;
  const poly = (pts, style) => {
    const q = pts.map(([x, z]) => [X(x), Y(z)]);
    doc.lines(q.slice(1).map((v, i) => [v[0] - q[i][0], v[1] - q[i][1]]), q[0][0], q[0][1], [1, 1], style, true);
  };

  if (o.grid) {
    doc.setDrawColor(225); doc.setLineWidth(0.1);
    for (let x = Math.ceil(bb.x1); x <= bb.x2; x++) doc.line(X(x), Y(bb.z1), X(x), Y(bb.z2));
    for (let z = Math.ceil(bb.z1); z <= bb.z2; z++) doc.line(X(bb.x1), Y(z), X(bb.x2), Y(z));
  }
  doc.setLineWidth(0.15);
  for (const r of p.rooms) { doc.setFillColor(...mix(r.color, 0.35)); poly(r.pts, 'F'); }

  if (o.furniture) {
    const its = p.items.map(it => ({ it, s: itemSize(it, p.models) })).sort((a, b) => a.s.h - b.s.h);
    doc.setFontSize(Math.max(4, Math.min(7, k * 0.12)));
    for (const { it, s } of its) {
      const base = it.t.startsWith('m:') ? null : CAT[it.t];
      const col = it.col || (base ? base.c : '#bbbbbb');
      doc.setFillColor(...mix(col, 0.45)); doc.setDrawColor(...mix(col, -0.6).map(v => Math.max(0, Math.min(255, v))));
      doc.setLineWidth(0.2);
      const c = itemCorners(it, s);
      poly(c, 'FD');
      doc.setLineWidth(0.5); doc.line(X(c[2][0]), Y(c[2][1]), X(c[3][0]), Y(c[3][1])); // front edge
      if (o.names && s.w * k > 12) {
        doc.setTextColor(60);
        const name = it.label || itemName(it, p.models);
        doc.text(name, X(it.x), Y(it.z), { align: 'center', baseline: 'middle', maxWidth: s.w * k - 2 });
      }
    }
  }

  for (const w of p.walls) {
    const c = wallCorners(w);
    if (w.kind === 'wall') { doc.setFillColor(40, 40, 40); poly(c, 'F'); }
    else if (w.kind === 'window' || w.kind === 'glassdoor') {
      doc.setFillColor(255, 255, 255); doc.setDrawColor(40); doc.setLineWidth(0.2); poly(c, 'FD');
      doc.setDrawColor(90, 150, 200); doc.line(X(w.a[0]), Y(w.a[1]), X(w.b[0]), Y(w.b[1]));
    } else if (w.kind === 'door') {
      // quarter-circle swing from the hinge towards the side the door opens to
      const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1, ux = (w.b[0] - w.a[0]) / L, uz = (w.b[1] - w.a[1]) / L;
      const hb = w.hinge === 'b', hp = hb ? w.b : w.a, s = (w.side === -1 ? -1 : 1);
      const a0 = Math.atan2(hb ? -uz : uz, hb ? -ux : ux), a1 = Math.atan2(ux * s, -uz * s);
      let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      doc.setDrawColor(150); doc.setLineWidth(0.15);
      let prev = null;
      for (let i = 0; i <= 12; i++) {
        const an = a0 + da * (i / 12), q = [X(hp[0] + Math.cos(an) * L), Y(hp[1] + Math.sin(an) * L)];
        if (prev) doc.line(prev[0], prev[1], q[0], q[1]);
        prev = q;
      }
      doc.setDrawColor(60); doc.setLineWidth(0.35); doc.line(X(hp[0]), Y(hp[1]), prev[0], prev[1]);
    }
  }

  if (o.labels) {
    doc.setTextColor(25);
    for (const r of p.rooms) {
      if (!r.name) continue;
      const [x, z] = polyCentroid(r.pts);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(Math.max(6, Math.min(11, k * 0.2)));
      doc.text(r.name, X(x), Y(z) - 1, { align: 'center' });
      doc.setFont('helvetica', 'normal'); doc.setFontSize(Math.max(5, Math.min(9, k * 0.16)));
      doc.text(fmtM2(polyArea(r.pts)), X(x), Y(z) + 3, { align: 'center' });
    }
  }

  if (o.dims) {
    doc.setDrawColor(80); doc.setTextColor(60); doc.setLineWidth(0.2); doc.setFontSize(8);
    const yT = Y(bb.z1) - 6, xL = X(bb.x1) - 6;
    doc.line(X(bb.x1), yT, X(bb.x2), yT);
    for (const x of [bb.x1, bb.x2]) doc.line(X(x), yT - 1.5, X(x), yT + 1.5);
    doc.text(fmtM(bw), (X(bb.x1) + X(bb.x2)) / 2, yT - 1.5, { align: 'center' });
    doc.line(xL, Y(bb.z1), xL, Y(bb.z2));
    for (const z of [bb.z1, bb.z2]) doc.line(xL - 1.5, Y(z), xL + 1.5, Y(z));
    doc.text(fmtM(bh), xL - 1.5, (Y(bb.z1) + Y(bb.z2)) / 2, { angle: 90, align: 'center' });
  }

  // title block + scale bar
  const N = Math.round(1000 / k);
  doc.setTextColor(20); doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
  doc.text(p.name, mL, 13);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(90);
  doc.text(`${t('Schaal')} 1:${N} ${t('op')} ${o.paper.toUpperCase()}  ·  ${new Date().toLocaleDateString(locale())}`, mL, 19);
  const bar = k * (N > 150 ? 5 : N > 60 ? 2 : 1), bx = PW - mR - bar, by = 15;
  doc.setFillColor(30); doc.rect(bx, by, bar / 2, 1.5, 'F'); doc.setDrawColor(30); doc.rect(bx + bar / 2, by, bar / 2, 1.5, 'S');
  doc.text('0', bx, by - 1.5, { align: 'center' }); doc.text(`${Math.round(bar / k)} m`, bx + bar, by - 1.5, { align: 'center' });

  if (img3d && o.page3d) {
    doc.addPage(o.paper, 'l');
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    const r = img3d.w / img3d.h, iw = Math.min(W - 24, (H - 34) * r), ih = iw / r;
    doc.setTextColor(20); doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text(p.name + ' — 3D', 12, 13);
    doc.addImage(img3d.url, 'JPEG', (W - iw) / 2, 22, iw, ih);
  }
  return new Uint8Array(doc.output('arraybuffer'));
}
