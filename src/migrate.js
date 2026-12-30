// Project files carry a format version. Older files are brought up to date step by step when they are opened,
// so a change in the data model never breaks someone's saved apartment.
export const PROJECT_VERSION = 3;

const STEPS = {
  // 1 → 2: fields added after the first release (own models, plugin options, layouts, sun) get their empty defaults
  1: p => {
    p.wallH ||= 2.6; p.walls ||= []; p.rooms ||= []; p.items ||= []; p.models ||= {}; p.opt ||= {};
    p.underlay ??= null;
    for (const w of p.walls) w.kind ||= 'wall';
  },
  // 2 → 3: cable routes (v0.6)
  2: p => { p.cables ||= []; },
};

export function migrate(p) {
  const v = p.version || 1;
  if (v > PROJECT_VERSION) throw new Error('Dit project is gemaakt met een nieuwere versie van Huisplanner');
  for (let i = v; i < PROJECT_VERSION; i++) STEPS[i](p);
  p.version = PROJECT_VERSION;
  return p;
}
