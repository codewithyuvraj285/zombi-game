// CLOSE view: first-person 3D shooting with real animated arms + gun models.
//   pistol -> Mark 23 (animated arms)        pdw / rifle -> M4 (animated arms)
//   deagle -> Desert Eagle mounted on the Mark 23 arms rig
// The gun is drawn in a second pass with its own camera (tiny near plane), so it never clips into walls or the
// world camera, and it always sits at the lower right of the screen like in a normal FPS.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { state } from './state.js';
import { feed } from './hud.js';

const url = f => new URL('../assets/weapons/' + f, import.meta.url).href;

// s = model units -> metres, P = point of the model (metres) that sits on the view camera,
// muz = muzzle position in view space (for the muzzle flash).  Values were computed from the real GLB data.
const SPEC = {
  m4:     { file: 'm4.glb',     s: 1,   P: [.05, 1.57, -.22],  muz: [.11, -.10, -.86], fire: 'Fire',  reload: 'Reload', empty: 'Reload_Empty', draw: 'Draw', idle: 'Fire' },
  mk23:   { file: 'mark23.glb', s: .01, P: [-.01, 1.58, -.25], muz: [.10, -.06, -.46], fire: 'Shoot', reload: 'Reload', draw: 'Draw', idle: 'Shoot' },
  deagle: { file: 'mark23.glb', s: .01, P: [-.01, 1.58, -.25], muz: [.10, -.05, -.47], fire: 'Shoot', reload: 'Reload', draw: 'Draw', idle: 'Shoot',
            hide: ['Object_9', 'Object_10', 'Object_11'],
            mount: { bone: 'main_j_050', file: 'desert_eagle.glb', pos: [.3703, 2.5403, 7.6701], s: .07137 } },
};
export const FPS_MODEL = { pistol: 'mk23', pdw: 'm4', rifle: 'm4', deagle: 'deagle' };
const models = {};
let shown = null, sway = 0;

// A gun is available in CLOSE view only while a firearm is in hand and the hero is on foot in the open world.
export const fpsOn = () => !!(state.fps && state.openOn && state.foot && !state.home && !state.crawl && !state.board && state.cur && state.WS[state.cur] && !state.WS[state.cur].melee);

function prep(scene) {
  scene.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false;
    for (const m of [].concat(o.material || [])) {
      if (m.map) m.map.encoding = THREE.LinearEncoding; // same colour handling as the rest of the game
      if (m.emissiveMap) m.emissiveMap.encoding = THREE.LinearEncoding;
      if (m.isMeshStandardMaterial) { m.metalness = Math.min(m.metalness, .45); m.roughness = Math.max(m.roughness, .42) } // no env-map: fully metallic would render black
      m.needsUpdate = true;
    }
  });
}
function rebase(clip) { // glTF clips of one pack share a timeline; make every clip start at 0
  let t0 = Infinity; for (const t of clip.tracks) t0 = Math.min(t0, t.times[0]);
  for (const t of clip.tracks) t.shift(-t0);
  clip.resetDuration(); return clip;
}

function load(kind) {
  if (models[kind]) return models[kind];
  const sp = SPEC[kind], e = models[kind] = { kind, sp, ready: false, root: new THREE.Group(), act: {}, cur: null, weapon: null };
  e.root.visible = false; state.fpsScene.add(e.root);
  new GLTFLoader().load(url(sp.file), gl => {
    const scene = gl.scene; prep(scene);
    for (const n of sp.hide || []) { const o = scene.getObjectByName(n); if (o) o.visible = false }
    const W = new THREE.Group(); // model space -> view space: turn 180 deg (guns point +Z, the camera looks down -Z) and put point P on the camera
    W.rotation.y = Math.PI; W.scale.setScalar(sp.s); W.position.set(sp.P[0], -sp.P[1], sp.P[2]); W.add(scene); e.root.add(W);
    e.mixer = new THREE.AnimationMixer(scene);
    const clips = {}; for (const c of gl.animations) clips[c.name] = rebase(c);
    for (const n of [sp.fire, sp.reload, sp.empty, sp.draw]) if (n && clips[n]) { const a = e.mixer.clipAction(clips[n]); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; e.act[n] = a }
    e.idle = e.mixer.clipAction(clips[sp.idle].clone()); e.idle.play(); e.idle.paused = true; // still "ready" pose: first frame of the fire clip
    e.mixer.addEventListener('finished', ev => { if (ev.action === e.cur) { e.cur.fadeOut(.1); e.cur = null; e.idle.reset(); e.idle.paused = true; e.idle.fadeIn(.1); e.idle.play() } });
    e.mixer.update(0);
    if (sp.mount) { // Desert Eagle: static model, fixed to the gun bone of the Mark 23 rig so it follows the hands and recoil
      new GLTFLoader().load(url(sp.mount.file), g2 => {
        const bone = scene.getObjectByName(sp.mount.bone), d = g2.scene; prep(d);
        if (bone) { d.matrixAutoUpdate = false; d.matrix.compose(new THREE.Vector3(...sp.mount.pos), new THREE.Quaternion(), new THREE.Vector3().setScalar(sp.mount.s)); bone.add(d) }
        e.ready = true; draw(e);
      }, undefined, err => { console.warn('desert eagle model', err); e.ready = false });
    } else { e.ready = true; draw(e) }
  }, undefined, err => { console.warn(sp.file, err); feed('CLOSE VIEW MODEL FAILED TO LOAD', 'warn') });
  return e;
}
function trigger(e, name, speed = 1, from = 0) {
  const a = e && e.act[name]; if (!a) return;
  if (e.cur && e.cur !== a) e.cur.fadeOut(.06);
  e.idle.fadeOut(.06);
  a.reset(); a.time = from; a.timeScale = speed; a.setEffectiveWeight(1); a.fadeIn(.04); a.play(); e.cur = a;
}
function draw(e) { if (e.ready) trigger(e, e.sp.draw, 1.25) }

