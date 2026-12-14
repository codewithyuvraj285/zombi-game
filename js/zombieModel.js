// Normal and senior zombies: one rigged GLB, cloned once per zombie slot.
// The file only has a crouched idle, so walk / run / attack are layered on the bones here.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SU from 'three/addons/utils/SkeletonUtils.js';
import { state } from './state.js';
import { track } from './loading.js';
import { loadManifest, loadModel, prepareCharacter } from './characters.js';
import { contactShadow } from './weather.js';

const ZOMBIE_URL = new URL('../assets/characters/zombie.glb', import.meta.url).href;
const SIZE = 1; // about 3.1 units tall in its crouch; the player stands 3.28
const BONES = ['Spine', 'Head', 'LeftArm', 'RightArm', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg'];
const axis = new THREE.Vector3(), pq = new THREE.Quaternion(), dq = new THREE.Quaternion();

// Source = one GLB prepared for cloning. The built-in zombie keeps its original bone-layered animation;
// extra zombies from public/characters/manifest.json can bring their own walk / run / attack / death clips.
function builtinSource(g) {
  const src = g.scene, clip = g.animations[0];
  let mat;
  src.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true;
    mat = o.material;
  });
  if (mat.map) mat.map.encoding = THREE.LinearEncoding; // same as hero and dog
  mat.color.setHex(0xb4b4ac); mat.metalness = 0; mat.roughness = .8; mat.needsUpdate = true;
  const senior = mat.clone(); senior.color.setHex(0xff7a6a);

  // the crouch lifts the feet off y=0, so measure how far and push the model back down
  const toeY = sc => {
    sc.updateMatrixWorld(true);
    let y = 1e9;
    sc.traverse(o => { if (o.isBone && /(Left|Right)ToeBase/.test(o.name)) y = Math.min(y, o.getWorldPosition(axis).y) });
    return y;
  };
  const bindY = toeY(src), probe = SU.clone(src), pm = new THREE.AnimationMixer(probe);
  pm.clipAction(clip).play(); pm.update(0);
  return { src, clip, mat, senior, drop: bindY - toeY(probe), scale: 1, clips: null, weight: 2 };
}
function variantSource(g, cfg) {
  const c = prepareCharacter(g, cfg);
  const senior = c.material.clone(); senior.color.multiply(new THREE.Color(1, .55, .5));
  return { src: c.scene, clip: c.clips.idle, mat: c.material, senior, drop: c.offsetY, scale: c.scale, clips: c.clips, weight: c.weight };
}
const ACTS = ['idle', 'walk', 'run', 'attack', 'death'];
function makeSlot(S, i) {
  const sc = SU.clone(S.src), root = new THREE.Group(), meshes = [], bones = {};
  sc.scale.multiplyScalar(S.scale); sc.position.y += S.drop;
  sc.traverse(o => {
    if (o.isMesh) { o.frustumCulled = false; meshes.push(o) }
    if (o.isBone) for (const n of BONES) if (new RegExp('mixamorig:?' + n + '(_Armature)?$').test(o.name)) bones[n] = o;
  });
  const mixer = new THREE.AnimationMixer(sc);
  let acts = null;
  if (S.clips && (S.clips.walk || S.clips.run || S.clips.attack || S.clips.death)) {
    acts = {};
    for (const k of ACTS) if (S.clips[k]) acts[k] = mixer.clipAction(S.clips[k]);
    if (acts.death) { acts.death.setLoop(THREE.LoopOnce, 1); acts.death.clampWhenFinished = true }
    (acts.idle || acts.walk || acts.run).play(); mixer.update(i * .37);
  } else if (S.clip) { mixer.clipAction(S.clip).play(); mixer.update(i * .7) } // out of step with each other
  const base = Object.values(bones).map(b => ({ b, q: b.quaternion.clone() }));
  const blob = contactShadow(1.7, .34); root.add(sc); root.add(blob); root.rotation.order = 'YXZ'; root.visible = false; state.scene.add(root);
  return { root, blob, meshes, bones, base, mixer, mat: S.mat, senior: S.senior, acts, cur: acts ? (acts.idle ? 'idle' : acts.walk ? 'walk' : 'run') : null, lx: 0, lz: 0 };
}
function buildSlots(sources) {
  const pool = [];
  for (const S of sources) for (let k = 0; k < Math.max(1, Math.round(S.weight)); k++) pool.push(S);
  for (const m of state.zModels || []) state.scene.remove(m.root);
  state.zModels = Array.from({ length: state.ZMAX }, (_, i) => makeSlot(pool[i % pool.length], i));
}

