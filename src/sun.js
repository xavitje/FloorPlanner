// Where the sun stands for a clock time in the Netherlands (CET, summer time April–October).
// Returns degrees: alt above the horizon, az clockwise from north.
const RAD = Math.PI / 180;
export function sunPos(month, hour, lat = 52.1, lon = 4.3) {
  const n = Math.round(30.44 * (month - 1) + 15); // mid-month day of the year
  const decl = 23.44 * RAD * Math.sin(2 * Math.PI * (284 + n) / 365);
  const b = 2 * Math.PI * (n - 81) / 364, eot = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b); // minutes
  const dst = month >= 4 && month <= 10 ? 1 : 0; // shortcut: whole months, not the exact last-Sunday switch; fine for a planner
  const solar = hour - 1 - dst + lon / 15 + eot / 60, h = (solar - 12) * 15 * RAD, phi = lat * RAD;
  const alt = Math.asin(Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(h));
  const az = Math.atan2(Math.sin(h), Math.cos(h) * Math.sin(phi) - Math.tan(decl) * Math.cos(phi)) + Math.PI;
  return { alt: alt / RAD, az: ((az / RAD) % 360 + 360) % 360 };
}
