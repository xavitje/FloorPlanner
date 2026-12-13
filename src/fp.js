import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { blocks } from './world.js';
import { S } from './settings.js';

// First-person walking: WASD/arrows + mouse, Shift to run, collision with walls (and closed doors).
export class Walker {
  constructor(cam, dom, getWalls) {
    this.cam = cam; this.getWalls = getWalls;
    this.pc = new PointerLockControls(cam, dom);
    this.keys = new Set();
    this.down = e => { if (this.pc.isLocked) this.keys.add(e.code); };
    this.up = e => this.keys.delete(e.code);
    document.addEventListener('keydown', this.down);
    document.addEventListener('keyup', this.up);
    this.pc.addEventListener('unlock', () => this.keys.clear());
  }
  get active() { return this.pc.isLocked; }
  start(x, z, yaw = 0) {
    this.cam.position.set(x, S.eye / 100, z);
    this.cam.rotation.set(0, yaw, 0, 'YXZ');
    this.pc.pointerSpeed = S.sens;
    this.pc.lock();
  }
  blocked(x, z) {
    const R = 0.22;
    for (const w of this.getWalls()) {
      if (!blocks(w) && !(w.kind === 'door' && (w.open ?? 70) < 25)) continue;
      const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], L2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - w.a[0]) * dx + (z - w.a[1]) * dz) / L2));
      if (Math.hypot(x - (w.a[0] + dx * t), z - (w.a[1] + dz * t)) < w.th / 2 + R) return true;
    }
    return false;
  }
  update(dt) {
    if (!this.pc.isLocked) return;
    const k = this.keys, f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    const s = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    if (!f && !s) return;
    const dir = new THREE.Vector3(); this.cam.getWorldDirection(dir); dir.y = 0; dir.normalize();
    const right = new THREE.Vector3(-dir.z, 0, dir.x);
    const v = dir.multiplyScalar(f).add(right.multiplyScalar(s)).normalize().multiplyScalar(S.speed * (k.has('ShiftLeft') || k.has('ShiftRight') ? 2 : 1) * Math.min(dt, 0.1));
    const p = this.cam.position;
    if (!this.blocked(p.x + v.x, p.z)) p.x += v.x; // slide along walls: try each axis separately
    if (!this.blocked(p.x, p.z + v.z)) p.z += v.z;
    p.y = S.eye / 100;
  }
  dispose() { document.removeEventListener('keydown', this.down); document.removeEventListener('keyup', this.up); this.pc.unlock(); this.pc.dispose(); }
}
