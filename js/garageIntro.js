// Level start: walk inside the garage, board the truck, shutter opens, truck rolls out, then the zombies come.
import * as THREE from 'three';
import { state } from './state.js';
import { H, point } from './highway.js';
import { village } from './story.js';
import { zHide, zReset } from './zombieAI.js';
import { sayIcon } from './hud.js';

const clamp = THREE.MathUtils.clamp, v = new THREE.Vector3();
export function garageStart() {
  const g = state.garage, p = state.player.position;
  g.rotation.y = state.yaw; g.position.set(p.x - Math.sin(state.yaw) * 5, 0, p.z - Math.cos(state.yaw) * 5);
  g.visible = true; state.door.position.y = 0; g.updateMatrixWorld(true);
  state.gi = { t: 0, out: false };
  zHide(); state.foot = true; state.man.visible = true;
  document.body.classList.add('foot'); // buildOpenWorld cleared it; without it the walk joystick stays hidden in the garage
  state.man.position.copy(g.localToWorld(v.set(8, 0, 3))); sayIcon('truck');
}
// keep a point inside the garage and outside the truck
export function garageStep(from, nx, nz) {
  const g = state.garage; g.worldToLocal(v.set(nx, 0, nz));
  v.x = clamp(v.x, -18.5, 18.5); v.z = clamp(v.z, -17, 29);
  if (Math.abs(v.x) < 2.9 && v.z > -2 && v.z < 13) return;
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
  if (state.foot || state.board || state.ride !== state.player) return true;
  gi.t += dt; state.door.position.y = Math.min(1, gi.t / 2) * 11;
  if (gi.t > 2) {
    gi.s = Math.min(42, (gi.s || 0) + dt * Math.min(12, (gi.t - 2) * 6)); // own counter: track() rounds H.at
    H.at = gi.s;
    const a = point(H.at); state.yaw = a.yaw; state.speed = 20;
    state.player.position.set(a.x, 0, a.z); state.player.rotation.y = Math.PI + a.yaw; state.player.userData.yaw = a.yaw;
    if (gi.s >= 42) { state.gi = null; state.speed = 0; zReset(); village(); }
  }
  return true;
}
