// Builds every catalogue item and checks it has geometry, a sane size and an English name.
import * as THREE from 'three';
const { CAT, CATS, build } = await import('../src/catalog.js');
await import('../src/catalog-more.js');
const { EN } = await import('../src/lang-en.js');

const fail = [];
for (const [k, c] of Object.entries(CAT)) {
  try {
    const g = build(k), bb = new THREE.Box3().setFromObject(g), s = bb.getSize(new THREE.Vector3());
    if (!g.children.length) fail.push(`${k}: empty`);
    if (s.x > c.w * 1.8 + 0.3 || s.z > c.d * 1.8 + 0.3) fail.push(`${k}: footprint ${s.x.toFixed(2)}×${s.z.toFixed(2)} m, expected about ${c.w}×${c.d}`);
    if (bb.min.y < -0.12) fail.push(`${k}: below the floor (${bb.min.y.toFixed(2)})`);
    if (!EN[c.n]) fail.push(`${k}: no English name for "${c.n}"`);
    if (!EN[c.cat]) fail.push(`${k}: no English name for category "${c.cat}"`);
  } catch (e) { fail.push(`${k}: ${e.message}`); }
}
if (!CATS.length) fail.push('no categories');
console.log(`${Object.keys(CAT).length} items in ${CATS.length} categories`);
if (fail.length) { console.error(fail.join('\n')); process.exit(1); }
console.log('ok');
