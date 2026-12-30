import * as THREE from 'three';
import { CAT, build } from './catalog.js';

// Small preview pictures for the catalogue, rendered once per item with a shared offscreen renderer.
const cache = new Map();
let r, scene, cam;
function setup() {
  r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(160, 120, false);
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8070, 2.4));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(3, 5, 4); scene.add(sun);
  cam = new THREE.PerspectiveCamera(30, 160 / 120, 0.01, 100);
}
export function renderThumb(obj) {
  if (!r) setup();
  scene.add(obj);
  const bb = new THREE.Box3().setFromObject(obj), c = bb.getCenter(new THREE.Vector3()), s = bb.getSize(new THREE.Vector3());
  const d = Math.max(s.x, s.y, s.z, 0.3) * 2.3;
  cam.position.set(c.x + d * 0.62, c.y + d * 0.55, c.z + d * 0.78); cam.lookAt(c);
  r.render(scene, cam);
  scene.remove(obj);
  return r.domElement.toDataURL('image/png');
}
export const forgetThumb = key => cache.delete(key); // after a design changed
export function thumbFor(key, objFn) {
  if (!cache.has(key)) cache.set(key, renderThumb(objFn ? objFn() : build(key)));
  return cache.get(key);
}
// Fill <img data-thumb="key"> elements a few at a time so the panel opens instantly.
export function fillThumbs(root, objFns = {}) {
  const imgs = [...root.querySelectorAll('img[data-thumb]:not([src])')];
  let i = 0;
  const step = () => {
    const end = performance.now() + 12;
    while (i < imgs.length && performance.now() < end) {
      const im = imgs[i++], k = im.dataset.thumb;
      if (!im.isConnected) continue;
      if (!CAT[k] && !objFns[k]) continue;
      im.src = thumbFor(k, objFns[k]);
    }
    if (i < imgs.length) requestAnimationFrame(step);
  };
  step();
}
