// Which map of a texture set is this file? Texture sets put the map type last: wood_diff_1k.jpg, Wood049_1K-JPG_NormalGL.jpg.
const KIND = {
  diff: 'diff', diffuse: 'diff', albedo: 'diff', basecolor: 'diff', color: 'diff', colour: 'diff', col: 'diff',
  nor: 'nor', normal: 'nor', nrm: 'nor', normalgl: 'nor', normaldx: 'nor_dx',
  rough: 'rough', roughness: 'rough',
  ao: null, ambientocclusion: null, disp: null, displacement: null, height: null, metal: null, metalness: null, spec: null, specular: null, arm: null, opacity: null, bump: null,
};
export function mapKind(name) {
  const tokens = name.toLowerCase().replace(/\.[a-z]+$/, '').split(/[^a-z0-9]+/).filter(w => w && !/^(\d+k|jpg|jpeg|png|webp|exr)$/.test(w));
  let last = tokens.pop();
  if (last === 'gl' || last === 'dx') { const prev = tokens.pop(); if (KIND[prev] === 'nor') return last === 'dx' ? 'nor_dx' : 'nor'; last = prev; }
  return last in KIND ? KIND[last] : 'diff?';
}
