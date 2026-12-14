// Level start: walk inside the garage, board the truck, shutter opens, truck rolls out, then the zombies come.
import * as THREE from 'three';
import { state } from './state.js';
import { H, point } from './highway.js';
import { village } from './story.js';
import { zHide, zReset } from './zombieAI.js';
import { say, feed } from './hud.js';

const clamp = THREE.MathUtils.clamp, v = new THREE.Vector3();
export function garageStart() {
  const g = state.garage, p = state.player.position;
  g.rotation.y = state.yaw; g.position.set(p.x - Math.sin(state.yaw) * 5, 0, p.z - Math.cos(state.yaw) * 5);
  g.visible = true; state.door.position.y = 0; g.updateMatrixWorld(true);
  state.gi = { t: 0, out: false };
  for (const [o, x] of [[state.car, 9], [state.alt, -9]]) { o.position.copy(g.localToWorld(v.set(x, 0, 4))); o.rotation.y = Math.PI + state.yaw; o.userData.yaw = state.yaw; o.visible = true }
  if (!state.med) {
    state.med = new THREE.Group();
    const m = c => new THREE.MeshBasicMaterial({ color: c });
    const part = (w, h, d, c, y) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m(c)); o.position.y = y; state.med.add(o) };
    part(.6, .35, .45, 0x17a84b, .2); part(.3, .02, .09, 0xffffff, .39); part(.09, .02, .3, 0xffffff, .39);
    state.scene.add(state.med);
    const wood = new THREE.MeshStandardMaterial({ color: 0x7a5432, roughness: .9 }); // crate stack that hides the medicine
    for (const [x, y, s] of [[-18, 1.3, 2.6], [-15.3, 1.3, 2.6], [-16.7, 3.8, 2.4], [-13.8, .8, 1.6]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), wood); c.position.set(x, y, 23); g.add(c) }
  }
  state.med.position.copy(g.localToWorld(v.set(-16, 0, 27))); state.med.visible = true; delete state.inv.med;
  zHide(); state.foot = true; state.man.visible = true;
  document.body.classList.add('foot'); // buildOpenWorld cleared it; without it the walk joystick stays hidden in the garage
  state.man.position.copy(g.localToWorld(v.set(5, 0, 13))); say('Find the green medicine before you leave');
}
// keep a point inside the garage and outside the truck
export function garageStep(from, nx, nz) {
  const g = state.garage; g.worldToLocal(v.set(nx, 0, nz));
  v.x = clamp(v.x, -18.5, 18.5); v.z = clamp(v.z, -17, 29);
  if (Math.abs(v.x) < 2.9 && v.z > -2 && v.z < 13) return;
  if (v.x < -12.8 && v.z > 21.5 && v.z < 24.5) return;
  g.localToWorld(v); from.x = v.x; from.z = v.z;
}
export function garageCamera() {
  if (!state.gi || state.gi.t > .5) return;
  const g = state.garage, c = state.camera; g.worldToLocal(v.copy(c.position));
  v.set(clamp(v.x, -18, 18), clamp(v.y, 1, 14), clamp(v.z, -17, 29)); c.position.copy(g.localToWorld(v));
}
// returns true while the intro is in charge of the truck
export function garageTick(dt) {
  const gi = state.gi;
  if (!gi) return false;
  if (state.foot || state.board) return true;
  if (!state.inv.med) { say("You can't leave without the medicine. Find it first!"); return true }
  const o = state.ride;
  if (!gi.from) { const p = point(0); gi.from = (o.position.x - p.x) * -p.dz + (o.position.z - p.z) * p.dx; gi.from = gi.from || .001 }
  gi.t += dt; state.door.position.y = Math.min(1, gi.t / 2) * 11;
  if (gi.t > 2) {
    // the truck only moves while the accelerator is held
    gi.v = state.keys.gas ? Math.min(12, (gi.v || 0) + dt * 6) : Math.max(0, (gi.v || 0) - dt * (state.keys.brake ? 30 : 10));
    if (!gi.v && !gi.s) say('Hold ▲ / W to drive out');
    gi.s = Math.min(42, (gi.s || 0) + dt * gi.v); // own counter: track() rounds H.at
    H.at = gi.s;
    const a = point(H.at); state.yaw = a.yaw; state.speed = gi.v / .45;
    const k = gi.from * Math.max(0, 1 - gi.s / 18); // parked cars merge onto the road on the way out
    o.position.set(a.x - a.dz * k, 0, a.z + a.dx * k); o.rotation.y = Math.PI + a.yaw; o.userData.yaw = a.yaw;
    if (gi.s >= 42) { state.gi = null; state.speed = state.vx = state.vz = 0; zReset(); village(); }
  }
  return true;
}
