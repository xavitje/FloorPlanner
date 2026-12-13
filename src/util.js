import { t, locale } from './i18n.js';
export const $ = (s, r = document) => r.querySelector(s);
export const uid = () => Math.random().toString(36).slice(2, 10);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function toB64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
export function fromB64(b64) {
  const s = atob(b64), out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

// Small modal system: returns a promise with the form values, or null when cancelled.
export function modal({ title, body = '', ok = 'OK', cancel = t('Annuleren'), danger = false, wide = false, onOpen }) {
  return new Promise(res => {
    const bg = document.createElement('div');
    bg.className = 'modal-bg';
    bg.innerHTML = `<form class="modal${wide ? ' wide' : ''}"><h2>${esc(title)}</h2><div class="mbody">${body}</div>
      <div class="mfoot">${cancel ? `<button type="button" class="ghost" data-x>${esc(cancel)}</button>` : ''}<button class="${danger ? 'danger' : 'primary'}">${esc(ok)}</button></div></form>`;
    document.body.append(bg);
    const f = bg.querySelector('form');
    const done = v => { bg.remove(); document.removeEventListener('keydown', key); res(v); };
    const key = e => { if (e.key === 'Escape') done(null); };
    document.addEventListener('keydown', key);
    bg.querySelector('[data-x]')?.addEventListener('click', () => done(null));
    bg.addEventListener('mousedown', e => { if (e.target === bg) done(null); });
    f.addEventListener('submit', e => {
      e.preventDefault();
      const v = {};
      for (const el of f.elements) if (el.name) v[el.name] = el.type === 'checkbox' ? el.checked : el.type === 'radio' ? (el.checked ? el.value : v[el.name]) : el.value;
      done(v);
    });
    onOpen?.(f);
    setTimeout(() => (f.querySelector('input,select') || f.querySelector('button.primary,button.danger'))?.focus(), 0);
  });
}
export const confirmBox = (title, text, ok = t('Verwijderen')) => modal({ title, body: `<p>${esc(text)}</p>`, ok, danger: true }).then(v => !!v);

export function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.append(t);
  setTimeout(() => t.remove(), 2600);
}

export const polyArea = pts => Math.abs(pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
export function polyCentroid(pts) {
  let a = 0, cx = 0, cz = 0;
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], f = p[0] * q[1] - q[0] * p[1]; a += f; cx += (p[0] + q[0]) * f; cz += (p[1] + q[1]) * f; });
  if (Math.abs(a) < 1e-9) return pts[0];
  return [cx / (3 * a), cz / (3 * a)];
}
export function inPoly([x, z], pts) {
  let ins = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) ins = !ins;
  }
  return ins;
}
export const num = (v, d) => v.toLocaleString(locale(), { minimumFractionDigits: d, maximumFractionDigits: d });
export const fmtM = v => num(v, 2) + ' m';
export const fmtM2 = v => num(v, 1) + ' m²';
