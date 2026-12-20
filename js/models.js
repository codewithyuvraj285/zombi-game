// Vehicle scale constants + the procedural vehicle factory. There are no GLB vehicles any more:
// js/vehicles/ProceduralVehicle.js builds every vehicle from Three.js geometry, synchronously.
import * as THREE from 'three';
import { buildVehicle, VEHICLE_KINDS } from './vehicles/ProceduralVehicle.js';

// Collision / camera / door-offset scale shared by the two big vehicles (army truck + GMC class).
export const VEH_SCALE = 2.0;
// Hero stands 1.75 * 1.85 = ~3.24 units tall. Every vehicle must be clearly taller than that.
export const HERO_H = 3.24;
// Yellow procedural pickup: roof is 2.5 units * CAR_SCALE (= 4.25, ~31% taller than the hero)
export const CAR_SCALE = 1.7, CAR_K = CAR_SCALE / 1.35;

// Bounding box that also counts InstancedMesh instances and skips shadow-plane helpers.
export function fullBox(root, skip = /^Plane/i) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3(), m = new THREE.Matrix4(), bb = new THREE.Box3();
  root.traverse(o => {
    if (!o.isMesh || !o.geometry || skip.test(o.name || '')) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    if (o.isInstancedMesh) {
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); bb.copy(o.geometry.boundingBox).applyMatrix4(m.premultiply(o.matrixWorld)); box.union(bb) }
    } else { bb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); box.union(bb) }
  });
  return box;
}

// Kept for the lobby / config: id -> { rot, h, label }. rot is 0 now: procedural vehicles already face +Z.
export const VEH = Object.fromEntries(Object.entries(VEHICLE_KINDS).map(([k, v]) => [k, { rot: 0, h: v.h, label: v.label, cls: v.cls }]));
export const VEH_IDS = Object.keys(VEH);

// Builds the vehicle and hangs it under `parent`. The wheel / steering lists are published on
// parent.userData so the existing drive code (which spins `userData.wheels`) works for every model.
export function vehicleModel(kind, parent) {
  const g = buildVehicle(kind); parent.add(g);
  parent.userData.wheels = g.userData.wheels; parent.userData.front = g.userData.front; parent.userData.body = g.userData.body; parent.userData.vkind = kind;
  return g;
}
