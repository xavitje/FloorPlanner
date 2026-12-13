// Stand-alone viewer that goes inside a shared .html file: look around in 3D or walk through, no app needed.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const { name, glb, lang, start } = window.HP;
const T = lang === 'en'
  ? { orbit: '3D', walk: 'Walk', help3d: 'Drag = rotate · right drag = pan · scroll = zoom', helpWalk: 'WASD or arrows = walk · mouse = look · Esc = stop', start: 'Click to start walking', made: 'Made with Huisplanner' }
  : { orbit: '3D', walk: 'Rondlopen', help3d: 'Slepen = draaien · rechts slepen = schuiven · scroll = zoomen', helpWalk: 'WASD of pijltjes = lopen · muis = kijken · Esc = stoppen', start: 'Klik om te beginnen met rondlopen', made: 'Gemaakt met Huisplanner' };
document.title = name;
document.body.innerHTML = `<div id="bar"><b></b><button id="o" class="on">${T.orbit}</button><button id="w">${T.walk}</button><span id="h">${T.help3d}</span></div>
  <button id="go" hidden>${T.start}</button><div id="x" hidden></div><small id="m">${T.made}</small>`;
document.querySelector('#bar b').textContent = name;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xdfe5e8);
const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.4;
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8070, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.4); scene.add(sun, sun.target);
const persp = new THREE.PerspectiveCamera(50, 1, 0.05, 500), eye = new THREE.PerspectiveCamera(72, 1, 0.05, 200);
let cam = persp;
const orbit = new OrbitControls(persp, renderer.domElement); orbit.enableDamping = true; orbit.maxPolarAngle = Math.PI / 2.05;
const look = new PointerLockControls(eye, renderer.domElement);

const bytes = Uint8Array.from(atob(glb), c => c.charCodeAt(0));
new GLTFLoader().parse(bytes.buffer, '', g => {
  g.scene.traverse(o => { if (o.isMesh && !o.material.transparent) o.castShadow = o.receiveShadow = true; });
  scene.add(g.scene);
  const bb = new THREE.Box3().setFromObject(g.scene), c = bb.getCenter(new THREE.Vector3()), s = bb.getSize(new THREE.Vector3()), r = Math.max(s.x, s.z) / 2 + 1;
  orbit.target.set(c.x, 0, c.z); persp.position.set(c.x + r * 0.9, r * 1.4, c.z + r * 1.1); orbit.update();
  sun.target.position.set(c.x, 0, c.z); sun.position.set(c.x + r * 0.6, 20, c.z + r * 0.3);
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 60 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.castShadow = true;
  eye.position.set(start ? start[0] : c.x, 1.6, start ? start[1] : c.z); walkBox.copy(bb).expandByScalar(-0.2); model = g.scene;
});

// walking: first person, kept inside the apartment's outline
let model = null;
const walkBox = new THREE.Box3(), keys = new Set(), wallRay = new THREE.Raycaster(), step = new THREE.Vector3(), $ = s => document.querySelector(s);
addEventListener('keydown', e => keys.add(e.code)); addEventListener('keyup', e => keys.delete(e.code));
function mode(walk) {
  $('#o').classList.toggle('on', !walk); $('#w').classList.toggle('on', walk);
  $('#h').textContent = walk ? T.helpWalk : T.help3d; $('#go').hidden = !walk; $('#x').hidden = true;
  cam = walk ? eye : persp; orbit.enabled = !walk; if (!walk) look.unlock();
}
$('#o').onclick = () => mode(false); $('#w').onclick = () => mode(true);
$('#go').onclick = () => look.lock();
look.addEventListener('lock', () => { $('#go').hidden = true; $('#x').hidden = false; });
look.addEventListener('unlock', () => { if (cam === eye) $('#go').hidden = false; $('#x').hidden = true; });

function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); for (const c of [persp, eye]) { c.aspect = w / h; c.updateProjectionMatrix(); } }
addEventListener('resize', resize); resize();
const clock = new THREE.Clock(), f = new THREE.Vector3(), rt = new THREE.Vector3();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (cam === eye && look.isLocked) {
    const v = (keys.has('ShiftLeft') ? 3 : 1.5) * dt, fw = (keys.has('KeyW') || keys.has('ArrowUp')) - (keys.has('KeyS') || keys.has('ArrowDown')), sd = (keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft'));
    eye.getWorldDirection(f); f.y = 0; f.normalize(); rt.crossVectors(f, eye.up).normalize();
    step.set(0, 0, 0).addScaledVector(f, fw * v).addScaledVector(rt, sd * v);
    if (step.lengthSq() && model) { // stop at walls and furniture: look ahead at knee height
      wallRay.set(eye.position.clone().setY(0.5), step.clone().normalize()); wallRay.far = step.length() + 0.25;
      const hit = wallRay.intersectObject(model, true).find(h => !h.object.material.transparent);
      if (!hit) eye.position.add(step);
    }
    if (!walkBox.isEmpty()) { eye.position.x = THREE.MathUtils.clamp(eye.position.x, walkBox.min.x, walkBox.max.x); eye.position.z = THREE.MathUtils.clamp(eye.position.z, walkBox.min.z, walkBox.max.z); }
  } else orbit.update();
  renderer.render(scene, cam);
});