export function loadZombie() {
  const t = track('zombie', 2073012);
  const primary = new Promise(res => new GLTFLoader().load(ZOMBIE_URL, res, t.progress, e => { console.warn('Zombie model load failed, using built-in zombies', e); res(null) }));
  const extras = loadManifest().then(list => Promise.all(list.filter(c => !c.role || c.role === 'zombie').map(c =>
    loadModel(c.file).then(g => variantSource(g, c)).catch(e => { console.warn('Character ' + c.id + ' failed to load', e); return null }))));
  Promise.all([primary, extras]).then(([g, vars]) => {
    try {
      const list = (g ? [builtinSource(g)] : []).concat(vars.filter(Boolean));
      if (list.length) buildSlots(list);
    } catch (e) { console.warn('Zombie setup failed', e) } finally { t.finish() }
  });
}
export function hideZombies() { for (const m of state.zModels || []) m.root.visible = false }

// rotate a bone about the zombie's left-right axis (negative = swing forward)
function swing(m, name, angle) {
  const b = m.bones[name];
  if (!b) return;
  axis.set(1, 0, 0).applyQuaternion(m.root.quaternion);
  b.parent.getWorldQuaternion(pq);
  axis.applyQuaternion(pq.invert());
  b.quaternion.premultiply(dq.setFromAxisAngle(axis, angle));
  b.updateMatrixWorld(true);
}

// animation state machine for characters that bring their own clips
function fade(m, name) {
  const next = m.acts[name] || m.acts.walk || m.acts.idle;
  if (!next || m.cur === name) return;
  const prev = m.acts[m.cur];
  next.reset().fadeIn(name === 'death' ? .1 : .22).play();
  if (prev && prev !== next) prev.fadeOut(name === 'death' ? .1 : .22);
  m.cur = name;
}
function poseActs(z, m, dt, dead, chase) {
  const moved = Math.hypot(z.x - m.lx, z.z - m.lz) / Math.max(dt, 1e-3); m.lx = z.x; m.lz = z.z;
  m.root.position.set(z.x, 0, z.z); m.root.rotation.set(0, z.a, 0);
  fade(m, dead ? 'death' : z.attack ? 'attack' : chase && moved > .5 ? (m.acts.run ? 'run' : 'walk') : moved > .25 ? 'walk' : 'idle');
  m.mixer.update(dt);
}

export function poseZombie(z, i, dt) {
  const m = state.zModels[i];
  if (z.state === 'gone' || z.kind === 'dog') return;
  const dead = z.state === 'down', chase = z.state === 'chase', run = chase && !z.attack;
  m.root.visible = true; m.blob.visible = !(dead && !m.acts); // the flat shadow would stand up with a falling body
  m.root.position.set(z.x, dead ? Math.min(.3, z.down) : 0, z.z);
  m.root.scale.setScalar(SIZE); // every zombie is player-sized
  const mat = z.kind === 'senior' ? m.senior : m.mat;
  for (const o of m.meshes) o.material = mat;
  if (m.acts) return poseActs(z, m, dt, dead, chase);
  if (dead) { m.root.rotation.set(-Math.min(1.55, z.down * 5), z.a, 0); return } // fall on its back

  m.root.rotation.set(0, z.a, 0);
  for (const a of m.base) a.b.quaternion.copy(a.q); // undo last frame's extra rotations
  m.mixer.update(dt);
  for (const a of m.base) a.q.copy(a.b.quaternion);
  m.root.updateMatrixWorld(true);

  const s = Math.sin(z.ph), amp = z.attack ? 0 : run ? .7 : .35;
  const claw = z.attack ? Math.sin(Math.max(0, z.cool) * 9) * .7 : 0;
  if (run) swing(m, 'Spine', .2);
  swing(m, 'Head', Math.sin(z.ph * .7 + i) * .12);
  for (const [side, d] of [['Left', 1], ['Right', -1]]) {
    swing(m, side + 'UpLeg', -s * d * amp);
    swing(m, side + 'Leg', Math.max(0, Math.cos(z.ph) * d) * amp * 1.2); // knee lifts on the forward step
    swing(m, side + 'Arm', (chase ? -.6 : 0) + claw * d + s * d * amp * .3);
  }
}
