import { PROJECT_VERSION } from './migrate.js';
import { uid } from './util.js';
import { t } from './i18n.js';

// Project data model (all sizes in metres, x = left→right, z = top→bottom of the plan):
// walls: [{id, a:[x,z], b:[x,z], th, kind:'wall'|'window'|'door', cap?}]  cap = extend ends by th/2 (closes corners)
// rooms: [{id, name, color, pts:[[x,z]...]}]
// items: [{id, t, x, z, r, col?, lock?, w?, d?, h?}]   t = catalogue key, or 'm:<modelId>' for an imported model
// models: {id: {name, ext, data(base64), s, off:[x,y,z], w, d, h}}
// underlay: {src(dataURL), x, z, mpp (metres per pixel), pw, ph, opacity, show} | null
export function emptyProject(name) {
  return { id: uid(), name, version: PROJECT_VERSION, created: Date.now(), updated: Date.now(), wallH: 2.6, walls: [], rooms: [], items: [], models: {}, cables: [], underlay: null, thumb: '' };
}

const R = Math.PI / 2;

export function sampleProject() {
  const p = emptyProject(t('Voorbeeld: appartement'));
  const W = p.walls;
  const seg = (a, b, th, kind = 'wall') => W.push({ id: uid(), a, b, th, kind });
  // wall along an axis between a1..a2 (thickness band), from..to, with openings [[s,e,'window'|'door']]
  function line(ax, a1, a2, from, to, ops = []) {
    const c = (a1 + a2) / 2, th = +(a2 - a1).toFixed(3);
    const pt = v => (ax === 'z' ? [c, v] : [v, c]);
    let q = from;
    for (const [s, e, k] of [...ops, [to, to]]) {
      if (s > q) seg(pt(q), pt(s), th);
      if (k) seg(pt(s), pt(e), th, k);
      q = e;
    }
  }
  const block = (x1, z1, x2, z2) => (x2 - x1 >= z2 - z1 ? line('x', z1, z2, x1, x2) : line('z', x1, x2, z1, z2));

  line('z', 0.08, 0.39, -0.28, 8.9);
  line('x', -0.28, 0, 0.08, 0.82);
  line('x', -0.28, 0, 2.66, 5.42, [[3.38, 4.8, 'window']]);
  seg([0.82, 0], [1.74, -1.14], 0.2, 'window');
  seg([1.74, -1.14], [2.66, 0], 0.2, 'window');
  line('z', 5.22, 5.42, -0.28, 17.19, [[1.99, 3.26, 'window'], [5.42, 7.77, 'window'], [9.83, 11.19, 'window'], [12.48, 14.76, 'window'], [15.84, 16.83, 'window']]);
  line('x', 16.99, 17.19, 1.59, 5.42);
  line('z', 1.59, 1.79, 14.74, 17.19);
  line('x', 14.74, 15.02, 1.59, 2.56);
  line('z', 2.4, 2.56, 13.45, 14.74);
  line('x', 13.45, 13.65, -0.26, 2.56, [[1.4, 2.3, 'door']]);
  line('z', -0.26, 0, 12.2, 13.65);
  line('x', 12.2, 12.43, -0.26, 1.18);
  line('z', -0.26, 0, 8.7, 11.4);
  line('x', 8.7, 8.9, -0.26, 0.39);
  line('x', 11.2, 11.4, -0.26, 1.3, [[0.2, 0.93, 'window']]);
  line('x', 7.77, 7.89, 0.08, 5.42, [[1.45, 2.35, 'door']]);
  line('z', 1.18, 1.3, 7.89, 13.45, [[8.05, 8.6, 'door'], [9.6, 10.4, 'door'], [12.62, 13.3, 'door']]);
  line('z', 2.47, 2.56, 7.89, 13.45, [[8.85, 9.55, 'door'], [10.1, 10.8, 'door'], [12.62, 13.3, 'door']]);
  line('x', 8.74, 8.86, 0.39, 1.18);
  block(0, 8.99, 1.18, 9.2);
  line('x', 9.72, 9.83, 2.56, 5.22);
  line('x', 11.99, 12.42, 2.56, 5.22);
  block(3.03, 12.42, 4.28, 12.8);
  block(0.39, 1.25, 0.77, 2.81);
  block(4.6, 8.86, 5.22, 9.06);

  const room = (name, color, pts) => p.rooms.push({ id: uid(), name, color, pts });
  const rect = (x1, z1, x2, z2) => [[x1, z1], [x2, z1], [x2, z2], [x1, z2]];
  room(t('Woonkamer'), '#e2d6b8', [[0.39, 0], [0.82, 0], [1.74, -1.14], [2.66, 0], [5.22, 0], [5.22, 4.66], [2.43, 4.66], [2.43, 7.77], [0.39, 7.77]]);
  room(t('Keuken'), '#e9e1cc', rect(2.43, 4.66, 5.22, 7.77));
  room('', '#b7c5d6', rect(0.39, 7.89, 1.18, 8.74));
  room(t('Hal'), '#c9b8a2', rect(1.3, 7.89, 2.47, 13.45));
  room(t('Berging'), '#d6d6d6', rect(0, 9.2, 1.18, 11.2));
  room(t('Toilet'), '#b7c5d6', rect(0, 12.43, 1.18, 13.45));
  room(t('Badkamer'), '#a9bfd9', rect(2.56, 7.89, 5.22, 9.72));
  room(t('Slaapkamer'), '#c6ddb0', rect(2.56, 9.83, 5.22, 11.99));
  room(t('Studio'), '#c6ddb0', [[2.56, 12.42], [5.22, 12.42], [5.22, 16.99], [1.79, 16.99], [1.79, 15.02], [2.56, 15.02]]);

  const it = (t, x, z, r = 0, extra = {}) => p.items.push({ id: uid(), t, x, z, r, ...extra });
  const fixed = { lock: true };
  // fixed kitchen + sanitary from the drawing
  it('spoel', 2.73, 6.215, R, { ...fixed, w: 3.11, d: 0.6 });
  it('aanrecht', 3.525, 4.955, 0, { ...fixed, w: 0.99, d: 0.59 });
  it('kook', 3.97, 7.465, 2 * R, { ...fixed, w: 1.88, d: 0.61 });
  it('wastafel', 3.15, 8.12, 0, fixed);
  it('douche', 4.845, 8.32, 0, { ...fixed, w: 0.75, d: 0.86 });
  it('wasmachine', 4.91, 9.39, -R, fixed);
  it('wastafel', 0.78, 8.12, 0, { ...fixed, col: '#fafafa' });
  it('wc', 0.45, 12.94, R, fixed);
  // starting layout
  [
    ['tvset', 1.0, 2.03, R], ['ubank', 4.31, 1.7, -R], ['kleedgroot', 3.0, 1.75, R, '#d9d2c5'], ['salonrond', 2.95, 1.75, 0],
    ['fau', 1.74, 0.2, 0, '#c4826a'], ['vloerlamp', 0.75, 0.75, 0], ['boek', 3.0, 0.16, 0], ['schilderij', 0.41, 3.85, R], ['plantklein', 0.62, 7.5, 0],
    ['eettafel', 0.84, 3.85, R], ['stoel', 1.53, 3.5, -R], ['stoel', 1.53, 4.25, -R], ['stoel', 0.84, 4.9, 2 * R], ['hanglamp', 0.84, 3.85, 0],
    ['kruk', 3.3, 4.4, 0], ['kruk', 3.8, 4.4, 0],
    ['bed2', 4.47, 10.85, 0], ['nacht', 3.5, 10.05, 0], ['kast', 3.12, 11.69, 2 * R], ['spiegel', 2.95, 9.85, 0],
    ['kleedgroot', 3.85, 15.6, 0, '#3e4a5c'], ['werkplek', 3.8, 16.59, 2 * R], ['bureaustoel', 3.8, 15.75, 0], ['studio', 3.8, 16.6, 2 * R], ['ladeblok', 4.4, 16.62, 2 * R],
    ['wandplank', 3.8, 16.865, 2 * R], ['vakken', 2.755, 14.18, R], ['panelen', 2.585, 14.18, R],
    ['opberg', 2.0, 15.5, R], ['opberg', 2.0, 16.4, R], ['vloerlamp', 5.0, 14.15, 0], ['keys', 4.98, 15.3, -R],
  ].forEach(([t, x, z, r, col]) => it(t, x, z, r, col ? { col } : {}));
  // built-in cupboard flush with the chimney nook, painting on the nook
  it('inbouwkast', 4.75, 12.61, 0, { w: 0.94, d: 0.38, h: 2.6 });
  it('schilderij', 3.655, 12.82, 0, { col: '#5d7a8c' });
  return p;
}
