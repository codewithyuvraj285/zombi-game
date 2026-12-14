// New vehicles + auto-skeleton for the static zombie / dog models
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { track } from './loading.js';

const url = f => new URL('../assets/' + f, import.meta.url).href;
export function load(file, size, done) {
  const t = track(file, size);
  new GLTFLoader().load(url(file), g => { try { done(g) } finally { t.finish() } }, t.progress, e => { t.finish(); console.warn(file, e) });
}
const linear = m => { if (m.map) m.map.encoding = THREE.LinearEncoding };

// army truck faces -x in the file, GMC faces +z
export const VEH = { army: { file: 'vehicles/army.glb', len: 13.5, rot: Math.PI / 2, top: 5.9, z: -3 }, gmc: { file: 'vehicles/gmc.glb', len: 8.5, rot: 0, top: 2, z: -2.4 } };
export function vehicleModel(kind, parent) {
  const c = VEH[kind], g = new THREE.Group();
  // green medicine box
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, .9, 1.5), new THREE.MeshStandardMaterial({ color: 0x17a84b, emissive: 0x0b5c28 }));
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const [w, d] of [[1, .3], [.3, 1]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(w, .05, d), white); p.position.y = .47; box.add(p) }
  box.position.set(0, c.top, c.z); g.add(box); parent.add(g);
  load(c.file, 4e6, gl => {
    const s = gl.scene, wrap = new THREE.Group(); wrap.add(s); wrap.rotation.y = c.rot; wrap.updateMatrixWorld(true);
    let b = new THREE.Box3().setFromObject(wrap); wrap.scale.setScalar(c.len / (b.max.z - b.min.z)); wrap.updateMatrixWorld(true);
    b = new THREE.Box3().setFromObject(wrap); const m = b.getCenter(new THREE.Vector3()); wrap.position.set(-m.x, -b.min.y, -m.z);
    s.traverse(o => { if (o.isMesh) { o.castShadow = true; linear(o.material); o.material.metalness = .1; o.material.roughness = .75 } });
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
