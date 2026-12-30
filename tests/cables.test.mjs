import assert from 'node:assert';
import { cableLen, wallCrossings, buyLen, cablesCsv } from '../src/cables.js';

const c = { name: 'Tv "woonkamer"', type: 'utp', reserve: 10, pts: [[0, 0, 0.3], [3, 0, 0.05], [3, 4, 0.05], [3, 4, 1.0]] };
const L = cableLen(c);
assert.ok(Math.abs(L.flat - 7) < 1e-9 && Math.abs(L.up - 1.2) < 1e-9 && Math.abs(L.total - 8.2) < 1e-9);
assert.equal(L.buy, 10); // 8.2 m + 10 % = 9.02 m
assert.equal(buyLen(100.1), 125); assert.equal(buyLen(1), 1);

const walls = [
  { kind: 'wall', a: [1, -1], b: [1, 1] },      // crossed
  { kind: 'door', a: [2, -1], b: [2, 1] },      // opening: no hole needed
  { kind: 'wall', a: [0, 0], b: [0, 5] },       // cable starts on it: no crossing
  { kind: 'wall', a: [3, 1], b: [3, 3] },       // cable runs along it: no crossing
];
assert.equal(wallCrossings(c, walls), 1);

const csv = cablesCsv([c], walls, () => 'Netwerk', n => n.toFixed(2));
assert.ok(csv.includes('"Tv ""woonkamer"""') && csv.includes('8.20;9.02;10.00;1'));
console.log('cables ok');
