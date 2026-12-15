// New vehicles + auto-skeleton for the static zombie / dog models
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { track } from './loading.js';

const url = f => new URL('../assets/' + f, import.meta.url).href;
export function load(file, size, done) {
  const t = track(file, size);
  new GLTFLoader().load(url(file), g => { try { done(g) } finally { t.finish() } }, t.progress, e => { t.finish(); console.warn(file, e) });
}
// Collision / camera / door-offset scale shared by the two big GLB vehicles (army truck + GMC).
// The *visual* size is set per vehicle by `h` in VEH below (final height in world units).
export const VEH_SCALE = 2.0;
// Hero stands 1.75 * 1.85 = ~3.24 units tall. Every vehicle must be clearly taller than that.
export const HERO_H = 3.24;
// Yellow procedural pickup: roof is 2.5 units * CAR_SCALE (= 4.25, ~31% taller than the hero)
export const CAR_SCALE = 1.7, CAR_K = CAR_SCALE / 1.35;
const linear = m => { if (m.map) m.map.encoding = THREE.LinearEncoding };

// Bounding box that also counts InstancedMesh instances (the army truck's wheels are GPU-instanced,
// Box3.setFromObject ignores them -> the tyres used to sink into the ground) and skips shadow-plane helpers.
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

// army truck faces -x in the file, GMC faces +z. h = final height (hero is 3.24): army 5.2, GMC 3.9
export const VEH = { army: { file: 'vehicles/army.glb', rot: Math.PI / 2, h: 5.2 }, gmc: { file: 'vehicles/gmc.glb', rot: 0, h: 3.9 } };
export function vehicleModel(kind, parent) {
  const c = VEH[kind], g = new THREE.Group();
  parent.add(g);
  load(c.file, 4e6, gl => {
    const s = gl.scene, wrap = new THREE.Group(); wrap.add(s); wrap.rotation.y = c.rot; wrap.updateMatrixWorld(true);
    // uniform scale so the whole vehicle (wheels included) reaches its target height, proportions untouched
    let b = fullBox(wrap); wrap.scale.setScalar(c.h / (b.max.y - b.min.y)); wrap.updateMatrixWorld(true);
    b = fullBox(wrap);
    // centre it and put the lowest tyre point exactly on the floor (+3 cm so it never dips into the slab)
    const m = b.getCenter(new THREE.Vector3()); wrap.position.set(-m.x, -b.min.y + .03, -m.z);
    s.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; linear(o.material); o.material.metalness = .1; o.material.roughness = .75 } });
    g.add(wrap);
  });
  return g;
}

// bones: [name, parent, [x,y,z] start, [x,y,z] end]; each vertex follows its two nearest bone segments
export function rig(gltf, height, bones, zw = 1) {
  gltf.scene.updateMatrixWorld(true);
  const parts = [], box = new THREE.Box3();
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    const g = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'uv']) {
      const a = o.geometry.attributes[k]; if (!a) continue;
      const f = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a[['getX', 'getY', 'getZ'][j]](i);
      g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize));
    }
    g.setIndex(o.geometry.index); g.applyMatrix4(o.matrixWorld); g.computeBoundingBox(); box.union(g.boundingBox);
    parts.push([g, o.material]);
  });
  const k = height / (box.max.y - box.min.y), c = box.getCenter(new THREE.Vector3()), len = (box.max.z - box.min.z) * k;
  const at = p => new THREE.Vector3(p[0] * height, p[1] * height, p[2] * (zw < 1 ? height : len));
  const root = new THREE.Group(), map = {}, list = [], seg = [];
  for (const [name, par, a, b] of bones) {
    const bone = new THREE.Bone(); bone.name = name; const p = at(a);
    bone.userData.at = p; bone.position.copy(p); if (par) { bone.position.sub(map[par].userData.at); map[par].add(bone) } else root.add(bone);
    map[name] = bone; list.push(bone); seg.push(new THREE.Line3(p, at(b)));
  }
  root.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(list), v = new THREE.Vector3(), q = new THREE.Vector3(), w = new THREE.Vector3(1, 1, zw);
  const flat = seg.map(s => new THREE.Line3(s.start.clone().multiply(w), s.end.clone().multiply(w)));
  for (const [g, mat] of parts) {
    g.translate(-c.x, -box.min.y, -c.z); g.scale(k, k, k);
    const P = g.attributes.position, idx = new Uint16Array(P.count * 4), wt = new Float32Array(P.count * 4);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).multiply(w);
      const d = flat.map((s, n) => [s.closestPointToPoint(v, true, q).distanceTo(v), n]).sort((x, y) => x[0] - y[0]);
      const a = 1 / (d[0][0] ** 6 + 1e-9), b = 1 / (d[1][0] ** 6 + 1e-9);
      idx.set([d[0][1], d[1][1]], i * 4); wt.set([a / (a + b), b / (a + b)], i * 4);
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(wt, 4));
    linear(mat); mat.metalness = 0; mat.roughness = .8;
    const mesh = new THREE.SkinnedMesh(g, mat); mesh.castShadow = true; mesh.frustumCulled = false;
    root.add(mesh); mesh.updateMatrixWorld(true); mesh.bind(skel);
  }
  return root;
}
const n = s => 'mixamorig' + s;
export const BIPED = [['Hips', null, [0, .5, 0], [0, .58, 0]], ['Spine', 'Hips', [0, .6, 0], [0, .78, 0]], ['Head', 'Spine', [0, .84, 0], [0, .98, 0]]]
  .concat(...[['Left', 1], ['Right', -1]].map(([s, x]) => [
    [s + 'Arm', 'Spine', [x * .14, .77, 0], [x * .27, .43, 0]],
    [s + 'UpLeg', 'Hips', [x * .08, .48, 0], [x * .1, .27, 0]],
    [s + 'Leg', s + 'UpLeg', [x * .1, .27, 0], [x * .11, .02, 0]]]))
  .map(([a, p, s, e]) => [n(a), p && n(p), s, e]);
export const DOG = [['hips', null, [0, .58, -.22], [0, .58, -.05]], ['spine', 'hips', [0, .58, 0], [0, .58, .17]], ['head', 'spine', [0, .68, .24], [0, .92, .42]], ['tail', 'hips', [0, .62, -.35], [0, .6, -.48]]]
  .concat(...[['FL', .08, .17, 'spine'], ['FR', -.08, .17, 'spine'], ['BL', .08, -.34, 'hips'], ['BR', -.08, -.34, 'hips']].map(([s, x, z, p]) =>
    [[s, p, [x, .46, z], [x, .25, z]], [s + '2', s, [x, .25, z], [x, .02, z]]]));
