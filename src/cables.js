// Cables drawn on the floor plan. A cable is { id, name, type, color, from, to, reserve, pts: [[x, z, y], …] }
// where y is the height above the floor of that point. Cables run straight along walls and floors, so a height
// change counts as a vertical run at the point (not a slanted line).

export const CABLE_TYPES = {
  stroom: ['Stroom (230 V)', '#d84315'],
  utp: ['Netwerk (UTP)', '#1e88e5'],
  coax: ['Coax / tv', '#6d4c41'],
  hdmi: ['HDMI', '#37474f'],
  speaker: ['Speaker', '#8e24aa'],
  usb: ['USB', '#00897b'],
  licht: ['Verlichting / LED', '#f9a825'],
  anders: ['Anders', '#757575'],
};

// common lengths for ready-made cables; longer runs are bought per 25 m
const BUY = [0.5, 1, 1.5, 2, 3, 5, 7.5, 10, 15, 20, 25, 30, 40, 50, 75, 100];
export const buyLen = L => BUY.find(b => b >= L - 1e-9) ?? Math.ceil(L / 25) * 25;

export function cableLen(c) {
  let flat = 0, up = 0;
  for (let i = 1; i < c.pts.length; i++) {
    const [x0, z0, y0] = c.pts[i - 1], [x1, z1, y1] = c.pts[i];
    flat += Math.hypot(x1 - x0, z1 - z0); up += Math.abs(y1 - y0);
  }
  const total = flat + up, withRes = total * (1 + (c.reserve ?? 10) / 100);
  return { flat, up, total, withRes, buy: buyLen(withRes) };
}

// segments a-b and c-d cross in their interiors (touching at an end, e.g. a cable starting at a wall corner, does not count)
function crosses(a, b, c, d) {
  const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-12) return false;
  const q = [c[0] - a[0], c[1] - a[1]], t = (q[0] * s[1] - q[1] * s[0]) / den, u = (q[0] * r[1] - q[1] * r[0]) / den, e = 1e-6;
  return t > e && t < 1 - e && u > e && u < 1 - e;
}

// how often the route goes through a solid wall (door and window openings don't count): each one needs a hole
export function wallCrossings(c, walls) {
  let n = 0;
  for (let i = 1; i < c.pts.length; i++) for (const w of walls) if (w.kind === 'wall' && crosses(c.pts[i - 1], c.pts[i], w.a, w.b)) n++;
  return n;
}

export function cablesCsv(cables, walls, typeName, num) {
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Naam', 'Soort', 'Van', 'Naar', 'Lengte (m)', 'Met reserve (m)', 'Kopen (m)', 'Doorvoeren door muren']];
  for (const c of cables) { const L = cableLen(c); rows.push([q(c.name), q(typeName(c.type)), q(c.from), q(c.to), num(L.total), num(L.withRes), num(L.buy), wallCrossings(c, walls)]); }
  return rows.map(r => r.join(';')).join('\r\n') + '\r\n';
}
