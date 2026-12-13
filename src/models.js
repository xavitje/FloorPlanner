import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { toB64, fromB64 } from './util.js';

async function parse(bytes, ext) {
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  if (ext === 'obj') {
    const o = new OBJLoader().parse(new TextDecoder().decode(bytes));
    o.traverse(m => { if (m.isMesh) m.material = new THREE.MeshStandardMaterial({ color: 0xbdbdbd, roughness: 0.8 }); });
    return o;
  }
  return (await new GLTFLoader().parseAsync(buf, '')).scene;
}

function place(raw, md) {
  const g = new THREE.Group();
  raw.scale.setScalar(md.s);
  raw.position.set(...md.off);
  g.add(raw);
  return g;
}

// Import a model file: guesses the unit (mm / cm / m) from its size and centres it on the floor.
export async function importModel(name, bytes) {
  const ext = name.split('.').pop().toLowerCase();
  if (!['glb', 'gltf', 'obj'].includes(ext)) throw new Error('Alleen .glb, .gltf of .obj');
  const raw = await parse(bytes, ext);
  const bb = new THREE.Box3().setFromObject(raw), size = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
  const mx = Math.max(size.x, size.y, size.z);
  if (!isFinite(mx) || mx === 0) throw new Error('Leeg model');
  const s = mx > 300 ? 0.001 : mx > 8 ? 0.01 : 1; // shortcut: unit guessed from size, user can resize afterwards
  const md = { name: name.replace(/\.[^.]+$/, ''), ext, data: toB64(bytes), s, off: [-c.x * s, -bb.min.y * s, -c.z * s], w: size.x * s, d: size.z * s, h: size.y * s };
  return { md, obj: place(raw, md) };
}

export async function loadModel(md) {
  return place(await parse(fromB64(md.data), md.ext), md);
}

export async function exportGLB(object, opts = {}) {
  return new Uint8Array(await new GLTFExporter().parseAsync(object, { binary: true, ...opts }));
}