// ---- hooks called by the combat code -------------------------------------------------
export function fpsShot() { const e = models[FPS_MODEL[state.cur]]; if (!e || !e.ready || !fpsOn()) return; trigger(e, e.sp.fire, 1.6, .04) }
export function fpsReload() { const e = models[FPS_MODEL[state.cur]]; if (!e || !e.ready || !fpsOn()) return;
  const w = state.WS[state.cur], g = state.inv[state.cur], name = e.sp.empty && g && g.mag <= 0 ? e.sp.empty : e.sp.reload, a = e.act[name];
  if (a) trigger(e, name, Math.max(.5, a.getClip().duration / Math.max(.3, w.rel))) }
export function fpsEquip() { const e = models[FPS_MODEL[state.cur]]; if (fpsOn() && e && e.ready) { e.weapon = state.cur; draw(e) } }

export function toggleFps() {
  if (!state.openOn || !state.foot) return;
  state.fps = !state.fps;
  const b = document.getElementById('closeBtn'); if (b) { b.classList.toggle('on', state.fps); const label=b.querySelector('span'); if(label) label.textContent=state.fps?'NORMAL':'CLOSE'; b.setAttribute('aria-label',state.fps?'Return to normal view (V)':'Close view: first-person 3D shoot (V)'); b.title=state.fps?'Normal view (V)':'Close view (V)'; }
  if (state.fps) {
    state.fpsPitch = 0;
    if (!state.cur || state.WS[state.cur].melee) feed('CLOSE VIEW · EQUIP A GUN TO SEE IT IN 3D', 'pick');
    else { feed('CLOSE VIEW · 3D SHOOTING', 'pick'); load(FPS_MODEL[state.cur]) }
  } else feed('NORMAL VIEW', 'pick');
}

// ---- per-frame ------------------------------------------------------------------------
export function fpsFrame(dt) {
  const on = fpsOn(); document.body.classList.toggle('fps', on);
  if (state.pivot) state.pivot.visible = !on; // hide the body in CLOSE first-person; show it in normal third-person
  shown = null; state.fpsDraw = false;
  for (const k in models) models[k].root.visible = false;
  if (!on) return;
  const kind = FPS_MODEL[state.cur], e = load(kind);
  if (!e.ready) return;
  if (e.weapon !== state.cur) { e.weapon = state.cur; draw(e) }
  e.mixer.update(dt);
  const moving = Math.hypot(state.jx || 0, state.jy || 0) > .12 || state.held.w || state.held.a || state.held.s || state.held.d, run = moving && (state.runOn || state.held.shift);
  sway += dt * (moving ? (run ? 11 : 7) : 1.7);
  const amp = moving ? (run ? .014 : .007) : .0025, k = state.recoil || 0;
  e.root.position.set(Math.cos(sway * .5) * amp, Math.abs(Math.sin(sway * .5)) * -amp * 1.4 - (run ? .035 : 0), k * .03);   // walk bob, sprint lowering, recoil push-back
  e.root.rotation.set(k * .035 + (run ? .22 : 0), 0, 0);
  e.root.visible = true; shown = e; state.fpsDraw = true;
  const f = state.fpsFlash;
  f.visible = state.flashT > 0; if (f.visible) f.position.set(...e.sp.muz);
  state.fpsCam.aspect = state.camera.aspect; state.fpsCam.updateProjectionMatrix();
  const day = state.CFG.sky === 'day';
  state.fpsHemi.intensity = day ? 1.35 : .7; state.fpsSun.intensity = day ? 1.9 : .9;
}
export function fpsRender() {
  if (!state.fpsDraw) return;
  const r = state.renderer; r.autoClear = false; r.clearDepth(); r.render(state.fpsScene, state.fpsCam); r.autoClear = true;
}

// view-space muzzle (world position) for tracers while in CLOSE view
export function fpsMuzzle(out) {
  const s = shown ? shown.sp.muz : [.1, -.08, -.5], c = state.camera;
  out.set(s[0], s[1], s[2]).project(state.fpsCam);            // where the muzzle is on screen ...
  out.z = .5; out.unproject(c);                               // ... and the matching spot in the world, 1.4 units in front of the eye
  const o = c.position; out.sub(o).normalize().multiplyScalar(1.4).add(o); return out;
}

export function bootFps() {
  state.fps = false; state.fpsPitch = 0; state.fpsDraw = false;
  state.fpsScene = new THREE.Scene();
  state.fpsCam = new THREE.PerspectiveCamera(55, state.camera.aspect, .02, 6);
  state.fpsHemi = new THREE.HemisphereLight(0xffffff, 0x55525a, 1.3);
  state.fpsSun = new THREE.DirectionalLight(0xffffff, 1.8); state.fpsSun.position.set(-.6, 1.2, .8);
  state.fpsFlash = new THREE.Sprite(new THREE.SpriteMaterial({ map: state.flashTex, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, fog: false }));
  state.fpsFlash.scale.setScalar(.14); state.fpsFlash.visible = false;
  state.fpsScene.add(state.fpsHemi, state.fpsSun, state.fpsFlash);
}
