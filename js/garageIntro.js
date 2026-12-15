// Level start: walk inside the garage, board the truck, shutter opens, truck rolls out, then the zombies come.
import * as THREE from 'three';
import { state } from './state.js';
import { emit } from './events.js';
import { zHide, zReset } from './zombieAI.js';
import { say, feed } from './hud.js';

const clamp = THREE.MathUtils.clamp, v = new THREE.Vector3();
export function garageStart() {
  const g = state.garage, p = state.player.position;
  g.rotation.y = state.yaw; g.position.set(p.x - Math.sin(state.yaw) * 5, 0, p.z - Math.cos(state.yaw) * 5);
  g.visible = true; state.door.position.y = 0; g.updateMatrixWorld(true);
  state.gi = { t: 0, out: false };
  for (const [o, x] of [[state.car, 9], [state.alt, -9]]) { o.position.copy(g.localToWorld(v.set(x, 0, 4))); o.rotation.y = Math.PI + state.yaw; o.userData.yaw = state.yaw; o.visible = true }
  // If medicine was already collected from a previous save, don't recreate the 3D object or wipe inventory progress.
  const medicineAlreadyCollected = state.inv && state.inv.med;
  if (!state.med && !medicineAlreadyCollected) {
    state.med = new THREE.Group();
    const m = c => new THREE.MeshBasicMaterial({ color: c });
    const part = (w, h, d, c, y) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m(c)); o.position.y = y; state.med.add(o) };
    part(.6, .35, .45, 0x17a84b, .2); part(.3, .02, .09, 0xffffff, .39); part(.09, .02, .3, 0xffffff, .39);
    state.scene.add(state.med);
    const wood = new THREE.MeshStandardMaterial({ color: 0x7a5432, roughness: .9 }); // crate stack that hides the medicine
    for (const [x, y, s] of [[-18, 1.3, 2.6], [-15.3, 1.3, 2.6], [-16.7, 3.8, 2.4], [-13.8, .8, 1.6]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), wood); c.position.set(x, y, 23); g.add(c) }
  }
  if (medicineAlreadyCollected) {
    // Medicine is already in inventory from a saved game; keep it visible/inv and hide the 3D prop.
    state.inv.med = true;
  } else {
    state.med.position.copy(g.localToWorld(v.set(-16, 0, 27))); state.med.visible = true; delete state.inv.med;
  }
  zHide(); state.foot = true; state.man.visible = true;
  document.body.classList.add('foot'); // buildOpenWorld cleared it; without it the walk joystick stays hidden in the garage
  state.man.position.copy(g.localToWorld(v.set(5, 0, 13))); say('Find the green medicine before you leave');
}
// keep a point inside the garage and outside the truck
export function garageStep(from, nx, nz) {
  const g = state.garage; g.worldToLocal(v.set(nx, 0, nz));
  v.x = clamp(v.x, -18.5, 18.5); v.z = clamp(v.z, -17, 29);
  if (Math.abs(v.x) < 3.6 && v.z > -2 && v.z < 13) return;
  if (v.x < -12.8 && v.z > 21.5 && v.z < 24.5) return;
  g.localToWorld(v); from.x = v.x; from.z = v.z;
}
export function garageCamera() {
  if (!state.gi || state.gi.t > .5) return;
  const g = state.garage, c = state.camera; g.worldToLocal(v.copy(c.position));
  v.set(clamp(v.x, -18, 18), clamp(v.y, 1, 14), clamp(v.z, -17, 29)); c.position.copy(g.localToWorld(v));
}
// Returns true while the garage intro holds the vehicle still. The vehicle never drives itself:
// once the driver is seated with the medicine the shutter opens, then the player drives out with the gas pedal.
export function garageTick(dt) {
  const gi = state.gi;
  if (!gi) return false;
  if (state.foot || state.board) return true;
  if (!state.inv.med) { say("You can't leave without the medicine. Find it first!"); return true }
  const o = state.ride;
  gi.t += dt; state.door.position.y = Math.min(1, gi.t / 2) * 11;
  if (gi.t < 1.6) { state.speed = state.vx = state.vz = 0; return true } // shutter still opening: stay parked
  if (!gi.told) { gi.told = true; say('SHUTTER OPEN · press GAS to drive out') }
  // out of the garage (past the shutter) -> the garage intro is over, the village fight starts
  state.garage.worldToLocal(v.copy(o.position));
  if (v.z < -27) { state.gi = null; state.speed = state.vx = state.vz = 0; zReset(); emit('garage:exit') }
  return false;
}
