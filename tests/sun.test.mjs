import assert from 'node:assert';
import { sunPos } from '../src/sun.js';
const near = (a, b, d, msg) => assert.ok(Math.abs(a - b) <= d, `${msg}: ${a.toFixed(1)} vs ${b}`);
// Den Haag reference values (timeanddate.com): solar noon mid-June ~13:42 at ~61°, mid-December ~12:40 at ~14.5°
let p = sunPos(6, 13.7); near(p.alt, 61, 2, 'june noon alt'); near(p.az, 180, 5, 'june noon az');
p = sunPos(12, 12.67); near(p.alt, 14.5, 2, 'december noon alt'); near(p.az, 180, 5, 'december noon az');
p = sunPos(6, 8); assert.ok(p.az > 60 && p.az < 120 && p.alt > 15, 'june morning: east, up');
p = sunPos(12, 7); assert.ok(p.alt < 0, 'december 7:00 still dark');
p = sunPos(6, 21); assert.ok(p.az > 290 && p.az < 320 && p.alt > 0, 'june 21:00: low in the north-west');
console.log('sun ok');
