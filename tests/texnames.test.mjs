import assert from 'node:assert';
import { mapKind } from '../src/texnames.js';
const cases = {
  'rough_linen_diff_1k.jpg': 'diff', 'rough_linen_nor_gl_1k.jpg': 'nor', 'rough_linen_nor_dx_1k.jpg': 'nor_dx', 'rough_linen_rough_1k.jpg': 'rough',
  'Wood049_1K-JPG_Color.jpg': 'diff', 'Wood049_1K-JPG_NormalGL.jpg': 'nor', 'Wood049_1K-JPG_NormalDX.jpg': 'nor_dx', 'Wood049_1K-JPG_Roughness.jpg': 'rough',
  'Wood049_1K-JPG_Displacement.jpg': null, 'Wood049_1K-JPG_AmbientOcclusion.jpg': null, 'tafelblad.jpg': 'diff?', 'stof_albedo.png': 'diff',
};
for (const [n, k] of Object.entries(cases)) assert.equal(mapKind(n), k, n);
console.log('texnames ok');
